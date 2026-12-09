export type TeamId = "hr" | "finance" | "general";
export type DocumentTeam = "hr" | "finance" | "all";
export type Granularity = "chapter" | "section" | "subsection";
export type ChunkMode = "subsection" | "chapter";

export type DraftChunk = {
  chunk_id: string;
  doc_id: string;
  title: string;
  team: DocumentTeam;
  date: string;
  version: number;
  searchable: boolean;
  section_id: string;
  section: string;
  chapter?: string;
  granularity: Granularity;
  text: string;
};

export type ChunkOrigin = "corpus" | "upload";

export type StoredChunk = DraftChunk & {
  embedding: number[];
  origin?: ChunkOrigin;
};

export type RankedChunk = DraftChunk & {
  score: number;
};

export type Citation = {
  doc_id: string;
  title: string;
  section: string;
  chapter?: string;
  version: number;
  date: string;
};

export type AskResponse = {
  answer: string;
  citations: Citation[];
  refused: boolean;
};

export type AuditTool = "ask" | "search_knowledge" | "get_document_section" | "list_sources";
export type AuditOutcome = "answered" | "not_found" | "unauthorized" | "error";

export type AuditRecord = {
  timestamp: Date;
  team: TeamId | null;
  tool: AuditTool;
  query: string;
  outcome: AuditOutcome;
};

export type SourceSummary = {
  doc_id: string;
  title: string;
  team: DocumentTeam;
  date: string;
  version: number;
};

export type SectionView = {
  doc_id: string;
  title: string;
  section: string;
  chapter?: string;
  version: number;
  date: string;
  text: string;
};
