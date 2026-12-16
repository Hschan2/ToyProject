import React from "react";
import { useBellStore } from "../../store/useBellStore";
import { usePrayerStore } from "../../store/usePrayerStore";
import { colyseusManager } from "../../network/colyseusClient";

export const PrayerActions: React.FC = () => {
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const isPraying = usePrayerStore((state) => state.isPraying);

  if (isHoldingRope) return null;

  return (
    <section className="prayer-actions" aria-label="기도">
      {isPraying ? (
        <div className="prayer-active-card" aria-live="polite">
          <span>🙏 기도 중</span>
          <button type="button" onClick={() => colyseusManager.stopPrayer()}>기도 마치기</button>
        </div>
      ) : (
        <button type="button" className="prayer-menu-toggle" onClick={() => colyseusManager.startPrayer("GENERAL")}>
          🙏 기도하기
        </button>
      )}
    </section>
  );
};
