import { describe, expect, it } from 'vitest';
import { STABILITY_DURATION_MS } from '../constants';
import {
  LOW_ANGULAR_SPEED_THRESHOLD,
  LOW_LINEAR_SPEED_THRESHOLD,
  OutcomeDetector,
  type MotionSample,
} from './outcomeDetector';

const stableSample: MotionSample = {
  bodyId: 1,
  speed: LOW_LINEAR_SPEED_THRESHOLD,
  angularSpeed: LOW_ANGULAR_SPEED_THRESHOLD,
  intersectsCollapseZone: false,
};

describe('OutcomeDetector', () => {
  it('emits success after continuous stability reaches three seconds', () => {
    const detector = new OutcomeDetector();

    expect(detector.update(STABILITY_DURATION_MS - 1, [stableSample])).toBeNull();
    expect(detector.update(1, [stableSample])).toBe('success');
    expect(detector.update(1, [stableSample])).toBeNull();
  });

  it('resets stable time when any body moves', () => {
    const detector = new OutcomeDetector();
    const movingSample = { ...stableSample, speed: LOW_LINEAR_SPEED_THRESHOLD + 0.01 };

    expect(detector.update(STABILITY_DURATION_MS - 1, [stableSample])).toBeNull();
    expect(detector.update(1, [movingSample])).toBeNull();
    expect(detector.update(STABILITY_DURATION_MS - 1, [stableSample])).toBeNull();
    expect(detector.update(1, [stableSample])).toBe('success');
  });

  it('prioritizes collapse and emits only one result until reset', () => {
    const detector = new OutcomeDetector();
    const fallenSample = { ...stableSample, intersectsCollapseZone: true };

    expect(detector.update(STABILITY_DURATION_MS, [fallenSample])).toBe('collapse');
    expect(detector.update(STABILITY_DURATION_MS, [stableSample])).toBeNull();

    detector.reset();
    expect(detector.update(STABILITY_DURATION_MS, [stableSample])).toBe('success');
  });

  it('does not treat an empty tower sample as stable', () => {
    const detector = new OutcomeDetector();

    expect(detector.update(STABILITY_DURATION_MS, [])).toBeNull();
  });
});
