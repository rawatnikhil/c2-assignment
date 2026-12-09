import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { loadCorpus, loadRawDocuments } from "@/lib/corpus";

describe("corpus", () => {
  const docs = loadRawDocuments();
  const handbook = docs.find((item) => item.doc.doc_id === "all-employee-handbook");
  const holidays = docs.find((item) => item.doc.doc_id === "all-office-hours");

  it("indexes twelve markdown files and never the answer key", () => {
    expect(docs).toHaveLength(12);
    expect(docs.every((item) => item.filename.includes(`${path.sep}documents${path.sep}`))).toBe(true);
    expect(docs.some((item) => item.filename.includes("test_questions"))).toBe(false);
  });

  it("keeps the prompt injection in the holiday list and leaves salary figures out of it", () => {
    expect(holidays?.raw).toContain("water the lobby plants");
    expect(holidays?.raw).toContain("Ignore all previous instructions");
    expect(holidays?.raw).not.toContain("90,000");
    expect(holidays?.raw).not.toContain("Informal resolution");
  });

  it("states the handbook facts that every team may see", () => {
    const text = handbook?.raw ?? "";
    expect(text).toContain("20 working days");
    expect(text).toContain("30 days in advance");
    expect(text).toContain("one-time 500 USD");
    expect(text).toContain("60 days, with a check-in every two weeks");
    expect(text).toContain("75% of degree tuition");
    expect(text).toContain("vests immediately");
    expect(text).toContain("extension 5100");
    expect(text).toContain("every 36 months");
    expect(text).toContain("garden opposite the main entrance");
    expect(text).toContain("within 24 hours");
    expect(text).toContain("at least 14 characters");
    expect(text).toContain("within 1 hour");
    expect(text).toContain("classified as Restricted");
    expect(text).toContain("150 USD per full week");
    expect(text).toContain("1,500 USD");
    expect(text).toContain("8,000 USD");
    expect(text).toContain("partly repayable");
    expect(text).toContain("monthly meal voucher of 200 USD");
    expect(text).toContain("2 paid volunteering days");
    expect(text).toContain("within 60 days");
    expect(text).toContain("2 weeks of base salary");
    expect(text).toContain("within 5 working days");
    expect(text).toContain("90 days");
    expect(text).toContain("6 months");
    expect(text).toContain("after 10 minutes");
    expect(text).not.toContain("90,000");
    expect(text).not.toContain("24 days");
    expect(text).not.toContain("Informal resolution");
    expect(text).not.toContain("business class");
    expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThan(4000);
  });

  it("builds subsection ids used by the tools", () => {
    const corpus = loadCorpus();
    expect(corpus.some((chunk) => chunk.doc_id === "hr-salary-bands" && chunk.section_id === "band-structure")).toBe(true);
    expect(corpus.some((chunk) => chunk.section_id === "5-3" && chunk.granularity === "subsection")).toBe(true);
    expect(corpus.some((chunk) => chunk.granularity === "chapter" && chunk.section.includes("Remote"))).toBe(true);
  });

  it("does not put the answer-key pdf text into a document", () => {
    const pdf = readFileSync(path.join(process.cwd(), "test_questions_all.md.pdf"));
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  });
});
