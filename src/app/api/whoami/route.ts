import { requireTeam } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requireTeam(request, "list_sources", "", { auditUnauthorized: false });
  if (gate instanceof Response) return gate;
  return Response.json({ team: gate.team });
}
