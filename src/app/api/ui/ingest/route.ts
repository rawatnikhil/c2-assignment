import path from "path";
import { indexUpload } from "@/lib/bootstrap";
import { publicError } from "@/lib/http";
import { prepareUpload } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 1_000_000;

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "bad_request", message: "Upload a file and choose a tag." }, { status: 400 });
  const team = String(form.get("team") || "");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "bad_request", message: "Choose a Markdown or text file." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "bad_request", message: "Files must be 1 MB or smaller." }, { status: 400 });
  }
  const extension = path.extname(file.name).toLowerCase();
  if (extension && ![".md", ".markdown", ".txt"].includes(extension)) {
    return Response.json({ error: "bad_request", message: "Upload a .md or .txt file." }, { status: 400 });
  }

  let prepared;
  try {
    prepared = prepareUpload({ filename: file.name || "document.md", text: await file.text(), team });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The file could not be prepared.";
    return Response.json({ error: "bad_request", message }, { status: 400 });
  }

  try {
    await indexUpload(prepared);
  } catch (error) {
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }

  return Response.json({
    title: prepared.title,
    doc_id: prepared.docId,
    team: prepared.team,
    version: prepared.version,
    filename: prepared.filename,
  });
}
