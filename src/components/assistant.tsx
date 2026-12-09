"use client";

import { BookOpen, Send, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  ASSIGNMENT_ROLES,
  isAssignmentRole,
  type AssignmentRoleId,
} from "@/lib/roles";

type Citation = {
  doc_id: string;
  title: string;
  section: string;
  chapter?: string;
  version: number;
  date: string;
};

type Message = {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
  refused?: boolean;
};

type Source = {
  doc_id: string;
  title: string;
  team: string;
  version: number;
  date: string;
};

const STORAGE_KEY = "knowledge-role";
const SUGGESTIONS = [
  "What are the office hours?",
  "How long must passwords be?",
  "How soon must a lost laptop be reported?",
];

export function Assistant() {
  const [role, setRole] = useState<AssignmentRoleId>("general");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [sourceError, setSourceError] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (isAssignmentRole(saved)) setRole(saved);
  }, []);

  const selected =
    ASSIGNMENT_ROLES.find((item) => item.id === role) ?? ASSIGNMENT_ROLES[2];

  function changeRole(next: string) {
    if (!isAssignmentRole(next)) return;
    setRole(next);
    sessionStorage.setItem(STORAGE_KEY, next);
    setMessages([]);
    setSources(null);
    setSourceError("");
  }

  async function loadSources() {
    setSourceError("");
    const response = await fetch("/api/ui/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      sources?: Source[];
      message?: string;
    };
    if (!response.ok) {
      setSourceError(payload.message || "Documents could not be listed.");
      setSources(null);
      return;
    }
    setSources(payload.sources || []);
  }

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setPending(true);
    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setQuestion("");
    try {
      const response = await fetch("/api/ui/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, question: trimmed }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        citations?: Citation[];
        refused?: boolean;
        message?: string;
      };
      if (!response.ok) {
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: payload.message || "The request failed.",
            refused: true,
          },
        ]);
        return;
      }
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: payload.answer || "I don't know.",
          citations: payload.citations || [],
          refused: payload.refused,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        { role: "assistant", text: "The request failed.", refused: true },
      ]);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Northline
          </p>
          <h1 className="font-serif text-4xl text-foreground">
            Knowledge assistant
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Answers come from the documents this role can read. Every answer
            cites the section it used.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/ingest" className="text-sm underline underline-offset-4">
            Add a document
          </Link>
          <Badge>{selected.label}</Badge>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            Role
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="max-w-sm space-y-2">
            <Label htmlFor="role">Work as</Label>
            <Select
              id="role"
              value={role}
              onChange={(event) => changeRole(event.target.value)}
            >
              {ASSIGNMENT_ROLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </div>
          <p className="text-sm text-muted-foreground">
            {selected.description}
          </p>
          <p className="text-sm text-muted-foreground">
            This is an assignment demo, so the roles are static. You only choose
            a role. The server maps that role to its access policy and does not
            take a team from the question.
          </p>
        </CardContent>
      </Card>

      <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card className="flex min-h-128 flex-col">
          <CardHeader>
            <CardTitle>Ask</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-4">
            <ScrollArea className="h-112 rounded-lg border border-border bg-background/60">
              <div className="space-y-4 p-4">
                {messages.length === 0 ? (
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>Try a question the shared documents can answer.</p>
                    <div className="flex flex-wrap gap-2">
                      {SUGGESTIONS.map((suggestion) => (
                        <Button
                          key={suggestion}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void ask(suggestion)}
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {messages.map((message, index) => (
                  <article
                    key={`${message.role}-${index}`}
                    className="space-y-2"
                  >
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      {message.role === "user" ? "You" : "Assistant"}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6">
                      {message.text}
                    </p>
                    {message.citations && message.citations.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {message.citations.map((citation) => (
                          <Badge
                            key={`${citation.doc_id}-${citation.section}`}
                            variant="secondary"
                          >
                            {citation.chapter
                              ? `${citation.title} · ${citation.section}`
                              : `${citation.title} · ${citation.section}`}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </article>
                ))}
                {pending ? (
                  <p className="text-sm text-muted-foreground">
                    Looking through the documents…
                  </p>
                ) : null}
              </div>
            </ScrollArea>
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void ask(question);
              }}
            >
              <Label htmlFor="question">Question</Label>
              <Textarea
                id="question"
                value={question}
                placeholder="Ask about a policy, and the assistant will cite the section."
                onChange={(event) => setQuestion(event.target.value)}
              />
              <Button type="submit" disabled={pending || !question.trim()}>
                <Send className="h-4 w-4" />
                Ask
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4" />
              Documents you can see
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void loadSources()}
            >
              List sources
            </Button>
            {sourceError ? (
              <p className="text-sm text-destructive">{sourceError}</p>
            ) : null}
            <Separator />
            {sources ? (
              <ul className="space-y-3 text-sm">
                {sources.map((source) => (
                  <li key={source.doc_id}>
                    <p className="font-medium">{source.title}</p>
                    <p className="text-muted-foreground">
                      {source.team} · v{source.version} · {source.date}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                The list includes only the latest version this role can read.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
