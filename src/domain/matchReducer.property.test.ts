import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  PLAYER_COUNT,
  PLAYER_INDICES,
  type PlayerIndex,
} from '../constants';
import {
  createInitialMatchState,
  matchReducer,
} from './matchReducer';
import { ITEM_CATALOG } from './itemCatalog';
import type {
  CollapseCount,
  ItemKind,
  MatchState,
  PlayerNames,
  Players,
} from './types';

const PLAYER_NAMES: PlayerNames = ['Akari', 'Ben', 'Chika', 'Dai'];
const TURN_ID = 'property-turn';

const currentPlayerIndexArbitrary = fc.constantFrom(...PLAYER_INDICES);
const outcomeTypeArbitrary = fc.constantFrom('success', 'collapse');
const itemKindArbitrary = fc.constantFrom<ItemKind>(
  'miso-katsu-small',
  'miso-katsu-medium',
  'miso-katsu-large',
  'cabbage',
  'rice',
);
const collapseCountArbitrary = fc.constantFrom<CollapseCount>(0, 1, 2);

type Scores = readonly [number, number, number, number];

function withScores(players: Players, scores: Scores): Players {
  return Object.freeze([
    Object.freeze({ ...players[0], score: scores[0] }),
    Object.freeze({ ...players[1], score: scores[1] }),
    Object.freeze({ ...players[2], score: scores[2] }),
    Object.freeze({ ...players[3], score: scores[3] }),
  ]);
}

function createResolvingState(
  currentPlayerIndex: PlayerIndex,
  item: ItemKind = 'miso-katsu-small',
  scores: Scores = [0, 0, 0, 0],
  collapseCount: CollapseCount = 0,
): MatchState {
  const started = matchReducer(createInitialMatchState(), {
    type: 'START_MATCH',
    names: PLAYER_NAMES,
  });
  const configured: MatchState = Object.freeze({
    ...started,
    players: withScores(started.players, scores),
    currentPlayerIndex,
    collapseCount,
  });
  const aiming = matchReducer(configured, {
    type: 'BEGIN_TURN',
    turnId: TURN_ID,
    item,
  });

  return matchReducer(aiming, { type: 'DROP', turnId: TURN_ID });
}

describe('Property 3: Turn order is cyclic', () => {
  // **Validates: Requirements 2.6, 2.7**
  it('advances either confirmed outcome to the next player modulo four', () => {
    fc.assert(
      fc.property(
        currentPlayerIndexArbitrary,
        outcomeTypeArbitrary,
        (currentPlayerIndex, outcomeType) => {
          const resolving = createResolvingState(currentPlayerIndex);
          const resolved =
            outcomeType === 'success'
              ? matchReducer(resolving, {
                  type: 'PLACEMENT_SUCCEEDED',
                  turnId: TURN_ID,
                })
              : matchReducer(resolving, {
                  type: 'COLLAPSE_DETECTED',
                  turnId: TURN_ID,
                  fallenBodyCount: 1,
                });

          expect(resolved.currentPlayerIndex).toBe(
            (currentPlayerIndex + 1) % PLAYER_COUNT,
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe('Property 8: Collapse applies exactly one penalty and one count', () => {
  // **Validates: Requirements 5.1, 5.2, 5.3, 5.4**
  it('penalizes only the active player regardless of item or fallen-body count', () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.integer(),
          fc.integer(),
          fc.integer(),
          fc.integer(),
        ) as fc.Arbitrary<Scores>,
        currentPlayerIndexArbitrary,
        itemKindArbitrary,
        fc.integer({ min: 1, max: 100 }),
        collapseCountArbitrary,
        (
          scores,
          currentPlayerIndex,
          item,
          fallenBodyCount,
          collapseCount,
        ) => {
          const resolving = createResolvingState(
            currentPlayerIndex,
            item,
            scores,
            collapseCount,
          );
          const collapsed = matchReducer(resolving, {
            type: 'COLLAPSE_DETECTED',
            turnId: TURN_ID,
            fallenBodyCount,
          });

          expect(collapsed.players.map(({ score }) => score)).toEqual(
            scores.map((score, index) =>
              index === currentPlayerIndex ? score - 5 : score,
            ),
          );
          expect(collapsed.lastOutcome?.scoreDelta).toBe(-5);
          expect(collapsed.collapseCount).toBe(collapseCount + 1);
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe('Property 9: Collapse threshold controls reset or termination', () => {
  // **Validates: Requirements 5.6, 6.1, 6.2, 6.3, 6.4**
  it('resets after the first two collapses and terminates after the third', () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.integer(),
          fc.integer(),
          fc.integer(),
          fc.integer(),
        ) as fc.Arbitrary<Scores>,
        currentPlayerIndexArbitrary,
        itemKindArbitrary,
        fc.constantFrom<CollapseCount>(0, 1, 2),
        (scores, currentPlayerIndex, item, collapseCount) => {
          const resolving = createResolvingState(
            currentPlayerIndex,
            item,
            scores,
            collapseCount,
          );
          const collapsed = matchReducer(resolving, {
            type: 'COLLAPSE_DETECTED',
            turnId: TURN_ID,
            fallenBodyCount: 1,
          });

          expect(collapsed.players.map(({ score }) => score)).toEqual(
            scores.map((score, index) =>
              index === currentPlayerIndex ? score - 5 : score,
            ),
          );
          expect(collapsed.collapseCount).toBe(collapseCount + 1);

          if (collapseCount < 2) {
            const feedbackFinished = matchReducer(collapsed, {
              type: 'FEEDBACK_FINISHED',
              turnId: TURN_ID,
            });

            expect(feedbackFinished.phase).toBe('playing');
            expect(feedbackFinished.activeTurn).toBeNull();
            expect(feedbackFinished.lastOutcome).toBeNull();
            expect(feedbackFinished.towerResetSignal).toEqual({
              type: 'RESET_TOWER',
              turnId: TURN_ID,
            });
            return;
          }

          expect(collapsed.phase).toBe('results');
          expect(collapsed.activeTurn).toBeNull();
          expect(collapsed.towerResetSignal).toBeNull();
          expect(
            matchReducer(collapsed, {
              type: 'BEGIN_TURN',
              turnId: 'next-turn',
              item,
            }),
          ).toBe(collapsed);
          expect(
            matchReducer(collapsed, {
              type: 'PLACEMENT_SUCCEEDED',
              turnId: TURN_ID,
            }),
          ).toBe(collapsed);
        },
      ),
      { numRuns: 200 },
    );
  });
});
