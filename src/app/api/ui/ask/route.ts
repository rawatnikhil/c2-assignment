import { askQuestion } from "@/lib/ask";
import { recordAudit } from "@/lib/audit-log";
import { publicError, readRole, redactProviderFailure, requireAssignmentRole } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { question?: unknown; role?: unknown; team?: unknown };
  const question = typeof body.question === "string" ? body.question : "";
  const gate = await requireAssignmentRole(readRole(body));
  if (gate instanceof Response) return gate;
  if (!question.trim()) {
    return Response.json({ error: "bad_request", message: "Question is required." }, { status: 400 });
  }
  try {
    return Response.json(await askQuestion(gate.team, question));
  } catch (error) {
    console.error(`ask failed: ${redactProviderFailure(error)}`);
    await recordAudit({ team: gate.team, tool: "ask", query: question, outcome: "error" });
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
}
