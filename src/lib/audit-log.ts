import { buildAuditRecord } from "@/lib/audit";
import { secretValues } from "@/lib/auth";
import { getDb } from "@/lib/mongo";
import type { AuditOutcome, AuditTool, TeamId } from "@/lib/types";

export async function recordAudit(input: {
  team: TeamId | null;
  tool: AuditTool;
  query: string;
  outcome: AuditOutcome;
}): Promise<void> {
  const record = buildAuditRecord({ ...input, secrets: secretValues() });
  const db = await getDb();
  await db.collection("audit_logs").insertOne(record);
}
