import Matter from 'matter-js';
import { LOGICAL_WORLD_WIDTH } from '../constants';

export const PLACEMENT_STEP = 18 as const;
export const ROTATION_STEP_RADIANS = (15 * Math.PI) / 180;

/** Commands available while positioning the active item. */
export interface PlacementCommands {
  readonly moveLeft: () => void;
  readonly moveRight: () => void;
  readonly rotate: () => void;
  readonly drop: () => void;
}

/** The physics-facing command shape used by the controller. */
export interface PhysicsCommands extends PlacementCommands {
  readonly moveHorizontal: (deltaX: number) => void;
  readonly rotateBy: (deltaRadians: number) => void;
  readonly isResolving: () => boolean;
}

function clampBodyToWorld(body: Matter.Body): void {
  const { min, max } = body.bounds;
  let correction = 0;
  if (min.x < 0) correction = -min.x;
  else if (max.x > LOGICAL_WORLD_WIDTH) correction = LOGICAL_WORLD_WIDTH - max.x;
  if (correction !== 0) Matter.Body.translate(body, { x: correction, y: 0 });
}

/**
 * Creates commands for one active body. The body remains static until drop,
 * and all commands become no-ops once it enters resolving/dynamic mode.
 */
export function createPlacementCommands(body: Matter.Body): PhysicsCommands {
  let resolving = !body.isStatic;

  const moveHorizontal = (deltaX: number): void => {
    if (resolving || !Number.isFinite(deltaX)) return;
    Matter.Body.translate(body, { x: deltaX, y: 0 });
    clampBodyToWorld(body);
  };

  const rotateBy = (deltaRadians: number): void => {
    if (resolving || !Number.isFinite(deltaRadians)) return;
    Matter.Body.rotate(body, deltaRadians);
    clampBodyToWorld(body);
  };

  return {
    moveHorizontal,
    rotateBy,
    isResolving: () => resolving,
    moveLeft: () => moveHorizontal(-PLACEMENT_STEP),
    moveRight: () => moveHorizontal(PLACEMENT_STEP),
    rotate: () => rotateBy(ROTATION_STEP_RADIANS),
    drop: () => {
      if (resolving) return;
      resolving = true;
      Matter.Body.setStatic(body, false);
    },
  };
}
