const STOP = new Set([
  "a", "an", "the", "of", "to", "and", "for", "in", "on", "is", "are", "was", "were", "be", "been",
  "being", "do", "does", "did", "can", "could", "should", "would", "will", "just", "than", "then",
  "so", "if", "or", "at", "by", "as", "into", "about", "from", "with", "that", "this", "these",
  "those", "it", "its", "i", "me", "my", "we", "our", "you", "your", "they", "them", "their",
  "there", "here", "how", "what", "when", "where", "who", "whom", "which", "why", "not", "no",
  "yes", "have", "has", "had", "having", "must", "may", "might", "please", "tell", "show", "give",
  "get", "much", "many", "long", "soon", "quickly", "early", "often", "applies", "apply", "am", "im", "also", "only", "per",
  "any", "each", "someone", "something", "does", "up", "out", "over", "under", "again", "further",
  "once", "during", "before", "after", "above", "below", "between", "same", "such", "too", "very",
  "own", "same", "into", "because", "while", "until", "against", "through", "during",
]);

export function tokenize(text: string): string[] {
  const normalized = text.toLowerCase().replace(/,/g, "");
  const tokens = normalized.match(/[a-z0-9]+/g) ?? [];
  const kept: string[] = [];
  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      kept.push(token);
      continue;
    }
    if (token.length < 2 || STOP.has(token)) continue;
    kept.push(token);
  }
  return kept;
}

export function uniqueTokens(text: string): string[] {
  return [...new Set(tokenize(text))];
}
