import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SetupScreen } from './SetupScreen';

function fillNames(names: readonly string[]) {
  names.forEach((name, index) => {
    fireEvent.change(screen.getByLabelText(`Player ${index + 1} name`), {
      target: { value: name },
    });
  });
}

describe('SetupScreen', () => {
  it('disables the start button while all names are empty', () => {
    render(<SetupScreen onStart={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Start match' })).toBeDisabled();
  });

  it('disables the start button when any name is whitespace only', () => {
    render(<SetupScreen onStart={vi.fn()} />);

    fillNames(['Alice', 'Bob', 'Carol', '   ']);

    expect(screen.getByRole('button', { name: 'Start match' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Player 4');
  });

  it('calls onStart with trimmed names when all four names are valid', () => {
    const onStart = vi.fn();
    render(<SetupScreen onStart={onStart} />);

    fillNames([' Alice ', 'Bob', 'Carol', 'Dan']);
    const startButton = screen.getByRole('button', { name: 'Start match' });
    expect(startButton).toBeEnabled();

    fireEvent.click(startButton);

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith(['Alice', 'Bob', 'Carol', 'Dan']);
  });
});
