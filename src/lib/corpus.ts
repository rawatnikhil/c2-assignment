import { createHash } from "crypto";
import { readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import { parseDocument, prepareCorpus, type RawDocument } from "@/lib/chunk";
import type { DraftChunk } from "@/lib/types";

export function documentsDir(): string {
  return path.join(process.cwd(), "documents");
}

export function walkMarkdown(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...walkMarkdown(full));
    else if (entry.endsWith(".md")) files.push(full);
  }
  return files.sort();
}

export function loadRawDocuments(dir = documentsDir()): { filename: string; raw: string; doc: RawDocument }[] {
  return walkMarkdown(dir).map((filename) => {
    const raw = readFileSync(filename, "utf8");
    return { filename, raw, doc: parseDocument(filename, raw) };
  });
}

export function loadCorpus(dir = documentsDir()): DraftChunk[] {
  return prepareCorpus(loadRawDocuments(dir).map((item) => item.doc));
}

export function corpusFingerprint(dir = documentsDir(), provider = "hash", dimensions = 384): string {
  const hash = createHash("sha256");
  for (const item of loadRawDocuments(dir)) {
    hash.update(path.relative(dir, item.filename));
    hash.update(item.raw);
  }
  hash.update(provider);
  hash.update(String(dimensions));
  return hash.digest("hex");
}
