import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as unknown as { mongoClient?: MongoClient };

export function mongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return uri;
}

export function mongoDbName(): string {
  return process.env.MONGODB_DB || "knowledge";
}

export async function getDb(): Promise<Db> {
  if (!globalForMongo.mongoClient) {
    const client = new MongoClient(mongoUri(), { serverSelectionTimeoutMS: 4000 });
    await client.connect();
    globalForMongo.mongoClient = client;
  }
  return globalForMongo.mongoClient.db(mongoDbName());
}

export async function pingMongo(): Promise<void> {
  const db = await getDb();
  await db.command({ ping: 1 });
}
