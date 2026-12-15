import { describe, expect, it } from 'vitest';

import {
  COLLAPSE_LIMIT,
  COLLAPSE_PENALTY,
  FEEDBACK_DURATION_MS,
  GAME_CONSTANTS,
  LOGICAL_WORLD,
  LOGICAL_WORLD_HEIGHT,
  LOGICAL_WORLD_WIDTH,
  PLAYER_COUNT,
  PLAYER_INDICES,
  STABILITY_DURATION_MS,
} from './constants';
import {
  COLLAPSE_LIMIT as COMPONENT_COLLAPSE_LIMIT,
  FEEDBACK_DURATION_MS as COMPONENT_FEEDBACK_DURATION_MS,
  PLAYER_COUNT as COMPONENT_PLAYER_COUNT,
} from './components';
import {
  COLLAPSE_LIMIT as DOMAIN_COLLAPSE_LIMIT,
  COLLAPSE_PENALTY as DOMAIN_COLLAPSE_PENALTY,
  PLAYER_COUNT as DOMAIN_PLAYER_COUNT,
} from './domain';
import {
  LOGICAL_WORLD as PHYSICS_LOGICAL_WORLD,
  STABILITY_DURATION_MS as PHYSICS_STABILITY_DURATION_MS,
} from './physics';
import { LOGICAL_WORLD as RENDERING_LOGICAL_WORLD } from './rendering';

describe('shared game constants', () => {
  it('defines the approved world, rule, timing, and player values', () => {
    expect(LOGICAL_WORLD_WIDTH).toBe(720);
    expect(LOGICAL_WORLD_HEIGHT).toBe(900);
    expect(LOGICAL_WORLD).toEqual({ width: 720, height: 900 });
    expect(COLLAPSE_LIMIT).toBe(3);
    expect(COLLAPSE_PENALTY).toBe(5);
    expect(STABILITY_DURATION_MS).toBe(3_000);
    expect(FEEDBACK_DURATION_MS).toBe(600);
    expect(PLAYER_COUNT).toBe(4);
    expect(PLAYER_INDICES).toEqual([0, 1, 2, 3]);
  });

  it('publishes immutable aggregate constants', () => {
    expect(GAME_CONSTANTS).toEqual({
      logicalWorld: { width: 720, height: 900 },
      collapseLimit: 3,
      collapsePenalty: 5,
      stabilityDurationMs: 3_000,
      feedbackDurationMs: 600,
      playerCount: 4,
      playerIndices: [0, 1, 2, 3],
    });
    expect(Object.isFrozen(GAME_CONSTANTS)).toBe(true);
    expect(Object.isFrozen(LOGICAL_WORLD)).toBe(true);
    expect(Object.isFrozen(PLAYER_INDICES)).toBe(true);
  });

  it('exposes each constant from the module that consumes it', () => {
    expect(DOMAIN_COLLAPSE_LIMIT).toBe(COLLAPSE_LIMIT);
    expect(DOMAIN_COLLAPSE_PENALTY).toBe(COLLAPSE_PENALTY);
    expect(DOMAIN_PLAYER_COUNT).toBe(PLAYER_COUNT);
    expect(PHYSICS_LOGICAL_WORLD).toBe(LOGICAL_WORLD);
    expect(PHYSICS_STABILITY_DURATION_MS).toBe(STABILITY_DURATION_MS);
    expect(COMPONENT_COLLAPSE_LIMIT).toBe(COLLAPSE_LIMIT);
    expect(COMPONENT_FEEDBACK_DURATION_MS).toBe(FEEDBACK_DURATION_MS);
    expect(COMPONENT_PLAYER_COUNT).toBe(PLAYER_COUNT);
    expect(RENDERING_LOGICAL_WORLD).toBe(LOGICAL_WORLD);
  });
});
