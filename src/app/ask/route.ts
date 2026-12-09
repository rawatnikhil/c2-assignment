import { askQuestion } from "@/lib/ask";
import { requireTeam, publicError } from "@/lib/http";
import { recordAudit } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { question?: unknown };
  const question = typeof body.question === "string" ? body.question : "";
  const gate = await requireTeam(request, "ask", question);
  if (gate instanceof Response) return gate;
  if (!question.trim()) {
    return Response.json({ error: "bad_request", message: "Question is required." }, { status: 400 });
  }
  try {
    const result = await askQuestion(gate.team, question);
    return Response.json(result);
  } catch (error) {
    await recordAudit({ team: gate.team, tool: "ask", query: question, outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}
