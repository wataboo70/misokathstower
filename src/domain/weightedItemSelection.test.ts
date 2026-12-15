import { describe, expect, it, vi } from 'vitest';

import { ITEM_CATALOG } from './itemCatalog';
import type { ItemSpec } from './types';
import { selectItem } from './weightedItemSelection';

function randomSource(value: number) {
  return { next: vi.fn(() => value) };
}

function catalogWithWeight(weight: number): readonly ItemSpec[] {
  return [{ ...ITEM_CATALOG[0], weight }];
}

describe('standard item catalog', () => {
  it('defines the five approved items with their points and weights', () => {
    expect(
      ITEM_CATALOG.map(({ kind, label, points, weight }) => ({
        kind,
        label,
        points,
        weight,
      })),
    ).toEqual([
      {
        kind: 'miso-katsu-small',
        label: '小サイズ味噌カツ',
        points: 1,
        weight: 25,
      },
      {
        kind: 'miso-katsu-medium',
        label: '中サイズ味噌カツ',
        points: 2,
        weight: 25,
      },
      {
        kind: 'miso-katsu-large',
        label: '大サイズ味噌カツ',
        points: 3,
        weight: 20,
      },
      { kind: 'cabbage', label: 'キャベツ', points: 2, weight: 20 },
      { kind: 'rice', label: 'ご飯', points: 4, weight: 10 },
    ]);
    expect(ITEM_CATALOG.every(({ weight }) => weight > 0)).toBe(true);
  });

  it('defines the approved logical body shapes and dimensions', () => {
    expect(
      ITEM_CATALOG.map(({ body: { shape, width, height } }) => ({
        shape,
        width,
        height,
      })),
    ).toEqual([
      { shape: 'rounded-rectangle', width: 72, height: 30 },
      { shape: 'rounded-rectangle', width: 100, height: 34 },
      { shape: 'rounded-rectangle', width: 132, height: 38 },
      { shape: 'compound-circles', width: 92, height: 58 },
      { shape: 'trapezoid', width: 84, height: 64 },
    ]);
  });
});

describe('weighted item selection', () => {
  it.each([
    [0, 'miso-katsu-small'],
    [0.249, 'miso-katsu-small'],
    [0.25, 'miso-katsu-medium'],
    [0.499, 'miso-katsu-medium'],
    [0.5, 'miso-katsu-large'],
    [0.699, 'miso-katsu-large'],
    [0.7, 'cabbage'],
    [0.899, 'cabbage'],
    [0.9, 'rice'],
    [0.999_999, 'rice'],
  ] as const)('maps the draw %s to %s', (draw, expectedKind) => {
    const random = randomSource(draw);

    expect(selectItem(ITEM_CATALOG, random)).toBe(expectedKind);
    expect(random.next).toHaveBeenCalledOnce();
  });

  it('rejects an empty catalog before drawing', () => {
    const random = randomSource(0);

    expect(() => selectItem([], random)).toThrow(/must not be empty/i);
    expect(random.next).not.toHaveBeenCalled();
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects an invalid item weight of %s',
    (weight) => {
      const random = randomSource(0);

      expect(() => selectItem(catalogWithWeight(weight), random)).toThrow(
        /finite positive number/i,
      );
      expect(random.next).not.toHaveBeenCalled();
    },
  );

  it.each([-0.01, 1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects an out-of-range random value of %s',
    (draw) => {
      expect(() => selectItem(ITEM_CATALOG, randomSource(draw))).toThrow(
        /\[0, 1\)/,
      );
    },
  );
});
