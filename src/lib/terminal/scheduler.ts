/**
 * src/lib/terminal/scheduler.ts
 *
 * Central polling scheduler for the Terminal workspace.
 *
 * - Panels subscribe with { key, fetchFn, intervalMs }
 * - Reference-counted: two panels on the same key share one poll
 * - Pauses ALL polls when document.hidden
 * - Backs off on HTTP 429: doubles the current interval, capped at 5 minutes
 * - Caps concurrent in-flight requests at 3
 *
 * Pure class — no React. The React bridge lives in
 * src/hooks/useTerminalScheduler.ts. Statuses:
 *   - 429 → backoff (interval doubles, max 5 min)
 *   - 0   → success (interval resets to base)
 *   - anything else → transient failure (backoff once, same doubling rule)
 */

export type TaskKey = string;

/** Result contract: 429 triggers backoff, 0 means success. */
export type FetchOutcome = number;

interface TaskState {
  key: TaskKey;
  fetchFn: () => Promise<FetchOutcome>;
  baseIntervalMs: number;
  currentIntervalMs: number;
  timer: ReturnType<typeof setTimeout> | null;
  refCount: number;
  lastRunAt: number;
  paused: boolean;
}

const MAX_CONCURRENT = 3;
const MAX_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export class TerminalScheduler {
  private tasks = new Map<TaskKey, TaskState>();
  private active = 0;
  private waitQueue: Array<() => void> = [];
  private destroyed = false;

  /** True when the document is hidden (SSR / node → never hidden by itself). */
  isHidden(): boolean {
    try {
      return typeof document !== 'undefined' && document.hidden;
    } catch {
      return false;
    }
  }

  /**
   * Register (or re-attach to) a polling task. Starts the interval timer.
   * Returns a detach function — call it when the panel unmounts.
   */
  register(
    key: TaskKey,
    fetchFn: () => Promise<FetchOutcome>,
    intervalMs: number,
  ): () => void {
    if (this.destroyed) return () => undefined;

    const existing = this.tasks.get(key);
    if (existing) {
      existing.refCount++;
      return () => this.release(key);
    }

    const task: TaskState = {
      key,
      fetchFn,
      baseIntervalMs: intervalMs,
      currentIntervalMs: intervalMs,
      timer: null,
      refCount: 1,
      lastRunAt: 0,
      paused: false,
    };
    this.tasks.set(key, task);
    this.schedule(task);
    return () => this.release(key);
  }

  /** Drop one reference; stops the task when the last panel detaches. */
  release(key: TaskKey): void {
    const task = this.tasks.get(key);
    if (!task) return;
    task.refCount--;
    if (task.refCount <= 0) {
      this.stopTimer(task);
      this.tasks.delete(key);
    }
  }

  /** Manually pause one task (panel collapsed / user pause). */
  pause(key: TaskKey): void {
    const task = this.tasks.get(key);
    if (task) {
      task.paused = true;
      this.stopTimer(task);
    }
  }

  /** Resume a paused task — fires immediately, then on interval. */
  resume(key: TaskKey): void {
    const task = this.tasks.get(key);
    if (task && task.paused) {
      task.paused = false;
      void this.run(task);
    }
  }

  /** Trigger one immediate run (Refresh button). */
  refresh(key: TaskKey): void {
    const task = this.tasks.get(key);
    if (task && !task.paused) void this.run(task);
  }

  /** Global pause — called on visibilitychange to hidden. */
  pauseAll(): void {
    for (const task of this.tasks.values()) {
      this.stopTimer(task);
    }
  }

  /** Global resume — called on visibilitychange to visible. */
  resumeAll(): void {
    for (const task of this.tasks.values()) {
      if (!task.paused) this.schedule(task);
    }
  }

  /** Interval after backoff, for tests / debug. */
  currentInterval(key: TaskKey): number | null {
    return this.tasks.get(key)?.currentIntervalMs ?? null;
  }

  /** Stop everything. */
  destroy(): void {
    this.destroyed = true;
    for (const task of this.tasks.values()) this.stopTimer(task);
    this.tasks.clear();
  }

  // ── internals ─────────────────────────────────────────────────────────────

  private schedule(task: TaskState): void {
    if (this.destroyed || task.paused) return;
    this.stopTimer(task);
    task.timer = setTimeout(() => {
      task.timer = null;
      if (!this.isHidden()) void this.run(task);
      this.schedule(task);
    }, task.currentIntervalMs);
  }

  private stopTimer(task: TaskState): void {
    if (task.timer) {
      clearTimeout(task.timer);
      task.timer = null;
    }
  }

  /** Apply backoff (429 / failure) or reset (success) to the interval. */
  private applyOutcome(task: TaskState, outcome: FetchOutcome): void {
    if (outcome === 0) {
      // success — recover toward the base interval
      task.currentIntervalMs = task.baseIntervalMs;
    } else {
      // 429 or transient error — double, capped at 5 min
      task.currentIntervalMs = Math.min(
        task.currentIntervalMs * 2,
        Math.max(task.baseIntervalMs * 2, MAX_INTERVAL_MS),
      );
    }
  }

  private async run(task: TaskState): Promise<void> {
    if (this.destroyed || task.paused || this.isHidden()) return;

    // Concurrency cap: at most 3 tasks in flight at once.
    if (this.active >= MAX_CONCURRENT) {
      await new Promise<void>((resolve) => this.waitQueue.push(resolve));
      if (this.destroyed) return;
    }

    this.active++;
    let outcome: FetchOutcome;
    try {
      outcome = await task.fetchFn();
    } catch {
      outcome = 500;
    } finally {
      this.active--;
      const next = this.waitQueue.shift();
      if (next) next();
    }

    task.lastRunAt = Date.now();
    this.applyOutcome(task, outcome);
    if (!task.paused && !this.isHidden()) this.schedule(task);
  }
}

// ── Singleton ─────────────────────────────────────────────────────────────────

let singleton: TerminalScheduler | null = null;

/** Shared scheduler instance (one per browser tab). */
export function getScheduler(): TerminalScheduler {
  if (!singleton) {
    singleton = new TerminalScheduler();
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) singleton?.pauseAll();
        else singleton?.resumeAll();
      });
    }
  }
  return singleton;
}

/** Test hook: fresh, unbound scheduler. */
export function createScheduler(): TerminalScheduler {
  return new TerminalScheduler();
}
