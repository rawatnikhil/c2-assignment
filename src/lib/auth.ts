import { createHash, timingSafeEqual } from "crypto";
import { teamForRole } from "@/lib/roles";
import type { TeamId } from "@/lib/types";

export type ApiKeyRecord = {
  label: string;
  key_hash: string;
  team: TeamId;
  revoked: boolean;
};

const KEY_SPECS: {
  label: string;
  env: string;
  fallback: string;
  team: TeamId;
  revoked: boolean;
}[] = [
  {
    label: "hr",
    env: "API_KEY_HR",
    fallback: "hr_key",
    team: "hr",
    revoked: false,
  },
  {
    label: "finance",
    env: "API_KEY_FINANCE",
    fallback: "finance_key",
    team: "finance",
    revoked: false,
  },
  {
    label: "general",
    env: "API_KEY_GENERAL",
    fallback: "general_key",
    team: "general",
    revoked: false,
  },
  {
    label: "revoked",
    env: "API_KEY_REVOKED",
    fallback: "revoked_key",
    team: "hr",
    revoked: true,
  },
];

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function keyRecordsFromEnv(
  env: Record<string, string | undefined> = process.env,
): ApiKeyRecord[] {
  return KEY_SPECS.map((spec) => ({
    label: spec.label,
    team: spec.team,
    revoked: spec.revoked,
    key_hash: hashApiKey(spec.fallback),
  }));
}

export function teamForAssignmentRole(role: string): TeamId | null {
  return teamForRole(role);
}

export function secretValues(env: NodeJS.ProcessEnv = process.env): string[] {
  const names = [
    "API_KEY_HR",
    "API_KEY_FINANCE",
    "API_KEY_GENERAL",
    "API_KEY_REVOKED",
    "OPENAI_API_KEY",
    "KNOWLEDGE_API_KEY",
  ];
  return names
    .map((name) => env[name] || "")
    .filter((value) => value.length > 3 && !value.startsWith("your-"));
}

function hashesMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function authorize(
  rawKey: string | null,
  records: ApiKeyRecord[],
): { ok: true; team: TeamId; label: string } | { ok: false } {
  if (!rawKey) return { ok: false };
  const hash = hashApiKey(rawKey.trim());
  const record = records.find((item) => hashesMatch(item.key_hash, hash));
  if (!record || record.revoked) return { ok: false };
  return { ok: true, team: record.team, label: record.label };
}

export function readBearer(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header.trim());
  return match ? match[1] : null;
}

export function apiKeyFromRequest(request: Request): string | null {
  const direct = request.headers.get("x-api-key");
  if (direct?.trim()) return direct.trim();
  return readBearer(request.headers.get("authorization"));
}

export function readSearchInput(body: unknown): { query: string } {
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return { query: typeof record.query === "string" ? record.query : "" };
}

export function readSectionInput(body: unknown): {
  docId: string;
  sectionId: string;
} {
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    docId: typeof record.doc_id === "string" ? record.doc_id : "",
    sectionId: typeof record.section_id === "string" ? record.section_id : "",
  };
}
