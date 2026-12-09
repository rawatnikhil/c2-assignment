import { recordAudit } from "@/lib/audit-log";
import { AGENT_RESULT_LIMIT } from "@/lib/constants";
import { getDocumentSection, listSources, searchKnowledge } from "@/lib/retrieve";
import type { SectionView, SourceSummary, TeamId } from "@/lib/types";

export type SearchToolResult =
  | { results: []; message: "Not found." }
  | {
      results: {
        doc_id: string;
        title: string;
        section: string;
        chapter?: string;
        section_id: string;
        version: number;
        date: string;
        text: string;
        score: number;
      }[];
    };

export async function runSearch(team: TeamId, query: string): Promise<SearchToolResult> {
  const found = await searchKnowledge(team, query, AGENT_RESULT_LIMIT);
  const outcome = found.length ? "answered" : "not_found";
  await recordAudit({ team, tool: "search_knowledge", query, outcome });
  if (!found.length) return { results: [], message: "Not found." };
  return {
    results: found.map((chunk) => ({
      doc_id: chunk.doc_id,
      title: chunk.title,
      section: chunk.section,
      chapter: chunk.chapter,
      section_id: chunk.section_id,
      version: chunk.version,
      date: chunk.date,
      text: chunk.text.slice(0, 6000),
      score: Number(chunk.score.toFixed(4)),
    })),
  };
}

export async function runSection(team: TeamId, docId: string, sectionId: string): Promise<SectionView | null> {
  const section = await getDocumentSection(team, docId, sectionId);
  await recordAudit({
    team,
    tool: "get_document_section",
    query: `${docId}/${sectionId}`,
    outcome: section ? "answered" : "not_found",
  });
  return section;
}

export async function runListSources(team: TeamId): Promise<{ sources: SourceSummary[] }> {
  const sources = await listSources(team);
  await recordAudit({ team, tool: "list_sources", query: "list_sources", outcome: "answered" });
  return { sources };
}
