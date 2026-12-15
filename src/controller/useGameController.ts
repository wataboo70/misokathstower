import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import Matter from 'matter-js';
import {
  COLLAPSE_LIMIT,
  FEEDBACK_DURATION_MS,
  LOGICAL_WORLD_WIDTH,
} from '../constants';
import {
  INITIAL_MATCH_STATE,
  ITEM_CATALOG,
  createInitialMatchState,
  matchReducer,
  selectItem,
  type MatchEvent,
  type MatchState,
  type PlayerNames,
  type RandomSource,
  type TurnId,
} from '../domain';
import {
  createCatalogItemBody,
  createPlacementCommands,
  disposePhysicsResources,
  OutcomeDetector,
  preserveSuccessfulBody,
  resetTower,
  tagStaticTowerBody,
  type MotionSample,
  type PhysicsCommands,
  type TaggedDynamicBody,
  type TowerContents,
} from '../physics';
import type { GameHudCommands } from '../components';

/** Fixed physics step: 60 Hz. */
const STEP_MS = 1000 / 60;
/** Caps catch-up work after a slow frame or a background tab. */
const MAX_STEPS_PER_FRAME = 5;
const MAX_FRAME_MS = 250;

const BASE_Y = 850;
const SENSOR_Y = 930;
const SPAWN_POSITION = Object.freeze({ x: LOGICAL_WORLD_WIDTH / 2, y: 100 });

type ControllerAction = MatchEvent | { readonly type: 'RESTART' };

function controllerReducer(
  state: MatchState,
  action: ControllerAction,
): MatchState {
  if (action.type === 'RESTART') {
    return createInitialMatchState();
  }
  return matchReducer(state, action);
}

interface PhysicsWorld {
  readonly engine: Matter.Engine;
  contents: TowerContents;
}

interface ActiveBody {
  readonly id: TurnId;
  readonly body: TaggedDynamicBody;
  readonly placement: PhysicsCommands;
  readonly detector: OutcomeDetector;
  /** Set once the turn outcome has been dispatched; later outcomes are ignored. */
  settled: boolean;
}

type ResolvedOutcome = 'success' | 'collapse';

/**
 * Test-only outcome injection. Enabled only in Vite's `test` mode, so production
 * builds drop this branch and always use OutcomeDetector.
 */
const TEST_OUTCOME_HOOK_ENABLED = import.meta.env.MODE === 'test';

declare global {
  interface Window {
    __mkttTest?: {
      /** Resolves the resolving turn. Returns false for stale or duplicate calls. */
      emitOutcome: (outcome: ResolvedOutcome) => boolean;
    };
  }
}

function dynamicBodies(engine: Matter.Engine): TaggedDynamicBody[] {
  return Matter.Composite.allBodies(engine.world).filter(
    (body) => !body.isStatic,
  ) as TaggedDynamicBody[];
}

/** Samples every dynamic body. Each sample notes whether it overlaps the collapse sensor. */
function sampleMotion(
  world: PhysicsWorld,
): { samples: MotionSample[]; fallenCount: number } {
  const sensor = world.contents.collapseSensor;
  let fallenCount = 0;
  const samples = dynamicBodies(world.engine).map((body): MotionSample => {
    const intersectsCollapseZone =
      Matter.Query.collides(body, [sensor]).length > 0;
    if (intersectsCollapseZone) fallenCount += 1;
    return {
      bodyId: body.id,
      speed: body.speed,
      angularSpeed: Math.abs(body.angularSpeed),
      intersectsCollapseZone,
    };
  });
  return { samples, fallenCount };
}

/**
 * Owns the match reducer, the Matter.js world, the active turn, and the
 * feedback timer. Components receive only view props and commands.
 */
export function useGameController() {
  const [state, dispatch] = useReducer(
    controllerReducer,
    INITIAL_MATCH_STATE,
  );

  const random = useMemo<RandomSource>(() => ({ next: () => Math.random() }), []);
  const turnCounter = useRef(0);
  const worldRef = useRef<PhysicsWorld | null>(null);
  const activeRef = useRef<ActiveBody | null>(null);

  // Dispatches one outcome for the active turn and locks that turn.
  const resolveActive = useCallback(
    (active: ActiveBody, outcome: ResolvedOutcome, fallenCount: number) => {
      active.settled = true;
      if (outcome === 'success') {
        const world = worldRef.current;
        if (world) {
          world.contents = preserveSuccessfulBody(world.contents, active.body);
        }
        dispatch({ type: 'PLACEMENT_SUCCEEDED', turnId: active.id });
      } else {
        dispatch({
          type: 'COLLAPSE_DETECTED',
          turnId: active.id,
          fallenBodyCount: Math.max(1, fallenCount),
        });
      }
    },
    [],
  );

  // Exposes the outcome hook only in test mode. Stale or duplicate outcomes return false.
  useEffect(() => {
    if (!TEST_OUTCOME_HOOK_ENABLED) return;
    window.__mkttTest = {
      emitOutcome: (outcome) => {
        const world = worldRef.current;
        const active = activeRef.current;
        if (
          world === null ||
          active === null ||
          active.settled ||
          !active.placement.isResolving()
        ) {
          return false;
        }
        resolveActive(active, outcome, sampleMotion(world).fallenCount);
        return true;
      },
    };
    return () => {
      delete window.__mkttTest;
    };
  }, [resolveActive]);

  // Creates the physics world while a match is playing and destroys it otherwise.
  useEffect(() => {
    if (state.phase !== 'playing') return;

    const engine = Matter.Engine.create();
    const base = tagStaticTowerBody(
      Matter.Bodies.rectangle(LOGICAL_WORLD_WIDTH / 2, BASE_Y, 240, 28),
      'base',
    );
    const sensor = tagStaticTowerBody(
      Matter.Bodies.rectangle(LOGICAL_WORLD_WIDTH / 2, SENSOR_Y, LOGICAL_WORLD_WIDTH, 20, {
        isSensor: true,
      }),
      'collapse-sensor',
    );
    Matter.Composite.add(engine.world, [base, sensor]);

    const world: PhysicsWorld = {
      engine,
      contents: { base, collapseSensor: sensor, successfulBodies: [] },
    };
    worldRef.current = world;

    let lastTime = performance.now();
    let accumulator = 0;
    let frame = 0;

    const tick = (now: number) => {
      accumulator += Math.min(Math.max(0, now - lastTime), MAX_FRAME_MS);
      lastTime = now;

      let steps = 0;
      while (accumulator >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
        Matter.Engine.update(engine, STEP_MS);
        accumulator -= STEP_MS;
        steps += 1;

        const active = activeRef.current;
        if (
          !active ||
          active.settled ||
          !active.placement.isResolving() ||
          TEST_OUTCOME_HOOK_ENABLED
        ) {
          continue;
        }

        const { samples, fallenCount } = sampleMotion(world);
        const outcome = active.detector.update(STEP_MS, samples);
        if (outcome === 'success' || outcome === 'collapse') {
          resolveActive(active, outcome, fallenCount);
        }
      }

      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      disposePhysicsResources({
        animationFrame: frame,
        cancelAnimationFrame: (handle) => window.cancelAnimationFrame(handle),
      });
      Matter.Composite.clear(engine.world, false);
      Matter.Engine.clear(engine);
      worldRef.current = null;
      activeRef.current = null;
    };
  }, [state.phase, resolveActive]);

  // Starts the next turn when none is active: clears a collapsed tower first, then spawns an item.
  useEffect(() => {
    const world = worldRef.current;
    if (
      state.phase !== 'playing' ||
      state.activeTurn !== null ||
      state.collapseCount >= COLLAPSE_LIMIT ||
      world === null
    ) {
      return;
    }

    if (state.towerResetSignal !== null) {
      world.contents = resetTower(world.engine.world, {
        ...world.contents,
        successfulBodies: dynamicBodies(world.engine),
      });
    }

    const turnId = `turn-${++turnCounter.current}`;
    const item = selectItem(ITEM_CATALOG, random);
    const body = createCatalogItemBody(item, turnId, SPAWN_POSITION);
    // Keep the body static until drop so the placement commands start in aiming mode.
    Matter.Body.setStatic(body, true);
    Matter.Composite.add(world.engine.world, body);

    activeRef.current = {
      id: turnId,
      body,
      placement: createPlacementCommands(body),
      detector: new OutcomeDetector(),
      settled: false,
    };
    dispatch({ type: 'BEGIN_TURN', turnId, item });
  }, [
    state.phase,
    state.activeTurn,
    state.collapseCount,
    state.towerResetSignal,
    random,
  ]);

  // Sends FEEDBACK_FINISHED once the feedback interval for the current turn ends.
  const feedbackTurnId =
    state.activeTurn?.phase === 'feedback' ? state.activeTurn.id : null;

  useEffect(() => {
    if (feedbackTurnId === null) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'FEEDBACK_FINISHED', turnId: feedbackTurnId });
    }, FEEDBACK_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [feedbackTurnId]);

  const startMatch = useCallback((names: PlayerNames) => {
    dispatch({ type: 'START_MATCH', names });
  }, []);

  const restart = useCallback(() => {
    dispatch({ type: 'RESTART' });
  }, []);

  const getBodies = useCallback(
    (): readonly Matter.Body[] =>
      worldRef.current
        ? Matter.Composite.allBodies(worldRef.current.engine.world)
        : [],
    [],
  );

  const commands = useMemo<GameHudCommands>(
    () => ({
      moveLeft: () => activeRef.current?.placement.moveLeft(),
      moveRight: () => activeRef.current?.placement.moveRight(),
      rotate: () => activeRef.current?.placement.rotate(),
      drop: () => {
        const active = activeRef.current;
        // Ignore drops once the body is already resolving (double click, or feedback).
        if (!active || active.placement.isResolving()) return;
        dispatch({ type: 'DROP', turnId: active.id });
        active.placement.drop();
      },
    }),
    [],
  );

  return { state, startMatch, restart, commands, getBodies };
}
