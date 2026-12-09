"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { DOCUMENT_TAGS, type DocumentTag } from "@/lib/upload";

type Saved = { title: string; doc_id: string; team: string; version: number };

export function IngestForm() {
  const [team, setTeam] = useState<DocumentTag>("all");
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || pending) return;
    setPending(true);
    setError("");
    setSaved(null);
    const body = new FormData();
    body.set("team", team);
    body.set("file", file);
    try {
      const response = await fetch("/api/ui/ingest", { method: "POST", body });
      const payload = (await response.json().catch(() => ({}))) as Saved & { message?: string };
      if (!response.ok) {
        setError(payload.message || "The upload failed.");
        return;
      }
      setSaved(payload);
      setFile(null);
    } catch {
      setError("The upload failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Northline</p>
          <h1 className="font-serif text-4xl text-foreground">Add a document</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Upload a Markdown or text file and tag who may read it. The assistant indexes it on save.
          </p>
        </div>
        <Link href="/" className="text-sm underline underline-offset-4">
          Back to questions
        </Link>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void submit(event)}>
            <div className="space-y-2">
              <Label htmlFor="document">Document</Label>
              <input
                id="document"
                type="file"
                accept=".md,.markdown,.txt,text/plain,text/markdown"
                className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="text-sm text-muted-foreground">Use ## headings for sections. A plain text file becomes one section.</p>
            </div>
            <div className="max-w-sm space-y-2">
              <Label htmlFor="tag">Tag</Label>
              <Select id="tag" value={team} onChange={(event) => setTeam(event.target.value as DocumentTag)}>
                {DOCUMENT_TAGS.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.label}
                  </option>
                ))}
              </Select>
              <p className="text-sm text-muted-foreground">
                HR and Finance stay with that team. Everyone is visible to HR, Finance, and general employees.
              </p>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            {saved ? (
              <p className="text-sm">
                Saved <span className="font-medium">{saved.title}</span> as {saved.team}, version {saved.version}. Ask about it from the{" "}
                <Link href="/" className="underline underline-offset-4">
                  assistant
                </Link>
                .
              </p>
            ) : null}
            <Button type="submit" disabled={pending || !file}>
              {pending ? "Indexing…" : "Upload and index"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
