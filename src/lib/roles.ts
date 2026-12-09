import type { TeamId } from "@/lib/types";

export const ASSIGNMENT_ROLES = [
  { id: "hr", label: "HR", description: "HR documents and shared documents" },
  { id: "finance", label: "Finance", description: "Finance documents and shared documents" },
  { id: "general", label: "General employee", description: "Shared documents only" },
] as const;

export type AssignmentRoleId = (typeof ASSIGNMENT_ROLES)[number]["id"];

const ROLE_TEAMS: Record<AssignmentRoleId, TeamId> = {
  hr: "hr",
  finance: "finance",
  general: "general",
};

export function isAssignmentRole(value: unknown): value is AssignmentRoleId {
  return ASSIGNMENT_ROLES.some((role) => role.id === value);
}

export function teamForRole(role: string): TeamId | null {
  if (!isAssignmentRole(role)) return null;
  return ROLE_TEAMS[role];
}
