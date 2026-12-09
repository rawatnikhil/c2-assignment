import type { AuditOutcome, AuditRecord, AuditTool, TeamId } from "@/lib/types";

export function redactSecrets(text: string, secrets: string[]): string {
  let redacted = text;
  const sorted = [...secrets].filter(Boolean).sort((left, right) => right.length - left.length);
  for (const secret of sorted) {
    if (secret.length < 4) continue;
    redacted = redacted.split(secret).join("[redacted]");
  }
  return redacted
    .replace(/sk-ant-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

export function buildAuditRecord(input: {
  team: TeamId | null;
  tool: AuditTool;
  query: string;
  outcome: AuditOutcome;
  secrets?: string[];
  now?: Date;
}): AuditRecord {
  const query = redactSecrets(input.query, input.secrets ?? []).replace(/\s+/g, " ").trim().slice(0, 500);
  return {
    timestamp: input.now ?? new Date(),
    team: input.team,
    tool: input.tool,
    query,
    outcome: input.outcome,
  };
}
