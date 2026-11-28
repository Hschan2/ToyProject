import { TIMING_CONFIG, type TimingQuality } from "./constants.js";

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
 * Verifies a client-reported needle position against the server's clock with network latency tolerance.
 * Returns the validated TimingQuality.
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
    // Allow reasonable RTT phase drift while rejecting forged center hits
    if (diff <= TIMING_CONFIG.networkTolerance) {
      return {
        quality: judgeTimingPosition(reportedNeedlePos),
        needlePos: reportedNeedlePos,
      };
    }
  }

  // Fallback to server position with slight latency grace expansion on GOOD zone
  const baseQuality = judgeTimingPosition(serverPos);
  if (baseQuality !== "MISS") {
    return { quality: baseQuality, needlePos: serverPos };
  }

  const grace = 0.04;
  if (
    serverPos >= TIMING_CONFIG.goodMin - grace &&
    serverPos <= TIMING_CONFIG.goodMax + grace
  ) {
    return { quality: "GOOD", needlePos: serverPos };
  }

  return { quality: "MISS", needlePos: serverPos };
}
