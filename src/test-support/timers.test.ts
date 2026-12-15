import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  advanceDeterministicTimersBy,
  installDeterministicTimers,
  restoreRealTimers,
} from './timers';

describe('deterministic timer helpers', () => {
  afterEach(() => {
    restoreRealTimers();
  });

  it('advances the clock and scheduled callbacks by an exact duration', async () => {
    const startTime = Date.UTC(2025, 0, 1);
    const callback = vi.fn();

    installDeterministicTimers(startTime);
    setTimeout(callback, 250);

    await advanceDeterministicTimersBy(249);
    expect(Date.now()).toBe(startTime + 249);
    expect(callback).not.toHaveBeenCalled();

    await advanceDeterministicTimersBy(1);
    expect(Date.now()).toBe(startTime + 250);
    expect(callback).toHaveBeenCalledOnce();
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid timer advancement %s',
    async (milliseconds) => {
      installDeterministicTimers();

      await expect(
        advanceDeterministicTimersBy(milliseconds),
      ).rejects.toThrow(RangeError);
    },
  );
});
