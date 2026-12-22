import { handleRevoke, preflight } from "@/lib/mcp/oauth/handlers";
import { oauthHandlerDeps } from "@/lib/mcp/http-deps";

/** OAuth token revocation (RFC 7009). */
export async function POST(request: Request) {
  return handleRevoke(request, oauthHandlerDeps(request.url));
}

export function OPTIONS() {
  return preflight();
}
