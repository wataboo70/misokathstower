import fc from 'fast-check';
import Matter from 'matter-js';
import { describe, expect, it } from 'vitest';
import { ITEM_CATALOG } from '../domain/itemCatalog';
import type { ItemKind } from '../domain/types';
import { LOGICAL_WORLD_WIDTH } from '../constants';
import { createCatalogItemBody } from './bodyFactories';
import { createPlacementCommands } from './placementCommands';

const itemKinds = ITEM_CATALOG.map((item) => item.kind) as readonly ItemKind[];

const coordinateArbitrary = fc.double({ min: -400, max: LOGICAL_WORLD_WIDTH + 400, noNaN: true });
const verticalArbitrary = fc.double({ min: 0, max: 900, noNaN: true });
const rotationArbitrary = fc.double({ min: -Math.PI * 4, max: Math.PI * 4, noNaN: true });

/** Creates a static (unresolved) body for the given catalog item and clamps it once. */
function createStaticPlacement(kind: ItemKind, x: number, y: number) {
  const body = createCatalogItemBody(kind, 'turn-property', { x, y });
  Matter.Body.setStatic(body, true);
  const commands = createPlacementCommands(body);
  commands.moveHorizontal(0);
  return { body, commands };
}

describe('Property 4: Horizontal bounds stay inside the logical world', () => {
  // **Validates: Requirements 3.1**
  it('keeps rotated bodies within 0..720 after clamping', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...itemKinds),
        coordinateArbitrary,
        verticalArbitrary,
        rotationArbitrary,
        (kind, x, y, rotation) => {
          const { body, commands } = createStaticPlacement(kind, x, y);
          expect(body.bounds.min.x).toBeGreaterThanOrEqual(0);
          expect(body.bounds.max.x).toBeLessThanOrEqual(LOGICAL_WORLD_WIDTH);

          commands.rotateBy(rotation);

          expect(body.bounds.min.x).toBeGreaterThanOrEqual(0);
          expect(body.bounds.max.x).toBeLessThanOrEqual(LOGICAL_WORLD_WIDTH);
        },
      ),
      { numRuns: 200 },
    );
  });

  // **Validates: Requirements 3.1**
  it('leaves already-valid positions unchanged under no-op and in-bounds moves', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...itemKinds),
        coordinateArbitrary,
        verticalArbitrary,
        fc.double({ min: -200, max: 200, noNaN: true }),
        (kind, x, y, delta) => {
          const { body, commands } = createStaticPlacement(kind, x, y);
          const xBefore = body.position.x;
          const minBefore = body.bounds.min.x;
          const maxBefore = body.bounds.max.x;

          commands.moveHorizontal(0);
          expect(body.position.x).toBe(xBefore);

          const fitsAfterMove = minBefore + delta >= 0 && maxBefore + delta <= LOGICAL_WORLD_WIDTH;
          commands.moveHorizontal(delta);
          if (fitsAfterMove) {
            expect(body.position.x).toBeCloseTo(xBefore + delta, 9);
          }
          expect(body.bounds.min.x).toBeGreaterThanOrEqual(0);
          expect(body.bounds.max.x).toBeLessThanOrEqual(LOGICAL_WORLD_WIDTH);
        },
      ),
      { numRuns: 200 },
    );
  });
});
