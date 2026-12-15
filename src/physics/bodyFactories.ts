import Matter from 'matter-js';
import { ITEM_CATALOG } from '../domain/itemCatalog';
import type { ItemKind, ItemSpec, TurnId } from '../domain/types';

export interface DynamicBodyTag {
  readonly turnId: TurnId;
  readonly itemKind: ItemKind;
}

export type TaggedDynamicBody = Matter.Body & {
  plugin: Matter.Plugin & { towerTag?: DynamicBodyTag };
};

export interface BodyPosition {
  readonly x: number;
  readonly y: number;
}

const ROUNDED_RECTANGLE_CHAMFER = 8;
const CABBAGE_LEAF_RADIUS = 18;
const RICE_SLOPE = 0.35;

function physicsOptions(spec: ItemSpec): Matter.IChamferableBodyDefinition {
  return {
    density: spec.body.density,
    friction: spec.body.friction,
    restitution: spec.body.restitution,
  };
}

function createCabbageBody(
  position: BodyPosition,
  spec: ItemSpec,
): Matter.Body {
  const offsets = [
    { x: -spec.body.width * 0.28, y: 4 },
    { x: 0, y: -spec.body.height * 0.18 },
    { x: spec.body.width * 0.28, y: 4 },
    { x: 0, y: spec.body.height * 0.25 },
  ];
  const parts = offsets.map(({ x, y }) =>
    Matter.Bodies.circle(
      position.x + x,
      position.y + y,
      CABBAGE_LEAF_RADIUS,
      physicsOptions(spec),
    ),
  );

  return Matter.Body.create({
    ...physicsOptions(spec),
    parts,
  });
}

function createBody(
  spec: ItemSpec,
  position: BodyPosition,
): Matter.Body {
  const options = physicsOptions(spec);

  switch (spec.body.shape) {
    case 'rounded-rectangle':
      return Matter.Bodies.rectangle(
        position.x,
        position.y,
        spec.body.width,
        spec.body.height,
        { ...options, chamfer: { radius: ROUNDED_RECTANGLE_CHAMFER } },
      );
    case 'compound-circles':
      return createCabbageBody(position, spec);
    case 'trapezoid':
      return Matter.Bodies.trapezoid(
        position.x,
        position.y,
        spec.body.width,
        spec.body.height,
        RICE_SLOPE,
        options,
      );
  }
}

/** Creates one dynamic Matter body and attaches stable domain metadata to it. */
export function createItemBody(
  spec: ItemSpec,
  turnId: TurnId,
  position: BodyPosition,
): TaggedDynamicBody {
  const body = createBody(spec, position) as TaggedDynamicBody;
  const towerTag = { turnId, itemKind: spec.kind };
  for (const part of body.parts) {
    const taggedPart = part as TaggedDynamicBody;
    taggedPart.plugin = {
      ...taggedPart.plugin,
      towerTag,
    };
  }
  return body;
}

/** Convenience lookup for callers that only have the selected item kind. */
export function createCatalogItemBody(
  kind: ItemKind,
  turnId: TurnId,
  position: BodyPosition,
): TaggedDynamicBody {
  const spec = ITEM_CATALOG.find((item) => item.kind === kind);
  if (!spec) {
    throw new Error(`Unknown item kind: ${kind}`);
  }
  return createItemBody(spec, turnId, position);
}
