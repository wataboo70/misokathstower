import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { PLAYER_INDICES, type PlayerIndex } from '../constants';
import { ITEM_CATALOG } from './itemCatalog';
import {
  createInitialMatchState,
  matchReducer,
} from './matchReducer';
import type {
  CollapseCount,
  ItemKind,
  MatchState,
  PlayerNames,
  Players,
} from './types';

const PLAYER_NAMES: PlayerNames = ['Akari', 'Ben', 'Chika', 'Dai'];
const TURN_ID = 'successful-placement-property-turn';

type Scores = readonly [number, number, number, number];

const scoresArbitrary = fc.tuple(
  fc.integer(),
  fc.integer(),
  fc.integer(),
  fc.integer(),
);
const currentPlayerIndexArbitrary = fc.constantFrom(...PLAYER_INDICES);
const itemArbitrary = fc.constantFrom(...ITEM_CATALOG);
const collapseCountArbitrary = fc.constantFrom(0 as const, 1 as const, 2 as const);
const towerBodyIdsArbitrary = fc.uniqueArray(
  fc.integer({ min: 1, max: 0x7fff_ffff }),
  { maxLength: 24 },
);

function withScores(players: Players, scores: Scores): Players {
  return Object.freeze([
    Object.freeze({ ...players[0], score: scores[0] }),
    Object.freeze({ ...players[1], score: scores[1] }),
    Object.freeze({ ...players[2], score: scores[2] }),
    Object.freeze({ ...players[3], score: scores[3] }),
  ]);
}

function createResolvingState(
  scores: Scores,
  currentPlayerIndex: PlayerIndex,
  item: ItemKind,
  collapseCount: CollapseCount,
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

describe('Property 7: Successful placement changes only the active score', () => {
  // **Validates: Requirements 4.1, 4.2, 4.4, 4.5**
  it('adds the item points exactly and preserves unrelated match and tower state', () => {
    fc.assert(
      fc.property(
        scoresArbitrary,
        currentPlayerIndexArbitrary,
        itemArbitrary,
        towerBodyIdsArbitrary,
        collapseCountArbitrary,
        (
          scores,
          currentPlayerIndex,
          item,
          towerBodyIds,
          collapseCount,
        ) => {
          const towerBefore = Object.freeze([...towerBodyIds]);
          const resolving = createResolvingState(
            scores,
            currentPlayerIndex,
            item.kind,
            collapseCount,
          );
          const playersBefore = resolving.players;
          const activeTurnBefore = resolving.activeTurn;

          const succeeded = matchReducer(resolving, {
            type: 'PLACEMENT_SUCCEEDED',
            turnId: TURN_ID,
          });

          expect(succeeded.players.map(({ score }) => score)).toEqual(
            scores.map((score, index) =>
              index === currentPlayerIndex ? score + item.points : score,
            ),
          );

          for (const index of PLAYER_INDICES) {
            expect(succeeded.players[index]).toMatchObject({
              id: playersBefore[index].id,
              name: playersBefore[index].name,
              colorToken: playersBefore[index].colorToken,
            });

            if (index !== currentPlayerIndex) {
              expect(succeeded.players[index]).toBe(playersBefore[index]);
            }
          }

          expect(succeeded.phase).toBe(resolving.phase);
          expect(succeeded.collapseCount).toBe(collapseCount);
          expect(succeeded.activeTurn).toEqual({
            ...activeTurnBefore,
            phase: 'feedback',
          });
          expect(succeeded.lastOutcome).toEqual({
            turnId: TURN_ID,
            playerId: playersBefore[currentPlayerIndex].id,
            type: 'success',
            scoreDelta: item.points,
          });
          expect(succeeded.towerResetSignal).toBeNull();

          // Tower bodies live outside MatchState; absence of a reset signal is
          // the domain contract that carries every existing body into the next turn.
          const towerAfter =
            succeeded.towerResetSignal === null ? towerBefore : Object.freeze([]);
          expect(towerAfter).toBe(towerBefore);
          expect(towerAfter).toEqual(towerBodyIds);
        },
      ),
      { numRuns: 200 },
    );
  });
});
