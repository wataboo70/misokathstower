import type { ItemKind, ItemSpec } from './types';

export interface RandomSource {
  next(): number;
}

function getTotalWeight(specs: readonly ItemSpec[]): number {
  if (specs.length === 0) {
    throw new RangeError('Item catalog must not be empty.');
  }

  let totalWeight = 0;

  for (const spec of specs) {
    if (!Number.isFinite(spec.weight) || spec.weight <= 0) {
      throw new RangeError(
        `Item weight for "${spec.kind}" must be a finite positive number.`,
      );
    }

    totalWeight += spec.weight;

    if (!Number.isFinite(totalWeight)) {
      throw new RangeError('Item catalog total weight must be finite.');
    }
  }

  return totalWeight;
}

/** Selects the item whose half-open cumulative interval contains the draw. */
export function selectItem(
  specs: readonly ItemSpec[],
  random: RandomSource,
): ItemKind {
  const totalWeight = getTotalWeight(specs);
  const fraction = random.next();

  if (!Number.isFinite(fraction) || fraction < 0 || fraction >= 1) {
    throw new RangeError('RandomSource.next() must return a value in [0, 1).');
  }

  const targetWeight = fraction * totalWeight;
  let cumulativeWeight = 0;

  for (const spec of specs) {
    cumulativeWeight += spec.weight;

    if (targetWeight < cumulativeWeight) {
      return spec.kind;
    }
  }

  // The validated fraction is below 1, so this can only be reached because of
  // floating-point rounding at the upper edge of the final interval.
  return specs[specs.length - 1].kind;
}
