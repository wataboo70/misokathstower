import { defineConfig } from 'vitest/config';

const coveragePaths = [
  'src/domain/**/*.{ts,tsx}',
  'src/physics/**/*.{ts,tsx}',
  'src/components/**/*.{ts,tsx}',
  'src/controller/**/*.{ts,tsx}',
  'src/rendering/**/*.{ts,tsx}',
];

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-support/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'json-summary', 'html'],
      include: coveragePaths,
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/test-support/**',
      ],
    },
  },
});
