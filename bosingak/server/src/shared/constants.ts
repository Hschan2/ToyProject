/** Simulation rate in Hz. One input advances exactly one step at this rate. */
export const TICK_RATE = 30;

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 600;

/** Half-extent of a player square, used for wall clamping. */
export const PLAYER_HALF = 12;

/** Units per second at full stick. */
export const PLAYER_SPEED = 260;

/** Maximum concurrent clients per Bosingak room */
export const MAX_ROOM_CLIENTS = 100;

/** 3D World Boundaries (in meters) */
export const WORLD_BOUNDS = {
  minX: -40,
  maxX: 40,
  minZ: -40,
  maxZ: 40,
  minY: 0,
  maxY: 10,
} as const;

/** Player Animation / Action States */
export const PLAYER_STATES = {
  IDLE: "IDLE",
  WALKING: "WALKING",
  PRAYING: "PRAYING",
  HOLDING_ROPE: "HOLDING_ROPE",
  RINGING: "RINGING",
} as const;

export type PlayerStateKey = keyof typeof PLAYER_STATES;

/** Prayer Styles (DAY 13) */
export const PRAYER_TYPES = {
  NONE: "",
  EYES_CLOSED: "EYES_CLOSED",
  BUDDHIST: "BUDDHIST",
  PROTESTANT: "PROTESTANT",
  CATHOLIC: "CATHOLIC",
  GENERAL: "GENERAL",
} as const;

export type PrayerTypeKey = Exclude<(typeof PRAYER_TYPES)[keyof typeof PRAYER_TYPES], "">;

export const VALID_PRAYER_TYPES = new Set<string>([
  PRAYER_TYPES.EYES_CLOSED,
  PRAYER_TYPES.BUDDHIST,
  PRAYER_TYPES.PROTESTANT,
  PRAYER_TYPES.CATHOLIC,
  PRAYER_TYPES.GENERAL,
]);

/** Maximum ropes available around the bell */
export const MAX_ROPES = 5;

/** Required successful cooperative swings to ring the bell */
export const REQUIRED_SWINGS_TO_STRIKE = 4;

/** Timing game pendulum & judgment constants (DAY 11 & 12) */
export const TIMING_CONFIG = {
  /** Base half-sweep duration (0 -> 1) in ms */
  baseHalfCycleMs: 1150,
  /** Speedup reduction per completed swing step (ms) */
  stepReductionMs: 120,
  minHalfCycleMs: 720,
  /** Perfect zone bounds [0.44, 0.56] */
  perfectMin: 0.44,
  perfectMax: 0.56,
  /** Good zone bounds [0.28, 0.72] */
  goodMin: 0.28,
  goodMax: 0.72,
  /** Network latency tolerance for server verification (normalized 0..1 position delta) */
  networkTolerance: 0.14,
  /** Cooperative input collection timeout after the first participant presses Space (ms) */
  coopCollectWindowMs: 1800,
} as const;

export type TimingQuality = "PERFECT" | "GOOD" | "MISS";

export interface RopeConfig {
  id: number;
  label: string;
  x: number;
  y: number;
  z: number;
}

export const ROPE_CONFIGS: RopeConfig[] = [
  { id: 0, label: "중앙 줄 (1인/메인)", x: 0, y: 2.02, z: 5.6 },
  { id: 1, label: "좌측 1번 줄", x: -1.5, y: 2.02, z: 5.3 },
  { id: 2, label: "우측 1번 줄", x: 1.5, y: 2.02, z: 5.3 },
  { id: 3, label: "좌측 2번 줄", x: -2.8, y: 2.02, z: 5.8 },
  { id: 4, label: "우측 2번 줄", x: 2.8, y: 2.02, z: 5.8 },
];

