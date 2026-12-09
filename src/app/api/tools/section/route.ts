import { readSectionInput } from "@/lib/auth";
import { NOT_FOUND_BODY } from "@/lib/constants";
import { publicError, requireTeam } from "@/lib/http";
import { recordAudit } from "@/lib/audit-log";
import { runSection } from "@/lib/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { docId, sectionId } = readSectionInput(body);
  const query = `${docId}/${sectionId}`;
  const gate = await requireTeam(request, "get_document_section", query);
  if (gate instanceof Response) return gate;
  try {
    const section = await runSection(gate.team, docId, sectionId);
    if (!section) return Response.json(NOT_FOUND_BODY, { status: 404 });
    return Response.json(section);
  } catch (error) {
    await recordAudit({ team: gate.team, tool: "get_document_section", query, outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}
