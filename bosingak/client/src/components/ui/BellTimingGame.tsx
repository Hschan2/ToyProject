import React, { useState, useEffect, useRef, useCallback } from "react";
import { useBellStore, type TimingQuality } from "../../store/useBellStore";
import { ROPE_CONFIGS, REQUIRED_SWINGS_TO_STRIKE, MAX_ROPES } from "../../constants";
import { colyseusManager } from "../../network/colyseusClient";
import { computePendulumNeedlePosition, judgeTimingPosition } from "../../utils/bellTiming";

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
  const coopRoundId = useBellStore((state) => state.coopRoundId);
  const coopCycleStartTime = useBellStore((state) => state.coopCycleStartTime);
  const coopActive = useBellStore((state) => state.coopActive);
  const hasSubmittedRound = useBellStore((state) => state.hasSubmittedRound);
  const coopParticipants = useBellStore((state) => state.coopParticipants);
  const markLocalRoundSubmitted = useBellStore((state) => state.markLocalRoundSubmitted);

  // 이동하는 지침의 위치(0.0~1.0)
  const [needlePos, setNeedlePos] = useState(0.5);
  const [hitFeedback, setHitFeedback] = useState<TimingQuality | null>(null);

  const animFrameRef = useRef<number | null>(null);
  const posRef = useRef(0.5);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // 현재 줄 정보
  const ropeInfo = currentRopeIndex >= 0 ? ROPE_CONFIGS[currentRopeIndex] : null;

  // 이동 지침의 왕복 주기
  useEffect(() => {
    if (!isHoldingRope || isBellRinging) return;

    const tick = () => {
      posRef.current = computePendulumNeedlePosition(Date.now(), coopCycleStartTime, swingStep);
      setNeedlePos(posRef.current);
      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isHoldingRope, isBellRinging, swingStep, coopCycleStartTime]);

  // 반동 입력 처리
  const handleStrikeInput = useCallback(() => {
    if (!isHoldingRope || isBellRinging || hasSubmittedRound) return;

    const currentPos = posRef.current;
    const quality: TimingQuality = judgeTimingPosition(currentPos);

    setHitFeedback(quality);
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      setHitFeedback(null);
    }, 650);

    if (coopActive) {
      markLocalRoundSubmitted(quality);
    } else {
      recordSwing(quality);
    }
    colyseusManager.sendBellSwingInput(swingStep, quality, coopRoundId, currentPos);
  }, [isHoldingRope, isBellRinging, hasSubmittedRound, coopActive, swingStep, coopRoundId, recordSwing, markLocalRoundSubmitted]);

  // 반동 입력을 위한 스페이스바 키 처리
  useEffect(() => {
    if (!isHoldingRope || hasSubmittedRound) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleStrikeInput();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHoldingRope, hasSubmittedRound, handleStrikeInput]);

  if (!isHoldingRope) return null;

  return (
    <div className="bell-timing-game-container">
      <div className="timing-game-card">
        {/* 제목 및 상태 */}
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

        {coopActive && coopParticipants.length > 0 && (
          <div className="coop-participant-status" aria-live="polite">
            {coopParticipants.map((participant) => (
              <span key={participant.sessionId} className={participant.quality ? `submitted ${participant.quality.toLowerCase()}` : "waiting"}>
                {participant.nickname}: {participant.quality || "입력 대기"}
              </span>
            ))}
          </div>
        )}

        {/* 타이밍 바 및 이동 지침 표시 */}
        <div className="timing-bar-wrapper">
          <div className="timing-track">
            {/* 실패 구간(왼쪽) */}
            <div className="zone miss-left" />

            {/* GOOD 구간(청록색/초록색) */}
            <div className="zone good-zone">
              {/* PERFECT 구간(금색) */}
              <div className="zone perfect-zone">
                <span className="perfect-label">PERFECT</span>
              </div>
            </div>

            {/* 실패 구간(오른쪽) */}
            <div className="zone miss-right" />

            {/* 움직이는 당목 표시자 */}
            <div
              className="timing-needle"
              style={{ left: `${needlePos * 100}%` }}
            >
              <div className="needle-head" />
              <div className="needle-line" />
            </div>
          </div>

          {/* 판정 결과 팝업 */}
          {hitFeedback && (
            <div className={`hit-feedback-popup ${hitFeedback.toLowerCase()}`}>
              {hitFeedback === "PERFECT" && "✨ PERFECT! ✨"}
              {hitFeedback === "GOOD" && "👍 GOOD!"}
              {hitFeedback === "MISS" && "💨 MISS"}
            </div>
          )}
        </div>

        {/* 조작 버튼 및 안내 */}
        <div className="timing-game-footer">
          <button
            className={`swing-action-btn ${isBellRinging ? "ringing" : ""}`}
            onClick={handleStrikeInput}
            disabled={isBellRinging || (coopActive && hasSubmittedRound)}
          >
            {isBellRinging ? (
              <span>🔔 대종이 웅장하게 울려 퍼지는 중...</span>
            ) : coopActive && hasSubmittedRound ? (
              <span>다른 참여자의 입력을 기다리는 중…</span>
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
