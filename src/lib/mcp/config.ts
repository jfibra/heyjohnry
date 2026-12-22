/**
 * Settings for the Studio MCP connector (/api/mcp) and its OAuth server.
 * Plain TypeScript with no imports, so unit tests can load it directly.
 */

/** Path of the MCP endpoint; the OAuth resource is this on the site's origin. */
export const MCP_PATH = "/api/mcp";

/** The one scope: read the blog and create or edit the agent's own drafts. */
export const MCP_SCOPE = "blog:write";

export const AUTH_CODE_TTL_SECONDS = 5 * 60;
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * Redirect URIs a client may register besides loopback ones. Anthropic's
 * custom-connector docs give https://claude.ai/api/mcp/auth_callback for the
 * hosted Claude apps (web, Desktop, mobile, Cowork). The claude.com one is
 * not documented as of 22 December 2026; it is allowed because it is
 * Anthropic's own domain and Claude is moving its pages there.
 */
export const CLAUDE_REDIRECT_URIS: readonly string[] = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

/**
 * Browser origins allowed to call /api/mcp. Claude's connector calls come
 * from Anthropic's servers and the docs don't say whether they send an
 * Origin header, so requests without one are always allowed (the bearer
 * token is the real check). Loopback origins are allowed for MCP Inspector.
 */
export const ALLOWED_ORIGIN_HOSTS: readonly string[] = ["claude.ai", "claude.com", "anthropic.com"];

/** Scheduled posts must be at least this far ahead, so there is time to review them. */
export const SCHEDULE_MIN_LEAD_MS = 60 * 60 * 1000;
export const SCHEDULE_MAX_LEAD_MS = 90 * 24 * 60 * 60 * 1000;

/** Posts one administrator's agents may create in any 24 hours. */
export const DAILY_CREATE_LIMIT = 5;
export const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Cover images: the types the brief allows, and Studio's own size limit. */
export const COVER_MAX_BYTES = 5 * 1024 * 1024;
/** base64 travels inside the JSON-RPC body, which Vercel caps at 4.5 MB. */
export const COVER_MAX_BASE64_BYTES = 3 * 1024 * 1024;
export const COVER_UPLOADS_PER_DAY = 20;

export const LIST_PAGE_SIZE_MAX = 50;
