import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Player } from '../domain/types';
import { ResultScreen } from './ResultScreen';

function player(
  id: Player['id'],
  name: string,
  score: number,
): Player {
  return { id, name, score, colorToken: id };
}

describe('ResultScreen', () => {
  it('lists players in descending score order with rank labels', () => {
    render(
      <ResultScreen
        players={[
          player('player-1', 'Alice', 10),
          player('player-2', 'Bob', 30),
          player('player-3', 'Carol', 20),
          player('player-4', 'Dan', 0),
        ]}
        onRestart={vi.fn()}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '1位 Bob 30点',
      '2位 Carol 20点',
      '3位 Alice 10点',
      '4位 Dan 0点',
    ]);
  });

  it('gives tied players the same rank', () => {
    render(
      <ResultScreen
        players={[
          player('player-1', 'Alice', 15),
          player('player-2', 'Bob', 25),
          player('player-3', 'Carol', 15),
          player('player-4', 'Dan', 5),
        ]}
        onRestart={vi.fn()}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '1位 Bob 25点',
      '2位 Alice 15点',
      '2位 Carol 15点',
      '4位 Dan 5点',
    ]);
  });

  it('shows negative scores as-is', () => {
    render(
      <ResultScreen
        players={[
          player('player-1', 'Alice', -5),
          player('player-2', 'Bob', 0),
          player('player-3', 'Carol', 3),
          player('player-4', 'Dan', -12),
        ]}
        onRestart={vi.fn()}
      />,
    );

    expect(screen.getByText('-5点')).toBeInTheDocument();
    expect(screen.getByText('-12点')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items[3]).toHaveTextContent('4位 Dan -12点');
  });

  it('renders no placement controls', () => {
    render(
      <ResultScreen
        players={[
          player('player-1', 'Alice', 1),
          player('player-2', 'Bob', 2),
          player('player-3', 'Carol', 3),
          player('player-4', 'Dan', 4),
        ]}
        onRestart={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('group', { name: 'Placement controls' }),
    ).not.toBeInTheDocument();
    for (const name of ['Left', 'Rotate', 'Right', 'Drop']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('calls onRestart when Restart is clicked', () => {
    const onRestart = vi.fn();
    render(
      <ResultScreen
        players={[
          player('player-1', 'Alice', 1),
          player('player-2', 'Bob', 2),
          player('player-3', 'Carol', 3),
          player('player-4', 'Dan', 4),
        ]}
        onRestart={onRestart}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));

    expect(onRestart).toHaveBeenCalledTimes(1);
  });
});
