import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, vi } from 'vitest';

fc.configureGlobal({ numRuns: 200 });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
