/** 시뮬레이션 주파수(Hz). 입력 한 번마다 이 주파수 기준 한 단계 진행 */
export const TICK_RATE = 30;

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 600;

/** 벽 경계 제한에 사용하는 플레이어 사각형의 반쪽 크기 */
export const PLAYER_HALF = 12;

/** 입력을 최대로 했을 때 초당 이동 거리 */
export const PLAYER_SPEED = 260;

/** 보신각 방의 최대 동시 접속자 수 */
export const MAX_ROOM_CLIENTS = 100;

/** 3D 월드 경계(미터 단위) */
export const WORLD_BOUNDS = {
  minX: -40,
  maxX: 40,
  minZ: -40,
  maxZ: 40,
  minY: 0,
  maxY: 10,
} as const;

/** 플레이어 애니메이션 및 행동 상태 */
export const PLAYER_STATES = {
  IDLE: "IDLE",
  WALKING: "WALKING",
  PRAYING: "PRAYING",
  HOLDING_ROPE: "HOLDING_ROPE",
  RINGING: "RINGING",
} as const;

export type PlayerStateKey = keyof typeof PLAYER_STATES;

export const VALID_PLAYER_STATES = new Set<string>(Object.values(PLAYER_STATES));

export type WeatherType = "CLEAR" | "CLOUDY" | "RAIN" | "SNOW";

export const VALID_WEATHER_TYPES = new Set<string>(["CLEAR", "CLOUDY", "RAIN", "SNOW"]);

export const DEFAULT_NICKNAME_PREFIX = "관람객";
export const MAX_NICKNAME_LENGTH = 12;
export const BELL_STRIKE_AUTO_RELEASE_MS = 1800;
export const WEATHER_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
export const RECONNECT_GRACE_SECONDS = 30;

/** 기도 방식(13일 차) */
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

/** 종 주변에서 사용할 수 있는 줄의 최대 개수 */
export const MAX_ROPES = 5;

/** 종을 울리는 데 필요한 협동 반동 성공 횟수 */
export const REQUIRED_SWINGS_TO_STRIKE = 4;

/** 타이밍 게임 진자 및 판정 상수(11~12일 차) */
export const TIMING_CONFIG = {
  /** 기본 반주기 시간(0에서 1까지, 밀리초) */
  baseHalfCycleMs: 1150,
  /** 반동 단계 성공마다 줄어드는 시간(밀리초) */
  stepReductionMs: 120,
  minHalfCycleMs: 720,
  /** PERFECT 판정 범위 [0.44, 0.56] */
  perfectMin: 0.44,
  perfectMax: 0.56,
  /** GOOD 판정 범위 [0.28, 0.72] */
  goodMin: 0.28,
  goodMax: 0.72,
  /** GOOD 판정 서버 지연 여유 오차 */
  goodGrace: 0.04,
  /** 서버 판정에 허용하는 네트워크 지연 오차(0~1 정규화 위치 차이) */
  networkTolerance: 0.14,
  /** 첫 참여자가 스페이스바를 누른 뒤 협동 입력을 모으는 제한 시간(밀리초) */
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
  { id: 0, label: "중앙 뒤쪽 자리", x: 0, y: 2.02, z: 6.8 },
  { id: 1, label: "왼쪽 바깥 자리", x: -1.8, y: 2.02, z: 5.6 },
  { id: 2, label: "왼쪽 안쪽 자리", x: -0.6, y: 2.02, z: 5.6 },
  { id: 3, label: "오른쪽 안쪽 자리", x: 0.6, y: 2.02, z: 5.6 },
  { id: 4, label: "오른쪽 바깥 자리", x: 1.8, y: 2.02, z: 5.6 },
];

