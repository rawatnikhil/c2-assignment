import type { EmbeddingProvider } from "@/lib/embeddings";
import { hashEmbed } from "@/lib/embeddings";
import { tokenize, uniqueTokens } from "@/lib/tokenize";
import type { DraftChunk, RankedChunk } from "@/lib/types";

type Scored = DraftChunk & { embedding?: number[] };

export function cosine(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length);
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / Math.sqrt(leftNorm * rightNorm);
}

function bm25Scores(chunks: Scored[], queryTokens: string[]): Map<string, number> {
  const docs = chunks.map((chunk) => tokenize(chunk.text));
  const count = docs.length || 1;
  const averageLength = docs.reduce((sum, doc) => sum + doc.length, 0) / count;
  const documentFrequency = new Map<string, number>();
  const termFrequency = docs.map((doc) => {
    const frequencies = new Map<string, number>();
    for (const token of doc) frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    for (const token of frequencies.keys()) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
    return frequencies;
  });
  const scores = new Map<string, number>();
  chunks.forEach((chunk, index) => {
    let score = 0;
    const length = docs[index].length || 1;
    for (const token of queryTokens) {
      const frequency = termFrequency[index].get(token) ?? 0;
      if (!frequency) continue;
      const docsWithToken = documentFrequency.get(token) ?? 0;
      const idf = Math.log(1 + (count - docsWithToken + 0.5) / (docsWithToken + 0.5));
      const numerator = frequency * 2.2;
      const denominator = frequency + 1.2 * (0.25 + 0.75 * (length / (averageLength || 1)));
      score += idf * (numerator / denominator);
    }
    scores.set(chunk.chunk_id, score);
  });
  return scores;
}

function overlapCount(text: string, queryTokens: string[]): number {
  const present = new Set(tokenize(text));
  let count = 0;
  for (const token of queryTokens) if (present.has(token)) count += 1;
  return count;
}

export function requiredOverlap(tokenCount: number): number {
  if (tokenCount <= 3) return tokenCount;
  return Math.ceil(tokenCount * 0.45);
}

function passesGate(overlap: number, tokenCount: number, similarity: number, provider: EmbeddingProvider): boolean {
  if (tokenCount === 0 || overlap <= 0) return false;
  if (overlap >= requiredOverlap(tokenCount)) return true;
  return provider === "openai" && similarity >= 0.55;
}

function orderBy(chunks: Scored[], scoreOf: (chunk: Scored) => number): string[] {
  return [...chunks]
    .map((chunk) => ({ id: chunk.chunk_id, score: scoreOf(chunk) }))
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id))
    .map((item) => item.id);
}

function fuse(lists: string[][], k = 60): Map<string, number> {
  const scores = new Map<string, number>();
  for (const list of lists) {
    list.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
    });
  }
  return scores;
}

export function rankChunks(
  chunks: Scored[],
  query: string,
  options?: { provider?: EmbeddingProvider; limit?: number; vectorOrder?: string[]; queryVector?: number[] },
): RankedChunk[] {
  const provider = options?.provider ?? "hash";
  const limit = options?.limit ?? 8;
  const queryTokens = uniqueTokens(query);
  if (queryTokens.length === 0 || chunks.length === 0) return [];

  const queryVector = options?.queryVector ?? (provider === "hash" ? hashEmbed(query) : undefined);
  const bm25 = bm25Scores(chunks, queryTokens);
  const lexicalOrder = orderBy(chunks, (chunk) => bm25.get(chunk.chunk_id) ?? 0);
  const titleOrder = orderBy(chunks, (chunk) => {
    const title = `${chunk.section} ${chunk.chapter ?? ""} ${chunk.title}`;
    return overlapCount(title, queryTokens);
  });
  const vectorOrder =
    options?.vectorOrder && options.vectorOrder.length > 0
      ? options.vectorOrder.filter((id) => chunks.some((chunk) => chunk.chunk_id === id))
      : orderBy(chunks, (chunk) => (queryVector && chunk.embedding ? cosine(queryVector, chunk.embedding) : 0));

  const fused = fuse([lexicalOrder, titleOrder, vectorOrder]);
  const ranked = chunks
    .map((chunk) => {
      const similarity =
        queryVector && chunk.embedding ? cosine(queryVector, chunk.embedding) : 0;
      const overlap = overlapCount(chunk.text, queryTokens);
      return {
        chunk,
        score: fused.get(chunk.chunk_id) ?? 0,
        overlap,
        similarity,
      };
    })
    .filter((item) => passesGate(item.overlap, queryTokens.length, item.similarity, provider))
    .sort((left, right) => right.score - left.score || left.chunk.chunk_id.localeCompare(right.chunk.chunk_id))
    .slice(0, limit);

  return ranked.map(({ chunk, score }) => ({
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
    score,
  }));
}
