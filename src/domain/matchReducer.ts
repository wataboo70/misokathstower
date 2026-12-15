import {
  COLLAPSE_LIMIT,
  COLLAPSE_PENALTY,
  PLAYER_COUNT,
  type PlayerIndex,
} from '../constants';
import { ITEM_CATALOG } from './itemCatalog';
import { initializeMatch } from './matchInitialization';
import {
  PLAYER_COLOR_TOKENS,
  PLAYER_IDS,
  type ActiveTurn,
  type CollapseCount,
  type ItemKind,
  type MatchEvent,
  type MatchState,
  type Player,
  type Players,
  type TowerResetSignal,
  type TurnId,
  type TurnOutcome,
} from './types';

function createEmptyPlayer(index: PlayerIndex): Player {
  return Object.freeze({
    id: PLAYER_IDS[index],
    name: '',
    score: 0,
    colorToken: PLAYER_COLOR_TOKENS[index],
  });
}

/** Creates the immutable setup state consumed by the match reducer. */
export function createInitialMatchState(): MatchState {
  const players: Players = Object.freeze([
    createEmptyPlayer(0),
    createEmptyPlayer(1),
    createEmptyPlayer(2),
    createEmptyPlayer(3),
  ]);

  return Object.freeze({
    phase: 'setup',
    players,
    currentPlayerIndex: 0,
    collapseCount: 0,
    activeTurn: null,
    lastOutcome: null,
    towerResetSignal: null,
  });
}

export const INITIAL_MATCH_STATE = createInitialMatchState();

function nextPlayerIndex(currentPlayerIndex: PlayerIndex): PlayerIndex {
  return ((currentPlayerIndex + 1) % PLAYER_COUNT) as PlayerIndex;
}

function itemPoints(item: ItemKind): number {
  const itemSpec = ITEM_CATALOG.find(({ kind }) => kind === item);

  if (itemSpec === undefined) {
    throw new RangeError(`Unknown item kind: ${item}`);
  }

  return itemSpec.points;
}

function updateActivePlayerScore(
  players: Players,
  activePlayerIndex: PlayerIndex,
  scoreDelta: number,
): Players {
  const updatedPlayer = Object.freeze({
    ...players[activePlayerIndex],
    score: players[activePlayerIndex].score + scoreDelta,
  });

  return Object.freeze([
    activePlayerIndex === 0 ? updatedPlayer : players[0],
    activePlayerIndex === 1 ? updatedPlayer : players[1],
    activePlayerIndex === 2 ? updatedPlayer : players[2],
    activePlayerIndex === 3 ? updatedPlayer : players[3],
  ]);
}

function hasMatchingTurn(
  state: MatchState,
  turnId: TurnId,
  phase: ActiveTurn['phase'],
): state is MatchState & { readonly activeTurn: ActiveTurn } {
  return (
    state.phase === 'playing' &&
    state.activeTurn !== null &&
    state.activeTurn.id === turnId &&
    state.activeTurn.phase === phase
  );
}

function createOutcome(
  activeTurn: ActiveTurn,
  type: TurnOutcome['type'],
  scoreDelta: number,
): TurnOutcome {
  return Object.freeze({
    turnId: activeTurn.id,
    playerId: activeTurn.playerId,
    type,
    scoreDelta,
  });
}

function startMatch(state: MatchState, event: Extract<MatchEvent, { type: 'START_MATCH' }>): MatchState {
  if (state.phase !== 'setup') {
    return state;
  }

  const initialized = initializeMatch(event.names);

  if (initialized === null) {
    return state;
  }

  return Object.freeze({
    phase: 'playing',
    players: initialized.players,
    currentPlayerIndex: initialized.currentPlayerIndex,
    collapseCount: initialized.collapseCount,
    activeTurn: null,
    lastOutcome: null,
    towerResetSignal: null,
  });
}

function beginTurn(state: MatchState, event: Extract<MatchEvent, { type: 'BEGIN_TURN' }>): MatchState {
  if (
    state.phase !== 'playing' ||
    state.collapseCount >= COLLAPSE_LIMIT ||
    state.activeTurn !== null
  ) {
    return state;
  }

  const activeTurn: ActiveTurn = Object.freeze({
    id: event.turnId,
    playerId: state.players[state.currentPlayerIndex].id,
    item: event.item,
    phase: 'aiming',
  });

  return Object.freeze({
    ...state,
    activeTurn,
    lastOutcome: null,
    towerResetSignal: null,
  });
}

function dropItem(state: MatchState, turnId: TurnId): MatchState {
  if (!hasMatchingTurn(state, turnId, 'aiming')) {
    return state;
  }

  return Object.freeze({
    ...state,
    activeTurn: Object.freeze({ ...state.activeTurn, phase: 'resolving' }),
  });
}

function placementSucceeded(state: MatchState, turnId: TurnId): MatchState {
  if (!hasMatchingTurn(state, turnId, 'resolving')) {
    return state;
  }

  const activePlayerIndex = state.currentPlayerIndex;
  const activePlayer = state.players[activePlayerIndex];

  if (state.activeTurn.playerId !== activePlayer.id) {
    return state;
  }

  const scoreDelta = itemPoints(state.activeTurn.item);
  const lastOutcome = createOutcome(
    state.activeTurn,
    'success',
    scoreDelta,
  );

  return Object.freeze({
    ...state,
    players: updateActivePlayerScore(
      state.players,
      activePlayerIndex,
      scoreDelta,
    ),
    currentPlayerIndex: nextPlayerIndex(activePlayerIndex),
    activeTurn: Object.freeze({ ...state.activeTurn, phase: 'feedback' }),
    lastOutcome,
    towerResetSignal: null,
  });
}

function incrementCollapseCount(collapseCount: CollapseCount): CollapseCount {
  if (collapseCount >= COLLAPSE_LIMIT) {
    return COLLAPSE_LIMIT;
  }

  return (collapseCount + 1) as CollapseCount;
}

function collapseDetected(state: MatchState, turnId: TurnId): MatchState {
  if (!hasMatchingTurn(state, turnId, 'resolving')) {
    return state;
  }

  const activePlayerIndex = state.currentPlayerIndex;
  const activePlayer = state.players[activePlayerIndex];

  if (state.activeTurn.playerId !== activePlayer.id) {
    return state;
  }

  const collapseCount = incrementCollapseCount(state.collapseCount);
  const lastOutcome = createOutcome(
    state.activeTurn,
    'collapse',
    -COLLAPSE_PENALTY,
  );
  const commonState = {
    ...state,
    players: updateActivePlayerScore(
      state.players,
      activePlayerIndex,
      -COLLAPSE_PENALTY,
    ),
    currentPlayerIndex: nextPlayerIndex(activePlayerIndex),
    collapseCount,
    lastOutcome,
    towerResetSignal: null,
  } as const;

  if (collapseCount === COLLAPSE_LIMIT) {
    return Object.freeze({
      ...commonState,
      phase: 'results',
      activeTurn: null,
    });
  }

  return Object.freeze({
    ...commonState,
    phase: 'playing',
    activeTurn: Object.freeze({ ...state.activeTurn, phase: 'feedback' }),
  });
}

function finishFeedback(state: MatchState, turnId: TurnId): MatchState {
  if (
    !hasMatchingTurn(state, turnId, 'feedback') ||
    state.lastOutcome === null ||
    state.lastOutcome.turnId !== turnId
  ) {
    return state;
  }

  const towerResetSignal: TowerResetSignal | null =
    state.lastOutcome.type === 'collapse'
      ? Object.freeze({ type: 'RESET_TOWER', turnId })
      : null;

  return Object.freeze({
    ...state,
    activeTurn: null,
    lastOutcome: null,
    towerResetSignal,
  });
}

/** Applies one guarded, immutable match transition. */
export function matchReducer(
  state: MatchState,
  event: MatchEvent,
): MatchState {
  switch (event.type) {
    case 'START_MATCH':
      return startMatch(state, event);
    case 'BEGIN_TURN':
      return beginTurn(state, event);
    case 'DROP':
      return dropItem(state, event.turnId);
    case 'PLACEMENT_SUCCEEDED':
      return placementSucceeded(state, event.turnId);
    case 'COLLAPSE_DETECTED':
      return collapseDetected(state, event.turnId);
    case 'FEEDBACK_FINISHED':
      return finishFeedback(state, event.turnId);
  }
}
