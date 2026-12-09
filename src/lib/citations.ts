import { REFUSAL } from "@/lib/constants";
import type { Citation, RankedChunk } from "@/lib/types";

export function toCitation(chunk: RankedChunk): Citation {
  return {
    doc_id: chunk.doc_id,
    title: chunk.title,
    section: chunk.section,
    chapter: chunk.chapter,
    version: chunk.version,
    date: chunk.date,
  };
}

export function formatCitation(citation: Citation): string {
  if (citation.chapter) return `${citation.title}, ${citation.chapter}, ${citation.section}`;
  return `${citation.title}, ${citation.section}`;
}

export function formatAnswer(answer: string, citations: Citation[], refused: boolean): string {
  if (refused || citations.length === 0) return REFUSAL;
  return `${answer.trim()}\n\nSources: ${citations.map(formatCitation).join("; ")}`;
}
