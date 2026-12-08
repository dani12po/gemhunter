// MCP output sanitizer — prevents prompt injection from on-chain string fields.
// Recursively sanitizes all string values using InputSanitizer.
// Recursion depth is capped at 10 to prevent stack overflow on adversarial input.

import { InputSanitizer } from '../ai/promptBuilder';

export function sanitizeMcpOutput(data: unknown, _depth = 0): unknown {
  if (_depth > 10) return data;

  if (typeof data === 'string') {
    return InputSanitizer.sanitize(data, 2000);
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeMcpOutput(item, _depth + 1));
  }

  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      result[key] = sanitizeMcpOutput(value, _depth + 1);
    }
    return result;
  }

  // number, boolean, null, undefined, bigint — pass through unchanged
  return data;
}
