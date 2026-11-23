import React from "react";
import { useBellStore } from "../../store/useBellStore";
import { ROPE_CONFIGS, MAX_ROPES } from "../../constants";
import { colyseusManager } from "../../network/colyseusClient";

/**
 * DAY 9: 줄 상호작용 안내 표시 (Rope Interaction Prompt)
 * Displays contextual interact prompt when the player enters proximity of a bell rope.
 */
export const RopeInteractionPrompt: React.FC = () => {
  const nearbyRopeIndex = useBellStore((state) => state.nearbyRopeIndex);
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const occupiedRopes = useBellStore((state) => state.occupiedRopes);
  const getOccupiedCount = useBellStore((state) => state.getOccupiedCount);

  // If player is already holding a rope or not near any rope, do not show prompt
  if (isHoldingRope || nearbyRopeIndex === null) {
    return null;
  }

  const rope = ROPE_CONFIGS[nearbyRopeIndex];
  if (!rope) return null;

  const occupant = occupiedRopes[nearbyRopeIndex];
  const occupiedCount = getOccupiedCount();
  const isSlotOccupied = occupant !== null;
  const isFull = occupiedCount >= MAX_ROPES && !isSlotOccupied;

  const handleGrabClick = () => {
    if (!isSlotOccupied && !isFull) {
      colyseusManager.grabRope(nearbyRopeIndex);
    }
  };

  return (
    <div className="rope-interaction-overlay">
      <div className="rope-prompt-card">
        <div className="rope-prompt-header">
          <span className="rope-tag">타종 줄 상호작용</span>
          <span className="rope-count-badge">
            참여 인원 {occupiedCount} / {MAX_ROPES}명
          </span>
        </div>

        <div className="rope-prompt-body">
          {isSlotOccupied ? (
            <div className="prompt-occupied">
              <span className="icon">🔒</span>
              <div>
                <strong>{rope.label}</strong>
                <p>{occupant.nickname} 님이 잡고 있습니다</p>
              </div>
            </div>
          ) : isFull ? (
            <div className="prompt-full">
              <span className="icon">⚠️</span>
              <div>
                <strong>최대 인원 도달 (5/5)</strong>
                <p>다른 참여자가 타종을 마칠 때까지 잠시 기다려주세요</p>
              </div>
            </div>
          ) : (
            <button className="prompt-action-btn" onClick={handleGrabClick}>
              <span className="key-badge">E</span>
              <div className="btn-text">
                <strong>{rope.label} 잡기</strong>
                <span>클릭하거나 [E] 키를 눌러 타종에 참여하세요</span>
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
