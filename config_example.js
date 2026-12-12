// Copy this file to config.js and replace the example values.
// --- WIKI CONFIGURATION ---
const BOT_NAME = "";

const WIKIS = {
    "example-wiki": {
        name: "Example Wiki",
        baseUrl: "https://example.com",
        apiEndpoint: "https://example.com/w/api.php",
        articlePath: "https://example.com/",
        prefix: "example",
        default: true
    }
};

// optional: map channel or category IDs to a wiki.
const WIKI_MAP = undefined;

// Enable or disable slash commands. Disabled commands are not registered with Discord.
const COMMANDS = {
    speedrun: true,
    contribs: true,
    wiki: true,
    parse: true,
    user: true,
    random: true,
    tracker: true,
    upload: true,
};

// The /upload command is registered only in this Discord server.
const UPLOAD = {
    guildId: "your_guild_id_here",
    // How long an upload preview waits for approval before its buffered files
    // are discarded.
    pendingTtlMs: 15 * 60 * 1000,
    // MediaWiki's default upload limit is 100 MB; keep the same ceiling here.
    maxFileBytes: 100 * 1024 * 1024,
    maxTotalBytes: 200 * 1024 * 1024,
    // Reuse a wiki login for a short while instead of logging in for every
    // file in a multi-file upload.
    sessionTtlMs: 10 * 60 * 1000,
};

// Set COMMANDS.tracker to false to disable all tracker checks and role pings.
const TRACKER = {
    roleId: "DISCORD_ROLE_ID",
    distribution: {
        // Each channel ID maps to one or more Roblox universe IDs. An entry can
        // also be { universeId: "ROBLOX_UNIVERSE_ID", ping: false } to mute pings.
        "DISCORD_CHANNEL_ID": ["ROBLOX_UNIVERSE_ID"],
        // "DISCORD_CHANNEL_ID_2": ["ROBLOX_UNIVERSE_ID_2", "ROBLOX_UNIVERSE_ID_3"],
    },
    frequency: 10000,
    // Updates within this window are compiled into one message without a role ping.
    updateBatchWindowMs: 5 * 60 * 1000,
    // A single update only pings the role when the previous update was at least this old.
    updatePingAfterMs: 24 * 60 * 60 * 1000,
    intervalMs: 3 * 60 * 1000,
};

// Event tracker (public, cookie-free virtual-events endpoint). Reuses TRACKER's
// role and distribution unless overridden below.
const EVENT_TRACKER = {
    enabled: true,
    // roleId: "DISCORD_ROLE_ID", // defaults to TRACKER.roleId
    // distribution: { "DISCORD_CHANNEL_ID": ["ROBLOX_UNIVERSE_ID"] }, // defaults to TRACKER.distribution
    visibility: "public",
    // endsBefore: "2030-11-30", // defaults to today + lookaheadDays
    lookaheadDays: 365,
    pastEventGraceDays: 7,
    // Create External Discord scheduled events (needs "Create Events" permission).
    createDiscordEvents: false,
    intervalMs: 5 * 60 * 1000,
    maxPages: 10,
    fetchRetryAttempts: 3,
    requestStaggerMs: 750,
};

// Enable or disable inline wiki syntax such as [[Page]] and {{Template}}.
const INLINE_TEXT = true;

const EMOJIS = {
    speedrun: "",
    contribs: ""
};
const WEB_SERVER = true;

// Channel ID to post newly added candidates from Category:Candidates_for_deletion to.
// Accepts a text channel, or a forum channel (notifications go into a dedicated "New pages for deletion" post).
const DELETION_CHANNEL_ID = "your_channel_id_here";
const DELETION_CHECK_INTERVAL_MS = 5 * 60 * 1000;
// Optional role shown as a silent "-# <@&role>" subtext line below the heading in new candidate messages.
// Accepts "<@&role_id>" or a bare role ID; leave empty to disable.
const DELETION_ROLE_PING = "";

// Channel to post newly created topics from all talk namespaces except User
// talk, Blog talk and User blog talk to (uses a webhook so
// messages appear under the topic author's name and profile avatar).
// Set to an empty value to disable the watcher.
const TALK_CHANNEL_ID = "your_channel_id_here";
const TALK_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const STATUS_INTERVAL_MS = 5 * 60 * 1000;
const PAGE_CACHE_MS = 30 * 60 * 1000;
const NOT_FOUND_DELETE_MS = 5000;

// --- DISCORD STATUSES ---
const STATUS_OPTIONS = [
    { type: 4, text: "your wiki" },
];

module.exports = {
    BOT_NAME,
    WIKIS,
    WIKI_MAP: typeof WIKI_MAP !== "undefined" ? WIKI_MAP : undefined,
    COMMANDS,
    UPLOAD,
    TRACKER,
    EVENT_TRACKER,
    INLINE_TEXT,
    EMOJIS,
    WEB_SERVER,
    DELETION_CHANNEL_ID,
    DELETION_CHECK_INTERVAL_MS,
    DELETION_ROLE_PING,
    TALK_CHANNEL_ID,
    TALK_CHECK_INTERVAL_MS,
    STATUS_INTERVAL_MS,
    PAGE_CACHE_MS,
    NOT_FOUND_DELETE_MS,
    STATUS_OPTIONS
};
