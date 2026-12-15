import { describe, expect, it } from 'vitest';

import type { PlayerIndex } from '../constants';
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

type Scores = readonly [number, number, number, number];

function withScores(players: Players, scores: Scores): Players {
  return Object.freeze([
    Object.freeze({ ...players[0], score: scores[0] }),
    Object.freeze({ ...players[1], score: scores[1] }),
    Object.freeze({ ...players[2], score: scores[2] }),
    Object.freeze({ ...players[3], score: scores[3] }),
  ]);
}

function createResolvingState({
  turnId = 'turn-1',
  item = 'miso-katsu-small',
  scores = [0, 0, 0, 0],
  currentPlayerIndex = 0,
  collapseCount = 0,
}: {
  readonly turnId?: string;
  readonly item?: ItemKind;
  readonly scores?: Scores;
  readonly currentPlayerIndex?: PlayerIndex;
  readonly collapseCount?: CollapseCount;
} = {}): MatchState {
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
    turnId,
    item,
  });

  return matchReducer(aiming, { type: 'DROP', turnId });
}

describe('match reducer', () => {
  it('starts a match and moves a newly begun turn from aiming to resolving', () => {
    const setup = createInitialMatchState();
    const started = matchReducer(setup, {
      type: 'START_MATCH',
      names: ['  Akari ', 'Ben', ' Chika', 'Dai\n'],
    });

    expect(started).toMatchObject({
      phase: 'playing',
      currentPlayerIndex: 0,
      collapseCount: 0,
      activeTurn: null,
      lastOutcome: null,
      towerResetSignal: null,
    });
    expect(started.players.map(({ name }) => name)).toEqual(PLAYER_NAMES);
    expect(started.players.map(({ score }) => score)).toEqual([0, 0, 0, 0]);

    const aiming = matchReducer(started, {
      type: 'BEGIN_TURN',
      turnId: 'turn-1',
      item: 'miso-katsu-medium',
    });
    expect(aiming.activeTurn).toEqual({
      id: 'turn-1',
      playerId: 'player-1',
      item: 'miso-katsu-medium',
      phase: 'aiming',
    });

    const resolving = matchReducer(aiming, {
      type: 'DROP',
      turnId: 'turn-1',
    });
    expect(resolving.activeTurn?.phase).toBe('resolving');
    expect(Object.isFrozen(resolving)).toBe(true);
    expect(Object.isFrozen(resolving.activeTurn)).toBe(true);
  });

  it('adds only the item points, preserves negative scores, and wraps player four to player one', () => {
    const resolving = createResolvingState({
      item: 'rice',
      scores: [8, -3, 12, -7],
      currentPlayerIndex: 3,
    });
    const unchangedPlayers = resolving.players.slice(0, 3);

    const succeeded = matchReducer(resolving, {
      type: 'PLACEMENT_SUCCEEDED',
      turnId: 'turn-1',
    });

    expect(succeeded.players.map(({ score }) => score)).toEqual([8, -3, 12, -3]);
    expect(succeeded.players.slice(0, 3)).toEqual(unchangedPlayers);
    expect(succeeded.players[0]).toBe(resolving.players[0]);
    expect(succeeded.players[1]).toBe(resolving.players[1]);
    expect(succeeded.players[2]).toBe(resolving.players[2]);
    expect(succeeded.currentPlayerIndex).toBe(0);
    expect(succeeded.collapseCount).toBe(0);
    expect(succeeded.activeTurn?.phase).toBe('feedback');
    expect(succeeded.lastOutcome).toEqual({
      turnId: 'turn-1',
      playerId: 'player-4',
      type: 'success',
      scoreDelta: 4,
    });
  });

  it('finishes successful feedback without requesting a tower reset', () => {
    const succeeded = matchReducer(createResolvingState(), {
      type: 'PLACEMENT_SUCCEEDED',
      turnId: 'turn-1',
    });

    const finished = matchReducer(succeeded, {
      type: 'FEEDBACK_FINISHED',
      turnId: 'turn-1',
    });

    expect(finished).toMatchObject({
      phase: 'playing',
      activeTurn: null,
      lastOutcome: null,
      towerResetSignal: null,
    });
    expect(
      matchReducer(finished, {
        type: 'FEEDBACK_FINISHED',
        turnId: 'turn-1',
      }),
    ).toBe(finished);
  });

  it('applies one collapse penalty and emits a reset signal after feedback', () => {
    const resolving = createResolvingState({
      item: 'rice',
      scores: [7, -2, 5, 0],
      currentPlayerIndex: 1,
    });

    const collapsed = matchReducer(resolving, {
      type: 'COLLAPSE_DETECTED',
      turnId: 'turn-1',
      fallenBodyCount: 17,
    });

    expect(collapsed.players.map(({ score }) => score)).toEqual([7, -7, 5, 0]);
    expect(collapsed.currentPlayerIndex).toBe(2);
    expect(collapsed.collapseCount).toBe(1);
    expect(collapsed.activeTurn?.phase).toBe('feedback');
    expect(collapsed.lastOutcome).toEqual({
      turnId: 'turn-1',
      playerId: 'player-2',
      type: 'collapse',
      scoreDelta: -5,
    });

    const feedbackFinished = matchReducer(collapsed, {
      type: 'FEEDBACK_FINISHED',
      turnId: 'turn-1',
    });
    expect(feedbackFinished.towerResetSignal).toEqual({
      type: 'RESET_TOWER',
      turnId: 'turn-1',
    });
    expect(feedbackFinished.activeTurn).toBeNull();

    const nextTurn = matchReducer(feedbackFinished, {
      type: 'BEGIN_TURN',
      turnId: 'turn-2',
      item: 'cabbage',
    });
    expect(nextTurn.activeTurn).toMatchObject({
      id: 'turn-2',
      playerId: 'player-3',
      phase: 'aiming',
    });
    expect(nextTurn.towerResetSignal).toBeNull();
  });

  it('ends the match with the third-collapse penalty and rejects further turns', () => {
    const resolving = createResolvingState({
      scores: [1, 2, 3, 0],
      currentPlayerIndex: 3,
      collapseCount: 2,
    });

    const finished = matchReducer(resolving, {
      type: 'COLLAPSE_DETECTED',
      turnId: 'turn-1',
      fallenBodyCount: 2,
    });

    expect(finished.phase).toBe('results');
    expect(finished.players.map(({ score }) => score)).toEqual([1, 2, 3, -5]);
    expect(finished.currentPlayerIndex).toBe(0);
    expect(finished.collapseCount).toBe(3);
    expect(finished.activeTurn).toBeNull();
    expect(finished.towerResetSignal).toBeNull();
    expect(finished.lastOutcome?.scoreDelta).toBe(-5);

    expect(
      matchReducer(finished, {
        type: 'BEGIN_TURN',
        turnId: 'turn-2',
        item: 'rice',
      }),
    ).toBe(finished);
    expect(
      matchReducer(finished, {
        type: 'PLACEMENT_SUCCEEDED',
        turnId: 'turn-1',
      }),
    ).toBe(finished);
  });

  it('ignores stale turn identifiers at every guarded turn boundary', () => {
    const resolving = createResolvingState();

    expect(
      matchReducer(resolving, {
        type: 'PLACEMENT_SUCCEEDED',
        turnId: 'stale-turn',
      }),
    ).toBe(resolving);
    expect(
      matchReducer(resolving, {
        type: 'COLLAPSE_DETECTED',
        turnId: 'stale-turn',
        fallenBodyCount: 1,
      }),
    ).toBe(resolving);

    const succeeded = matchReducer(resolving, {
      type: 'PLACEMENT_SUCCEEDED',
      turnId: 'turn-1',
    });
    expect(
      matchReducer(succeeded, {
        type: 'FEEDBACK_FINISHED',
        turnId: 'stale-turn',
      }),
    ).toBe(succeeded);
  });

  it('ignores duplicate or conflicting outcomes once a turn leaves resolving', () => {
    const resolving = createResolvingState({ scores: [10, 0, 0, 0] });
    const succeeded = matchReducer(resolving, {
      type: 'PLACEMENT_SUCCEEDED',
      turnId: 'turn-1',
    });

    expect(
      matchReducer(succeeded, {
        type: 'PLACEMENT_SUCCEEDED',
        turnId: 'turn-1',
      }),
    ).toBe(succeeded);
    expect(
      matchReducer(succeeded, {
        type: 'COLLAPSE_DETECTED',
        turnId: 'turn-1',
        fallenBodyCount: 4,
      }),
    ).toBe(succeeded);
    expect(succeeded.players[0].score).toBe(11);
    expect(succeeded.collapseCount).toBe(0);
  });
});
