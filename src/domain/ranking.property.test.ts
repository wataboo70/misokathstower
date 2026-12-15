import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { rankPlayers } from './ranking';
import type { Players } from './types';

type Scores = readonly [number, number, number, number];

function playersWithScores(scores: Scores): Players {
  return [
    { id: 'player-1', name: 'Akari', score: scores[0], colorToken: 'player-1' },
    { id: 'player-2', name: 'Ben', score: scores[1], colorToken: 'player-2' },
    { id: 'player-3', name: 'Chika', score: scores[2], colorToken: 'player-3' },
    { id: 'player-4', name: 'Dai', score: scores[3], colorToken: 'player-4' },
  ];
}

describe('Property 10: Ranking is descending and tie-consistent', () => {
  // **Validates: Requirements 6.5, 6.6**
  it('sorts scores stably and assigns competition ranks from strictly higher scores', () => {
    fc.assert(
      fc.property(
        fc.tuple(fc.integer(), fc.integer(), fc.integer(), fc.integer()),
        (scores) => {
          const players = playersWithScores(scores);
          const ranked = rankPlayers(players);

          expect(ranked.map(({ score }) => score)).toEqual(
            [...scores].sort((left, right) => right - left),
          );
          expect(ranked.map(({ rank, score }) => rank)).toEqual(
            ranked.map(
              ({ score }) =>
                1 + scores.filter((otherScore) => otherScore > score).length,
            ),
          );

          const expectedIds = players
            .map((player, index) => ({ player, index }))
            .sort((left, right) => right.player.score - left.player.score || left.index - right.index)
            .map(({ player }) => player.id);
          expect(ranked.map(({ id }) => id)).toEqual(expectedIds);

          for (let index = 1; index < ranked.length; index += 1) {
            if (ranked[index].score === ranked[index - 1].score) {
              expect(ranked[index].rank).toBe(ranked[index - 1].rank);
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
