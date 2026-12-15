import type { BodySpec, ItemKind, ItemSpec, ItemPoints } from './types';

const DEFAULT_DENSITY = 0.001;
const DEFAULT_FRICTION = 0.8;
const DEFAULT_RESTITUTION = 0.05;

function createItemSpec(
  kind: ItemKind,
  label: string,
  points: ItemPoints,
  weight: number,
  shape: BodySpec['shape'],
  width: number,
  height: number,
): ItemSpec {
  return Object.freeze({
    kind,
    label,
    points,
    weight,
    body: Object.freeze({
      shape,
      width,
      height,
      density: DEFAULT_DENSITY,
      friction: DEFAULT_FRICTION,
      restitution: DEFAULT_RESTITUTION,
    }),
  });
}

/** The five weighted items available at the start of every turn. */
export const ITEM_CATALOG: readonly ItemSpec[] = Object.freeze([
  createItemSpec(
    'miso-katsu-small',
    '小サイズ味噌カツ',
    1,
    25,
    'rounded-rectangle',
    72,
    30,
  ),
  createItemSpec(
    'miso-katsu-medium',
    '中サイズ味噌カツ',
    2,
    25,
    'rounded-rectangle',
    100,
    34,
  ),
  createItemSpec(
    'miso-katsu-large',
    '大サイズ味噌カツ',
    3,
    20,
    'rounded-rectangle',
    132,
    38,
  ),
  createItemSpec(
    'cabbage',
    'キャベツ',
    2,
    20,
    'compound-circles',
    92,
    58,
  ),
  createItemSpec('rice', 'ご飯', 4, 10, 'trapezoid', 84, 64),
]);
