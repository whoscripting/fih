const fs = require("fs");
const path = require("path");
const {
    AttachmentBuilder,
    ContainerBuilder,
    GuildScheduledEventEntityType,
    GuildScheduledEventPrivacyLevel,
    MessageFlags,
    PermissionFlagsBits,
    TextDisplayBuilder
} = require("discord.js");
const { COMMANDS, TRACKER, EVENT_TRACKER } = require("../config.js");

const statePath = path.join(__dirname, "..", "tracker", "eventchecker.json");
let state = {};
const activeChecks = new Set();
const channelCache = new Map();
let scheduledEventsWarningShown = false;

function loadState() {
    if (!fs.existsSync(statePath)) {
        fs.mkdirSync(path.dirname(statePath), { recursive: true });
        fs.writeFileSync(statePath, "{}\n");
    }

    state = JSON.parse(fs.readFileSync(statePath, "utf8"));
}

function saveState() {
    fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} (${url})`);
    return response.json();
}

// Distribution entries can be a plain universe ID string or an object with an
// optional `ping: false` to suppress role pings for that universe.
function normalizeGame(channelId, entry) {
    const isObject = entry && typeof entry === "object";
    const universeId = isObject ? (entry.universeId || entry.id) : entry;
    return {
        channelId: String(channelId),
        universeId: String(universeId || ""),
        ping: isObject ? entry.ping !== false : true
    };
}

function getGames() {
    const configured = EVENT_TRACKER?.distribution;
    const distribution = configured && typeof configured === "object" && Object.keys(configured).length > 0
        ? configured
        : TRACKER?.distribution;
    if (!distribution || typeof distribution !== "object") return [];

    return Object.entries(distribution).flatMap(([channelId, universes]) => {
        const entries = Array.isArray(universes) ? universes : [universes];
        return entries.map(entry => normalizeGame(channelId, entry));
    }).filter(game =>
        game.universeId && game.channelId &&
        !game.channelId.startsWith("DISCORD_") &&
        !game.universeId.startsWith("ROBLOX_")
    );
}

function getRoleId() {
    const candidates = [EVENT_TRACKER?.roleId, TRACKER?.roleId];
    return candidates.find(id =>
        typeof id === "string" && id && !id.startsWith("DISCORD_")
    ) || null;
}

function getIntervalMs() {
    const value = Number(EVENT_TRACKER?.intervalMs);
    return Number.isFinite(value) && value > 0 ? value : 5 * 60 * 1000;
}

function getMaxPages() {
    const value = Number(EVENT_TRACKER?.maxPages);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 10;
}

function getEndsBefore() {
    if (typeof EVENT_TRACKER?.endsBefore === "string" && EVENT_TRACKER.endsBefore) {
        return EVENT_TRACKER.endsBefore;
    }
    const days = Number(EVENT_TRACKER?.lookaheadDays);
    const lookahead = Number.isFinite(days) && days > 0 ? days : 365;
    return new Date(Date.now() + lookahead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getPastEventGraceDays() {
    const value = Number(EVENT_TRACKER?.pastEventGraceDays);
    return Number.isFinite(value) && value >= 0 ? value : 7;
}

function isConfigured() {
    return getGames().length > 0;
}

// The public v2 endpoint is cursor-paginated (`limit` + `cursor`) and returns
// past events too, so follow cursors up to a safe cap and de-duplicate by id.
async function fetchEvents(universeId) {
    const params = new URLSearchParams({
        endsBefore: getEndsBefore(),
        visibility: EVENT_TRACKER?.visibility || "public",
        limit: "100"
    });

    const events = [];
    const seenIds = new Set();
    let cursor = "";
    for (let page = 0; page < getMaxPages(); page++) {
        if (cursor) params.set("cursor", cursor);
        else params.delete("cursor");

        const url = `https://apis.roblox.com/virtual-events/v2/universes/${encodeURIComponent(universeId)}/experience-events?${params}`;
        const response = await fetchJson(url);
        const batch = Array.isArray(response.data) ? response.data : [];
        for (const event of batch) {
            if (event?.id && !seenIds.has(event.id)) {
                seenIds.add(event.id);
                events.push(event);
            }
        }

        const next = response.nextPageCursor;
        if (!next || next === cursor || batch.length === 0) break;
        cursor = next;
    }
    return events;
}

// create.roblox.com/store/asset/{mediaId} is client-rendered and exposes no
// static image URL. The same media ID works with the cookie-free thumbnails
// API, which returns a direct rbxcdn image URL for that asset.
async function getEventImageUrl(mediaId) {
    if (!mediaId) return null;
    try {
        const params = new URLSearchParams({
            assetIds: String(mediaId),
            returnPolicy: "PlaceHolder",
            size: "420x420",
            format: "Png",
            isCircular: "false"
        });
        const response = await fetchJson(`https://thumbnails.roblox.com/v1/assets?${params}`);
        const items = Array.isArray(response.data) ? response.data : [];
        const image = items.find(item => item.state === "Completed") || items[0];
        return image?.imageUrl || null;
    } catch (error) {
        console.warn(`Could not fetch event thumbnail ${mediaId}:`, error.message);
        return null;
    }
}

// rbxcdn answers HEAD requests with 404, so an external thumbnail URL can be
// rejected by Discord's image proxy. Downloading the PNG and attaching it
// guarantees the thumbnail renders; fall back to the raw URL if that fails.
async function downloadImage(url, label) {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${response.status} ${response.statusText} (${url})`);
        const contentType = response.headers?.get?.("content-type") || "";
        const name = contentType.includes("jpeg") || contentType.includes("jpg")
            ? "event-thumbnail.jpg"
            : "event-thumbnail.png";
        return { url, name, buffer: Buffer.from(await response.arrayBuffer()) };
    } catch (error) {
        console.warn(`Could not download ${label}:`, error.message);
        return { url, buffer: null };
    }
}

async function getEventImage(mediaId) {
    const url = await getEventImageUrl(mediaId);
    if (!url) return null;
    return downloadImage(url, `event thumbnail ${mediaId}`);
}

// Events without a custom thumbnail (`thumbnails: null`) still get an image:
// use the experience icon for the event's universe as a fallback.
async function getUniverseIconImage(universeId) {
    try {
        const params = new URLSearchParams({
            universeIds: String(universeId),
            size: "512x512",
            format: "Png",
            isCircular: "false"
        });
        const response = await fetchJson(`https://thumbnails.roblox.com/v1/games/icons?${params}`);
        const items = Array.isArray(response.data) ? response.data : [];
        const item = items.find(entry => entry.state === "Completed") || items[0];
        if (!item?.imageUrl) return null;
        return downloadImage(item.imageUrl, `icon for universe ${universeId}`);
    } catch (error) {
        console.warn(`Could not fetch icon for universe ${universeId}:`, error.message);
        return null;
    }
}

function toUnixSeconds(value) {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

function getEventCategory(event) {
    const categories = Array.isArray(event.eventCategories) ? event.eventCategories : [];
    const ranked = [...categories].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    return ranked[0]?.category || event.eventCategories?.category || "event";
}

function getEventTime(event) {
    return {
        startUtc: event.eventTime?.startUtc || event.startTime || null,
        endUtc: event.eventTime?.endUtc || event.endTime || null
    };
}

function escapeMarkdown(value) {
    return String(value ?? "").replace(/([\\*_\[\]`~>])/g, "\\$1");
}

function truncate(value, max) {
    const text = String(value ?? "");
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Discord markdown needs a `>` on every line of a blockquote, so a description
// like "this\nand this" renders as two quoted lines instead of one.
function quoteLines(value) {
    return String(value ?? "")
        .split(/\r?\n/)
        .map(line => `> ${line}`)
        .join("\n");
}

function shouldAnnounce(event, endUtc) {
    const endMs = new Date(endUtc).getTime();
    if (!Number.isFinite(endMs)) return true;
    return endMs + getPastEventGraceDays() * 24 * 60 * 60 * 1000 >= Date.now();
}

// An event is "started" once its start time has passed but it has not ended.
function isEventLive(startUtc, endUtc, now) {
    const start = new Date(startUtc).getTime();
    const end = new Date(endUtc).getTime();
    return Number.isFinite(start) && start <= now && (!Number.isFinite(end) || end > now);
}

async function canCreateScheduledEvents(guild) {
    if (!guild) return false;
    let member = guild.members.me;
    if (!member) {
        try {
            member = await guild.members.fetchMe();
        } catch {
            return false;
        }
    }
    const permissions = member?.permissions;
    return Boolean(permissions?.has?.(
        PermissionFlagsBits.CreateEvents | PermissionFlagsBits.ManageEvents
    ));
}

function getScheduledEventOptions(event) {
    const { startUtc, endUtc } = getEventTime(event);
    const start = new Date(startUtc);
    // External events require an end time; fall back to a two-hour event.
    const fallbackEnd = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const requestedEnd = endUtc ? new Date(endUtc) : fallbackEnd;
    const end = Number.isFinite(requestedEnd.getTime()) && requestedEnd > start
        ? requestedEnd
        : fallbackEnd;

    return {
        name: truncate(event.title || event.displayTitle || "Roblox event", 100),
        scheduledStartTime: start,
        scheduledEndTime: end,
        privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
        entityType: GuildScheduledEventEntityType.External,
        entityMetadata: {
            location: truncate(`https://www.roblox.com/events/${event.id}`, 100)
        },
        description: truncate(
            event.description || event.displayDescription || event.subtitle || "",
            1000
        ),
        reason: `Roblox event ${event.id}`
    };
}

// Only upcoming or still-running Roblox events can have a Discord scheduled
// event; Discord rejects a start time that is already in the past.
function needsScheduledEvent(event, now) {
    const { startUtc, endUtc } = getEventTime(event);
    const start = new Date(startUtc).getTime();
    const end = new Date(endUtc).getTime();
    const grace = getPastEventGraceDays() * 24 * 60 * 60 * 1000;
    return (Number.isFinite(start) && start > now - grace) ||
        (Number.isFinite(end) && end > now);
}

function scheduledEventNeedsUpdate(discordEvent, options) {
    return discordEvent.name !== options.name ||
        (discordEvent.description || "") !== options.description ||
        discordEvent.scheduledStartTimestamp !== options.scheduledStartTime.getTime() ||
        discordEvent.scheduledEndTimestamp !== options.scheduledEndTime.getTime() ||
        (discordEvent.entityMetadata?.location || "") !== options.entityMetadata.location;
}

// Runs on every poll, including the first one. A Discord event is matched by
// its persisted ID first and by its Roblox event link second, so a lost state
// file or a reschedule can never produce a duplicate. Only mismatched details
// are edited; unchanged events are left alone.
async function reconcileDiscordEvents(guild, events, record) {
    const mapping = record.discordEvents || (record.discordEvents = {});
    let existing;
    try {
        existing = await guild.scheduledEvents.fetch();
    } catch (error) {
        console.warn("Could not list Discord scheduled events:", error.message);
        return;
    }

    const byId = new Map();
    const byLocation = new Map();
    for (const discordEvent of existing.values()) {
        byId.set(discordEvent.id, discordEvent);
        const location = discordEvent.entityMetadata?.location;
        if (location) byLocation.set(location, discordEvent);
    }

    const now = Date.now();
    for (const event of events) {
        if (!needsScheduledEvent(event, now)) continue;

        const options = getScheduledEventOptions(event);
        const location = options.entityMetadata.location;
        const mapped = byId.get(mapping[event.id]);
        const discordEvent = mapped || byLocation.get(location);

        if (!discordEvent) {
            // Cannot recreate an event whose start time has already passed.
            if (options.scheduledStartTime.getTime() <= now) continue;
            try {
                const created = await guild.scheduledEvents.create(options);
                mapping[event.id] = created.id;
                byId.set(created.id, created);
                byLocation.set(location, created);
                console.log(`Created Discord scheduled event ${created.id} for Roblox event ${event.id}`);
            } catch (error) {
                console.warn(`Could not create Discord scheduled event for Roblox event ${event.id}:`, error.message);
            }
            continue;
        }

        // Adopt an existing event when the state file lost its mapping.
        if (mapping[event.id] !== discordEvent.id) mapping[event.id] = discordEvent.id;
        // Discord won't let us edit events that already started or ended.
        if (typeof discordEvent.isScheduled === "function" && !discordEvent.isScheduled()) continue;
        if (!scheduledEventNeedsUpdate(discordEvent, options)) continue;
        try {
            await guild.scheduledEvents.edit(discordEvent.id, options);
            byId.set(discordEvent.id, {
                ...discordEvent,
                name: options.name,
                description: options.description,
                scheduledStartTimestamp: options.scheduledStartTime.getTime(),
                scheduledEndTimestamp: options.scheduledEndTime.getTime(),
                entityMetadata: { ...discordEvent.entityMetadata, location }
            });
            console.log(`Updated Discord scheduled event ${discordEvent.id} for Roblox event ${event.id}`);
        } catch (error) {
            console.warn(`Could not update Discord scheduled event ${discordEvent.id} for Roblox event ${event.id}:`, error.message);
        }
    }
}

function buildEventComponents(event, status, imageUrl, pingRoleId) {
    const { startUtc, endUtc } = getEventTime(event);
    const title = event.title || event.displayTitle || "Untitled event";
    const subtitle = event.subtitle || event.displaySubtitle || "";
    const description = event.description || event.displayDescription || "";
    const start = toUnixSeconds(startUtc);
    const end = toUnixSeconds(endUtc);

    // Role ping + status stays on its own line above the container, with the
    // status text immediately to the right of the mention.
    const pingMention = pingRoleId ? `<@&${pingRoleId}> ` : "";
    const statusLine = `-# ${pingMention}**${status}** · ${getEventCategory(event)}`;
    const lines = [
        `## [${escapeMarkdown(title)}](https://www.roblox.com/events/${event.id})`,
        subtitle ? `-# ${truncate(subtitle, 500)}` : "",
        `Starts ${start ? `<t:${start}:R>` : "TBA"} · Ends ${end ? `<t:${end}:R>` : "TBA"}`,
        description ? quoteLines(truncate(description, 2500)) : ""
    ].filter(Boolean);

    // Components v2 allows 4,000 characters of text across the whole message.
    const content = truncate(lines.join("\n"), Math.max(1, 3950 - statusLine.length));

    const components = [new TextDisplayBuilder().setContent(statusLine)];
    if (imageUrl) {
        components.push(new ContainerBuilder()
            .addSectionComponents((section) => section
                .addTextDisplayComponents((textDisplay) => textDisplay.setContent(content))
                .setThumbnailAccessory((thumbnail) => thumbnail
                    .setURL(imageUrl)
                    .setDescription(`${title} event thumbnail`)
                )
            )
        );
    } else {
        components.push(new ContainerBuilder()
            .addTextDisplayComponents((textDisplay) => textDisplay.setContent(content))
        );
    }

    return components;
}

async function checkEventTracker(client, game) {
    const { universeId, channelId, ping = true } = game;
    if (activeChecks.has(universeId)) return;
    activeChecks.add(universeId);

    try {
        const events = await fetchEvents(universeId);
        const record = state[universeId] || {};
        const previousEvents = record.events && typeof record.events === "object" ? record.events : {};
        const seedBaseline = record.seeded !== true;

        let channel = channelCache.get(channelId);
        if (!channel) {
            channel = await client.channels.fetch(channelId);
            channelCache.set(channelId, channel);
        }

        // Creating Discord scheduled events is opt-in and only attempted when
        // the bot actually has permission in the announcement's guild.
        const createDiscordEvents = EVENT_TRACKER?.createDiscordEvents === true;
        const guild = channel?.guild || null;
        const canSyncEvents = createDiscordEvents && await canCreateScheduledEvents(guild);
        if (createDiscordEvents && !canSyncEvents && !scheduledEventsWarningShown) {
            console.warn(
                `Event tracker cannot create Discord scheduled events in guild ${guild?.id || "unknown"}: ` +
                "missing Create Events permission (or no guild)."
            );
            scheduledEventsWarningShown = true;
        }

        const snapshot = {};
        const announcements = [];
        const now = Date.now();
        for (const event of events) {
            const { startUtc, endUtc } = getEventTime(event);
            const mediaId = Array.isArray(event.thumbnails)
                ? (event.thumbnails.find(media => media.rank === 0) || event.thumbnails[0])?.mediaId
                : event.thumbnails?.mediaId;
            const isLive = isEventLive(startUtc, endUtc, now);

            snapshot[event.id] = {
                startUtc,
                endUtc,
                title: event.title || event.displayTitle || "",
                subtitle: event.subtitle || event.displaySubtitle || "",
                description: event.description || event.displayDescription || "",
                category: getEventCategory(event),
                mediaId: mediaId || null,
                startedAnnounced: isLive
            };

            // First look at a universe (or a fresh state file) is a baseline:
            // historical events are recorded silently, not announced.
            if (seedBaseline) continue;

            const previous = previousEvents[event.id];
            const justStarted = Boolean(previous) && !previous.startedAnnounced && isLive;
            const datesChanged = Boolean(previous) &&
                (previous.startUtc !== startUtc || previous.endUtc !== endUtc);
            const status = !previous
                ? "New event"
                : justStarted
                    ? "Event started"
                    : datesChanged
                        ? "Event updated"
                        : null;
            if (!status || !shouldAnnounce(event, endUtc)) continue;

            announcements.push({ event, status, mediaId });
        }

        record.events = snapshot;
        record.seeded = true;
        state[universeId] = record;

        // Reconcile on every poll (including launch/baseline), so an event that
        // was announced before but has no Discord event gets one on startup.
        if (canSyncEvents) await reconcileDiscordEvents(guild, events, record);
        // Persist before sending: if a send fails, the next poll must not ping
        // the role a second time for the same event or duplicate its calendar entry.
        saveState();

        const roleId = ping ? getRoleId() : null;
        for (const { event, status, mediaId } of announcements) {
            let image = mediaId ? await getEventImage(mediaId) : null;
            // Many events have no custom thumbnail: fall back to the game icon.
            if (!image?.buffer) {
                const icon = await getUniverseIconImage(universeId);
                if (icon?.buffer) image = icon;
            }
            const files = image?.buffer
                ? [new AttachmentBuilder(image.buffer, { name: image.name })]
                : [];
            const thumbnailUrl = image?.buffer
                ? `attachment://${image.name}`
                : image?.url || null;
            await channel.send({
                components: buildEventComponents(event, status, thumbnailUrl, roleId),
                files,
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: roleId
                    ? { parse: [], roles: [roleId] }
                    : { parse: [] }
            });
        }

        console.log(`Events for ${universeId}: ${events.length} checked, ${announcements.length} announced`);
    } catch (error) {
        console.error(`Error checking events for Universe ID ${universeId}:`, error.message);
    } finally {
        activeChecks.delete(universeId);
    }
}

function startEventTracker(client) {
    if (COMMANDS.tracker === false || EVENT_TRACKER?.enabled === false) return;
    if (!isConfigured()) {
        console.warn("Event tracker is enabled, but EVENT_TRACKER/TRACKER has no event universes configured; event checks are disabled.");
        return;
    }

    client.once("ready", () => {
        loadState();
        const games = getGames();
        games.forEach(game => checkEventTracker(client, game));
        setInterval(() => games.forEach(game => checkEventTracker(client, game)), getIntervalMs());
    });
}

module.exports = { startEventTracker };
