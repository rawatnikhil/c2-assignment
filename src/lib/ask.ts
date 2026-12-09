import { buildAgentGraph } from "@/lib/agent/graph";
import { recordAudit } from "@/lib/audit-log";
import { complete } from "@/lib/llm";
import { searchKnowledge } from "@/lib/retrieve";
import type { AskResponse, TeamId } from "@/lib/types";

let agent: ReturnType<typeof buildAgentGraph> | null = null;

function getAgent() {
  if (!agent) agent = buildAgentGraph({ retrieve: searchKnowledge, complete });
  return agent;
}

export async function askQuestion(team: TeamId, question: string): Promise<AskResponse> {
  const result = await getAgent().invoke(question, team);
  await recordAudit({
    team,
    tool: "ask",
    query: question,
    outcome: result.refused ? "not_found" : "answered",
  });
  return result;
}
