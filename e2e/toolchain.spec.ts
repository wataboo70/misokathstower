import { expect, test } from '@playwright/test';

const expectedViewports = {
  'desktop-chromium': { width: 1280, height: 800 },
  'mobile-chromium': { width: 390, height: 844 },
} as const;

test('uses the required responsive viewport', ({}, testInfo) => {
  const projectName = testInfo.project.name as keyof typeof expectedViewports;

  expect(expectedViewports[projectName]).toBeDefined();
  expect(testInfo.project.use.viewport).toEqual(expectedViewports[projectName]);
});
