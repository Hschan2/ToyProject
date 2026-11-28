import { TIMING_CONFIG } from "../constants/index.ts";
import type { TimingQuality } from "../types/index.ts";

/**
 * Computes half-cycle duration (in ms) for a given swing step (0..3).
 */
export function getHalfCycleDurationMs(swingStep: number): number {
  const clampedStep = Math.max(0, swingStep);
  return Math.max(
    TIMING_CONFIG.minHalfCycleMs,
    TIMING_CONFIG.baseHalfCycleMs - clampedStep * TIMING_CONFIG.stepReductionMs
  );
}

/**
 * Computes deterministic ping-pong pendulum needle position (0.0 -> 1.0 -> 0.0)
 * from a synchronized cycle start timestamp and current timestamp.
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
 * Evaluates timing quality (PERFECT / GOOD / MISS) for a normalized needle position [0..1].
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
