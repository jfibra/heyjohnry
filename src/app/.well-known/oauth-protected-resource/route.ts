import { preflight, protectedResourceMetadataResponse } from "@/lib/mcp/oauth/handlers";
import { mcpOrigin } from "@/lib/mcp/http-deps";

/**
 * OAuth protected resource metadata (RFC 9728). The MCP endpoint's own
 * address is /.well-known/oauth-protected-resource/api/mcp; this root one is
 * the fallback clients try when the 401 doesn't name it.
 */
export function GET(request: Request) {
  return protectedResourceMetadataResponse(mcpOrigin(request.url));
}

export function OPTIONS() {
  return preflight();
}
