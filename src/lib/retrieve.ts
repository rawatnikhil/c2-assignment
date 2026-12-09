import { AGENT_RESULT_LIMIT, SECTION_MIN_LATENCY_MS } from "@/lib/constants";
import { allowedTeams, currentChunkMode, granularityForMode } from "@/lib/acl";
import { embedTexts, embeddingProvider, vectorIndexName } from "@/lib/embeddings";
import { padTo } from "@/lib/latency";
import { getDb } from "@/lib/mongo";
import { rankChunks } from "@/lib/rank";
import type { ChunkMode, DraftChunk, RankedChunk, SectionView, SourceSummary, StoredChunk, TeamId } from "@/lib/types";

const CHUNK_FIELDS = {
  chunk_id: 1,
  doc_id: 1,
  title: 1,
  team: 1,
  date: 1,
  version: 1,
  searchable: 1,
  section_id: 1,
  section: 1,
  chapter: 1,
  granularity: 1,
  text: 1,
  embedding: 1,
} as const;

function accessFilter(team: TeamId, mode: ChunkMode) {
  return {
    searchable: true,
    team: { $in: allowedTeams(team) },
    granularity: { $in: granularityForMode(mode) },
  };
}

async function vectorSearchOrder(team: TeamId, mode: ChunkMode, queryVector: number[]): Promise<string[] | undefined> {
  try {
    const db = await getDb();
    const rows = await db
      .collection("chunks")
      .aggregate<{ chunk_id: string }>([
        {
          $vectorSearch: {
            index: vectorIndexName(),
            path: "embedding",
            queryVector,
            numCandidates: 200,
            limit: 24,
            filter: accessFilter(team, mode),
          },
        },
        { $project: { chunk_id: 1 } },
      ])
      .toArray();
    if (!rows.length) return undefined;
    return rows.map((row) => row.chunk_id);
  } catch {
    return undefined;
  }
}

export async function searchKnowledge(team: TeamId, query: string, limit = AGENT_RESULT_LIMIT): Promise<RankedChunk[]> {
  const mode = currentChunkMode();
  const provider = embeddingProvider();
  const db = await getDb();
  const [queryVector] = await embedTexts([query], provider);
  const candidates = await db
    .collection<StoredChunk>("chunks")
    .find(accessFilter(team, mode), { projection: CHUNK_FIELDS })
    .toArray();
  const vectorOrder = await vectorSearchOrder(team, mode, queryVector);
  const drafts: DraftChunk[] = candidates.map((chunk) => ({
    chunk_id: chunk.chunk_id,
    doc_id: chunk.doc_id,
    title: chunk.title,
    team: chunk.team,
    date: chunk.date,
    version: chunk.version,
    searchable: chunk.searchable,
    section_id: chunk.section_id,
    section: chunk.section,
    chapter: chunk.chapter,
    granularity: chunk.granularity,
    text: chunk.text,
  }));
  const withVectors = drafts.map((chunk, index) => ({ ...chunk, embedding: candidates[index].embedding }));
  return rankChunks(withVectors, query, { provider, limit, vectorOrder, queryVector });
}

export async function getDocumentSection(team: TeamId, docId: string, sectionId: string): Promise<SectionView | null> {
  const started = Date.now();
  const db = await getDb();
  const chunk = await db.collection<StoredChunk>("chunks").findOne(
    {
      searchable: true,
      doc_id: docId,
      section_id: sectionId,
      team: { $in: allowedTeams(team) },
      granularity: { $in: ["section", "subsection"] },
    },
    { projection: { embedding: 0 } },
  );
  await padTo(started, SECTION_MIN_LATENCY_MS);
  if (!chunk) return null;
  return {
    doc_id: chunk.doc_id,
    title: chunk.title,
    section: chunk.section,
    chapter: chunk.chapter,
    version: chunk.version,
    date: chunk.date,
    text: chunk.text,
  };
}

export async function listSources(team: TeamId): Promise<SourceSummary[]> {
  const db = await getDb();
  const rows = await db
    .collection<StoredChunk>("chunks")
    .aggregate<SourceSummary>([
      {
        $match: {
          searchable: true,
          team: { $in: allowedTeams(team) },
          granularity: { $in: ["section", "subsection"] },
        },
      },
      {
        $group: {
          _id: "$doc_id",
          doc_id: { $first: "$doc_id" },
          title: { $first: "$title" },
          team: { $first: "$team" },
          date: { $first: "$date" },
          version: { $first: "$version" },
        },
      },
      { $sort: { title: 1 } },
      { $project: { _id: 0, doc_id: 1, title: 1, team: 1, date: 1, version: 1 } },
    ])
    .toArray();
  return rows;
}
