import { recordAudit } from "@/lib/audit-log";
import { apiKeyFromRequest, authorize, keyRecordsFromEnv, teamForAssignmentRole } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { UNAUTHORIZED_BODY } from "@/lib/constants";
import type { AuditTool, TeamId } from "@/lib/types";

const KEY_MESSAGE = "The language model rejected the API key. Set OPENAI_API_KEY in .env.";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

function readStatus(error: unknown, seen = new Set<unknown>()): number | null {
  if (!error || typeof error !== "object" || seen.has(error)) return null;
  seen.add(error);
  const record = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
    cause?: unknown;
  };
  for (const value of [record.status, record.statusCode, record.response?.status]) {
    if (typeof value === "number" && Number.isInteger(value)) return value;
    if (typeof value === "string" && /^\d{3}$/.test(value)) return Number(value);
  }
  const fromCause = readStatus(record.cause, seen);
  if (fromCause != null) return fromCause;
  const match = /\b([45]\d{2})\b/.exec(errorText(error));
  return match ? Number(match[1]) : null;
}

function readCode(error: unknown, seen = new Set<unknown>()): string | null {
  if (!error || typeof error !== "object" || seen.has(error)) return null;
  seen.add(error);
  const record = error as { code?: unknown; error?: { code?: unknown }; cause?: unknown };
  const code = record.code ?? record.error?.code;
  if (typeof code === "string" && /^[a-z0-9_.-]+$/i.test(code)) return code;
  const fromCause = readCode(record.cause, seen);
  if (fromCause) return fromCause;
  const match = /"code"\s*:\s*"([a-z0-9_.-]+)"/i.exec(errorText(error));
  return match ? match[1] : null;
}

export function isAuthFailure(error: unknown): boolean {
  if (readStatus(error) === 401) return true;
  const code = readCode(error);
  if (code === "invalid_api_key" || code === "authentication_error") return true;
  const message = errorText(error);
  if (/OPENAI_API_KEY is not configured/i.test(message)) return true;
  if (/incorrect api key|invalid api key|invalid_api_key/i.test(message)) return true;
  return /\b401\b/.test(message);
}

export function redactProviderFailure(error: unknown): string {
  const status = readStatus(error);
  const code = readCode(error);
  const parts = [
    status != null ? `status=${status}` : "status=unknown",
    code ? `code=${code}` : null,
  ].filter((part): part is string => Boolean(part));
  return parts.join(" ");
}

export function publicError(error: unknown): string {
  if (isAuthFailure(error)) return KEY_MESSAGE;
  const message = errorText(error);
  if (/Mongo|ECONNREFUSED|Server selection|not reachable/i.test(message)) {
    return "MongoDB is not reachable. Start it with docker compose up, or set MONGODB_URI.";
  }
  return "The assistant could not complete the request.";
}

async function auditUnauthorized(tool: AuditTool, query: string): Promise<void> {
  await Promise.race([
    recordAudit({ team: null, tool, query, outcome: "unauthorized" }).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

export async function requireTeam(
  request: Request,
  tool: AuditTool,
  query: string,
  options?: { auditUnauthorized?: boolean },
): Promise<{ team: TeamId } | Response> {
  const auth = authorize(apiKeyFromRequest(request), keyRecordsFromEnv());
  if (!auth.ok) {
    if (options?.auditUnauthorized !== false) await auditUnauthorized(tool, query);
    return Response.json(UNAUTHORIZED_BODY, { status: 401 });
  }
  try {
    await ensureReady();
  } catch (error) {
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
  return { team: auth.team };
}

export function readRole(body: unknown): string {
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return typeof record.role === "string" ? record.role : "";
}

export async function requireAssignmentRole(role: string): Promise<{ team: TeamId } | Response> {
  const team = teamForAssignmentRole(role);
  if (!team) {
    return Response.json({ error: "bad_request", message: "Choose HR, Finance, or General employee." }, { status: 400 });
  }
  try {
    await ensureReady();
  } catch (error) {
    return Response.json({ error: "error", message: publicError(error) }, { status: 503 });
  }
  return { team };
}
