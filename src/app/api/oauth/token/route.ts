import { handleToken, preflight } from "@/lib/mcp/oauth/handlers";
import { oauthHandlerDeps } from "@/lib/mcp/http-deps";

/** OAuth token endpoint: authorization_code (PKCE S256) and refresh_token grants. */
export async function POST(request: Request) {
  return handleToken(request, oauthHandlerDeps(request.url));
}

export function OPTIONS() {
  return preflight();
}
