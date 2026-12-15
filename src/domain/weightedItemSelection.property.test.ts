import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ITEM_CATALOG } from './itemCatalog';
import type { ItemSpec } from './types';
import { selectItem } from './weightedItemSelection';

const positiveWeightArbitrary = fc.integer({ min: 1, max: 1_000_000 });

const validCatalogArbitrary = fc
  .shuffledSubarray([...ITEM_CATALOG], {
    minLength: ITEM_CATALOG.length,
    maxLength: ITEM_CATALOG.length,
  })
  .chain((specs) =>
    fc
      .array(positiveWeightArbitrary, {
        minLength: specs.length,
        maxLength: specs.length,
      })
      .map((weights) =>
        specs.map((spec, index) => ({
          ...spec,
          weight: weights[index],
        })),
      ),
  );

const randomFractionArbitrary = fc
  .integer({ min: 0, max: 0xffff_ffff })
  .map((numerator) => numerator / 0x1_0000_0000);

function itemAtCumulativeInterval(
  specs: readonly ItemSpec[],
  fraction: number,
): ItemSpec {
  const totalWeight = specs.reduce((total, spec) => total + spec.weight, 0);
  const targetWeight = fraction * totalWeight;
  let lowerBound = 0;

  for (const spec of specs) {
    const upperBound = lowerBound + spec.weight;

    if (targetWeight >= lowerBound && targetWeight < upperBound) {
      return spec;
    }

    lowerBound = upperBound;
  }

  throw new Error('Generated fraction did not fall within the catalog.');
}

describe('Property 2: Weighted selection matches cumulative weights', () => {
  // **Validates: Requirements 2.2, 2.3**
  it('selects exactly the item whose cumulative interval contains the draw', () => {
    fc.assert(
      fc.property(
        validCatalogArbitrary,
        randomFractionArbitrary,
        (catalog, randomValue) => {
          const expectedItem = itemAtCumulativeInterval(catalog, randomValue);

          expect(selectItem(catalog, { next: () => randomValue })).toBe(
            expectedItem.kind,
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});
