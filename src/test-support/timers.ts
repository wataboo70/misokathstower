import { vi } from 'vitest';

export type DeterministicTime = number | Date;

function toEpochMilliseconds(time: DeterministicTime): number {
  const milliseconds = time instanceof Date ? time.getTime() : time;

  if (!Number.isFinite(milliseconds)) {
    throw new RangeError('The deterministic clock start must be finite.');
  }

  return milliseconds;
}

export function installDeterministicTimers(
  startTime: DeterministicTime = 0,
): void {
  vi.useFakeTimers({ now: toEpochMilliseconds(startTime) });
}

export async function advanceDeterministicTimersBy(
  milliseconds: number,
): Promise<void> {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    throw new RangeError('Timer advancement must be a finite, non-negative value.');
  }

  await vi.advanceTimersByTimeAsync(milliseconds);
}

export function restoreRealTimers(): void {
  vi.useRealTimers();
}
