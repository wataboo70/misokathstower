import { describe, expect, it } from 'vitest';
import { ITEM_CATALOG } from '../domain/itemCatalog';
import { createItemBody } from './bodyFactories';

const position = { x: 360, y: 100 };

function spec(kind: (typeof ITEM_CATALOG)[number]['kind']) {
  const item = ITEM_CATALOG.find((candidate) => candidate.kind === kind);
  if (!item) throw new Error(`Missing catalog item: ${kind}`);
  return item;
}

describe('createItemBody', () => {
  it('creates distinct rounded rectangles for each miso-katsu size', () => {
    const bodies = [
      createItemBody(spec('miso-katsu-small'), 'turn-1', position),
      createItemBody(spec('miso-katsu-medium'), 'turn-1', position),
      createItemBody(spec('miso-katsu-large'), 'turn-1', position),
    ];

    expect(bodies.map((body) => body.bounds.max.x - body.bounds.min.x)).toEqual([
      72, 100, 132,
    ]);
    expect(bodies.every((body) => body.parts.length === 1)).toBe(true);
  });

  it('uses compound circles for cabbage and a trapezoid for rice', () => {
    const cabbage = createItemBody(spec('cabbage'), 'turn-2', position);
    const rice = createItemBody(spec('rice'), 'turn-2', position);

    expect(cabbage.parts.length).toBeGreaterThan(1);
    expect(rice.parts.length).toBe(1);
    expect(rice.vertices.length).toBe(4);
  });

  it('tags every body with its turn and item kind', () => {
    const body = createItemBody(spec('rice'), 'turn-42', position);

    expect(body.plugin.towerTag).toEqual({
      turnId: 'turn-42',
      itemKind: 'rice',
    });
    expect(body.isStatic).toBe(false);
  });
});
