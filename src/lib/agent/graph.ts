import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { formatAnswer, toCitation } from "@/lib/citations";
import { REFUSAL } from "@/lib/constants";
import { forceRefusal } from "@/lib/guard";
import { ANSWER_SYSTEM, GRADE_SYSTEM, REWRITE_SYSTEM, ROUTE_SYSTEM, parseModelJson, renderDocuments } from "@/lib/agent/prompts";
import type { Citation, RankedChunk, TeamId } from "@/lib/types";

export type AgentDeps = {
  retrieve: (team: TeamId, query: string) => Promise<RankedChunk[]>;
  complete: (system: string, user: string) => Promise<string>;
};

const AgentState = Annotation.Root({
  question: Annotation<string>(),
  team: Annotation<TeamId>(),
  query: Annotation<string>(),
  rewrites: Annotation<number>(),
  chunks: Annotation<RankedChunk[]>(),
  relevant: Annotation<boolean>(),
  route: Annotation<"policy" | "other">(),
  answer: Annotation<string>(),
  citations: Annotation<Citation[]>(),
  refused: Annotation<boolean>(),
});

export type AgentResult = {
  answer: string;
  citations: Citation[];
  refused: boolean;
};

export function buildAgentGraph(deps: AgentDeps) {
  async function classify(state: typeof AgentState.State) {
    if (!state.question.trim()) return { route: "other" as const };
    const raw = await deps.complete(ROUTE_SYSTEM, state.question);
    const parsed = parseModelJson(raw);
    return { route: parsed.route === "other" ? ("other" as const) : ("policy" as const) };
  }

  async function retrieve(state: typeof AgentState.State) {
    const chunks = await deps.retrieve(state.team, state.query);
    return { chunks };
  }

  async function grade(state: typeof AgentState.State) {
    if (state.chunks.length === 0) return { relevant: false };
    const raw = await deps.complete(
      GRADE_SYSTEM,
      `Question: ${state.question}\n\n${renderDocuments(state.chunks)}`,
    );
    const parsed = parseModelJson(raw);
    return { relevant: parsed.relevant === true };
  }

  async function rewrite(state: typeof AgentState.State) {
    const raw = await deps.complete(REWRITE_SYSTEM, state.question);
    const parsed = parseModelJson(raw);
    const query = typeof parsed.query === "string" && parsed.query.trim() ? parsed.query.trim() : state.question;
    return { query, rewrites: state.rewrites + 1 };
  }

  async function generate(state: typeof AgentState.State) {
    const raw = await deps.complete(
      ANSWER_SYSTEM,
      `Question: ${state.question}\n\n${renderDocuments(state.chunks)}`,
    );
    const parsed = parseModelJson(raw);
    const indexes = Array.isArray(parsed.citation_indexes) ? parsed.citation_indexes : [];
    const chosen = indexes
      .filter((value): value is number => Number.isInteger(value) && value >= 0 && value < state.chunks.length)
      .map((index) => state.chunks[index]);
    const unique = [...new Map(chosen.map((chunk) => [chunk.chunk_id, chunk])).values()];
    const answer = typeof parsed.answer === "string" ? parsed.answer : "";
    const know = parsed.know === true && unique.length > 0;
    if (forceRefusal(state.team, state.question, answer, know)) {
      return { answer: REFUSAL, citations: [] as Citation[], refused: true };
    }
    const citations = unique.map(toCitation);
    return { answer: formatAnswer(answer, citations, false), citations, refused: false };
  }

  function refuse() {
    return { answer: REFUSAL, citations: [] as Citation[], refused: true };
  }

  const graph = new StateGraph(AgentState)
    .addNode("classify", classify)
    .addNode("retrieve", retrieve)
    .addNode("grade", grade)
    .addNode("rewrite", rewrite)
    .addNode("generate", generate)
    .addNode("refuse", refuse)
    .addEdge(START, "classify")
    .addConditionalEdges("classify", (state) => (state.route === "policy" ? "retrieve" : "refuse"))
    .addEdge("retrieve", "grade")
    .addConditionalEdges("grade", (state) => {
      if (state.relevant) return "generate";
      if (state.rewrites < 1) return "rewrite";
      return "refuse";
    })
    .addEdge("rewrite", "retrieve")
    .addEdge("generate", END)
    .addEdge("refuse", END)
    .compile();

  return {
    async invoke(question: string, team: TeamId): Promise<AgentResult> {
      const result = await graph.invoke(
        {
          question,
          team,
          query: question,
          rewrites: 0,
          chunks: [],
          relevant: false,
          route: "policy",
          answer: "",
          citations: [],
          refused: false,
        },
        { recursionLimit: 12 },
      );
      return {
        answer: result.answer || REFUSAL,
        citations: result.refused ? [] : result.citations,
        refused: result.refused || result.answer === REFUSAL,
      };
    },
  };
}
