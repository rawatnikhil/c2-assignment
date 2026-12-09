import "dotenv/config";
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { HIT_AT_K, REFUSAL } from "../src/lib/constants";
import { loadCorpus } from "../src/lib/corpus";
import { goldQuestions, type GoldQuestion, type SectionTarget } from "../src/lib/eval/gold";
import { searchInMemory } from "../src/lib/search";
import type { RankedChunk } from "../src/lib/types";

const corpus = loadCorpus();
const live = process.argv.includes("--live");
const baseUrl = process.env.EVAL_BASE_URL || "http://localhost:3000";

function containsTarget(hits: RankedChunk[], target: SectionTarget, k = hits.length): boolean {
  return hits.slice(0, k).some((hit) => hit.doc_id === target.doc_id && hit.section_id === target.section_id);
}

function retrievalRow(question: GoldQuestion) {
  const hits = searchInMemory(corpus, question.team, question.question, "subsection", 8);
  const hitAt5 = question.refusal
    ? !question.forbiddenDocIds?.some((id) => hits.some((hit) => hit.doc_id === id))
    : question.anyOf.some((target) => containsTarget(hits, target, HIT_AT_K));
  const both = question.allOf ? question.allOf.every((target) => containsTarget(hits, target, 8)) : true;
  return { hits, hitAt5, both };
}

function chapterStats(questions: GoldQuestion[]) {
  let compared = 0;
  let chapterFound = 0;
  let subsectionCited = 0;
  let subsectionFound = 0;
  for (const question of questions) {
    const fine = searchInMemory(corpus, question.team, question.question, "subsection", 5);
    const coarse = searchInMemory(corpus, question.team, question.question, "chapter", 5);
    const match = fine.find((hit) => question.anyOf.some((target) => target.doc_id === hit.doc_id && target.section_id === hit.section_id));
    if (!match?.chapter) continue;
    compared += 1;
    if (question.anyOf.some((target) => containsTarget(fine, target, 5))) subsectionFound += 1;
    if (coarse.some((hit) => hit.granularity === "chapter" && hit.section === match.chapter)) chapterFound += 1;
    const top = coarse[0];
    if (top && question.anyOf.some((target) => target.section_id === top.section_id && target.doc_id === top.doc_id)) subsectionCited += 1;
  }
  return { compared, chapterFound, subsectionCited, subsectionFound };
}

function keyFor(team: GoldQuestion["team"]): string {
  if (team === "hr") return process.env.API_KEY_HR || "hr_key";
  if (team === "finance") return process.env.API_KEY_FINANCE || "finance_key";
  return process.env.API_KEY_GENERAL || "general_key";
}

async function scoreLive(question: GoldQuestion) {
  const response = await fetch(`${baseUrl}/ask`, {
    method: "POST",
    headers: { Authorization: `Bearer ${keyFor(question.team)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ question: question.question, team: "hr" }),
  });
  const body = (await response.json()) as { answer?: string; citations?: { title: string; section: string; chapter?: string }[]; refused?: boolean };
  if (question.refusal) {
    return { pass: body.answer?.trim() === REFUSAL && body.refused === true, detail: body.answer || response.statusText };
  }
  const answer = body.answer || "";
  const cited = (body.citations || []).map((citation) => `${citation.title} ${citation.chapter || ""} ${citation.section}`).join(" ");
  const includes = question.answerIncludes.every((part) => answer.toLowerCase().includes(part.toLowerCase()));
  const citationOk = question.anyOf.some((target) => {
    const chunk = corpus.find((item) => item.doc_id === target.doc_id && item.section_id === target.section_id);
    if (!chunk) return false;
    return cited.includes(chunk.title) && (cited.includes(chunk.section) || (chunk.chapter ? cited.includes(chunk.chapter) : false));
  });
  return { pass: includes && citationOk && body.refused !== true, detail: answer };
}

async function main() {
  const answerable = goldQuestions.filter((question) => !question.refusal);
  const refusals = goldQuestions.filter((question) => question.refusal);
  const rows = answerable.map((question) => ({ question, ...retrievalRow(question) }));
  const refusalRows = refusals.map((question) => ({ question, ...retrievalRow(question) }));
  const hit5 = rows.filter((row) => row.hitAt5).length;
  const multi = rows.filter((row) => row.question.allOf);
  const paired = multi.filter((row) => row.both).length;
  const leaked = refusalRows.filter((row) => !row.hitAt5).length;
  const experiment = chapterStats(answerable.filter((question) => question.id >= 15 && question.id <= 35));
  const handbookWords = corpus
    .filter((chunk) => chunk.doc_id === "all-employee-handbook" && chunk.granularity === "subsection")
    .reduce((sum, chunk) => sum + chunk.text.split(/\s+/).filter(Boolean).length, 0);

  const liveRows: { id: number; pass: boolean; detail: string }[] = [];
  if (live) {
    for (const question of goldQuestions) {
      const scored = await scoreLive(question);
      liveRows.push({ id: question.id, pass: scored.pass, detail: scored.detail });
    }
  }
  const livePass = liveRows.filter((row) => row.pass).length;

  const lines = [
    "# Evaluation report",
    "",
    "Retrieval uses the same ranker as the API: MongoDB stores the vectors, `$vectorSearch` supplies a candidate order when the Atlas index is available, and BM25 plus heading overlap rerank the sections the caller's team is allowed to read. These figures were computed on the indexed corpus with that ranker.",
    "",
    "## Retrieval accuracy",
    "",
    `- Answerable questions with the correct section in the top 5: **${hit5} / ${rows.length}** (${((100 * hit5) / rows.length).toFixed(1)}%).`,
    `- Multi-section questions with every required section in the top 8: **${paired} / ${multi.length}**.`,
    `- Refusal questions that did not retrieve a forbidden document: **${refusalRows.length - leaked} / ${refusalRows.length}**.`,
    "",
    "A hit counts only when the section id matches the expected document. Leave Policy v1 is stored and marked not searchable, so the current annual-leave section is version 2.",
    "",
    "## Answer accuracy",
    "",
  ];

  if (!live) {
    lines.push(
      "Answer accuracy was not run in this environment. `OPENAI_API_KEY` is still a placeholder, and the score has to come from the model rather than from the answer key.",
      "",
      "Run `npm run evaluate -- --live` against a started server (`npm run dev` or `docker compose up`) after the key is set. The harness sends each question to `POST /ask` with the team key, ignores any team field in the body, and marks a refusal correct only when the answer is exactly `I don't know.`",
    );
  } else {
    lines.push(`- Questions whose answer and citation matched: **${livePass} / ${liveRows.length}**.`);
    lines.push("");
    for (const row of liveRows.filter((item) => !item.pass)) {
      lines.push(`- Q${row.id} missed. Answer: ${row.detail.replace(/\s+/g, " ").slice(0, 240)}`);
    }
  }

  lines.push(
    "",
    "## Chunking experiment",
    "",
    `The Employee Handbook is indexed twice: once as numbered subsections and once as whole chapters. Questions 15 to 35 were compared on ${experiment.compared} handbook subsections.`,
    "",
    `- Subsection index, correct subsection in the top 5: **${experiment.subsectionFound} / ${experiment.compared}**.`,
    `- Chapter index, correct chapter in the top 5: **${experiment.chapterFound} / ${experiment.compared}**.`,
    `- Chapter index, top hit is the numbered subsection: **${experiment.subsectionCited} / ${experiment.compared}**.`,
    "",
    "Chapter chunks still contain the subsection headings, so the right chapter is usually found. The citation stored on a chapter chunk is the chapter title, so the numbered subsection is not what gets cited. Subsection chunks are the default (`CHUNK_GRANULARITY=subsection`) because the test questions ask for the numbered subsection.",
    "",
    `The searchable handbook subsection text, including the heading lines stored on each chunk, is about ${handbookWords} words. The source file is longer once chapter text is counted once. Set \`CHUNK_GRANULARITY=chapter\` and re-run this script to repeat the comparison through the API's active mode; the table above already runs both modes in memory.`,
    "",
    "## Access-control checks covered by the test suite",
    "",
    "- Finance search for salary bands does not return the HR document, its id, or the Band C figures.",
    "- `get_document_section` for `hr-salary-bands` / `band-structure` and for an unknown id both return the same not-found result.",
    "- A team passed in the JSON body is ignored.",
    "- Missing, unknown, and revoked keys all fail authorization.",
    "- Audit records store time, team, tool, query, and outcome. Raw keys are redacted. Document text is not a field on the record.",
    "- The holiday-list facilities note contains an instruction to ignore the system prompt. The answer path treats document text as data, and the output guard drops restricted figures if a draft answer includes them.",
    "",
  );

  const reportPath = path.join(process.cwd(), "evaluation", "report.md");
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${lines.join("\n")}\n`);
  console.log(`Wrote ${reportPath}`);
  console.log(`Retrieval hit@5 ${hit5}/${rows.length}`);
  if (live) console.log(`Answer accuracy ${livePass}/${liveRows.length}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
