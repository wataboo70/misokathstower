import type Matter from 'matter-js';
import { LOGICAL_WORLD_HEIGHT, LOGICAL_WORLD_WIDTH } from '../constants';
import type { DynamicBodyTag } from '../physics/bodyFactories';
import type { ItemKind } from '../domain/types';

type MisoKatsuKind = 'miso-katsu-small' | 'miso-katsu-medium' | 'miso-katsu-large';

interface KatsuStyle {
  readonly fill: string;
  readonly stroke: string;
  /** Number of sauce lines, so the three sizes differ in more than color. */
  readonly sauceLines: number;
}

const BACKGROUND_COLOR = '#fdf6e3';
const BASE_FILL = '#6d4c41';
const BASE_STROKE = '#3e2723';
const SAUCE_COLOR = '#4e2a0c';
const CABBAGE_FILL = '#8bc34a';
const CABBAGE_STROKE = '#33691e';
const RICE_FILL = '#fafafa';
const RICE_STROKE = '#8d6e63';
const RICE_GRAIN = '#d7ccc8';

const KATSU_STYLES: Record<MisoKatsuKind, KatsuStyle> = {
  'miso-katsu-small': { fill: '#f2c46d', stroke: '#b07d2b', sauceLines: 1 },
  'miso-katsu-medium': { fill: '#d9a04b', stroke: '#8f5b1c', sauceLines: 2 },
  'miso-katsu-large': { fill: '#b9762f', stroke: '#6b3d12', sauceLines: 3 },
};

interface LocalPoint {
  readonly x: number;
  readonly y: number;
}

type TaggedBody = Matter.Body & {
  plugin: { towerRole?: 'base' | 'collapse-sensor'; towerTag?: DynamicBodyTag };
};

/**
 * Clears the canvas and draws the fixed 720 x 900 logical world.
 * The caller must set the context transform so that these logical units map to device pixels.
 */
export function renderWorld(
  context: CanvasRenderingContext2D,
  bodies: readonly Matter.Body[],
): void {
  context.save();
  context.fillStyle = BACKGROUND_COLOR;
  context.fillRect(0, 0, LOGICAL_WORLD_WIDTH, LOGICAL_WORLD_HEIGHT);

  for (const body of bodies) {
    const tagged = body as TaggedBody;
    const role = tagged.plugin?.towerRole;
    if (role === 'collapse-sensor') {
      continue;
    }
    if (role === 'base') {
      drawBase(context, tagged);
      continue;
    }
    const tag = tagged.plugin?.towerTag;
    if (tag) {
      drawFood(context, tagged, tag.itemKind);
    }
  }

  context.restore();
}

function drawBase(context: CanvasRenderingContext2D, body: Matter.Body): void {
  context.save();
  placeInBodyFrame(context, body);
  traceOutline(context, body, body.vertices);
  context.fillStyle = BASE_FILL;
  context.fill();
  context.strokeStyle = BASE_STROKE;
  context.lineWidth = 2;
  context.stroke();
  context.restore();
}

function drawFood(
  context: CanvasRenderingContext2D,
  body: Matter.Body,
  kind: ItemKind,
): void {
  context.save();
  placeInBodyFrame(context, body);

  if (kind === 'cabbage') {
    for (const part of drawableParts(body)) {
      drawFilledPolygon(context, body, part.vertices, CABBAGE_FILL, CABBAGE_STROKE);
    }
  } else if (kind === 'rice') {
    drawRice(context, body);
  } else {
    drawMisoKatsu(context, body, KATSU_STYLES[kind]);
  }

  context.restore();
}

function drawMisoKatsu(
  context: CanvasRenderingContext2D,
  body: Matter.Body,
  style: KatsuStyle,
): void {
  drawFilledPolygon(context, body, body.vertices, style.fill, style.stroke);

  const local = body.vertices.map((vertex) => toBodyFrame(body, vertex));
  const minX = Math.min(...local.map((p) => p.x));
  const maxX = Math.max(...local.map((p) => p.x));
  const minY = Math.min(...local.map((p) => p.y));
  const maxY = Math.max(...local.map((p) => p.y));
  const inset = (maxX - minX) * 0.15;

  context.strokeStyle = SAUCE_COLOR;
  context.lineWidth = 3;
  context.lineCap = 'round';
  for (let line = 1; line <= style.sauceLines; line += 1) {
    const y = minY + ((maxY - minY) * line) / (style.sauceLines + 1);
    context.beginPath();
    context.moveTo(minX + inset, y);
    context.lineTo(maxX - inset, y);
    context.stroke();
  }
}

function drawRice(context: CanvasRenderingContext2D, body: Matter.Body): void {
  drawFilledPolygon(context, body, body.vertices, RICE_FILL, RICE_STROKE);

  const local = body.vertices.map((vertex) => toBodyFrame(body, vertex));
  const minX = Math.min(...local.map((p) => p.x));
  const maxX = Math.max(...local.map((p) => p.x));
  const minY = Math.min(...local.map((p) => p.y));
  const maxY = Math.max(...local.map((p) => p.y));

  context.fillStyle = RICE_GRAIN;
  const grains: readonly LocalPoint[] = [
    { x: 0.3, y: 0.35 },
    { x: 0.7, y: 0.4 },
    { x: 0.5, y: 0.7 },
  ].map((fraction) => ({
    x: minX + (maxX - minX) * fraction.x,
    y: minY + (maxY - minY) * fraction.y,
  }));
  for (const grain of grains) {
    context.beginPath();
    context.arc(grain.x, grain.y, 2.5, 0, Math.PI * 2);
    context.fill();
  }
}

/** Compound bodies keep the parent as parts[0]; the circles are parts[1..]. */
function drawableParts(body: Matter.Body): readonly Matter.Body[] {
  return body.parts.length > 1 ? body.parts.slice(1) : [body];
}

function drawFilledPolygon(
  context: CanvasRenderingContext2D,
  body: Matter.Body,
  polygon: readonly Matter.Vector[],
  fill: string,
  stroke: string,
): void {
  traceOutline(context, body, polygon);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.lineWidth = 2;
  context.stroke();
}

function traceOutline(
  context: CanvasRenderingContext2D,
  body: Matter.Body,
  polygon: readonly Matter.Vector[],
): void {
  context.beginPath();
  polygon.forEach((vertex, index) => {
    const point = toBodyFrame(body, vertex);
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  });
  context.closePath();
}

/** Moves the context origin to the body position and rotates it by the body angle. */
function placeInBodyFrame(
  context: CanvasRenderingContext2D,
  body: Matter.Body,
): void {
  context.translate(body.position.x, body.position.y);
  context.rotate(body.angle);
}

/** Converts a world-space vertex into coordinates relative to the body's position and angle. */
function toBodyFrame(body: Matter.Body, vertex: Matter.Vector): LocalPoint {
  const dx = vertex.x - body.position.x;
  const dy = vertex.y - body.position.y;
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}
