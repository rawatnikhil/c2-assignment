import "dotenv/config";
import { ensureReady } from "../src/lib/bootstrap";

process.env.INGEST_FORCE = "1";

ensureReady()
  .then(() => {
    console.log("Ingest finished.");
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
