import matter from "gray-matter";
import { slugify } from "@/lib/chunk";
import type { DocumentTeam } from "@/lib/types";

export const DOCUMENT_TAGS = [
  { id: "hr", label: "HR" },
  { id: "finance", label: "Finance" },
  { id: "all", label: "Everyone" },
] as const;

export type DocumentTag = (typeof DOCUMENT_TAGS)[number]["id"];

const TAGS = new Set<DocumentTag>(DOCUMENT_TAGS.map((tag) => tag.id));

export function isDocumentTag(value: unknown): value is DocumentTag {
  return typeof value === "string" && TAGS.has(value as DocumentTag);
}

export type PreparedUpload = {
  markdown: string;
  filename: string;
  title: string;
  docId: string;
  team: DocumentTeam;
  version: number;
};

export function prepareUpload(input: { filename: string; text: string; team: string; now?: Date }): PreparedUpload {
  if (!isDocumentTag(input.team)) {
    throw new Error("Choose a tag: HR, Finance, or Everyone.");
  }
  const raw = input.text.replace(/^\uFEFF/, "").trim();
  if (!raw) throw new Error("The file is empty.");
  if (raw.includes("\u0000")) throw new Error("Upload a Markdown or plain-text file.");

  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;
  const title = stringField(data.title) || titleFromFilename(input.filename);
  const docId = stringField(data.doc_id) || `upload-${input.team}-${fileSlug(input.filename)}`;
  const version = Number(data.version);
  const safeVersion = Number.isFinite(version) && version > 0 ? version : 1;
  const date = stringField(data.date) || (input.now ?? new Date()).toISOString().slice(0, 10);
  let body = parsed.content.trim();
  if (!/^##\s+/m.test(body)) {
    body = `## ${title}\n\n${body}`;
  }

  const markdown = [
    "---",
    `title: ${JSON.stringify(title)}`,
    `doc_id: ${JSON.stringify(docId)}`,
    `team: ${input.team}`,
    `date: ${JSON.stringify(date.slice(0, 10))}`,
    `version: ${safeVersion}`,
    "---",
    "",
    body,
    "",
  ].join("\n");

  return {
    markdown,
    filename: `${fileSlug(input.filename)}.md`,
    title,
    docId,
    team: input.team,
    version: safeVersion,
  };
}

function stringField(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return "";
}

function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return base || "Uploaded document";
}

function fileSlug(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  return slugify(base) || "document";
}
