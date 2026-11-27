import React, { useState, useEffect, useRef, useCallback } from "react";
import { useBellStore, type TimingQuality } from "../../store/useBellStore";
import { ROPE_CONFIGS, REQUIRED_SWINGS_TO_STRIKE, MAX_ROPES } from "../../constants";
import { colyseusManager } from "../../network/colyseusClient";

/**
 * DAY 10: 1인 종 치기 타이밍 바 미니게임 UI (Bell Timing Mini-game)
 * Features dynamic swinging momentum pendulum bar, sweet spot hit zones (PERFECT/GOOD/MISS),
 * 4-step momentum charging beads, and keyboard [SPACE] / button controls.
 */
export const BellTimingGame: React.FC = () => {
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const currentRopeIndex = useBellStore((state) => state.currentRopeIndex);
  const swingStep = useBellStore((state) => state.swingStep);
  const feedbackMessage = useBellStore((state) => state.feedbackMessage);
  const isBellRinging = useBellStore((state) => state.isBellRinging);
  const recordSwing = useBellStore((state) => state.recordSwing);
  const getOccupiedCount = useBellStore((state) => state.getOccupiedCount);

  // Moving needle position (0.0 to 1.0)
  const [needlePos, setNeedlePos] = useState(0.5);
  const [hitFeedback, setHitFeedback] = useState<TimingQuality | null>(null);

  const animFrameRef = useRef<number | null>(null);
  const directionRef = useRef(1); // 1 = moving right, -1 = moving left
  const posRef = useRef(0.5);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Current rope info
  const ropeInfo = currentRopeIndex >= 0 ? ROPE_CONFIGS[currentRopeIndex] : null;

  // Moving needle pendulum cycle
  useEffect(() => {
    if (!isHoldingRope || isBellRinging) return;

    let lastTime = performance.now();
    // Speed increases slightly with momentum
    const baseSpeed = 0.95 + swingStep * 0.18;

    const tick = (now: number) => {
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;

      posRef.current += directionRef.current * baseSpeed * deltaSec;

      if (posRef.current >= 1.0) {
        posRef.current = 1.0;
        directionRef.current = -1;
      } else if (posRef.current <= 0.0) {
        posRef.current = 0.0;
        directionRef.current = 1;
      }

      setNeedlePos(posRef.current);
      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isHoldingRope, isBellRinging, swingStep]);

  // Handle Swing Momentum Input
  const handleStrikeInput = useCallback(() => {
    if (!isHoldingRope || isBellRinging) return;

    const currentPos = posRef.current;
    // Perfect Zone: 0.44 to 0.56 (Center 12%)
    // Good Zone: 0.30 to 0.70 (Surrounding 40%)
    let quality: TimingQuality = "MISS";
    if (currentPos >= 0.44 && currentPos <= 0.56) {
      quality = "PERFECT";
    } else if (currentPos >= 0.28 && currentPos <= 0.72) {
      quality = "GOOD";
    }

    setHitFeedback(quality);
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      setHitFeedback(null);
    }, 650);

    const nextStep = swingStep + (quality !== "MISS" ? 1 : 0);
    recordSwing(quality);
    colyseusManager.sendBellSwingInput(nextStep, quality);
  }, [isHoldingRope, isBellRinging, swingStep, recordSwing]);

  // Spacebar key listener for momentum input
  useEffect(() => {
    if (!isHoldingRope) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleStrikeInput();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHoldingRope, handleStrikeInput]);

  if (!isHoldingRope) return null;

  return (
    <div className="bell-timing-game-container">
      <div className="timing-game-card">
        {/* Header & Status */}
        <div className="timing-game-header">
          <div className="header-left">
            <span className="timing-badge">🔔 1인 종 치기</span>
            <span className="rope-name">{ropeInfo?.label || "타종 줄"}</span>
          </div>

          <div className="header-right">
            <span className="participants-count">
              참여 인원: {getOccupiedCount()} / {MAX_ROPES}명
            </span>
            <button
              className="release-rope-btn"
              onClick={() => colyseusManager.releaseRope()}
              title="줄 놓기 (E 또는 ESC)"
            >
              줄 놓기 [E]
            </button>
          </div>
        </div>

        {/* 4-Step Momentum Charging Beads (반동 4단계) */}
        <div className="momentum-steps-row">
          <span className="step-label">반동 게이지</span>
          <div className="beads-wrapper">
            {Array.from({ length: REQUIRED_SWINGS_TO_STRIKE }).map((_, i) => {
              const isFilled = i < swingStep;
              const isCurrent = i === swingStep;
              return (
                <div
                  key={i}
                  className={`momentum-bead ${isFilled ? "filled" : ""} ${
                    isCurrent ? "active-pulse" : ""
                  }`}
                >
                  <span className="bead-num">{i + 1}</span>
                </div>
              );
            })}
          </div>
          <span className="step-ratio">
            {swingStep} / {REQUIRED_SWINGS_TO_STRIKE} 반동
          </span>
        </div>

        {/* Timing Bar & Moving Needle Indicator */}
        <div className="timing-bar-wrapper">
          <div className="timing-track">
            {/* Miss Zone (Left) */}
            <div className="zone miss-left" />

            {/* Good Zone (Cyan/Green) */}
            <div className="zone good-zone">
              {/* Perfect Sweet Spot (Gold) */}
              <div className="zone perfect-zone">
                <span className="perfect-label">PERFECT</span>
              </div>
            </div>

            {/* Miss Zone (Right) */}
            <div className="zone miss-right" />

            {/* Moving Striker Mallet Needle */}
            <div
              className="timing-needle"
              style={{ left: `${needlePos * 100}%` }}
            >
              <div className="needle-head" />
              <div className="needle-line" />
            </div>
          </div>

          {/* Feedback Splash Popup */}
          {hitFeedback && (
            <div className={`hit-feedback-popup ${hitFeedback.toLowerCase()}`}>
              {hitFeedback === "PERFECT" && "✨ PERFECT! ✨"}
              {hitFeedback === "GOOD" && "👍 GOOD!"}
              {hitFeedback === "MISS" && "💨 MISS"}
            </div>
          )}
        </div>

        {/* Action Controls & Instruction */}
        <div className="timing-game-footer">
          <button
            className={`swing-action-btn ${isBellRinging ? "ringing" : ""}`}
            onClick={handleStrikeInput}
            disabled={isBellRinging}
          >
            {isBellRinging ? (
              <span>🔔 대종이 웅장하게 울려 퍼지는 중...</span>
            ) : (
              <>
                <span className="space-key">SPACE</span>
                <span>반동 당기기 (타이밍 맞추기)</span>
              </>
            )}
          </button>

          <p className="feedback-hint">
            {feedbackMessage ||
              "노란색 중앙 구역에 바늘이 올 때 스페이스바를 누르세요. 4회 성공 시 종이 울립니다."}
          </p>
        </div>
      </div>
    </div>
  );
};
