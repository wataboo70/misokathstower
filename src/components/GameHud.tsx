import type { ReactElement } from 'react';
import type { Player } from '../domain/types';

/** Pointer command callbacks. The HUD only forwards clicks; it holds no game logic. */
export interface GameHudCommands {
  readonly moveLeft: () => void;
  readonly rotate: () => void;
  readonly moveRight: () => void;
  readonly drop: () => void;
}

export interface GameHudSelectedItem {
  readonly label: string;
  readonly points: number;
}

export interface GameHudFeedback {
  /** Signed score change: positive for success, negative for collapse. */
  readonly scoreDelta: number;
}

export interface GameHudProps {
  readonly players: readonly Player[];
  readonly currentPlayerIndex: number;
  readonly collapseCount: number;
  readonly collapseLimit: number;
  /** Null when no item is selected (for example, between turns). */
  readonly selectedItem: GameHudSelectedItem | null;
  /** Turn phase; controls are enabled only while `'aiming'`. */
  readonly turnPhase: 'aiming' | 'resolving' | 'feedback' | null;
  /** Shown during the feedback interval; null otherwise. */
  readonly feedback: GameHudFeedback | null;
  readonly commands: GameHudCommands;
}

const TOUCH_TARGET_STYLE = Object.freeze({
  minWidth: '44px',
  minHeight: '44px',
});

/** Formats a signed score change as "+N点" or "-N点". */
export function formatScoreDelta(delta: number): string {
  const sign = delta >= 0 ? '+' : '-';
  return `${sign}${Math.abs(delta)}\u70b9`;
}

/**
 * Game HUD: player scores, current-turn marker, selected item, collapse
 * progress, placement buttons, and turn feedback. Driven entirely by props.
 */
export function GameHud({
  players,
  currentPlayerIndex,
  collapseCount,
  collapseLimit,
  selectedItem,
  turnPhase,
  feedback,
  commands,
}: GameHudProps): ReactElement {
  const controlsDisabled = turnPhase !== 'aiming';

  return (
    <section aria-label="Game status">
      <ol>
        {players.map((player, index) => {
          const isCurrent = index === currentPlayerIndex;
          return (
            <li key={player.id} aria-current={isCurrent ? 'true' : undefined}>
              <span>{isCurrent ? '▶ Current turn: ' : ''}</span>
              <span>{player.name}</span>{' '}
              <span>{`${player.score}\u70b9`}</span>
            </li>
          );
        })}
      </ol>

      <p>
        {selectedItem
          ? `Item: ${selectedItem.label} (${selectedItem.points}\u70b9)`
          : 'Item: -'}
      </p>

      <p>{`Collapse: ${collapseCount} / ${collapseLimit}`}</p>

      <div role="group" aria-label="Placement controls">
        <button
          type="button"
          onClick={commands.moveLeft}
          disabled={controlsDisabled}
          style={TOUCH_TARGET_STYLE}
        >
          Left
        </button>
        <button
          type="button"
          onClick={commands.rotate}
          disabled={controlsDisabled}
          style={TOUCH_TARGET_STYLE}
        >
          Rotate
        </button>
        <button
          type="button"
          onClick={commands.moveRight}
          disabled={controlsDisabled}
          style={TOUCH_TARGET_STYLE}
        >
          Right
        </button>
        <button
          type="button"
          onClick={commands.drop}
          disabled={controlsDisabled}
          style={TOUCH_TARGET_STYLE}
        >
          Drop
        </button>
      </div>

      {feedback ? (
        <p role="status">{formatScoreDelta(feedback.scoreDelta)}</p>
      ) : null}
    </section>
  );
}
