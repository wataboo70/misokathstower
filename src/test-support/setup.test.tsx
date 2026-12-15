import { render, screen } from '@testing-library/react';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

describe('shared test setup', () => {
  it('provides jsdom and React Testing Library matchers', () => {
    render(<button type="button">準備完了</button>);

    expect(screen.getByRole('button', { name: '準備完了' })).toBeInTheDocument();
  });

  it('uses at least 200 generated cases by default', () => {
    expect(fc.readConfigureGlobal().numRuns).toBeGreaterThanOrEqual(200);
  });
});
