import type { CameraViewMode, PrayerType } from "../types";

/**
 * Server connection settings
 */
const isBrowser = typeof window !== "undefined";
const defaultHost = isBrowser ? window.location.hostname : "localhost";
const defaultProtocol = isBrowser && window.location.protocol === "https:" ? "wss" : "ws";

export const SERVER_ENDPOINT =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_SERVER_URL) ||
  `${defaultProtocol}://${defaultHost}:2567`;

export const ROOM_NAME = "my_room";

/**
 * Camera preset views for different perspectives
 */
export const CAMERA_PRESETS: Record<
  CameraViewMode,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  PLAYER: {
    position: [0, 4.5, 24.5],
    target: [0, 1.4, 18],
  },
  FREE: {
    position: [0, 8, 26],
    target: [0, 4, 0],
  },
  FRONT: {
    position: [0, 5, 22],
    target: [0, 4.5, 0],
  },
  BELL_CLOSEUP: {
    position: [0, 4.8, 6.5],
    target: [0, 4.5, 0],
  },
  OVERHEAD: {
    position: [0, 32, 28],
    target: [0, 2, 0],
  },
};

/**
 * Player Physical and Gameplay Constants
 */
export const PLAYER_CONFIG = {
  spawnPosition: [0, 0, 18] as [number, number, number],
  walkSpeed: 4.8,
  sprintSpeed: 7.6,
  turnSpeed: 14.0,
  colliderRadius: 0.45,
  cameraDistance: 6.2,
  cameraHeight: 2.6,
  minCameraDistance: 2.5,
  maxCameraDistance: 16.0,
} as const;

/**
 * Architectural Dimensions (Korean Traditional Belfry Proportions in Meters)
 */
export const BELFRY_CONFIG = {
  // 2-tier Stone Platform (기단)
  platformLowerWidth: 26,
  platformLowerDepth: 20,
  platformLowerHeight: 0.8,
  platformUpperWidth: 22,
  platformUpperDepth: 16,
  platformUpperHeight: 1.2,

  // Pillars & Pavilion Level
  pillarCountX: 4,
  pillarCountZ: 3,
  pillarRadius: 0.28,
  pillarHeight: 4.8,
  pillarSpanX: 5.2,
  pillarSpanZ: 4.8,

  // Bell Specifications
  bellRadiusTop: 0.85,
  bellRadiusBottom: 1.35,
  bellHeight: 3.2,
  bellElevation: 3.5, // Height from ground to bell center

  // Color Palette (Traditional Dancheong & Materials)
  colors: {
    stoneBase: "#5c5c64",
    stoneFloor: "#3a3a42",
    pillarRed: "#8b2522",
    woodDark: "#2c221e",
    dancheongTeal: "#1b4d3e",
    dancheongGold: "#cda043",
    roofTiles: "#202428",
    bellBronze: "#4a3c28",
    bellHighlight: "#8a7448",
    moonGlow: "#fff8db",
    lanternGlow: "#ff9933",
    ambientNight: "#0f172a",
  },
} as const;

/**
 * 5 Pulling Ropes Configuration (타종 줄 및 손잡이 좌표)
 * Max 5 players can simultaneously participate in bell ringing.
 */
export const MAX_ROPES = 5;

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

/** Interaction radius around rope grip marker (in meters) */
export const ROPE_INTERACTION_RADIUS = 1.6;

/** Number of successful momentum swings required to strike the bell */
export const REQUIRED_SWINGS_TO_STRIKE = 4;

/** Timing game pendulum & judgment thresholds (DAY 11 & 12) */
export const TIMING_CONFIG = {
  baseHalfCycleMs: 1150,
  stepReductionMs: 120,
  minHalfCycleMs: 720,
  perfectMin: 0.44,
  perfectMax: 0.56,
  goodMin: 0.28,
  goodMax: 0.72,
  networkTolerance: 0.14,
  coopCollectWindowMs: 1800,
} as const;

export interface PrayerOption {
  id: PrayerType;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}

/** 5 Prayer Styles (DAY 13) */
export const PRAYER_OPTIONS: PrayerOption[] = [
  {
    id: "EYES_CLOSED",
    label: "눈 감고 기도하기",
    shortLabel: "눈 감고 기도",
    icon: "😌",
    description: "고요히 눈을 감고 마음속 소원을 묵상합니다.",
  },
  {
    id: "BUDDHIST",
    label: "불교식 합장",
    shortLabel: "합장 기도",
    icon: "🙏",
    description: "두 손바닥을 가슴 앞에 모아 공손히 합장합니다.",
  },
  {
    id: "PROTESTANT",
    label: "기독교식 기도",
    shortLabel: "두 손 모아 기도",
    icon: "🕊️",
    description: "두 손을 깍지 끼어 모으고 고개를 깊이 숙여 기도합니다.",
  },
  {
    id: "CATHOLIC",
    label: "천주교식 기도",
    shortLabel: "성호 및 기도",
    icon: "✝️",
    description: "성호를 그은 뒤 두 손을 모아 경건히 기도합니다.",
  },
  {
    id: "GENERAL",
    label: "일반적인 기도",
    shortLabel: "소원 기도",
    icon: "✨",
    description: "보신각 대종을 바라보며 편안한 자세로 소망을 빕니다.",
  },
];

