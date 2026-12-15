import { PLAYER_COUNT } from '../constants';
import {
  PLAYER_COLOR_TOKENS,
  PLAYER_IDS,
  type MatchInitialization,
  type Player,
  type PlayerNames,
  type Players,
} from './types';

/**
 * Normalizes exactly four player names and rejects any name that is blank
 * after JavaScript whitespace trimming.
 */
export function validatePlayerNames(
  names: readonly string[],
): PlayerNames | null {
  if (names.length !== PLAYER_COUNT) {
    return null;
  }

  const normalizedNames = names.map((name) => name.trim());

  if (normalizedNames.some((name) => name.length === 0)) {
    return null;
  }

  return Object.freeze([
    normalizedNames[0],
    normalizedNames[1],
    normalizedNames[2],
    normalizedNames[3],
  ]);
}

function createPlayer(index: 0 | 1 | 2 | 3, name: string): Player {
  return Object.freeze({
    id: PLAYER_IDS[index],
    name,
    score: 0,
    colorToken: PLAYER_COLOR_TOKENS[index],
  });
}

/**
 * Creates the rule-owned portion of a new match, or rejects invalid names.
 */
export function initializeMatch(
  names: readonly string[],
): MatchInitialization | null {
  const validNames = validatePlayerNames(names);

  if (validNames === null) {
    return null;
  }

  const players: Players = Object.freeze([
    createPlayer(0, validNames[0]),
    createPlayer(1, validNames[1]),
    createPlayer(2, validNames[2]),
    createPlayer(3, validNames[3]),
  ]);

  return Object.freeze({
    players,
    collapseCount: 0,
    currentPlayerIndex: 0,
  });
}
