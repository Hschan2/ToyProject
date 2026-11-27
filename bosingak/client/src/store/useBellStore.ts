import { create } from "zustand";
import {
  MAX_ROPES,
  REQUIRED_SWINGS_TO_STRIKE,
} from "../constants/index.ts";
import { soundManager } from "../audio/SoundManager.ts";

export type TimingQuality = "PERFECT" | "GOOD" | "MISS";

export interface RopeOccupant {
  sessionId: string;
  nickname: string;
}

interface BellState {
  // Rope interaction state (DAY 9)
  isHoldingRope: boolean;
  currentRopeIndex: number; // -1 if not holding, 0-4
  nearbyRopeIndex: number | null; // Nearest rope in interaction range
  occupiedRopes: Record<number, RopeOccupant | null>; // 0 to 4

  // 1-Player Bell Striking Mini-game state (DAY 10)
  swingStep: number; // 0 to 4
  swingMagnitude: number; // 0.0 to 1.0 for visual striker pull
  isSwinging: boolean;
  lastQuality: TimingQuality | null;
  feedbackMessage: string | null;
  isBellRinging: boolean;
  bellRungCount: number;

  // Actions
  setNearbyRope: (index: number | null) => void;
  setHoldingRope: (holding: boolean, ropeIndex?: number) => void;
  setOccupant: (ropeIndex: number, occupant: RopeOccupant | null) => void;
  clearOccupantBySession: (sessionId: string) => void;
  recordSwing: (quality: TimingQuality) => boolean; // returns true if bell strikes
  triggerBellStrike: () => void;
  syncRemoteBellStrike: (bellRungCount: number, isSelf: boolean) => void;
  resetSwingProgress: () => void;
  setBellRungCount: (count: number) => void;
  getOccupiedCount: () => number;
}

let bellRingingTimer: ReturnType<typeof setTimeout> | null = null;
let autoReleaseTimer: ReturnType<typeof setTimeout> | null = null;

function clearBellTimers() {
  if (bellRingingTimer !== null) {
    clearTimeout(bellRingingTimer);
    bellRingingTimer = null;
  }
  if (autoReleaseTimer !== null) {
    clearTimeout(autoReleaseTimer);
    autoReleaseTimer = null;
  }
}

const initialOccupied: Record<number, RopeOccupant | null> = {
  0: null,
  1: null,
  2: null,
  3: null,
  4: null,
};

export const useBellStore = create<BellState>((set, get) => ({
  isHoldingRope: false,
  currentRopeIndex: -1,
  nearbyRopeIndex: null,
  occupiedRopes: { ...initialOccupied },

  swingStep: 0,
  swingMagnitude: 0,
  isSwinging: false,
  lastQuality: null,
  feedbackMessage: null,
  isBellRinging: false,
  bellRungCount: 0,

  setNearbyRope: (index) => set({ nearbyRopeIndex: index }),

  setHoldingRope: (holding, ropeIndex = -1) => {
    if (autoReleaseTimer !== null) {
      clearTimeout(autoReleaseTimer);
      autoReleaseTimer = null;
    }
    if (!holding) {
      set((state) => {
        const nextOccupied = { ...state.occupiedRopes };
        if (state.currentRopeIndex >= 0) {
          nextOccupied[state.currentRopeIndex] = null;
        }
        return {
          isHoldingRope: false,
          currentRopeIndex: -1,
          occupiedRopes: nextOccupied,
          swingStep: 0,
          swingMagnitude: 0,
          isSwinging: false,
          lastQuality: null,
          feedbackMessage: null,
        };
      });
    } else {
      set((state) => {
        const nextOccupied = { ...state.occupiedRopes };
        if (ropeIndex >= 0 && ropeIndex < MAX_ROPES) {
          nextOccupied[ropeIndex] = {
            sessionId: "local",
            nickname: "나",
          };
        }
        return {
          isHoldingRope: true,
          currentRopeIndex: ropeIndex,
          occupiedRopes: nextOccupied,
          swingStep: 0,
          swingMagnitude: 0.25,
          isSwinging: true,
          lastQuality: null,
          feedbackMessage: "줄을 잡았습니다! [SPACE] 키를 눌러 반동을 시작하세요.",
        };
      });
    }
  },

  setOccupant: (ropeIndex, occupant) => {
    if (ropeIndex < 0 || ropeIndex >= MAX_ROPES) return;
    set((state) => ({
      occupiedRopes: {
        ...state.occupiedRopes,
        [ropeIndex]: occupant,
      },
    }));
  },

  clearOccupantBySession: (sessionId) => {
    set((state) => {
      const nextOccupied = { ...state.occupiedRopes };
      for (let i = 0; i < MAX_ROPES; i++) {
        if (nextOccupied[i]?.sessionId === sessionId) {
          nextOccupied[i] = null;
        }
      }
      return { occupiedRopes: nextOccupied };
    });
  },

  recordSwing: (quality) => {
    const { swingStep } = get();

    if (quality === "MISS") {
      set({
        lastQuality: "MISS",
        feedbackMessage: "아쉬워요! 타이밍을 놓쳤습니다. 다시 당겨보세요.",
      });
      return false;
    }

    const nextStep = swingStep + 1;
    const isCompleted = nextStep >= REQUIRED_SWINGS_TO_STRIKE;

    const message =
      quality === "PERFECT"
        ? `완벽한 반동! (${nextStep}/${REQUIRED_SWINGS_TO_STRIKE})`
        : `좋은 반동입니다! (${nextStep}/${REQUIRED_SWINGS_TO_STRIKE})`;

    set({
      swingStep: nextStep,
      swingMagnitude: Math.min(1.0, 0.25 + nextStep * 0.2),
      lastQuality: quality,
      feedbackMessage: isCompleted ? "🔔 대종 타종 성공!" : message,
    });

    if (isCompleted) {
      get().triggerBellStrike();
      return true;
    }

    return false;
  },

  triggerBellStrike: () => {
    clearBellTimers();
    soundManager.ringBell();

    set((state) => ({
      isBellRinging: true,
      bellRungCount: state.bellRungCount + 1,
      swingMagnitude: 1.0,
      feedbackMessage: "🔔 은은하고 웅장한 보신각 대종이 울려 퍼집니다...",
    }));

    // Reset bell ringing animation after impulse
    bellRingingTimer = setTimeout(() => {
      bellRingingTimer = null;
      set({ isBellRinging: false });
    }, 1200);

    // Auto-release rope after bell ringing completes (offline fallback)
    autoReleaseTimer = setTimeout(() => {
      autoReleaseTimer = null;
      const { isHoldingRope } = get();
      if (isHoldingRope) {
        get().setHoldingRope(false);
      }
    }, 2800);
  },

  syncRemoteBellStrike: (bellRungCount, isSelf) => {
    if (isSelf) {
      // Local sound & ringing animation were already triggered in recordSwing()
      set({ bellRungCount });
      return;
    }

    if (bellRingingTimer !== null) {
      clearTimeout(bellRingingTimer);
      bellRingingTimer = null;
    }
    soundManager.ringBell();

    set({
      isBellRinging: true,
      bellRungCount,
      swingMagnitude: 1.0,
      feedbackMessage: "🔔 은은하고 웅장한 보신각 대종이 울려 퍼집니다...",
    });

    bellRingingTimer = setTimeout(() => {
      bellRingingTimer = null;
      set({ isBellRinging: false });
    }, 1200);
  },

  resetSwingProgress: () =>
    set({
      swingStep: 0,
      swingMagnitude: 0,
      isSwinging: false,
      lastQuality: null,
      feedbackMessage: null,
    }),

  setBellRungCount: (count) => set({ bellRungCount: count }),

  getOccupiedCount: () => {
    const occupied = get().occupiedRopes;
    let count = 0;
    for (let i = 0; i < MAX_ROPES; i++) {
      if (occupied[i] !== null) count++;
    }
    return count;
  },
}));
