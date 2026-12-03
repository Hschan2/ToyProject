import { create } from "zustand";
import {
  MAX_ROPES,
  REQUIRED_SWINGS_TO_STRIKE,
} from "../constants/index.ts";
import { soundManager } from "../audio/SoundManager.ts";
import type { TimingQuality } from "../types/index.ts";

export type { TimingQuality };

export interface RopeOccupant {
  sessionId: string;
  nickname: string;
}

export interface CoopParticipantStatus {
  sessionId: string;
  nickname: string;
  ropeIndex: number;
  quality: TimingQuality | null;
  timedOut?: boolean;
}

export interface CoopRoundStatePayload {
  active: boolean;
  roundId: number;
  swingStep: number;
  cycleStartTime: number;
  serverNow: number;
  participantCount: number;
  participants: Array<{
    sessionId: string;
    nickname: string;
    ropeIndex: number;
  }>;
}

export interface CoopRoundResultPayload {
  roundId: number;
  success: boolean;
  swingStep: number;
  bellStrike: boolean;
  results: Array<{
    sessionId: string;
    nickname: string;
    ropeIndex: number;
    quality: TimingQuality;
    timedOut?: boolean;
  }>;
}

interface BellState {
  // 줄 상호작용 상태 (DAY 9)
  isHoldingRope: boolean;
  currentRopeIndex: number; // 잡지 않은 경우 -1, 줄을 잡으면 0~4
  nearbyRopeIndex: number | null; // 상호작용 범위에서 가장 가까운 줄
  occupiedRopes: Record<number, RopeOccupant | null>; // 줄 번호 0~4
  ropeRejectionMessage: string | null;

  // 타이밍 및 협동 종 치기 상태 (DAY 10~12)
  swingStep: number; // 0~4 단계
  swingMagnitude: number; // 당목 당김 정도를 나타내는 0.0~1.0 값
  isSwinging: boolean;
  lastQuality: TimingQuality | null;
  feedbackMessage: string | null;
  isBellRinging: boolean;
  bellRungCount: number;

  // 협동 라운드 동기화 (DAY 11~12)
  coopActive: boolean;
  coopRoundId: number;
  coopCycleStartTime: number; // 로컬 Date.now() 시각에 맞춘 값
  coopParticipants: CoopParticipantStatus[];
  hasSubmittedRound: boolean;
  lastRoundSuccess: boolean | null;
  lastRoundResults: CoopRoundResultPayload["results"];

  // 3D 반동 애니메이션 충격 시각
  swingPulseTime: number;
  swingPulseQuality: TimingQuality | null;

  // 상태 변경 동작
  setNearbyRope: (index: number | null) => void;
  setHoldingRope: (holding: boolean, ropeIndex?: number) => void;
  setOccupant: (ropeIndex: number, occupant: RopeOccupant | null) => void;
  clearOccupantBySession: (sessionId: string) => void;
  setRopeRejectionMessage: (msg: string | null) => void;

  // 오프라인 1인 플레이어의 로컬 종 흔들기 동작
  recordSwing: (quality: TimingQuality) => boolean; // 종이 울리면 true를 반환한다.
  triggerBellStrike: () => void;
  syncRemoteBellStrike: (bellRungCount: number, isSelf: boolean) => void;
  resetSwingProgress: () => void;
  setBellRungCount: (count: number) => void;
  getOccupiedCount: () => number;

  // 협동 플레이 네트워크 동기화 동작
  syncCoopRoundState: (payload: CoopRoundStatePayload) => void;
  markLocalRoundSubmitted: (quality: TimingQuality) => void;
  recordParticipantSwing: (event: {
    sessionId: string;
    nickname: string;
    ropeIndex: number;
    roundId?: number;
    quality: TimingQuality;
  }) => void;
  applyCoopRoundResult: (payload: CoopRoundResultPayload, mySessionId?: string | null) => void;
}

let bellRingingTimer: ReturnType<typeof setTimeout> | null = null;
let autoReleaseTimer: ReturnType<typeof setTimeout> | null = null;
let rejectionTimer: ReturnType<typeof setTimeout> | null = null;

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
  ropeRejectionMessage: null,

  swingStep: 0,
  swingMagnitude: 0,
  isSwinging: false,
  lastQuality: null,
  feedbackMessage: null,
  isBellRinging: false,
  bellRungCount: 0,

  coopActive: false,
  coopRoundId: 0,
  coopCycleStartTime: Date.now(),
  coopParticipants: [],
  hasSubmittedRound: false,
  lastRoundSuccess: null,
  lastRoundResults: [],

  swingPulseTime: 0,
  swingPulseQuality: null,

  setNearbyRope: (index) => set({ nearbyRopeIndex: index }),

  setRopeRejectionMessage: (msg) => {
    if (rejectionTimer !== null) {
      clearTimeout(rejectionTimer);
      rejectionTimer = null;
    }
    set({ ropeRejectionMessage: msg });
    if (msg) {
      rejectionTimer = setTimeout(() => {
        rejectionTimer = null;
        set({ ropeRejectionMessage: null });
      }, 2500);
    }
  },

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
          hasSubmittedRound: false,
          lastQuality: null,
          feedbackMessage: null,
          // 다른 플레이어가 줄을 잡고 있으면 협동 상태를 유지하고, 아무도 없으면 초기화한다.
          ...(Object.values(nextOccupied).every((v) => v === null)
            ? {
                swingStep: 0,
                swingMagnitude: 0,
                isSwinging: false,
                coopActive: false,
                coopParticipants: [],
              }
            : {}),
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
          ropeRejectionMessage: null,
          swingMagnitude: Math.max(0.25, state.swingMagnitude),
          isSwinging: true,
          hasSubmittedRound: false,
          lastQuality: null,
          coopCycleStartTime: state.coopActive ? state.coopCycleStartTime : Date.now(),
          feedbackMessage: "줄을 잡았습니다! 중앙 노란 구역에 맞춰 [SPACE]를 누르세요.",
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
    soundManager.playSwingFeedback(quality);

    if (quality === "MISS") {
      set({
        lastQuality: "MISS",
        lastRoundSuccess: false,
        swingPulseTime: Date.now(),
        swingPulseQuality: "MISS",
        feedbackMessage: `반동 실패! 현재 단계(${swingStep}/${REQUIRED_SWINGS_TO_STRIKE})에서 다시 시도하세요.`,
      });
      return false;
    }

    const nextStep = swingStep + 1;
    const isCompleted = nextStep >= REQUIRED_SWINGS_TO_STRIKE;

    const message =
      quality === "PERFECT"
        ? `✨ 완벽한 반동! (${nextStep}/${REQUIRED_SWINGS_TO_STRIKE})`
        : `👍 좋은 반동입니다! (${nextStep}/${REQUIRED_SWINGS_TO_STRIKE})`;

    set({
      swingStep: nextStep,
      swingMagnitude: Math.min(1.0, 0.25 + nextStep * 0.2),
      lastQuality: quality,
      lastRoundSuccess: true,
      swingPulseTime: Date.now(),
      swingPulseQuality: quality,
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

    // 충격 애니메이션이 끝난 뒤 종 흔들림 상태를 초기화한다.
    bellRingingTimer = setTimeout(() => {
      bellRingingTimer = null;
      set({ isBellRinging: false });
    }, 1500);

    // 오프라인 모드에서는 종 울림이 끝난 뒤 줄을 자동으로 놓는다.
    autoReleaseTimer = setTimeout(() => {
      autoReleaseTimer = null;
      const { isHoldingRope } = get();
      if (isHoldingRope) {
        get().setHoldingRope(false);
      }
    }, 2600);
  },

  syncRemoteBellStrike: (bellRungCount, isSelf) => {
    const state = get();
    if (isSelf && state.isBellRinging && state.bellRungCount === bellRungCount) {
      return;
    }

    if (isSelf && !state.coopActive && state.bellRungCount >= bellRungCount) {
      // 오프라인 DAY 10에서는 로컬 타격 시 이미 소리 재생과 횟수 증가가 처리됐다.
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
    }, 1500);
  },

  resetSwingProgress: () =>
    set({
      swingStep: 0,
      swingMagnitude: 0,
      isSwinging: false,
      lastQuality: null,
      feedbackMessage: null,
      hasSubmittedRound: false,
      lastRoundSuccess: null,
      lastRoundResults: [],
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

  syncCoopRoundState: (payload) => {
    const localOffset = Date.now() - payload.serverNow;
    const localCycleStart = payload.cycleStartTime + localOffset;

    set((state) => {
      const isNewRound = payload.roundId !== state.coopRoundId;
      const prevQualityBySession = new Map<string, TimingQuality | null>();
      if (!isNewRound) {
        for (const p of state.coopParticipants) {
          prevQualityBySession.set(p.sessionId, p.quality);
        }
      }

      const nextParticipants: CoopParticipantStatus[] = payload.participants.map((p) => ({
        sessionId: p.sessionId,
        nickname: p.nickname,
        ropeIndex: p.ropeIndex,
        quality: isNewRound ? null : (prevQualityBySession.get(p.sessionId) ?? null),
      }));

      // 서버의 기준 참여자 목록으로 occupiedRopes를 동기화한다.
      const nextOccupied: Record<number, RopeOccupant | null> = {
        0: null,
        1: null,
        2: null,
        3: null,
        4: null,
      };
      for (const p of payload.participants) {
        if (p.ropeIndex >= 0 && p.ropeIndex < MAX_ROPES) {
          nextOccupied[p.ropeIndex] = {
            sessionId: p.sessionId,
            nickname: p.nickname,
          };
        }
      }

      return {
        coopActive: payload.active,
        coopRoundId: payload.roundId,
        swingStep: payload.swingStep,
        swingMagnitude: payload.active ? Math.min(1.0, 0.25 + payload.swingStep * 0.2) : 0,
        isSwinging: payload.active,
        coopCycleStartTime: localCycleStart,
        coopParticipants: nextParticipants,
        occupiedRopes: nextOccupied,
        hasSubmittedRound: isNewRound ? false : state.hasSubmittedRound,
      };
    });
  },

  markLocalRoundSubmitted: (quality) => {
    soundManager.playSwingFeedback(quality);
    set({
      hasSubmittedRound: true,
      lastQuality: quality,
      swingMagnitude: Math.max(get().swingMagnitude, 0.45),
      isSwinging: true,
      swingPulseTime: Date.now(),
      swingPulseQuality: quality,
    });
  },

  recordParticipantSwing: (event) => {
    set((state) => {
      const nextParticipants = state.coopParticipants.map((p) =>
        p.sessionId === event.sessionId ? { ...p, quality: event.quality } : p
      );
      return {
        coopParticipants: nextParticipants,
        swingMagnitude: Math.max(state.swingMagnitude, 0.45),
        isSwinging: true,
        swingPulseTime: Date.now(),
        swingPulseQuality: event.quality,
      };
    });
  },

  applyCoopRoundResult: (payload, mySessionId) => {
    const failedParticipants = payload.results.filter((r) => r.quality === "MISS");
    const myResult = mySessionId
      ? payload.results.find((r) => r.sessionId === mySessionId)
      : undefined;

    let feedbackMessage: string;
    if (payload.success) {
      if (payload.bellStrike) {
        feedbackMessage = "🔔 전원 반동 성공! 보신각 대종이 힘차게 울립니다!";
      } else if (payload.results.length > 1) {
        feedbackMessage = `🤝 전원 반동 성공! (${payload.swingStep}/${REQUIRED_SWINGS_TO_STRIKE})`;
      } else {
        const qualityLabel = myResult?.quality === "PERFECT" ? "완벽한 반동" : "좋은 반동";
        feedbackMessage = `✨ ${qualityLabel}! (${payload.swingStep}/${REQUIRED_SWINGS_TO_STRIKE})`;
      }
    } else {
      const missNames = failedParticipants
        .map((f) => (f.timedOut ? `${f.nickname}(시간초과)` : f.nickname))
        .join(", ");
      feedbackMessage =
        payload.results.length > 1
          ? `❌ 반동 실패 (${missNames}) — 이전 성공(${payload.swingStep}/${REQUIRED_SWINGS_TO_STRIKE}) 유지, 재시도!`
          : `💨 반동 실패! 현재 단계(${payload.swingStep}/${REQUIRED_SWINGS_TO_STRIKE})부터 다시 당기세요.`;
    }

    set({
      swingStep: payload.swingStep,
      swingMagnitude: Math.min(1.0, 0.25 + payload.swingStep * 0.2),
      lastRoundSuccess: payload.success,
      lastRoundResults: payload.results,
      lastQuality: myResult?.quality ?? (payload.success ? "GOOD" : "MISS"),
      feedbackMessage,
      hasSubmittedRound: false,
      swingPulseTime: Date.now(),
      swingPulseQuality: payload.success ? "PERFECT" : "MISS",
    });
  },
}));
