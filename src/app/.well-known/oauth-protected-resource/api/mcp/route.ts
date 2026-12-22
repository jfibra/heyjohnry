import { preflight, protectedResourceMetadataResponse } from "@/lib/mcp/oauth/handlers";
import { mcpOrigin } from "@/lib/mcp/http-deps";

/** OAuth protected resource metadata (RFC 9728) for /api/mcp. */
export function GET(request: Request) {
  return protectedResourceMetadataResponse(mcpOrigin(request.url));
}

export function OPTIONS() {
  return preflight();
}
