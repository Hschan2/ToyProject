import React from "react";
import { useBellStore } from "../../store/useBellStore";
import { ROPE_CONFIGS, MAX_ROPES } from "../../constants";
import { colyseusManager } from "../../network/colyseusClient";

interface RopeInteractionPromptProps {
  isDismissed?: boolean;
  onDismiss?: () => void;
}

/**
 * DAY 9: 플레이어가 종 줄 가까이 가면 상황에 맞는 상호작용 안내를 표시한다.
 */
export const RopeInteractionPrompt: React.FC<RopeInteractionPromptProps> = ({ isDismissed = false, onDismiss }) => {
  const nearbyRopeIndex = useBellStore((state) => state.nearbyRopeIndex);
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const occupiedRopes = useBellStore((state) => state.occupiedRopes);
  const getOccupiedCount = useBellStore((state) => state.getOccupiedCount);
  const ropeRejectionMessage = useBellStore((state) => state.ropeRejectionMessage);

  // 이미 줄을 잡았거나 줄 근처에 없으면 안내를 표시하지 않음
  if (isHoldingRope) return null;
  if (isDismissed) return null;
  if (nearbyRopeIndex === null) {
    return ropeRejectionMessage ? <div className="rope-prompt-error" role="status">{ropeRejectionMessage}</div> : null;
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
          <button type="button" className="rope-prompt-dismiss" onClick={onDismiss} aria-label="줄 안내 닫기">닫기</button>
        </div>

        <div className="rope-prompt-body">
          {ropeRejectionMessage && <div className="rope-prompt-error" role="status">{ropeRejectionMessage}</div>}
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
              <span className="key-badge desktop-interaction-badge">E</span>
              <span className="key-badge touch-interaction-badge">탭</span>
              <div className="btn-text">
                <strong>{rope.label} 잡기</strong>
                <span className="desktop-interaction-hint">클릭하거나 [E] 키를 눌러 타종에 참여하세요</span>
                <span className="touch-interaction-hint">버튼을 눌러 타종에 참여하세요</span>
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
