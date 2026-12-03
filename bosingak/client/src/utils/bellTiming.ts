import { TIMING_CONFIG } from "../constants/index.ts";
import type { TimingQuality } from "../types/index.ts";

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
  if (!Number.isFinite(needlePos) || needlePos < 0 || needlePos > 1) {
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
