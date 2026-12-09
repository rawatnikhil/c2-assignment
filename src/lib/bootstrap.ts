import { uploadSearchability } from "@/lib/acl";
import { keyRecordsFromEnv } from "@/lib/auth";
import { buildChunks, parseDocument } from "@/lib/chunk";
import { corpusFingerprint, loadCorpus } from "@/lib/corpus";
import { embedTexts, embeddingDimensions, embeddingProvider, vectorIndexName } from "@/lib/embeddings";
import { getDb, pingMongo } from "@/lib/mongo";
import type { StoredChunk } from "@/lib/types";
import type { PreparedUpload } from "@/lib/upload";

let ready: Promise<void> | null = null;

export function ensureReady(): Promise<void> {
  if (!ready) {
    ready = bootstrap().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

async function waitForMongo(): Promise<void> {
  const attempts = Number(process.env.MONGO_CONNECT_ATTEMPTS || 3);
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await pingMongo();
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("MongoDB is not reachable");
}

async function ensureVectorIndex(): Promise<void> {
  const db = await getDb();
  const collection = db.collection("chunks");
  const name = vectorIndexName();
  const dimensions = embeddingDimensions();
  try {
    const existing = await collection.listSearchIndexes(name).toArray();
    if (existing.length > 0) return;
    await collection.createSearchIndex({
      name,
      type: "vectorSearch",
      definition: {
        fields: [
          { type: "vector", path: "embedding", numDimensions: dimensions, similarity: "cosine" },
          { type: "filter", path: "team" },
          { type: "filter", path: "searchable" },
          { type: "filter", path: "granularity" },
          { type: "filter", path: "doc_id" },
          { type: "filter", path: "section_id" },
        ],
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Vector index was not created (${message}). Queries will use stored vectors in the application.`);
  }
}

async function ingestIfNeeded(): Promise<void> {
  const provider = embeddingProvider();
  const dimensions = embeddingDimensions(provider);
  const fingerprint = corpusFingerprint(undefined, provider, dimensions);
  const db = await getDb();
  const meta = db.collection<{ _id: string; hash: string }>("meta");
  const current = await meta.findOne({ _id: "corpus" });
  const chunks = db.collection<StoredChunk>("chunks");
  const count = await chunks.countDocuments({ origin: { $ne: "upload" } });
  if (process.env.INGEST_FORCE !== "1" && current?.hash === fingerprint && count > 0) return;

  const drafts = loadCorpus();
  const vectors = await embedTexts(
    drafts.map((chunk) => chunk.text),
    provider,
  );
  const kept = await chunks.find({ origin: "upload" }, { projection: { chunk_id: 1 } }).toArray();
  const uploadIds = new Set(kept.map((row) => row.chunk_id));
  const documents: StoredChunk[] = drafts
    .map((chunk, index) => ({ ...chunk, embedding: vectors[index], origin: "corpus" as const }))
    .filter((chunk) => !uploadIds.has(chunk.chunk_id));
  await chunks.deleteMany({ origin: { $ne: "upload" } });
  if (documents.length) await chunks.insertMany(documents);
  await syncUploadSearchability();
  await meta.updateOne(
    { _id: "corpus" },
    { $set: { hash: fingerprint, provider, dimensions, updatedAt: new Date() } },
    { upsert: true },
  );
}

async function syncUploadSearchability(): Promise<void> {
  const db = await getDb();
  const chunks = db.collection<StoredChunk>("chunks");
  const docIds = await chunks.distinct("doc_id", { origin: "upload" });
  if (docIds.length === 0) return;
  const groups = await chunks
    .aggregate<{ _id: string; version: number }>([
      { $match: { doc_id: { $in: docIds } } },
      { $group: { _id: "$doc_id", version: { $max: "$version" } } },
    ])
    .toArray();
  for (const group of groups) {
    await chunks.updateMany({ doc_id: group._id, version: group.version }, { $set: { searchable: true } });
    await chunks.updateMany({ doc_id: group._id, version: { $ne: group.version } }, { $set: { searchable: false } });
  }
}

export async function indexUpload(prepared: PreparedUpload): Promise<void> {
  await ensureReady();
  const doc = parseDocument(prepared.filename, prepared.markdown);
  const drafts = buildChunks(doc);
  if (drafts.length === 0) throw new Error("The file has no sections to index.");
  const vectors = await embedTexts(drafts.map((chunk) => chunk.text));
  const db = await getDb();
  const chunks = db.collection<StoredChunk>("chunks");
  const existing = await chunks.find({ doc_id: doc.doc_id }, { projection: { version: 1 } }).toArray();
  const searchable = uploadSearchability(
    existing.map((row) => row.version),
    doc.version,
  );
  const documents: StoredChunk[] = drafts.map((chunk, index) => ({
    ...chunk,
    searchable,
    embedding: vectors[index],
    origin: "upload",
  }));
  await chunks.bulkWrite(
    documents.map((document) => ({
      replaceOne: {
        filter: { chunk_id: document.chunk_id },
        replacement: document,
        upsert: true,
      },
    })),
  );
  await chunks.deleteMany({
    doc_id: doc.doc_id,
    version: doc.version,
    chunk_id: { $nin: documents.map((document) => document.chunk_id) },
  });
  if (searchable) {
    await chunks.updateMany(
      { doc_id: doc.doc_id, version: { $ne: doc.version } },
      { $set: { searchable: false } },
    );
  }
}

export async function bootstrap(): Promise<void> {
  await waitForMongo();
  const db = await getDb();
  await db.collection("chunks").createIndex({ chunk_id: 1 }, { unique: true });
  await db.collection("chunks").createIndex({ searchable: 1, team: 1, granularity: 1 });
  await db.collection("chunks").createIndex({ doc_id: 1, section_id: 1, searchable: 1 });
  await db.collection("audit_logs").createIndex({ timestamp: -1 });
  await db.collection("api_keys").deleteMany({});
  await db.collection("api_keys").insertMany(keyRecordsFromEnv());
  await ingestIfNeeded();
  await ensureVectorIndex();
}
