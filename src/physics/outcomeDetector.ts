import { STABILITY_DURATION_MS } from '../constants';

/** A snapshot of one tower body used for outcome evaluation. */
export interface MotionSample {
  readonly bodyId: number;
  readonly speed: number;
  readonly angularSpeed: number;
  readonly intersectsCollapseZone: boolean;
}

export type PhysicsOutcomeKind = 'success' | 'collapse';

/** Speeds at or below these values count as stable. */
export const LOW_LINEAR_SPEED_THRESHOLD = 0.1;
export const LOW_ANGULAR_SPEED_THRESHOLD = 0.1;

/**
 * Converts fixed-step body samples into one outcome for the current turn.
 * Call reset when a new turn starts.
 */
export class OutcomeDetector {
  private stableDurationMs = 0;
  private resolved = false;

  update(
    deltaMs: number,
    samples: readonly MotionSample[],
  ): PhysicsOutcomeKind | null {
    if (this.resolved) return null;

    // Collapse always wins over stability for the same physics step.
    if (samples.some((sample) => sample.intersectsCollapseZone)) {
      this.resolved = true;
      this.stableDurationMs = 0;
      return 'collapse';
    }

    const isStable =
      samples.length > 0 &&
      samples.every(
        (sample) =>
          sample.speed <= LOW_LINEAR_SPEED_THRESHOLD &&
          sample.angularSpeed <= LOW_ANGULAR_SPEED_THRESHOLD,
      );

    if (!isStable) {
      this.stableDurationMs = 0;
      return null;
    }

    this.stableDurationMs += Math.max(0, deltaMs);
    if (this.stableDurationMs >= STABILITY_DURATION_MS) {
      this.resolved = true;
      return 'success';
    }

    return null;
  }

  /** Starts outcome tracking for the next turn. */
  reset(): void {
    this.stableDurationMs = 0;
    this.resolved = false;
  }
}
