import { createHash } from "crypto";
import { tokenize } from "@/lib/tokenize";

export const HASH_DIMENSIONS = 384;
export const OPENAI_DIMENSIONS = 1536;

export type EmbeddingProvider = "hash" | "openai";

export function embeddingProvider(): EmbeddingProvider {
  return process.env.EMBEDDINGS_PROVIDER === "openai" ? "openai" : "hash";
}

export function embeddingDimensions(provider = embeddingProvider()): number {
  return provider === "openai" ? OPENAI_DIMENSIONS : HASH_DIMENSIONS;
}

export function vectorIndexName(provider = embeddingProvider()): string {
  return `knowledge_vectors_${embeddingDimensions(provider)}`;
}

export function hashEmbed(text: string, dims = HASH_DIMENSIONS): number[] {
  const vector = new Float64Array(dims);
  const tokens = tokenize(text);
  const grams = [...tokens];
  for (let index = 0; index < tokens.length - 1; index += 1) {
    grams.push(`${tokens[index]}_${tokens[index + 1]}`);
  }
  for (const token of grams) {
    const digest = createHash("sha256").update(token).digest();
    const bucket = digest.readUInt32BE(0) % dims;
    const sign = digest[4] % 2 === 0 ? 1 : -1;
    vector[bucket] += sign;
  }
  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm) || 1;
  return Array.from(vector, (value) => value / norm);
}

export function l2normalize(vector: number[]): number[] {
  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm) || 1;
  return vector.map((value) => value / norm);
}

export async function embedTexts(texts: string[], provider = embeddingProvider()): Promise<number[][]> {
  if (provider === "openai") return embedOpenAI(texts);
  return texts.map((text) => hashEmbed(text));
}

async function embedOpenAI(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.startsWith("your-")) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  const model = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
  const vectors: number[][] = [];
  for (let index = 0; index < texts.length; index += 64) {
    const batch = texts.slice(index, index + 64);
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, input: batch }),
    });
    if (!response.ok) {
      throw new Error(`OpenAI embeddings failed with status ${response.status}`);
    }
    const payload = (await response.json()) as { data: { embedding: number[]; index: number }[] };
    const ordered = payload.data.sort((a, b) => a.index - b.index);
    for (const item of ordered) vectors.push(l2normalize(item.embedding));
  }
  return vectors;
}
