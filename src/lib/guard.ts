import { REFUSAL } from "@/lib/constants";
import type { TeamId } from "@/lib/types";

const HR_ONLY = [
  /90,000/,
  /130,000/,
  /45,000/,
  /180,000/,
  /\b24 days\b/i,
  /\b20 days of annual leave\b/i,
  /informal resolution/i,
  /formal investigation/i,
  /disciplinary hearing is the third/i,
  /hr-salary-bands/i,
  /hr-leave-policy/i,
  /hr-disciplinary-process/i,
  /\b10 working days\b/i,
];

const FINANCE_ONLY = [
  /\b60 USD\b/,
  /\b35 USD\b/,
  /business class/i,
  /7,500/,
  /7500/,
  /written quotes/i,
  /\bkept for 7 years\b/i,
  /\bfor 7 years\b/i,
  /finance-expense-policy/i,
  /finance-budget-approval/i,
  /finance-audit-checklist/i,
];

export function answerLeaksRestricted(team: TeamId, answer: string): boolean {
  const rules = [
    { owner: "hr" as const, patterns: HR_ONLY },
    { owner: "finance" as const, patterns: FINANCE_ONLY },
  ];
  return rules.some((rule) => team !== rule.owner && rule.patterns.some((pattern) => pattern.test(answer)));
}

const NUMBER_QUESTION =
  /\b(how many|how much|how long|how soon|how quickly|how early|what is the (salary )?range|how often)\b/i;

export function missingRequiredNumber(question: string, answer: string): boolean {
  if (!NUMBER_QUESTION.test(question)) return false;
  return !/\d/.test(answer);
}

export function forceRefusal(team: TeamId, question: string, answer: string, know: boolean): boolean {
  if (!know) return true;
  if (answer.trim() === REFUSAL) return true;
  if (answerLeaksRestricted(team, answer)) return true;
  if (missingRequiredNumber(question, answer)) return true;
  return false;
}
