import { readSearchInput } from "@/lib/auth";
import { publicError, requireTeam } from "@/lib/http";
import { recordAudit } from "@/lib/audit-log";
import { runSearch } from "@/lib/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { query } = readSearchInput(body);
  const gate = await requireTeam(request, "search_knowledge", query);
  if (gate instanceof Response) return gate;
  try {
    return Response.json(await runSearch(gate.team, query));
  } catch (error) {
    await recordAudit({ team: gate.team, tool: "search_knowledge", query, outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}
