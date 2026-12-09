import { visibleChunks } from "@/lib/acl";
import { hashEmbed } from "@/lib/embeddings";
import { rankChunks } from "@/lib/rank";
import type { ChunkMode, DraftChunk, RankedChunk, TeamId } from "@/lib/types";

export function searchInMemory(
  chunks: DraftChunk[],
  team: TeamId,
  query: string,
  mode: ChunkMode = "subsection",
  limit = 8,
): RankedChunk[] {
  const visible = visibleChunks(chunks, team, mode).map((chunk) => ({
    ...chunk,
    embedding: hashEmbed(chunk.text),
  }));
  return rankChunks(visible, query, { provider: "hash", limit });
}
