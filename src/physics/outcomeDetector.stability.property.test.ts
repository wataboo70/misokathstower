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

// Collapse-free samples only, so every result comes from the stability rule.
const stableSampleArb: fc.Arbitrary<MotionSample> = fc.record({
  bodyId: fc.integer({ min: 1, max: 64 }),
  speed: fc.double({ min: 0, max: LOW_LINEAR_SPEED_THRESHOLD, noNaN: true }),
  angularSpeed: fc.double({
    min: 0,
    max: LOW_ANGULAR_SPEED_THRESHOLD,
    noNaN: true,
  }),
  intersectsCollapseZone: fc.constant(false),
});

const movingSampleArb: fc.Arbitrary<MotionSample> = fc.record({
  bodyId: fc.integer({ min: 1, max: 64 }),
  speed: fc.double({ min: 0.11, max: 5, noNaN: true }),
  angularSpeed: fc.double({ min: 0, max: 5, noNaN: true }),
  intersectsCollapseZone: fc.constant(false),
});

// Mostly stable steps so runs reach 3000ms, with occasional movement that resets them.
const stepArb: fc.Arbitrary<MotionStep> = fc.record({
  deltaMs: fc.integer({ min: 0, max: 1500 }),
  samples: fc.oneof(
    { weight: 4, arbitrary: fc.array(stableSampleArb, { minLength: 1, maxLength: 3 }) },
    {
      weight: 1,
      arbitrary: fc
        .tuple(
          fc.array(stableSampleArb, { maxLength: 2 }),
          movingSampleArb,
        )
        .map(([stable, moving]) => [...stable, moving]),
    },
  ),
});

const stepsArb = fc.array(stepArb, { minLength: 1, maxLength: 15 });

function isStableStep(step: MotionStep): boolean {
  return step.samples.every(
    (sample) =>
      sample.speed <= LOW_LINEAR_SPEED_THRESHOLD &&
      sample.angularSpeed <= LOW_ANGULAR_SPEED_THRESHOLD,
  );
}

/**
 * Sums the uninterrupted stable time ending at step `index`, walking backwards
 * until a moving step breaks the run. Independent of the detector implementation.
 */
function trailingStableMs(steps: readonly MotionStep[], index: number): number {
  let total = 0;
  for (let i = index; i >= 0; i -= 1) {
    if (!isStableStep(steps[i])) break;
    total += Math.max(0, steps[i].deltaMs);
  }
  return total;
}

describe('OutcomeDetector stability property', () => {
  /**
   * **Validates: Requirements 3.9**
   */
  it('reports success only at the first uninterrupted 3000ms of stability and movement resets stable time', () => {
    fc.assert(
      fc.property(stepsArb, (steps) => {
        const detector = new OutcomeDetector();
        const results: (PhysicsOutcomeKind | null)[] = steps.map((step) =>
          detector.update(step.deltaMs, step.samples),
        );

        const successIndex = results.indexOf('success');
        const emitted = results.filter((result) => result !== null);
        expect(emitted.length).toBeLessThanOrEqual(1);

        if (successIndex === -1) {
          // No success means no stable run ever reached the threshold.
          for (let i = 0; i < steps.length; i += 1) {
            expect(trailingStableMs(steps, i)).toBeLessThan(
              STABILITY_DURATION_MS,
            );
          }
        } else {
          // Success happens exactly when the trailing stable run first reaches 3000ms.
          expect(isStableStep(steps[successIndex])).toBe(true);
          expect(trailingStableMs(steps, successIndex)).toBeGreaterThanOrEqual(
            STABILITY_DURATION_MS,
          );
          for (let i = 0; i < successIndex; i += 1) {
            expect(trailingStableMs(steps, i)).toBeLessThan(
              STABILITY_DURATION_MS,
            );
          }
          // Nothing is emitted after the turn resolves.
          for (let i = successIndex + 1; i < results.length; i += 1) {
            expect(results[i]).toBeNull();
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
