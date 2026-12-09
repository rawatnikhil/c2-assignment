import { publicError, requireTeam } from "@/lib/http";
import { recordAudit } from "@/lib/audit-log";
import { runListSources } from "@/lib/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requireTeam(request, "list_sources", "list_sources");
  if (gate instanceof Response) return gate;
  try {
    return Response.json(await runListSources(gate.team));
  } catch (error) {
    await recordAudit({ team: gate.team, tool: "list_sources", query: "list_sources", outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}
