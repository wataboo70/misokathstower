import type { ReactElement } from 'react';
import { rankPlayers } from '../domain';
import type { Player } from '../domain/types';

export interface ResultScreenProps {
  readonly players: readonly Player[];
  readonly onRestart: () => void;
}

/**
 * Final standings. Players are ordered by descending score, tied players share
 * a competition rank, and negative scores are shown as-is. No placement controls
 * are rendered here.
 */
export function ResultScreen({
  players,
  onRestart,
}: ResultScreenProps): ReactElement {
  const ranked = rankPlayers(players);

  return (
    <section aria-labelledby="result-screen-title">
      <h1 id="result-screen-title">Final results</h1>
      <ol>
        {ranked.map((player) => (
          <li key={player.id}>
            <span>{`${player.rank}位`}</span> <span>{player.name}</span>{' '}
            <span>{player.score}点</span>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onRestart}>
        Restart
      </button>
    </section>
  );
}
