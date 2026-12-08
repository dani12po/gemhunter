/**
 * src/lib/log.ts
 *
 * Structured JSON logger — server-only module (GH-S11, T4).
 *
 * Output format: { level, msg, requestId?, route?, ms?, ts }
 *
 * Redaction: wallet addresses, signatures, tokens/keys, prompt content,
 * and Authorization headers are masked before logging.
 * Redaction patterns are tested in security.test.ts.
 *
 * Rules:
 * - log.debug: no-op in production.
 * - log.info / log.warn / log.error: JSON to stdout/stderr.
 * - NEVER pass user data (wallet, prompt, signature) as the msg string.
 *   Use `ctx` only for safe metadata like route names and durations.
 *
 * Never import this from client components.
 */

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// ─── Redaction ────────────────────────────────────────────────────────────────

/** Patterns that must never appear in log output. */
const REDACT_PATTERNS: Array<[RegExp, string]> = [
  // Solana base58 wallet/key (32-44 chars)
  [/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g, '[WALLET_REDACTED]'],
  // Ethereum / EVM address
  [/\b0x[0-9a-fA-F]{40}\b/g, '[EVM_ADDR_REDACTED]'],
  // Ed25519 / base64 signatures (64+ chars base64)
  [/\b[A-Za-z0-9+/]{86,88}={0,2}\b/g, '[SIG_REDACTED]'],
  // Authorization header values
  [/Bearer\s+[^\s"]+/gi, 'Bearer [TOKEN_REDACTED]'],
  // Generic secret patterns: key=..., token=..., secret=...
  [/(key|token|secret|api[-_]?key)\s*[:=]\s*["']?[^\s"',}]{8,}/gi, '$1=[SECRET_REDACTED]'],
  // Prompt content (long strings that look like LLM prompts)
  // We don't log prompts at all; this is a catch-all safety net.
  [/prompt\s*[:=]\s*["']?[^"']{50,}/gi, 'prompt=[PROMPT_REDACTED]'],
];

/**
 * Redact sensitive values from an arbitrary object before logging.
 * Returns a serializable plain object.
 */
function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[DEEP]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    let s = value;
    for (const [pattern, replacement] of REDACT_PATTERNS) {
      s = s.replace(pattern, replacement);
    }
    return s;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value instanceof Error) {
    return { name: redact(value.name, depth + 1), message: redact(value.message, depth + 1) };
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      // Always redact keys that sound sensitive, regardless of content
      const lk = k.toLowerCase();
      if (
        lk.includes('key') ||
        lk.includes('secret') ||
        lk.includes('token') ||
        lk.includes('password') ||
        lk.includes('signature') ||
        lk.includes('wallet') ||
        lk.includes('authorization') ||
        lk.includes('prompt')
      ) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redact(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

// ─── Logger ───────────────────────────────────────────────────────────────────

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  requestId?: string;
  route?: string;
  ms?: number;
  [key: string]: unknown;
}

function write(level: LogLevel, msg: string, ctx?: LogContext): void {
  const entry: Record<string, unknown> = {
    level,
    msg,
    ts: new Date().toISOString(),
  };
  if (ctx) {
    const safe = redact(ctx) as Record<string, unknown>;
    Object.assign(entry, safe);
  }
  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

export const log = {
  /** No-op in production. Use only for internal diagnostic strings. */
  debug(msg: string, ctx?: LogContext): void {
    if (!IS_PRODUCTION) {
      write('debug', msg, ctx);
    }
  },

  /** Always active. Accepts only a string literal or enum — never user/prompt/wallet data. */
  info(msg: string, ctx?: LogContext): void {
    write('info', msg, ctx);
  },

  /** Warn-level structured log. */
  warn(msg: string, ctx?: LogContext): void {
    write('warn', msg, ctx);
  },

  /** Log an error without chaining any user-originated sensitive data. */
  error(msg: string, err?: unknown, ctx?: LogContext): void {
    const errCtx: LogContext = { ...ctx };
    if (err instanceof Error) {
      errCtx.errorName = err.name;
      errCtx.errorMessage = redact(err.message) as string;
    }
    write('error', msg, errCtx);
  },
};

/** TEST-ONLY: expose redact function for unit testing redaction rules. */
export { redact as _redact };
