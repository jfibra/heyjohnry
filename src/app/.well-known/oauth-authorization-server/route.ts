import { authorizationServerMetadataResponse, preflight } from "@/lib/mcp/oauth/handlers";
import { mcpOrigin } from "@/lib/mcp/http-deps";

/** OAuth authorization server metadata (RFC 8414) for the Studio MCP connector. */
export function GET(request: Request) {
  return authorizationServerMetadataResponse(mcpOrigin(request.url));
}

export function OPTIONS() {
  return preflight();
}
