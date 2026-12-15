import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Player } from '../domain/types';
import { GameHud, type GameHudCommands } from './GameHud';

const players: readonly Player[] = [
  { id: 'player-1', name: 'Alice', score: 12, colorToken: 'player-1' },
  { id: 'player-2', name: 'Bob', score: -5, colorToken: 'player-2' },
  { id: 'player-3', name: 'Carol', score: 0, colorToken: 'player-3' },
  { id: 'player-4', name: 'Dan', score: 7, colorToken: 'player-4' },
];

function createCommands(): GameHudCommands {
  return {
    moveLeft: vi.fn(),
    rotate: vi.fn(),
    moveRight: vi.fn(),
    drop: vi.fn(),
  };
}

function renderHud(
  overrides: Partial<Parameters<typeof GameHud>[0]> = {},
) {
  const commands = createCommands();
  render(
    <GameHud
      players={players}
      currentPlayerIndex={1}
      collapseCount={1}
      collapseLimit={3}
      selectedItem={{ label: 'Miso Katsu', points: 30 }}
      turnPhase="aiming"
      feedback={null}
      commands={commands}
      {...overrides}
    />,
  );
  return commands;
}

const CONTROL_NAMES = ['Left', 'Rotate', 'Right', 'Drop'];

describe('GameHud', () => {
  it('marks only the current player as the current turn', () => {
    renderHud({ currentPlayerIndex: 1 });

    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'true');
    expect(items[1]).toHaveTextContent('Current turn: Bob');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[0]).not.toHaveTextContent('Current turn');
  });

  it('renders each player score, including negative scores', () => {
    renderHud();

    expect(screen.getByText('12点')).toBeInTheDocument();
    expect(screen.getByText('-5点')).toBeInTheDocument();
    expect(screen.getByText('0点')).toBeInTheDocument();
  });

  it('shows collapse progress as "n / limit"', () => {
    renderHud({ collapseCount: 2, collapseLimit: 3 });

    expect(screen.getByText('Collapse: 2 / 3')).toBeInTheDocument();
  });

  it('shows the selected item label and points', () => {
    renderHud();

    expect(screen.getByText('Item: Miso Katsu (30点)')).toBeInTheDocument();
  });

  it.each(['resolving', 'feedback', null] as const)(
    'disables placement controls when the turn phase is %s',
    (turnPhase) => {
      renderHud({ turnPhase });

      const group = screen.getByRole('group', { name: 'Placement controls' });
      for (const name of CONTROL_NAMES) {
        expect(within(group).getByRole('button', { name })).toBeDisabled();
      }
    },
  );

  it('enables placement controls while aiming and forwards clicks', () => {
    const commands = renderHud({ turnPhase: 'aiming' });

    const group = screen.getByRole('group', { name: 'Placement controls' });
    for (const name of CONTROL_NAMES) {
      expect(within(group).getByRole('button', { name })).toBeEnabled();
    }

    fireEvent.click(within(group).getByRole('button', { name: 'Left' }));
    fireEvent.click(within(group).getByRole('button', { name: 'Rotate' }));
    fireEvent.click(within(group).getByRole('button', { name: 'Right' }));
    fireEvent.click(within(group).getByRole('button', { name: 'Drop' }));

    expect(commands.moveLeft).toHaveBeenCalledTimes(1);
    expect(commands.rotate).toHaveBeenCalledTimes(1);
    expect(commands.moveRight).toHaveBeenCalledTimes(1);
    expect(commands.drop).toHaveBeenCalledTimes(1);
  });

  it('shows positive feedback as "+N点"', () => {
    renderHud({ feedback: { scoreDelta: 30 } });

    expect(screen.getByRole('status')).toHaveTextContent('+30点');
  });

  it('shows negative feedback as "-5点"', () => {
    renderHud({ feedback: { scoreDelta: -5 } });

    expect(screen.getByRole('status')).toHaveTextContent('-5点');
  });

  it('shows no feedback when there is none', () => {
    renderHud({ feedback: null });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
