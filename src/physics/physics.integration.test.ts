import Matter from 'matter-js';
import { describe, expect, it } from 'vitest';
import { ITEM_CATALOG } from '../domain/itemCatalog';
import {
  createItemBody,
  type TaggedDynamicBody,
} from './bodyFactories';
import { createPlacementCommands } from './placementCommands';
import {
  preserveSuccessfulBody,
  resetTower,
  tagStaticTowerBody,
  type TowerContents,
} from './towerLifecycle';

function spec(kind: (typeof ITEM_CATALOG)[number]['kind']) {
  const item = ITEM_CATALOG.find((candidate) => candidate.kind === kind);
  if (!item) throw new Error(`Missing catalog item: ${kind}`);
  return item;
}

describe('physics integration', () => {
  it('creates distinct food geometry in a Matter world', () => {
    const engine = Matter.Engine.create();
    const small = createItemBody(spec('miso-katsu-small'), 'turn-1', { x: 360, y: 100 });
    const large = createItemBody(spec('miso-katsu-large'), 'turn-1', { x: 360, y: 100 });
    const cabbage = createItemBody(spec('cabbage'), 'turn-1', { x: 360, y: 100 });

    Matter.Composite.add(engine.world, [small, large, cabbage]);

    expect(large.bounds.max.x - large.bounds.min.x).toBeGreaterThan(
      small.bounds.max.x - small.bounds.min.x,
    );
    expect(cabbage.parts.length).toBeGreaterThan(1);
    expect((large as TaggedDynamicBody).plugin.towerTag?.itemKind).toBe(
      'miso-katsu-large',
    );
  });

  it('moves, drops, preserves, and resets one placed body', () => {
    const engine = Matter.Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 } });
    const base = tagStaticTowerBody(
      Matter.Bodies.rectangle(360, 850, 240, 28),
      'base',
    );
    const sensor = tagStaticTowerBody(
      Matter.Bodies.rectangle(360, 930, 720, 20, { isSensor: true }),
      'collapse-sensor',
    );
    const body = createItemBody(spec('rice'), 'turn-2', { x: 360, y: 100 });
    Matter.Body.setStatic(body, true);
    Matter.Composite.add(engine.world, [base, sensor, body]);

    const commands = createPlacementCommands(body);
    const startingX = body.position.x;
    commands.moveRight();
    commands.rotate();
    expect(body.position.x).toBe(startingX + 18);
    expect(body.angle).toBeCloseTo((15 * Math.PI) / 180);
    expect(commands.isResolving()).toBe(false);

    const startingY = body.position.y;
    commands.drop();
    expect(commands.isResolving()).toBe(true);
    commands.moveRight();
    expect(body.position.x).toBe(startingX + 18);

    Matter.Engine.update(engine, 100);
    expect(body.position.y).toBeGreaterThan(startingY);

    let contents: TowerContents = {
      base,
      collapseSensor: sensor,
      successfulBodies: [],
    };
    contents = preserveSuccessfulBody(contents, body);
    expect(Matter.Composite.get(engine.world, body.id, 'body')).toBe(body);

    contents = resetTower(engine.world, contents);
    expect(contents.successfulBodies).toHaveLength(0);
    expect(Matter.Composite.get(engine.world, body.id, 'body')).toBeNull();
    expect(Matter.Composite.get(engine.world, base.id, 'body')).toBe(base);
    expect(Matter.Composite.get(engine.world, sensor.id, 'body')).toBe(sensor);
  });
});
