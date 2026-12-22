import { reportError } from "@/lib/monitoring/errors";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { handleMcpRequest } from "@/lib/mcp/http";
import { createBlogMcpServer } from "@/lib/mcp/server";
import { createAuditLogger } from "@/lib/mcp/audit";
import { createSupabaseBlogStore } from "@/lib/mcp/blog/supabase-store";
import { createSupabaseOAuthStore } from "@/lib/mcp/oauth/supabase-store";
import { mcpOrigin } from "@/lib/mcp/http-deps";

/**
 * HeyJohnry Studio blog MCP server (Streamable HTTP, OAuth 2.1). Add
 * https://heyjohnry.com/api/mcp to Claude as a custom connector; see
 * docs/studio/README.md, "Claude connector (MCP)".
 */
export const maxDuration = 60;

function handle(request: Request): Promise<Response> {
  const origin = mcpOrigin(request.url);
  const onError = (err: unknown) => reportError(err, { route: "/api/mcp", source: "server" });
  const audit = createAuditLogger();
  return handleMcpRequest(request, {
    origin,
    oauth: { store: createSupabaseOAuthStore() },
    audit,
    onError,
    onRejectedOrigin: (value) => console.warn("MCP request refused for Origin:", value.slice(0, 200)),
    createServer: (ctx, tracker) =>
      createBlogMcpServer(
        ctx,
        {
          blog: { store: createSupabaseBlogStore(origin), siteOrigin: origin, storageOrigin: new URL(SUPABASE_URL).origin },
          audit,
          onError,
        },
        tracker
      ),
  });
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
export const OPTIONS = handle;
