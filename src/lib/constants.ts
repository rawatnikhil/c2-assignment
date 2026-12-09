export const REFUSAL = "I don't know.";

export const NOT_FOUND_BODY = {
  error: "not_found" as const,
  message: "Not found.",
};

export const UNAUTHORIZED_BODY = {
  error: "unauthorized" as const,
  message: "Unauthorized.",
};

export const SECTION_MIN_LATENCY_MS = 40;

export const AGENT_RESULT_LIMIT = 8;
export const HIT_AT_K = 5;
