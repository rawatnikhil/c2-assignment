import "dotenv/config";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { authorize, keyRecordsFromEnv } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { createMcpServer } from "@/mcp/server";

async function main() {
  const rawKey = process.env.KNOWLEDGE_API_KEY || "";
  if (!rawKey) {
    console.error("KNOWLEDGE_API_KEY is required");
    process.exit(1);
  }
  await ensureReady();
  const auth = authorize(rawKey, keyRecordsFromEnv());
  if (!auth.ok) {
    console.error("KNOWLEDGE_API_KEY was rejected");
    process.exit(1);
  }
  const server = createMcpServer(auth.team);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "MCP server failed");
  process.exit(1);
});
