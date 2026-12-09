import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { recordAudit } from "@/lib/audit-log";
import { publicError, requireTeam } from "@/lib/http";
import { createMcpServer } from "@/mcp/server";
import type { AuditTool } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOLS = new Set<AuditTool>(["search_knowledge", "get_document_section", "list_sources"]);

function toolFromRpc(body: unknown): AuditTool {
  if (!body || typeof body !== "object") return "search_knowledge";
  const record = body as { method?: string; params?: { name?: string; arguments?: Record<string, unknown> } };
  const name = record.method === "tools/call" ? record.params?.name : undefined;
  if (name && TOOLS.has(name as AuditTool)) return name as AuditTool;
  return "search_knowledge";
}

function queryFromRpc(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const args = (body as { params?: { arguments?: Record<string, unknown> } }).params?.arguments;
  if (!args) return "";
  if (typeof args.query === "string") return args.query;
  if (typeof args.doc_id === "string") return `${args.doc_id}/${typeof args.section_id === "string" ? args.section_id : ""}`;
  return "";
}

async function handle(request: Request): Promise<Response> {
  let parsed: unknown;
  let invalid = false;
  if (request.method === "POST") {
    const text = await request.text();
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        invalid = true;
      }
    }
  }
  const tool = toolFromRpc(parsed);
  const gate = await requireTeam(request, tool, queryFromRpc(parsed));
  if (gate instanceof Response) return gate;
  if (invalid) return Response.json({ error: "bad_request", message: "Invalid JSON." }, { status: 400 });

  try {
    const server = createMcpServer(gate.team);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    const forwarded = new Request(request.url, { method: request.method, headers: request.headers });
    return transport.handleRequest(forwarded, parsed === undefined ? undefined : { parsedBody: parsed });
  } catch (error) {
    await recordAudit({ team: gate.team, tool, query: queryFromRpc(parsed), outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}

export { handle as GET, handle as POST, handle as DELETE };
