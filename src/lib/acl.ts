import type { ChunkMode, DocumentTeam, DraftChunk, Granularity, SourceSummary, TeamId } from "@/lib/types";

export function allowedTeams(team: TeamId): DocumentTeam[] {
  if (team === "hr") return ["hr", "all"];
  if (team === "finance") return ["finance", "all"];
  return ["all"];
}

export function granularityForMode(mode: ChunkMode): Granularity[] {
  if (mode === "chapter") return ["chapter", "section"];
  return ["subsection", "section"];
}

export function currentChunkMode(): ChunkMode {
  return process.env.CHUNK_GRANULARITY === "chapter" ? "chapter" : "subsection";
}

export function markLatestVersion<T extends { doc_id: string; version: number }>(
  chunks: T[],
): Array<T & { searchable: boolean }> {
  const maxVersion = new Map<string, number>();
  for (const chunk of chunks) {
    maxVersion.set(chunk.doc_id, Math.max(maxVersion.get(chunk.doc_id) ?? 0, chunk.version));
  }
  return chunks.map((chunk) => ({
    ...chunk,
    searchable: chunk.version === maxVersion.get(chunk.doc_id),
  }));
}

export function uploadSearchability(existingVersions: number[], uploadVersion: number): boolean {
  const latest = existingVersions.reduce((max, version) => Math.max(max, version), uploadVersion);
  return uploadVersion === latest;
}

export function visibleChunks(chunks: DraftChunk[], team: TeamId, mode: ChunkMode = "subsection"): DraftChunk[] {
  const allowed = new Set(allowedTeams(team));
  const granularities = new Set(granularityForMode(mode));
  return chunks.filter(
    (chunk) => chunk.searchable && allowed.has(chunk.team) && granularities.has(chunk.granularity),
  );
}

export function listVisibleSources(chunks: DraftChunk[], team: TeamId): SourceSummary[] {
  const allowed = new Set(allowedTeams(team));
  const byDoc = new Map<string, SourceSummary>();
  for (const chunk of chunks) {
    if (!chunk.searchable || !allowed.has(chunk.team) || chunk.granularity === "chapter") continue;
    if (!byDoc.has(chunk.doc_id)) {
      byDoc.set(chunk.doc_id, {
        doc_id: chunk.doc_id,
        title: chunk.title,
        team: chunk.team,
        date: chunk.date,
        version: chunk.version,
      });
    }
  }
  return [...byDoc.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function lookupSection(
  chunks: DraftChunk[],
  team: TeamId,
  docId: string,
  sectionId: string,
): DraftChunk | null {
  const allowed = new Set(allowedTeams(team));
  const matches = chunks.filter(
    (chunk) =>
      chunk.searchable &&
      chunk.doc_id === docId &&
      chunk.section_id === sectionId &&
      allowed.has(chunk.team) &&
      (chunk.granularity === "section" || chunk.granularity === "subsection"),
  );
  return matches[0] ?? null;
}
