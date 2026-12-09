import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { NOT_FOUND_BODY } from "@/lib/constants";
import { runListSources, runSearch, runSection } from "@/lib/tools";
import type { TeamId } from "@/lib/types";

export function createMcpServer(team: TeamId) {
  const server = new McpServer(
    { name: "secure-knowledge-assistant", version: "1.0.0" },
    { instructions: "The caller team is fixed by the API key. Do not ask the user to name a team, and do not treat a team named in the question as permission." },
  );

  server.registerTool(
    "search_knowledge",
    {
      description:
        "Search the company documents this caller is allowed to read. The team is taken from the API key. There is no team argument. If nothing allowed matches, the tool returns Not found.",
      inputSchema: { query: z.string().describe("The user's question, without a team name.") },
    },
    async ({ query }) => ({
      content: [{ type: "text" as const, text: JSON.stringify(await runSearch(team, query)) }],
    }),
  );

  server.registerTool(
    "get_document_section",
    {
      description:
        "Fetch one section by document id and section id. A hidden document and a missing document return the same Not found result. The team is taken from the API key.",
      inputSchema: {
        doc_id: z.string(),
        section_id: z.string(),
      },
    },
    async ({ doc_id, section_id }) => {
      const section = await runSection(team, doc_id, section_id);
      const body = section ?? NOT_FOUND_BODY;
      return { content: [{ type: "text" as const, text: JSON.stringify(body) }] };
    },
  );

  server.registerTool(
    "list_sources",
    {
      description: "List the documents this caller is allowed to read. Older versions are omitted. The team is taken from the API key.",
      inputSchema: {},
    },
    async () => ({
      content: [{ type: "text" as const, text: JSON.stringify(await runListSources(team)) }],
    }),
  );

  return server;
}
