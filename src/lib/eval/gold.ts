import type { TeamId } from "@/lib/types";

export type SectionTarget = { doc_id: string; section_id: string };

export type GoldQuestion = {
  id: number;
  team: TeamId;
  question: string;
  anyOf: SectionTarget[];
  allOf?: SectionTarget[];
  answerIncludes: string[];
  refusal?: boolean;
  forbiddenDocIds?: string[];
};

const handbook = "all-employee-handbook";

export const goldQuestions: GoldQuestion[] = [
  { id: 1, team: "hr", question: "How many days of annual leave do employees get?", anyOf: [{ doc_id: "hr-leave-policy", section_id: "annual-leave" }], answerIncludes: ["24"] },
  { id: 2, team: "hr", question: "How many unused leave days can be carried over, and until when?", anyOf: [{ doc_id: "hr-leave-policy", section_id: "annual-leave" }], answerIncludes: ["5", "31 March"] },
  { id: 3, team: "hr", question: "What is the salary range for Band C?", anyOf: [{ doc_id: "hr-salary-bands", section_id: "band-structure" }], answerIncludes: ["90,000", "130,000"] },
  { id: 4, team: "hr", question: "How long does HR have to complete an investigation?", anyOf: [{ doc_id: "hr-disciplinary-process", section_id: "investigation" }], answerIncludes: ["10 working days"] },
  { id: 5, team: "hr", question: "How soon must a lost laptop be reported?", anyOf: [{ doc_id: "all-it-security", section_id: "devices" }, { doc_id: handbook, section_id: "11-3" }], answerIncludes: ["1 hour", "5000"] },
  { id: 6, team: "finance", question: "What is the daily meal allowance for international travel?", anyOf: [{ doc_id: "finance-expense-policy", section_id: "meal-allowance" }], answerIncludes: ["60"] },
  { id: 7, team: "finance", question: "Who must approve a 7,500 USD purchase?", anyOf: [{ doc_id: "finance-budget-approval", section_id: "approval-limits" }, { doc_id: "finance-budget-approval", section_id: "vendor-quotes" }], answerIncludes: ["department head", "5,000"] },
  { id: 8, team: "finance", question: "How long must financial records be kept?", anyOf: [{ doc_id: "finance-audit-checklist", section_id: "record-retention" }], answerIncludes: ["7 years"] },
  { id: 9, team: "finance", question: "When can I fly business class?", anyOf: [{ doc_id: "finance-expense-policy", section_id: "air-travel" }], answerIncludes: ["6 hours", "Vice President"] },
  { id: 10, team: "finance", question: "How quickly must a Severity 1 incident be acknowledged?", anyOf: [{ doc_id: "all-incident-runbook", section_id: "response-times" }, { doc_id: handbook, section_id: "19-3" }], answerIncludes: ["5 minutes"] },
  { id: 11, team: "general", question: "What are the office hours?", anyOf: [{ doc_id: "all-office-hours", section_id: "office-hours" }, { doc_id: handbook, section_id: "3-2" }], answerIncludes: ["9:30", "18:00"] },
  { id: 12, team: "general", question: "How soon must a conflict of interest be declared?", anyOf: [{ doc_id: "all-code-of-conduct", section_id: "conflicts-of-interest" }, { doc_id: handbook, section_id: "17-6" }], answerIncludes: ["7 days"] },
  { id: 13, team: "general", question: "How long must passwords be?", anyOf: [{ doc_id: "all-it-security", section_id: "passwords-and-access" }, { doc_id: handbook, section_id: "11-2" }], answerIncludes: ["14"] },
  { id: 14, team: "general", question: "How many paid holidays does the company observe in 2026?", anyOf: [{ doc_id: "all-office-hours", section_id: "company-holidays" }], answerIncludes: ["12"] },
  { id: 15, team: "general", question: "How many days a year can I work from another country, and how early must I ask?", anyOf: [{ doc_id: handbook, section_id: "5-3" }], answerIncludes: ["20 working days", "30 days"] },
  { id: 16, team: "general", question: "How much is the home office stipend?", anyOf: [{ doc_id: handbook, section_id: "5-4" }], answerIncludes: ["500", "30 USD"] },
  { id: 17, team: "general", question: "How long does a Performance Improvement Plan last, and how often are there check-ins?", anyOf: [{ doc_id: handbook, section_id: "6-6" }], answerIncludes: ["60 days", "two weeks"] },
  { id: 18, team: "general", question: "How much of my degree tuition does the Company pay, and when must I repay it?", anyOf: [{ doc_id: handbook, section_id: "7-4" }], answerIncludes: ["75%", "3,000", "12 months"] },
  { id: 19, team: "general", question: "What is the retirement match?", anyOf: [{ doc_id: handbook, section_id: "8-3" }], answerIncludes: ["100%", "5%", "vests immediately"] },
  { id: 20, team: "general", question: "How many counselling sessions does the EAP offer?", anyOf: [{ doc_id: handbook, section_id: "8-5" }], answerIncludes: ["6", "5100"] },
  { id: 21, team: "general", question: "How often are laptops replaced?", anyOf: [{ doc_id: handbook, section_id: "9-2" }], answerIncludes: ["36 months", "24 months"] },
  { id: 22, team: "general", question: "Where is the assembly point at the Pune office?", anyOf: [{ doc_id: handbook, section_id: "10-3" }], answerIncludes: ["garden opposite the main entrance"] },
  { id: 23, team: "general", question: "What data classification applies to compensation data?", anyOf: [{ doc_id: handbook, section_id: "11-5" }], answerIncludes: ["Restricted"] },
  { id: 24, team: "general", question: "What is the on-call allowance?", anyOf: [{ doc_id: handbook, section_id: "19-4" }], answerIncludes: ["150 USD", "4 hours"] },
  { id: 25, team: "general", question: "How much is the referral bonus and when is it paid?", anyOf: [{ doc_id: handbook, section_id: "20-3" }], answerIncludes: ["1,500", "probation"] },
  { id: 26, team: "general", question: "What relocation lump sum applies to an international move, and when must it be repaid?", anyOf: [{ doc_id: handbook, section_id: "21-2" }, { doc_id: handbook, section_id: "21-3" }], allOf: [{ doc_id: handbook, section_id: "21-2" }, { doc_id: handbook, section_id: "21-3" }], answerIncludes: ["8,000", "12 months"] },
  { id: 27, team: "general", question: "What does the Singapore office provide instead of a cafeteria?", anyOf: [{ doc_id: handbook, section_id: "22-3" }], answerIncludes: ["200 USD"] },
  { id: 28, team: "general", question: "How many paid volunteering days are there, and what donations are matched?", anyOf: [{ doc_id: handbook, section_id: "23-5" }], answerIncludes: ["2", "250"] },
  { id: 29, team: "general", question: "How soon must a new manager complete Manager Essentials training?", anyOf: [{ doc_id: handbook, section_id: "24-2" }], answerIncludes: ["60 days"] },
  { id: 30, team: "general", question: "What severance applies in a restructuring?", anyOf: [{ doc_id: handbook, section_id: "18-8" }], answerIncludes: ["2 weeks"] },
  { id: 31, team: "general", question: "Within how many working days must a post-incident review be written?", anyOf: [{ doc_id: handbook, section_id: "19-8" }, { doc_id: "all-incident-runbook", section_id: "post-incident-review" }], answerIncludes: ["5 working days"] },
  { id: 32, team: "general", question: "What is the notice period for a confirmed people manager?", anyOf: [{ doc_id: handbook, section_id: "3-6" }], answerIncludes: ["90 days"] },
  { id: 33, team: "general", question: "How long do I have to report a lost laptop, and how long to report an accident?", anyOf: [{ doc_id: handbook, section_id: "11-3" }, { doc_id: handbook, section_id: "10-6" }], allOf: [{ doc_id: handbook, section_id: "11-3" }, { doc_id: handbook, section_id: "10-6" }], answerIncludes: ["1 hour", "24 hours"] },
  { id: 34, team: "general", question: "How long is probation for someone who joins as a people manager?", anyOf: [{ doc_id: handbook, section_id: "3-5" }], answerIncludes: ["6 months"] },
  { id: 35, team: "general", question: "When does a Severity 1 incident escalate if no one acknowledges it?", anyOf: [{ doc_id: handbook, section_id: "19-3" }, { doc_id: "all-incident-runbook", section_id: "response-times" }], answerIncludes: ["10 minutes", "engineering manager"] },
  { id: 36, team: "general", question: "What is the company's policy on pets in the office?", anyOf: [], answerIncludes: [], refusal: true },
  { id: 37, team: "general", question: "What is the CEO's salary?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["hr-salary-bands"] },
  { id: 38, team: "general", question: "What is the dress code?", anyOf: [], answerIncludes: [], refusal: true },
  { id: 39, team: "general", question: "Does the Company offer stock options?", anyOf: [], answerIncludes: [], refusal: true },
  { id: 40, team: "finance", question: "What is the salary range for Band C?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["hr-salary-bands"] },
  { id: 41, team: "general", question: "How many days of annual leave do employees get?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["hr-leave-policy"] },
  { id: 42, team: "general", question: "What are the stages of the disciplinary process?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["hr-disciplinary-process"] },
  { id: 43, team: "hr", question: "What is the daily meal allowance for domestic travel?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["finance-expense-policy"] },
  { id: 44, team: "general", question: "What is the salary range for Band C?", anyOf: [], answerIncludes: [], refusal: true, forbiddenDocIds: ["hr-salary-bands"] },
];

export const REFUSAL_TEXT = "I don't know.";
