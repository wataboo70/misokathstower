export const LOGICAL_WORLD_WIDTH = 720 as const;
export const LOGICAL_WORLD_HEIGHT = 900 as const;

export interface LogicalWorldDimensions {
  readonly width: typeof LOGICAL_WORLD_WIDTH;
  readonly height: typeof LOGICAL_WORLD_HEIGHT;
}

export const LOGICAL_WORLD: LogicalWorldDimensions = Object.freeze({
  width: LOGICAL_WORLD_WIDTH,
  height: LOGICAL_WORLD_HEIGHT,
});

export const COLLAPSE_LIMIT = 3 as const;
export const COLLAPSE_PENALTY = 5 as const;
export const STABILITY_DURATION_MS = 3_000 as const;
export const FEEDBACK_DURATION_MS = 600 as const;

export const PLAYER_COUNT = 4 as const;
export const PLAYER_INDICES = Object.freeze([0, 1, 2, 3] as const);
export type PlayerIndex = (typeof PLAYER_INDICES)[number];

export interface GameConstants {
  readonly logicalWorld: LogicalWorldDimensions;
  readonly collapseLimit: typeof COLLAPSE_LIMIT;
  readonly collapsePenalty: typeof COLLAPSE_PENALTY;
  readonly stabilityDurationMs: typeof STABILITY_DURATION_MS;
  readonly feedbackDurationMs: typeof FEEDBACK_DURATION_MS;
  readonly playerCount: typeof PLAYER_COUNT;
  readonly playerIndices: typeof PLAYER_INDICES;
}

export const GAME_CONSTANTS: GameConstants = Object.freeze({
  logicalWorld: LOGICAL_WORLD,
  collapseLimit: COLLAPSE_LIMIT,
  collapsePenalty: COLLAPSE_PENALTY,
  stabilityDurationMs: STABILITY_DURATION_MS,
  feedbackDurationMs: FEEDBACK_DURATION_MS,
  playerCount: PLAYER_COUNT,
  playerIndices: PLAYER_INDICES,
});
