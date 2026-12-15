import { describe, expect, it } from 'vitest';

import { rankPlayers } from './ranking';
import type { Players } from './types';

function playersWithScores(
  scores: readonly [number, number, number, number],
): Players {
  return [
    { id: 'player-1', name: 'Akari', score: scores[0], colorToken: 'player-1' },
    { id: 'player-2', name: 'Ben', score: scores[1], colorToken: 'player-2' },
    { id: 'player-3', name: 'Chika', score: scores[2], colorToken: 'player-3' },
    { id: 'player-4', name: 'Dai', score: scores[3], colorToken: 'player-4' },
  ];
}

describe('final ranking', () => {
  it('assigns competition ranks for the [8, 8, 3, -2] example', () => {
    const ranked = rankPlayers(playersWithScores([8, 8, 3, -2]));

    expect(ranked.map(({ score }) => score)).toEqual([8, 8, 3, -2]);
    expect(ranked.map(({ rank }) => rank)).toEqual([1, 1, 3, 4]);
    expect(ranked.map(({ id }) => id)).toEqual([
      'player-1',
      'player-2',
      'player-3',
      'player-4',
    ]);
  });

  it('sorts by descending score while preserving fixed order within ties', () => {
    const players = playersWithScores([3, 8, 8, -2]);

    const ranked = rankPlayers(players);

    expect(ranked.map(({ id }) => id)).toEqual([
      'player-2',
      'player-3',
      'player-1',
      'player-4',
    ]);
    expect(ranked.map(({ rank }) => rank)).toEqual([1, 1, 3, 4]);
    expect(players.map(({ id }) => id)).toEqual([
      'player-1',
      'player-2',
      'player-3',
      'player-4',
    ]);
  });
});
