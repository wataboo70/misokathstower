import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { STABILITY_DURATION_MS } from '../constants';
import {
  LOW_ANGULAR_SPEED_THRESHOLD,
  LOW_LINEAR_SPEED_THRESHOLD,
  OutcomeDetector,
  type MotionSample,
  type PhysicsOutcomeKind,
} from './outcomeDetector';

interface MotionStep {
  readonly deltaMs: number;
  readonly samples: readonly MotionSample[];
}

const speedArb = fc.oneof(
  fc.double({ min: 0, max: LOW_LINEAR_SPEED_THRESHOLD, noNaN: true }),
  fc.double({ min: 0, max: 1, noNaN: true }),
);

const angularSpeedArb = fc.oneof(
  fc.double({ min: 0, max: LOW_ANGULAR_SPEED_THRESHOLD, noNaN: true }),
  fc.double({ min: 0, max: 1, noNaN: true }),
);

// Roughly one sample in ten enters the collapse region, so stable runs still occur.
const sampleArb: fc.Arbitrary<MotionSample> = fc.record({
  bodyId: fc.integer({ min: 1, max: 64 }),
  speed: speedArb,
  angularSpeed: angularSpeedArb,
  intersectsCollapseZone: fc.integer({ min: 0, max: 9 }).map((n) => n === 0),
});

const stepArb: fc.Arbitrary<MotionStep> = fc.record({
  deltaMs: fc.integer({ min: 0, max: 3500 }),
  samples: fc.array(sampleArb, { minLength: 1, maxLength: 4 }),
});

const stepsArb = fc.array(stepArb, { minLength: 1, maxLength: 12 });

/** Small reference model of one turn: collapse first within a step, then stability. */
function referenceResults(
  steps: readonly MotionStep[],
): (PhysicsOutcomeKind | null)[] {
  let stableMs = 0;
  let resolved = false;
  return steps.map((step) => {
    if (resolved) return null;
    if (step.samples.some((sample) => sample.intersectsCollapseZone)) {
      resolved = true;
      return 'collapse';
    }
    const isStable = step.samples.every(
      (sample) =>
        sample.speed <= LOW_LINEAR_SPEED_THRESHOLD &&
        sample.angularSpeed <= LOW_ANGULAR_SPEED_THRESHOLD,
    );
    if (!isStable) {
      stableMs = 0;
      return null;
    }
    stableMs += Math.max(0, step.deltaMs);
    if (stableMs >= STABILITY_DURATION_MS) {
      resolved = true;
      return 'success';
    }
    return null;
  });
}

describe('OutcomeDetector collapse priority property', () => {
  /**
   * **Validates: Requirements 3.10, 5.4**
   */
  it('lets any collapse-region intersection win over stability and resolves a turn once', () => {
    fc.assert(
      fc.property(stepsArb, (steps) => {
        const detector = new OutcomeDetector();
        const results = steps.map((step) =>
          detector.update(step.deltaMs, step.samples),
        );

        const emitted = results.filter((result) => result !== null);
        expect(emitted.length).toBeLessThanOrEqual(1);
        expect(results).toEqual(referenceResults(steps));

        const firstCollapseIndex = steps.findIndex((step) =>
          step.samples.some((sample) => sample.intersectsCollapseZone),
        );
        const firstResultIndex = results.findIndex((result) => result !== null);
        if (
          firstCollapseIndex !== -1 &&
          (firstResultIndex === -1 || firstResultIndex >= firstCollapseIndex)
        ) {
          expect(results[firstCollapseIndex]).toBe('collapse');
        }
      }),
      { numRuns: 200 },
    );
  });
});
