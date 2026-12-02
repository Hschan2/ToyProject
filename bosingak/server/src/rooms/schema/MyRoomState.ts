import { schema, t, type SchemaType } from "@colyseus/schema";

/**
 * One input frame, consumed by `Room.defineInput()`. Flat primitives only.
 */
export const MoveInput = schema({
  moveX: t.int8<-1 | 0 | 1>(),
  moveY: t.int8<-1 | 0 | 1>(),
});
export type MoveInput = SchemaType<typeof MoveInput>;

/**
 * 3D Player State schema
 */
export const Player = schema({
  // 3D 좌표 및 속도
  x: t.number(),
  y: t.number(),
  z: t.number(),
  vx: t.number(),
  vy: t.number(),
  rotationY: t.number(),

  // 식별 및 표시 정보
  nickname: t.string(),

  // 행동 및 애니메이션 상태: IDLE, WALKING, PRAYING, HOLDING_ROPE, RINGING
  state: t.string(),
  prayerType: t.string(), // "" | "EYES_CLOSED" | "BUDDHIST" | "PROTESTANT" | "CATHOLIC" | "GENERAL"

  // 상호작용 상태
  isHoldingRope: t.boolean(),
  ropeIndex: t.int8(), // -1 if not holding, 0-4 for rope slot
  hasCandle: t.boolean(),

  // 메타데이터
  joinedAt: t.number(),
});
export type Player = SchemaType<typeof Player>;

/**
 * Bosingak Room State schema
 */
export const MyRoomState = schema({
  players: t.map(Player),
  weather: t.string(), // "CLEAR" | "CLOUDY" | "RAIN" | "SNOW"
  weatherUpdatedAt: t.number(),
  bellRungCount: t.number(),
  swingStep: t.int8(), // Cooperative bell swing progress (0..4)
  coopRoundId: t.number(), // Increments on each swing round
  serverTime: t.number(),
});
export type MyRoomState = SchemaType<typeof MyRoomState>;
