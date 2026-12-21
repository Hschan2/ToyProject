/**
 * 보신각 프로젝트의 핵심 타입과 인터페이스
 */

export type PrayerType =
  | "EYES_CLOSED"
  | "BUDDHIST"
  | "PROTESTANT"
  | "CATHOLIC"
  | "GENERAL";

export interface RemotePlayer {
  sessionId: string;
  nickname: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  state: string;
  prayerType: PrayerType | "";
  isHoldingRope: boolean;
  ropeIndex: number;
  hasCandle: boolean;
  chatMessage: string;
  chatMessageAt: number;
  joinedAt: number;
}

export type PlayerActionState =
  | "IDLE"
  | "WALKING"
  | "PRAYING"
  | "HOLDING_ROPE"
  | "RINGING";

export type TimingQuality = "PERFECT" | "GOOD" | "MISS";

export type WeatherType = "CLEAR" | "CLOUDY" | "RAIN" | "SNOW";

export type CameraViewMode = "PLAYER" | "FREE" | "FRONT" | "BELL_CLOSEUP" | "OVERHEAD";

export interface AudioSettings {
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
  windEnabled: boolean;
}
