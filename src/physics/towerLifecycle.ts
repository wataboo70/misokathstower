import Matter from 'matter-js';
import type { TaggedDynamicBody } from './bodyFactories';

export interface StaticTowerBody extends Matter.Body {
  plugin: Matter.Plugin & { towerRole?: 'base' | 'collapse-sensor' };
}

export interface TowerContents {
  readonly base: StaticTowerBody;
  readonly collapseSensor: StaticTowerBody;
  readonly successfulBodies: readonly TaggedDynamicBody[];
}

/** Identifies the two bodies that survive a tower reset. */
export function tagStaticTowerBody(
  body: Matter.Body,
  role: 'base' | 'collapse-sensor',
): StaticTowerBody {
  const tagged = body as StaticTowerBody;
  tagged.plugin = { ...tagged.plugin, towerRole: role };
  Matter.Body.setStatic(tagged, true);
  return tagged;
}

/** Records a successful body without copying or removing its Matter body. */
export function preserveSuccessfulBody(
  contents: TowerContents,
  body: TaggedDynamicBody,
): TowerContents {
  if (contents.successfulBodies.some((candidate) => candidate.id === body.id)) {
    return contents;
  }
  return {
    ...contents,
    successfulBodies: [...contents.successfulBodies, body],
  };
}

/** Removes only dynamic tower bodies after a non-final collapse. */
export function resetTower(
  world: Matter.World,
  contents: TowerContents,
): TowerContents {
  for (const body of contents.successfulBodies) {
    if (!body.isStatic) Matter.Composite.remove(world, body, true);
  }
  return { ...contents, successfulBodies: [] };
}

export interface DisposablePhysicsResources {
  readonly animationFrame?: number | null;
  readonly cancelAnimationFrame?: (handle: number) => void;
  readonly eventTarget?: Matter.Engine;
  readonly eventHandlers?: readonly { name: string; handler: (...args: any[]) => void }[];
}

/** Cancels the frame and detaches every listener owned by an adapter. */
export function disposePhysicsResources(
  resources: DisposablePhysicsResources,
): void {
  if (
    resources.animationFrame != null &&
    resources.cancelAnimationFrame
  ) {
    resources.cancelAnimationFrame(resources.animationFrame);
  }
  if (resources.eventTarget && resources.eventHandlers) {
    for (const { name, handler } of resources.eventHandlers) {
      Matter.Events.off(resources.eventTarget, name, handler);
    }
  }
}
