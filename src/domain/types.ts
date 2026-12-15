import type { PlayerIndex } from '../constants';

export const PLAYER_IDS = Object.freeze([
  'player-1',
  'player-2',
  'player-3',
  'player-4',
] as const);

export const PLAYER_COLOR_TOKENS = Object.freeze([
  'player-1',
  'player-2',
  'player-3',
  'player-4',
] as const);

export type PlayerId = (typeof PLAYER_IDS)[number];
export type PlayerNames = readonly [string, string, string, string];

export interface Player {
  readonly id: PlayerId;
  readonly name: string;
  readonly score: number;
  readonly colorToken: string;
}

export interface RankedPlayer extends Player {
  readonly rank: number;
}

export type Players = readonly [Player, Player, Player, Player];

export interface MatchInitialization {
  readonly players: Players;
  readonly currentPlayerIndex: 0;
  readonly collapseCount: 0;
}

export type ItemKind =
  | 'miso-katsu-small'
  | 'miso-katsu-medium'
  | 'miso-katsu-large'
  | 'cabbage'
  | 'rice';

export type ItemPoints = 1 | 2 | 3 | 4;

export interface BodySpec {
  readonly shape:
    | 'rounded-rectangle'
    | 'compound-circles'
    | 'trapezoid';
  readonly width: number;
  readonly height: number;
  readonly density: number;
  readonly friction: number;
  readonly restitution: number;
}

export interface ItemSpec {
  readonly kind: ItemKind;
  readonly label: string;
  readonly points: ItemPoints;
  readonly weight: number;
  readonly body: BodySpec;
}

export type TurnId = string;
export type MatchPhase = 'setup' | 'playing' | 'results';
export type TurnPhase = 'aiming' | 'resolving' | 'feedback';
export type CollapseCount = 0 | 1 | 2 | 3;

export interface ActiveTurn {
  readonly id: TurnId;
  readonly playerId: PlayerId;
  readonly item: ItemKind;
  readonly phase: TurnPhase;
}

export interface TurnOutcome {
  readonly turnId: TurnId;
  readonly playerId: PlayerId;
  readonly type: 'success' | 'collapse';
  readonly scoreDelta: number;
}

/** A one-shot instruction for the controller to clear the physical tower. */
export interface TowerResetSignal {
  readonly type: 'RESET_TOWER';
  readonly turnId: TurnId;
}

export interface MatchState {
  readonly phase: MatchPhase;
  readonly players: Players;
  readonly currentPlayerIndex: PlayerIndex;
  readonly collapseCount: CollapseCount;
  readonly activeTurn: ActiveTurn | null;
  readonly lastOutcome: TurnOutcome | null;
  readonly towerResetSignal: TowerResetSignal | null;
}

export type MatchEvent =
  | { readonly type: 'START_MATCH'; readonly names: PlayerNames }
  | {
      readonly type: 'BEGIN_TURN';
      readonly turnId: TurnId;
      readonly item: ItemKind;
    }
  | { readonly type: 'DROP'; readonly turnId: TurnId }
  | { readonly type: 'PLACEMENT_SUCCEEDED'; readonly turnId: TurnId }
  | {
      readonly type: 'COLLAPSE_DETECTED';
      readonly turnId: TurnId;
      readonly fallenBodyCount: number;
    }
  | { readonly type: 'FEEDBACK_FINISHED'; readonly turnId: TurnId };
