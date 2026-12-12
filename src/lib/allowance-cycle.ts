export const ALLOWANCE_CYCLE_MS = 24 * 60 * 60 * 1000;

export type AllowanceCycleState = {
  startedAt: string;
  resetsAt: string;
  used: number;
  remaining: number;
  /** The 24-hour deadline passed, but the remaining balance is still usable. */
  carryover: boolean;
};

/**
 * Presentation counterpart of the database's rolling allowance rule.
 * An exhausted cycle renews at its deadline; a partially used cycle keeps its
 * remaining balance after the deadline and renews as soon as it is exhausted.
 */
export function allowanceCycleState(
  startedAt: string | null,
  recordedUsed: number,
  limit: number,
  now = Date.now(),
): AllowanceCycleState {
  const parsedStart = startedAt ? Date.parse(startedAt) : Number.NaN;
  let start = Number.isFinite(parsedStart) ? parsedStart : now;
  let used = Math.max(0, recordedUsed);
  let reset = start + ALLOWANCE_CYCLE_MS;

  if (used >= limit && now >= reset) {
    start = reset;
    used = 0;
    reset = start + ALLOWANCE_CYCLE_MS;
  }

  const remaining = Math.max(0, limit - used);
  return {
    startedAt: new Date(start).toISOString(),
    resetsAt: new Date(reset).toISOString(),
    used,
    remaining,
    carryover: remaining > 0 && now >= reset,
  };
}
