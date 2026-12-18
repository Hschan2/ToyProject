import { TIMING_CONFIG, type TimingQuality } from "./constants.js";

/**
 * 주어진 흔들기 단계(0~3)의 반 주기 시간을 밀리초 단위로 계산한다.
 */
export function getHalfCycleDurationMs(swingStep: number): number {
  const clampedStep = Math.max(0, swingStep);
  return Math.max(
    TIMING_CONFIG.minHalfCycleMs,
    TIMING_CONFIG.baseHalfCycleMs - clampedStep * TIMING_CONFIG.stepReductionMs
  );
}

/**
 * 동기화된 주기 시작 시각과 현재 시각으로 왕복하는 진자 바늘의 위치(0.0→1.0→0.0)를 계산한다.
 */
export function computePendulumNeedlePosition(
  nowMs: number,
  cycleStartMs: number,
  swingStep: number
): number {
  const halfCycle = getHalfCycleDurationMs(swingStep);
  const fullCycle = halfCycle * 2;
  const elapsed = Math.max(0, nowMs - cycleStartMs);
  const mod = elapsed % fullCycle;
  if (mod <= halfCycle) {
    return mod / halfCycle;
  }
  return 1 - (mod - halfCycle) / halfCycle;
}

/**
 * 정규화된 바늘 위치(0~1)를 기준으로 타이밍을 PERFECT, GOOD, MISS로 판정한다.
 */
export function judgeTimingPosition(needlePos: number): TimingQuality {
  if (
    !Number.isFinite(needlePos) ||
    needlePos < 0 ||
    needlePos > 1
  ) {
    return "MISS";
  }
  if (
    needlePos >= TIMING_CONFIG.perfectMin &&
    needlePos <= TIMING_CONFIG.perfectMax
  ) {
    return "PERFECT";
  }
  if (
    needlePos >= TIMING_CONFIG.goodMin &&
    needlePos <= TIMING_CONFIG.goodMax
  ) {
    return "GOOD";
  }
  return "MISS";
}

/**
 * 클라이언트가 보낸 바늘 위치를 서버 시각과 비교하고 네트워크 지연을 허용해 검증한다.
 * 검증 결과인 TimingQuality를 반환한다.
 */
export function evaluateServerTimingWithTolerance(
  serverNowMs: number,
  cycleStartMs: number,
  swingStep: number,
  reportedNeedlePos?: number
): { quality: TimingQuality; needlePos: number } {
  const serverPos = computePendulumNeedlePosition(
    serverNowMs,
    cycleStartMs,
    swingStep
  );

  if (
    typeof reportedNeedlePos === "number" &&
    Number.isFinite(reportedNeedlePos) &&
    reportedNeedlePos >= 0 &&
    reportedNeedlePos <= 1
  ) {
    const diff = Math.abs(reportedNeedlePos - serverPos);
    // 왕복 지연에 따른 위상 오차는 허용하되 중앙 적중 조작은 거부
    if (diff <= TIMING_CONFIG.networkTolerance) {
      return {
        quality: judgeTimingPosition(reportedNeedlePos),
        needlePos: reportedNeedlePos,
      };
    }
  }

  // 서버 위치를 기준으로 판정하고 GOOD 구간에는 지연 여유를 조금 더 허용
  const baseQuality = judgeTimingPosition(serverPos);
  if (baseQuality !== "MISS") {
    return { quality: baseQuality, needlePos: serverPos };
  }

  if (
    serverPos >= TIMING_CONFIG.goodMin - TIMING_CONFIG.goodGrace &&
    serverPos <= TIMING_CONFIG.goodMax + TIMING_CONFIG.goodGrace
  ) {
    return { quality: "GOOD", needlePos: serverPos };
  }

  return { quality: "MISS", needlePos: serverPos };
}
