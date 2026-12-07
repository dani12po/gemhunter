/**
 * Minimal structured logger — server-only module.
 *
 * Rules (GH-S11):
 * - log.debug: no-op in production. Never call with user data.
 * - log.info:  console.info with a plain string message only. No user/wallet/prompt data.
 * - log.error: console.error with message + Error object. Never chain user data.
 *
 * Never import this from client components.
 */

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export const log = {
  /** No-op in production. Use only for internal diagnostic strings, never user data. */
  debug(msg: string): void {
    if (!IS_PRODUCTION) {
      console.debug(`[debug] ${msg}`);
    }
  },

  /** Always active. Accepts only a string literal or enum — never user/prompt/wallet data. */
  info(msg: string): void {
    console.info(`[info] ${msg}`);
  },

  /** Log an error without chaining any user-originated sensitive data. */
  error(msg: string, err?: unknown): void {
    if (err instanceof Error) {
      // Log only the error name + message; never the full chain or user data
      console.error(`[error] ${msg}`, err.name, err.message);
    } else {
      console.error(`[error] ${msg}`);
    }
  },
};
