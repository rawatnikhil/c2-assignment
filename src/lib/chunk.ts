import matter from "gray-matter";
import { markLatestVersion } from "@/lib/acl";
import type { DocumentTeam, DraftChunk, Granularity } from "@/lib/types";

export type RawDocument = {
  title: string;
  doc_id: string;
  team: DocumentTeam;
  date: string;
  version: number;
  body: string;
  filename: string;
};

const TEAMS = new Set<DocumentTeam>(["hr", "finance", "all"]);

function asDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value ?? "").slice(0, 10);
}

export function parseDocument(filename: string, raw: string): RawDocument {
  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;
  const team = String(data.team ?? "");
  if (!TEAMS.has(team as DocumentTeam)) {
    throw new Error(`${filename} has an invalid team`);
  }
  const version = Number(data.version);
  if (!data.title || !data.doc_id || !data.date || !Number.isFinite(version)) {
    throw new Error(`${filename} is missing title, doc_id, date, or version`);
  }
  return {
    title: String(data.title),
    doc_id: String(data.doc_id),
    team: team as DocumentTeam,
    date: asDate(data.date),
    version,
    body: parsed.content.trim(),
    filename,
  };
}

type Heading = { level: number; title: string; body: string };

export function splitHeadings(body: string): Heading[] {
  const headings: { level: number; title: string; lines: string[] }[] = [];
  let current: { level: number; title: string; lines: string[] } | null = null;
  for (const line of body.split(/\r?\n/)) {
    const match = /^(#{2,3})\s+(.*)$/.exec(line);
    if (match) {
      if (current) headings.push(current);
      current = { level: match[1].length, title: match[2].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) headings.push(current);
  return headings.map((heading) => ({
    level: heading.level,
    title: heading.title,
    body: heading.lines.join("\n").trim(),
  }));
}

export function slugify(heading: string): string {
  const numbered = /^(\d+)\.(\d+)\b/.exec(heading);
  if (numbered) return `${numbered[1]}-${numbered[2]}`;
  return heading
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function renderText(docTitle: string, chapter: string | undefined, section: string | undefined, body: string): string {
  const focus = section || chapter || docTitle;
  const lines = [docTitle, chapter, section, focus, focus, "", body].filter((line) => line !== undefined);
  return lines.join("\n").trim();
}

function makeChunk(
  doc: RawDocument,
  fields: {
    section_id: string;
    section: string;
    chapter?: string;
    granularity: Granularity;
    text: string;
  },
): Omit<DraftChunk, "searchable"> {
  return {
    chunk_id: `${doc.doc_id}:${doc.version}:${fields.granularity}:${fields.section_id}`,
    doc_id: doc.doc_id,
    title: doc.title,
    team: doc.team,
    date: doc.date,
    version: doc.version,
    section_id: fields.section_id,
    section: fields.section,
    chapter: fields.chapter,
    granularity: fields.granularity,
    text: fields.text,
  };
}

export function buildChunks(doc: RawDocument): Omit<DraftChunk, "searchable">[] {
  const headings = splitHeadings(doc.body);
  const chunks: Omit<DraftChunk, "searchable">[] = [];
  let index = 0;
  while (index < headings.length) {
    const heading = headings[index];
    if (heading.level === 3) {
      chunks.push(
        makeChunk(doc, {
          section_id: slugify(heading.title),
          section: heading.title,
          granularity: "subsection",
          text: renderText(doc.title, undefined, heading.title, heading.body),
        }),
      );
      index += 1;
      continue;
    }
    const children: Heading[] = [];
    let next = index + 1;
    while (next < headings.length && headings[next].level === 3) {
      children.push(headings[next]);
      next += 1;
    }
    if (children.length === 0) {
      chunks.push(
        makeChunk(doc, {
          section_id: slugify(heading.title),
          section: heading.title,
          granularity: "section",
          text: renderText(doc.title, undefined, heading.title, heading.body),
        }),
      );
    } else {
      const chapterBody = [heading.body, ...children.map((child) => `### ${child.title}\n${child.body}`)]
        .filter(Boolean)
        .join("\n\n");
      chunks.push(
        makeChunk(doc, {
          section_id: slugify(heading.title),
          section: heading.title,
          granularity: "chapter",
          text: renderText(doc.title, heading.title, undefined, chapterBody),
        }),
      );
      for (const child of children) {
        chunks.push(
          makeChunk(doc, {
            section_id: slugify(child.title),
            section: child.title,
            chapter: heading.title,
            granularity: "subsection",
            text: renderText(doc.title, heading.title, child.title, child.body),
          }),
        );
      }
    }
    index = next;
  }
  return chunks;
}

export function prepareCorpus(docs: RawDocument[]): DraftChunk[] {
  const drafts = docs.flatMap((doc) => buildChunks(doc));
  return markLatestVersion(drafts);
}
