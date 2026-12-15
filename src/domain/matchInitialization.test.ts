import { describe, expect, it } from 'vitest';

import { initializeMatch, validatePlayerNames } from './matchInitialization';

const validNames = ['Akari', 'Ben', 'Chika', 'Dai'] as const;

function namesWithFirstValue(value: string): readonly string[] {
  return [value, validNames[1], validNames[2], validNames[3]];
}

describe('player name validation', () => {
  it('rejects an empty name', () => {
    expect(validatePlayerNames(namesWithFirstValue(''))).toBeNull();
    expect(initializeMatch(namesWithFirstValue(''))).toBeNull();
  });

  it('rejects a half-width-space-only name', () => {
    expect(validatePlayerNames(namesWithFirstValue('   '))).toBeNull();
    expect(initializeMatch(namesWithFirstValue('   '))).toBeNull();
  });

  it('rejects a full-width-space-only name', () => {
    expect(validatePlayerNames(namesWithFirstValue('\u3000'))).toBeNull();
    expect(initializeMatch(namesWithFirstValue('\u3000'))).toBeNull();
  });

  it('rejects a newline-only name', () => {
    expect(validatePlayerNames(namesWithFirstValue('\n\r'))).toBeNull();
    expect(initializeMatch(namesWithFirstValue('\n\r'))).toBeNull();
  });

  it('rejects any input that does not contain exactly four names', () => {
    expect(validatePlayerNames(['Akari', 'Ben', 'Chika'])).toBeNull();
    expect(
      validatePlayerNames(['Akari', 'Ben', 'Chika', 'Dai', 'Emi']),
    ).toBeNull();
  });

  it('trims each valid name', () => {
    expect(
      validatePlayerNames(['  Akari  ', '\tBen', 'Chika\n', ' Dai ']),
    ).toEqual(validNames);
  });
});

describe('match initialization', () => {
  it('creates four zero-score players, zero collapses, and player index 0', () => {
    const match = initializeMatch(validNames);

    expect(match).not.toBeNull();
    expect(match?.players).toHaveLength(4);
    expect(match?.players.map(({ id }) => id)).toEqual([
      'player-1',
      'player-2',
      'player-3',
      'player-4',
    ]);
    expect(match?.players.map(({ name }) => name)).toEqual(validNames);
    expect(match?.players.map(({ score }) => score)).toEqual([0, 0, 0, 0]);
    expect(match?.collapseCount).toBe(0);
    expect(match?.currentPlayerIndex).toBe(0);
  });

  it('returns an immutable initialized value', () => {
    const match = initializeMatch(validNames);

    expect(match).not.toBeNull();
    expect(Object.isFrozen(match)).toBe(true);
    expect(Object.isFrozen(match?.players)).toBe(true);
    expect(match?.players.every(Object.isFrozen)).toBe(true);
  });
});
