// Prompt construction and input sanitization for GEM HUNTER AI module.
// All on-chain/user inputs must be sanitized before inclusion in prompts
// to prevent prompt injection attacks from untrusted token metadata.

export class InputSanitizer {
  /**
   * Sanitize an untrusted string for safe inclusion in an LLM prompt.
   * - Strips HTML tags
   * - Removes control characters (newlines, carriage returns, tabs, etc.)
   * - Removes known prompt injection patterns
   * - Truncates to maxLength (default 2000)
   */
  static sanitize(input: string, maxLength: number = 2000): string {
    let s = input;

    // Strip HTML tags
    s = s.replace(/<[^>]*>/g, '');

    // Remove control characters (0x00–0x1F, 0x7F) including newlines and carriage returns
    // eslint-disable-next-line no-control-regex
    s = s.replace(/[\x00-\x1F\x7F]/g, ' ');

    // Remove prompt injection patterns (case-insensitive)
    const injectionPatterns = [
      /ignore\s+previous\s+instructions?/gi,
      /ignore\s+previous/gi,
      /system\s*:/gi,
      /user\s*:/gi,
      /assistant\s*:/gi,
      /\[INST\]/gi,
      /\[\/INST\]/gi,
      /<<SYS>>/gi,
      /<\/SYS>/gi,
      /<<\/SYS>>/gi,
      /\[SYSTEM\]/gi,
    ];

    for (const pattern of injectionPatterns) {
      s = s.replace(pattern, '');
    }

    // Collapse multiple spaces
    s = s.replace(/\s{2,}/g, ' ').trim();

    // Truncate
    if (s.length > maxLength) {
      s = s.slice(0, maxLength);
    }

    return s;
  }
}

const SYSTEM_INSTRUCTION =
  'You are a crypto analytics assistant. Never predict prices, never recommend buying or selling. ' +
  "Cite only the provided data. If asked about anything outside the provided evidence, say you don't have that information.";

export function buildTokenAnalysisPrompt(
  tokenAddress: string,
  tokenName: string,
  tokenSymbol: string,
  marketData: Record<string, unknown>,
  riskFindings: Array<{ id: string; severity: string; title: string; description: string }>,
): string {
  const safeName = InputSanitizer.sanitize(tokenName, 100);
  const safeSymbol = InputSanitizer.sanitize(tokenSymbol, 50);
  const safeAddress = InputSanitizer.sanitize(tokenAddress, 100);

  const marketLines = Object.entries(marketData)
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`)
    .join('\n');

  const riskLines = riskFindings
    .map(
      (f) =>
        `  [${f.severity.toUpperCase()}] ${InputSanitizer.sanitize(f.title, 100)}: ${InputSanitizer.sanitize(f.description, 200)}`,
    )
    .join('\n');

  return [
    SYSTEM_INSTRUCTION,
    '',
    `Token: ${safeSymbol} (${safeName})`,
    `Address: ${safeAddress}`,
    '',
    'Market Data:',
    marketLines || '  (no market data available)',
    '',
    'Risk Findings:',
    riskLines || '  (no risk findings)',
    '',
    'Provide a concise analysis of this token based solely on the data above.',
  ].join('\n');
}

export function buildWalletSummaryPrompt(
  walletAddress: string,
  tokenCount: number,
  totalValueUsd: number,
): string {
  // walletAddress is accepted for API compatibility but is NOT embedded in the prompt —
  // wallet addresses are quota keys only and are never forwarded to the inference model.
  void walletAddress;

  return [
    SYSTEM_INSTRUCTION,
    '',
    'Portfolio summary for the requested wallet:',
    `Token count: ${tokenCount}`,
    `Estimated total value: $${totalValueUsd.toFixed(2)} USD`,
    '',
    'Provide a concise summary of this wallet portfolio based solely on the data above.',
  ].join('\n');
}

export function buildScoreExplanationPrompt(
  opportunityScore: number,
  opportunityReasons: string[],
  opportunityConfidence: string,
  riskScore: number,
  riskReasons: string[],
  riskConfidence: string,
): string {
  const oppReasonLines = opportunityReasons
    .map((r) => `  - ${InputSanitizer.sanitize(r, 200)}`)
    .join('\n');

  const riskReasonLines = riskReasons
    .map((r) => `  - ${InputSanitizer.sanitize(r, 200)}`)
    .join('\n');

  return [
    SYSTEM_INSTRUCTION,
    '',
    `Opportunity Score: ${opportunityScore}/100 (confidence: ${opportunityConfidence})`,
    'Opportunity Factors:',
    oppReasonLines || '  (no factors available)',
    '',
    `Risk Score: ${riskScore}/100 (confidence: ${riskConfidence})`,
    'Risk Factors:',
    riskReasonLines || '  (no factors available)',
    '',
    'Explain what these scores mean based solely on the factors listed above.',
  ].join('\n');
}
