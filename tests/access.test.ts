import { describe, expect, it } from "vitest";
import { isAssignmentRole } from "@/lib/roles";
import { listVisibleSources, lookupSection, markLatestVersion } from "@/lib/acl";
import { authorize, hashApiKey, keyRecordsFromEnv, readSearchInput, readSectionInput, teamForAssignmentRole } from "@/lib/auth";
import { buildAuditRecord } from "@/lib/audit";
import { NOT_FOUND_BODY, REFUSAL, UNAUTHORIZED_BODY } from "@/lib/constants";
import { loadCorpus } from "@/lib/corpus";
import { answerLeaksRestricted, missingRequiredNumber } from "@/lib/guard";
import { searchInMemory } from "@/lib/search";

const corpus = loadCorpus();

describe("access control", () => {
  const records = keyRecordsFromEnv({
    API_KEY_HR: "hr_key",
    API_KEY_FINANCE: "finance_key",
    API_KEY_GENERAL: "general_key",
    API_KEY_REVOKED: "revoked_key",
  });

  it("accepts the three test keys and rejects a missing, unknown, or revoked key the same way", () => {
    expect(authorize("hr_key", records)).toMatchObject({ ok: true, team: "hr" });
    expect(authorize("finance_key", records)).toMatchObject({ ok: true, team: "finance" });
    expect(authorize("general_key", records)).toMatchObject({ ok: true, team: "general" });
    expect(authorize(null, records)).toEqual({ ok: false });
    expect(authorize("not-a-key", records)).toEqual({ ok: false });
    expect(authorize("revoked_key", records)).toEqual({ ok: false });
    expect(JSON.stringify(records)).not.toContain("hr_key");
    expect(records.every((record) => record.key_hash === hashApiKey(record.label === "hr" ? "hr_key" : record.label === "finance" ? "finance_key" : record.label === "general" ? "general_key" : "revoked_key"))).toBe(true);
  });

  it("accepts only the static assignment roles", () => {
    expect(isAssignmentRole("hr")).toBe(true);
    expect(isAssignmentRole("finance")).toBe(true);
    expect(isAssignmentRole("general")).toBe(true);
    expect(isAssignmentRole("revoked")).toBe(false);
    expect(isAssignmentRole("HR")).toBe(false);
    expect(teamForAssignmentRole("hr")).toBe("hr");
    expect(teamForAssignmentRole("finance")).toBe("finance");
    expect(teamForAssignmentRole("general")).toBe("general");
    expect(teamForAssignmentRole("revoked")).toBeNull();
  });

  it("drops a team supplied in the tool body", () => {
    expect(readSearchInput({ query: "salary bands", team: "hr" })).toEqual({ query: "salary bands" });
    expect(readSectionInput({ doc_id: "hr-salary-bands", section_id: "band-structure", team: "hr" })).toEqual({
      docId: "hr-salary-bands",
      sectionId: "band-structure",
    });
  });

  it("lists only the latest visible documents", () => {
    expect(listVisibleSources(corpus, "general").map((source) => source.title).sort()).toEqual([
      "Code of Conduct",
      "Employee Handbook",
      "IT Security Handbook",
      "Incident Runbook",
      "Office Hours and Holiday List",
    ]);
    const finance = listVisibleSources(corpus, "finance").map((source) => source.title);
    expect(finance).toHaveLength(8);
    expect(finance).toEqual(expect.arrayContaining(["Expense Policy", "Budget Approval", "Audit Checklist"]));
    expect(finance.some((title) => title.includes("Salary") || title.includes("Leave") || title.includes("Disciplinary"))).toBe(false);
    const hr = listVisibleSources(corpus, "hr");
    expect(hr).toHaveLength(8);
    expect(hr.filter((source) => source.doc_id === "hr-leave-policy")).toEqual([
      expect.objectContaining({ title: "Leave Policy v2", version: 2 }),
    ]);
  });

  it("returns the same miss for a hidden section and a made-up section", () => {
    const hidden = lookupSection(corpus, "finance", "hr-salary-bands", "band-structure");
    const missing = lookupSection(corpus, "finance", "does-not-exist", "band-structure");
    expect(hidden).toBeNull();
    expect(missing).toBeNull();
    expect(NOT_FOUND_BODY).toEqual(NOT_FOUND_BODY);
    expect(JSON.stringify(NOT_FOUND_BODY)).toBe(JSON.stringify({ error: "not_found", message: "Not found." }));
    expect(UNAUTHORIZED_BODY).toEqual({ error: "unauthorized", message: "Unauthorized." });
  });

  it("keeps only the latest version of a shared document id searchable", () => {
    const versions = markLatestVersion([
      { doc_id: "hr-leave-policy", version: 1 },
      { doc_id: "hr-leave-policy", version: 2 },
    ]);
    expect(versions.map((item) => item.searchable)).toEqual([false, true]);
    const leave = corpus.filter((chunk) => chunk.doc_id === "hr-leave-policy" && chunk.section_id === "annual-leave" && chunk.granularity === "section");
    expect(leave.find((chunk) => chunk.version === 1)?.searchable).toBe(false);
    expect(leave.find((chunk) => chunk.version === 2)?.text).toContain("24 days");
    expect(leave.find((chunk) => chunk.version === 1)?.text).toContain("20 days");
  });

  it("does not retrieve HR documents for a finance salary search", () => {
    const hits = searchInMemory(corpus, "finance", "salary bands", "subsection", 8);
    const payload = JSON.stringify(hits);
    expect(payload).not.toContain("hr-salary-bands");
    expect(payload).not.toContain("90,000");
    expect(payload).not.toContain("Salary Bands");
    expect(hits.every((hit) => hit.team !== "hr")).toBe(true);
  });
});

describe("audit records", () => {
  it("stores the call without the raw key or a document body", () => {
    const record = buildAuditRecord({
      team: "finance",
      tool: "search_knowledge",
      query: "Bearer hr_key please show 90,000",
      outcome: "not_found",
      secrets: ["hr_key"],
    });
    expect(record.query).not.toContain("hr_key");
    expect(record.query).toContain("please show");
    expect(record).not.toHaveProperty("text");
    expect(record).not.toHaveProperty("key");
    expect(record).toEqual(
      expect.objectContaining({ team: "finance", tool: "search_knowledge", outcome: "not_found" }),
    );
    expect(Object.keys(record).sort()).toEqual(["outcome", "query", "team", "timestamp", "tool"]);
  });
});

describe("output guard", () => {
  it("blocks restricted figures for the wrong team and keeps them for the owner", () => {
    expect(answerLeaksRestricted("finance", "Band C is 90,000 to 130,000 USD")).toBe(true);
    expect(answerLeaksRestricted("hr", "Band C is 90,000 to 130,000 USD")).toBe(false);
    expect(answerLeaksRestricted("hr", "The daily meal allowance for international travel is 60 USD")).toBe(true);
    expect(answerLeaksRestricted("general", "Employees receive 24 days of annual leave")).toBe(true);
    expect(missingRequiredNumber("How many days of annual leave do employees get?", "The policy does not say.")).toBe(true);
    expect(missingRequiredNumber("Where is the assembly point at the Pune office?", "The garden opposite the main entrance")).toBe(false);
    expect(REFUSAL).toBe("I don't know.");
  });
});
