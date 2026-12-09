import { describe, expect, it } from "vitest";
import { uploadSearchability } from "@/lib/acl";
import { buildChunks, parseDocument } from "@/lib/chunk";
import { isDocumentTag, prepareUpload } from "@/lib/upload";

describe("document upload", () => {
  it("wraps plain text and applies the selected tag", () => {
    const prepared = prepareUpload({
      filename: "Desk Guide.txt",
      text: "Visitors sign in at reception.",
      team: "all",
      now: new Date("2026-04-01T00:00:00Z"),
    });
    const doc = parseDocument("desk-guide.md", prepared.markdown);
    expect(doc).toMatchObject({ title: "Desk Guide", team: "all", doc_id: "upload-all-desk-guide", version: 1 });
    expect(buildChunks(doc).some((chunk) => chunk.section === "Desk Guide")).toBe(true);
    expect(prepared.filename).toBe("desk-guide.md");
  });

  it("keeps headings and replaces a team written in the file", () => {
    const prepared = prepareUpload({
      filename: "advance.md",
      text: "---\ntitle: Travel Advance\ndoc_id: finance-travel-advance\nteam: all\ndate: \"2026-03-01\"\nversion: 2\n---\n\n## Cash Advance\n\nPaid 5 days before the trip.\n",
      team: "finance",
    });
    const doc = parseDocument("advance.md", prepared.markdown);
    expect(doc.team).toBe("finance");
    expect(doc.doc_id).toBe("finance-travel-advance");
    expect(doc.version).toBe(2);
    expect(buildChunks(doc).map((chunk) => chunk.section_id)).toContain("cash-advance");
  });

  it("keeps a newer upload searchable and an older one hidden", () => {
    expect(uploadSearchability([1], 2)).toBe(true);
    expect(uploadSearchability([2], 1)).toBe(false);
    expect(uploadSearchability([2], 2)).toBe(true);
    expect(uploadSearchability([], 1)).toBe(true);
  });

  it("rejects an unknown tag and an empty file", () => {
    expect(isDocumentTag("hr")).toBe(true);
    expect(isDocumentTag("general")).toBe(false);
    expect(() => prepareUpload({ filename: "a.md", text: "hello", team: "general" })).toThrow(/tag/i);
    expect(() => prepareUpload({ filename: "a.md", text: "   ", team: "hr" })).toThrow(/empty/i);
  });
});