import { ensureReady } from "@/lib/bootstrap";
import { publicError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureReady();
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ ok: false, message: publicError(error) }, { status: 503 });
  }
}
