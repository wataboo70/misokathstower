import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  COLLAPSE_PENALTY,
  PLAYER_INDICES,
  type PlayerIndex,
} from '../constants';
import { ITEM_CATALOG } from './itemCatalog';
import {
  createInitialMatchState,
  matchReducer,
} from './matchReducer';
import type {
  ItemKind,
  MatchState,
  PlayerNames,
  Players,
} from './types';

const PLAYER_NAMES: PlayerNames = ['Akari', 'Ben', 'Chika', 'Dai'];
const TURN_ID = 'collapse-transition-property-turn';

type Scores = readonly [number, number, number, number];

const scoresArbitrary = fc.tuple(
  fc.integer(),
  fc.integer(),
  fc.integer(),
  fc.integer(),
);
const currentPlayerIndexArbitrary = fc.constantFrom(...PLAYER_INDICES);
const itemArbitrary = fc.constantFrom(...ITEM_CATALOG);
const positiveFallenBodyCountArbitrary = fc.integer({
  min: 1,
  max: 0x7fff_ffff,
});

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
): MatchState {
  const started = matchReducer(createInitialMatchState(), {
    type: 'START_MATCH',
    names: PLAYER_NAMES,
  });
  const configured: MatchState = Object.freeze({
    ...started,
    players: withScores(started.players, scores),
    currentPlayerIndex,
  });
  const aiming = matchReducer(configured, {
    type: 'BEGIN_TURN',
    turnId: TURN_ID,
    item,
  });

  return matchReducer(aiming, { type: 'DROP', turnId: TURN_ID });
}

describe('Property 8: Collapse applies exactly one penalty and one count', () => {
  // **Validates: Requirements 5.1, 5.2, 5.3, 5.4**
  it('subtracts only the fixed penalty once for every item and positive fallen-body count', () => {
    fc.assert(
      fc.property(
        scoresArbitrary,
        currentPlayerIndexArbitrary,
        itemArbitrary,
        positiveFallenBodyCountArbitrary,
        (scores, currentPlayerIndex, item, fallenBodyCount) => {
          const resolving = createResolvingState(
            scores,
            currentPlayerIndex,
            item.kind,
          );
          const playersBefore = resolving.players;

          const collapsed = matchReducer(resolving, {
            type: 'COLLAPSE_DETECTED',
            turnId: TURN_ID,
            fallenBodyCount,
          });

          expect(collapsed.players.map(({ score }) => score)).toEqual(
            scores.map((score, index) =>
              index === currentPlayerIndex
                ? score - COLLAPSE_PENALTY
                : score,
            ),
          );
          expect(
            collapsed.players[currentPlayerIndex].score -
              playersBefore[currentPlayerIndex].score,
          ).toBe(-COLLAPSE_PENALTY);
          expect(collapsed.players[currentPlayerIndex].score).not.toBe(
            scores[currentPlayerIndex] - COLLAPSE_PENALTY + item.points,
          );

          for (const index of PLAYER_INDICES) {
            if (index !== currentPlayerIndex) {
              expect(collapsed.players[index]).toBe(playersBefore[index]);
              expect(collapsed.players[index].score).toBe(scores[index]);
            }
          }

          expect(collapsed.collapseCount).toBe(resolving.collapseCount + 1);
          expect(collapsed.lastOutcome).toEqual({
            turnId: TURN_ID,
            playerId: playersBefore[currentPlayerIndex].id,
            type: 'collapse',
            scoreDelta: -COLLAPSE_PENALTY,
          });
        },
      ),
      { numRuns: 200 },
    );
  });
});
