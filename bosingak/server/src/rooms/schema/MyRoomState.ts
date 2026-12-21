import { schema, t, type SchemaType } from "@colyseus/schema";

/**
 * `Room.defineInput()`에서 사용하는 입력 프레임이다. 원시 값만 담는다.
 */
export const MoveInput = schema({
  moveX: t.int8<-1 | 0 | 1>(),
  moveY: t.int8<-1 | 0 | 1>(),
});
export type MoveInput = SchemaType<typeof MoveInput>;

/**
 * 3D 플레이어 상태 스키마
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

  // 행동 및 애니메이션 상태 식별자: IDLE, WALKING, PRAYING, HOLDING_ROPE, RINGING
  state: t.string(),
  prayerType: t.string(), // 기도 방식 식별자: EYES_CLOSED, BUDDHIST, PROTESTANT, CATHOLIC, GENERAL

  // 상호작용 상태
  isHoldingRope: t.boolean(),
  ropeIndex: t.int8(), // 잡지 않은 경우 -1, 줄 번호는 0~4
  hasCandle: t.boolean(),
  chatMessage: t.string(),
  chatMessageAt: t.number(),

  // 메타데이터
  joinedAt: t.number(),
});
export type Player = SchemaType<typeof Player>;

/**
 * 보신각 Room 상태 스키마
 */
export const MyRoomState = schema({
  players: t.map(Player),
  weather: t.string(), // 날씨 상태 식별자: CLEAR, CLOUDY, RAIN, SNOW
  weatherUpdatedAt: t.number(),
  bellRungCount: t.number(),
  swingStep: t.int8(), // 협동 종 흔들기 진행 단계(0~4)
  coopRoundId: t.number(), // 종 흔들기 라운드마다 증가한다.
  serverTime: t.number(),
});
export type MyRoomState = SchemaType<typeof MyRoomState>;
