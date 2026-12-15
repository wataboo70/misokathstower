import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { initializeMatch, validatePlayerNames } from './matchInitialization';

const whitespaceOnlyNameArbitrary = fc
  .array(fc.constantFrom(' ', '\t', '\n', '\r', '\u00a0', '\u3000'), {
    maxLength: 12,
  })
  .map((characters) => characters.join(''));

const playerNameArbitrary = fc.oneof(fc.string(), whitespaceOnlyNameArbitrary);

const fourPlayerNamesArbitrary = fc.tuple(
  playerNameArbitrary,
  playerNameArbitrary,
  playerNameArbitrary,
  playerNameArbitrary,
);

describe('Property 1: Setup validation and initialization', () => {
  // **Validates: Requirements 1.2, 1.3, 1.4, 1.5**
  it('rejects iff a trimmed name is empty and otherwise initializes the match', () => {
    fc.assert(
      fc.property(fourPlayerNamesArbitrary, (names) => {
        const hasBlankName = names.some((name) => name.trim().length === 0);
        const validatedNames = validatePlayerNames(names);
        const initializedMatch = initializeMatch(names);

        if (hasBlankName) {
          expect(validatedNames).toBeNull();
          expect(initializedMatch).toBeNull();
          return;
        }

        expect(validatedNames).toEqual(names.map((name) => name.trim()));
        expect(initializedMatch).not.toBeNull();
        expect(initializedMatch?.players.map(({ score }) => score)).toEqual([
          0, 0, 0, 0,
        ]);
        expect(initializedMatch?.collapseCount).toBe(0);
        expect(initializedMatch?.currentPlayerIndex).toBe(0);
      }),
      { numRuns: 200 },
    );
  });
});
