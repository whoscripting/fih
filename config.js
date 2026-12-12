// --- WIKI CONFIGURATION ---
const BOT_NAME = "fih"; 

const WIKIS = {
    "en": {
        name: "DOORS Wiki",
        baseUrl: "https://doorsgame.wiki",
        apiEndpoint: "https://doorsgame.wiki/w/api.php",
        articlePath: "https://doorsgame.wiki/",
        prefix: "en",
        emoji: "1557256172782878780",
        default: true
    },
    "zh": {
        name: "Chinese DOORS Wiki",
        baseUrl: "https://zh.doorsgame.wiki",
        apiEndpoint: "https://zh.doorsgame.wiki/w/api.php",
        articlePath: "https://zh.doorsgame.wiki/",
        prefix: "zh",
        emoji: "1581356572523896982"
    },
    "pt-br": {
        name: "Portuguese DOORS Wiki",
        baseUrl: "https://pt-br.doorsgame.wiki",
        apiEndpoint: "https://pt-br.doorsgame.wiki/w/api.php",
        articlePath: "https://pt-br.doorsgame.wiki/",
        prefix: "pt-br",
        emoji: "1581356569222717591"
    },
    "fr": {
        name: "French DOORS Wiki",
        baseUrl: "https://fr.doorsgame.wiki",
        apiEndpoint: "https://fr.doorsgame.wiki/w/api.php",
        articlePath: "https://fr.doorsgame.wiki/",
        prefix: "fr"
    },
    "pl": {
        name: "Polish DOORS Wiki",
        baseUrl: "https://pl.doorsgame.wiki",
        apiEndpoint: "https://pl.doorsgame.wiki/w/api.php",
        articlePath: "https://pl.doorsgame.wiki/",
        prefix: "pl"
    },
    "de": {
        name: "German DOORS Wiki",
        baseUrl: "https://de.doorsgame.wiki",
        apiEndpoint: "https://de.doorsgame.wiki/w/api.php",
        articlePath: "https://de.doorsgame.wiki/",
        prefix: "de"
    },
    "ru": {
        name: "Russian DOORS Wiki",
        baseUrl: "https://ru.doorsgame.wiki",
        apiEndpoint: "https://ru.doorsgame.wiki/w/api.php",
        articlePath: "https://ru.doorsgame.wiki/",
        prefix: "ru"
    }
};

// Map a channel or category ID to a wiki.
const WIKI_MAP = {
    "1018420502286581815": "en",
    "1581110918295720158": "zh",
    "1581111152950124615": "pt-br",
    "1581111306998784040": "fr",
    "1581111429992423604": "pl",
    "1581111522585874562": "de",
    "1581347560524619937": "ru"
};

// Enable or disable slash commands. Disabled commands are not registered with Discord.
const COMMANDS = {
    speedrun: false,
    contribs: true,
    wiki: true,
    parse: true,
    user: true,
    random: true,
    tracker: true,
    upload: true,
};

const UPLOAD = {
    guildId: "1018420500839530536",
    pendingTtlMs: 15 * 60 * 1000,
    maxFileBytes: 100 * 1024 * 1024,
    maxTotalBytes: 200 * 1024 * 1024,
    sessionTtlMs: 10 * 60 * 1000,
};

// The tracker is enabled by COMMANDS.tracker. These values are kept here so
// the tracker shares fih's Discord client instead of running a second bot.
const TRACKER = {
    roleId: "1575211530667040839",
    distribution: {
        "1018420502286581812": [
            "2440500124", // DOORS
        ],
    },
    frequency: 1000000000,
    updateBatchWindowMs: 5 * 60 * 1000,
    updatePingAfterMs: 24 * 60 * 60 * 1000,
    intervalMs: 3 * 60 * 1000,
};

// Event tracker. It polls Roblox's public virtual-events endpoint and posts
// Discord Components V2 announcements. By default it reuses TRACKER's role and
// distribution; override either here to send events somewhere else.
const EVENT_TRACKER = {
    enabled: true,
    visibility: "public",
    lookaheadDays: 365,
    pastEventGraceDays: 7,
    createDiscordEvents: true,
    intervalMs: 5 * 60 * 1000,
    maxPages: 10,
    // 429/5xx retry attempts and delay between universes in one poll.
    fetchRetryAttempts: 3,
    requestStaggerMs: 750,
};

const INLINE_TEXT = true;

const EMOJIS = {
    contribs: "1557256374881095711"
};

const WEB_SERVER = true;

// Posts newly added candidates from Category:Candidates_for_deletion to this Discord channel.
// If this is a forum channel, notifications go into a dedicated "New pages for deletion" post instead.
const DELETION_CHANNEL_ID = "1021805956344066129";
const DELETION_CHECK_INTERVAL_MS = 30 * 60 * 1000;
// Optional role shown as a silent "-# <@&role>" subtext line below the heading in new candidate messages.
// Accepts "<@&role_id>" or a bare role ID; leave empty to disable.
const DELETION_ROLE_PING = "<@&1570491422321148044>";

// Posts newly created topics from all talk namespaces except User talk,
// Blog talk and User blog talk to this Discord channel using a webhook,
// so each message appears under the topic author's name and profile avatar.
const TALK_CHANNEL_ID = "1018420502286581817";
const TALK_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const STATUS_INTERVAL_MS = 5 * 60 * 1000;
const PAGE_CACHE_MS = 30 * 60 * 1000;
const NOT_FOUND_DELETE_MS = 5000;

// --- DISCORD STATUSES ---
const STATUS_OPTIONS = [
    { type: 4, text: "just send [[a page]] or {{:a page}}!" },
    { type: 4, text: "doorsgame.wiki" },
    { type: 0, text: "DOORS" },
    { type: 5, text: "DOORS" },
    { type: 4, text: "edit your message and my embed will too!" },
    { type: 4, text: "react with :wastebasket: on my messages & i'll delete!" },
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
