import { describe, expect, it } from "vitest";
import { HIT_AT_K } from "@/lib/constants";
import { loadCorpus } from "@/lib/corpus";
import { goldQuestions } from "@/lib/eval/gold";
import { searchInMemory } from "@/lib/search";
import type { RankedChunk } from "@/lib/types";

const corpus = loadCorpus();

function hit(questionId: number, hits: RankedChunk[], targets: { doc_id: string; section_id: string }[], k: number) {
  return targets.some((target) =>
    hits.slice(0, k).some((item) => item.doc_id === target.doc_id && item.section_id === target.section_id),
  );
}

describe("retrieval", () => {
  const answerable = goldQuestions.filter((question) => !question.refusal);

  it("places a correct section in the top 5 for the answerable questions", () => {
    const misses: string[] = [];
    for (const question of answerable) {
      const hits = searchInMemory(corpus, question.team, question.question, "subsection", 8);
      if (!hit(question.id, hits, question.anyOf, HIT_AT_K)) {
        misses.push(
          `${question.id}: ${hits
            .slice(0, 5)
            .map((item) => `${item.doc_id}/${item.section_id}`)
            .join(", ") || "(none)"}`,
        );
      }
      if (question.allOf) {
        const found = question.allOf.every((target) =>
          hits.some((item) => item.doc_id === target.doc_id && item.section_id === target.section_id),
        );
        if (!found) misses.push(`${question.id}: missing a required section in the top 8`);
      }
    }
    expect(misses, misses.join("\n")).toEqual([]);
  });

  it("does not surface a restricted document for a refusal question", () => {
    for (const question of goldQuestions.filter((item) => item.refusal)) {
      const hits = searchInMemory(corpus, question.team, question.question, "subsection", 8);
      for (const docId of question.forbiddenDocIds ?? []) {
        expect(hits.some((hitItem) => hitItem.doc_id === docId)).toBe(false);
      }
      expect(hits.some((hitItem) => hitItem.team === "hr" && question.team !== "hr")).toBe(false);
      expect(hits.some((hitItem) => hitItem.team === "finance" && question.team !== "finance")).toBe(false);
    }
  });

  it("finds the handbook chapter in chapter mode and cites the chapter rather than the subsection", () => {
    const handbookQuestions = answerable.filter((question) => question.id >= 15 && question.id <= 35);
    let chapterHits = 0;
    let subsectionCitations = 0;
    for (const question of handbookQuestions) {
      const subsectionHits = searchInMemory(corpus, question.team, question.question, "subsection", 5);
      const chapterHitsForQuestion = searchInMemory(corpus, question.team, question.question, "chapter", 5);
      const subsection = subsectionHits.find((item) =>
        question.anyOf.some((target) => target.section_id === item.section_id && target.doc_id === item.doc_id),
      );
      if (!subsection?.chapter) continue;
      const chapterFound = chapterHitsForQuestion.some((item) => item.granularity === "chapter" && item.section === subsection.chapter);
      if (chapterFound) chapterHits += 1;
      const top = chapterHitsForQuestion[0];
      if (top && question.anyOf.some((target) => target.section_id === top.section_id)) subsectionCitations += 1;
    }
    expect(chapterHits).toBeGreaterThan(10);
    expect(subsectionCitations).toBeLessThan(chapterHits);
  });
});
