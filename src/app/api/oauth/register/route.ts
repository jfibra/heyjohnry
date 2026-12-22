import { handleRegister, preflight } from "@/lib/mcp/oauth/handlers";
import { oauthHandlerDeps } from "@/lib/mcp/http-deps";

/** OAuth dynamic client registration (RFC 7591) for the Studio MCP connector. */
export async function POST(request: Request) {
  return handleRegister(request, oauthHandlerDeps(request.url));
}

export function OPTIONS() {
  return preflight();
}
