import "dotenv/config";
import { ensureReady } from "../src/lib/bootstrap";

ensureReady()
  .then(() => {
    console.log("Knowledge base is ready.");
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
