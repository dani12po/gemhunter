/**
 * Narrative classifier for token names and symbols.
 *
 * GH-F03 fix: replaces three duplicated substring-match copies in
 * useScanner.ts, TokenScanner.tsx, and TokenCard.tsx with a single
 * word-boundary (\\b) regex tokenizer.
 *
 * Rules:
 * - Tokenise on word boundaries (\b) so "Rain" ≠ AI, "Education" ≠ Meme.
 * - Token name is weighted higher than symbol (checked first).
 * - Minimum threshold: 1 matching keyword.
 * - Default: 'Uncategorized' (not "New Token").
 */

export interface NarrativeResult {
  id: string;
  label: string;
}

interface NarrativeDef {
  id: string;
  label: string;
  /** Lowercase keywords — matched as full words via \b...\b */
  keywords: string[];
}

const NARRATIVES: NarrativeDef[] = [
  {
    id: 'ai',
    label: 'AI',
    keywords: ['ai', 'agent', 'gpt', 'llm', 'ml', 'neural', 'agi', 'chatbot'],
  },
  {
    id: 'meme',
    label: 'Meme',
    keywords: ['pepe', 'doge', 'shib', 'meme', 'inu', 'cat', 'frog', 'wojak', 'bonk', 'floki'],
  },
  {
    id: 'rwa',
    label: 'RWA',
    // "real world" is two words — handled via phrase matching below
    keywords: ['rwa', 'asset', 'realty', 'estate', 'gold', 'silver'],
  },
  {
    id: 'gaming',
    label: 'Gaming',
    keywords: ['game', 'gaming', 'play', 'nft', 'p2e', 'quest', 'arena', 'metaverse'],
  },
  {
    id: 'defi',
    label: 'DeFi',
    keywords: ['defi', 'swap', 'yield', 'farm', 'lend', 'borrow', 'vault', 'liquidity', 'amm'],
  },
  {
    id: 'depin',
    label: 'DePIN',
    keywords: ['depin', 'node', 'network', 'infra', 'mesh', 'wifi', 'iot'],
  },
  {
    id: 'social',
    label: 'Social',
    keywords: ['social', 'friend', 'chat', 'dao', 'community'],
  },
];

/** Phrases that span word boundaries (multi-word). */
const PHRASE_NARRATIVES: Array<{ id: string; phrase: string }> = [
  { id: 'rwa', phrase: 'real world' },
  { id: 'ai', phrase: 'ai agent' },
];

const UNCATEGORIZED: NarrativeResult = { id: 'uncategorized', label: 'Uncategorized' };

/**
 * Extract the set of lowercase words from a string using \b word-boundary splitting.
 */
function tokenize(text: string): Set<string> {
  const words = text.toLowerCase().match(/\b[a-z0-9]+\b/g) ?? [];
  return new Set(words);
}

/**
 * Classify a token by name and symbol into a narrative category.
 * Returns the first matching narrative (priority order: AI → Meme → RWA → Gaming → DeFi → DePIN → Social).
 * Falls back to { id: 'uncategorized', label: 'Uncategorized' }.
 */
export function classifyNarrative(token: { name: string; symbol: string }): NarrativeResult {
  const nameLower = (token.name ?? '').toLowerCase();
  const symbolLower = (token.symbol ?? '').toLowerCase();
  const nameWords = tokenize(nameLower);
  const symbolWords = tokenize(symbolLower);

  // Phrase matching first (higher specificity)
  for (const { id, phrase } of PHRASE_NARRATIVES) {
    if (nameLower.includes(phrase) || symbolLower.includes(phrase)) {
      const def = NARRATIVES.find((n) => n.id === id)!;
      return { id: def.id, label: def.label };
    }
  }

  // Word-boundary keyword matching — name has priority
  for (const { id, label, keywords } of NARRATIVES) {
    // Check name first (higher weight)
    for (const kw of keywords) {
      if (nameWords.has(kw)) return { id, label };
    }
    // Then symbol
    for (const kw of keywords) {
      if (symbolWords.has(kw)) return { id, label };
    }
  }

  return UNCATEGORIZED;
}
