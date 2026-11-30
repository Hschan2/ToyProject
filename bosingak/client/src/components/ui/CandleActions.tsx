import React from "react";
import { useCandleStore } from "../../store/useCandleStore";
import { useBellStore } from "../../store/useBellStore";
import { usePrayerStore } from "../../store/usePrayerStore";
import { colyseusManager } from "../../network/colyseusClient";

/** 촛불 들기 및 내려놓기 조작 */
export const CandleActions: React.FC = () => {
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const isPraying = usePrayerStore((state) => state.isPraying);
  const hasCandle = useCandleStore((state) => state.hasCandle);
  const pickUpCandle = useCandleStore((state) => state.pickUpCandle);
  const putDownCandle = useCandleStore((state) => state.putDownCandle);

  if (isHoldingRope || isPraying) return null;

  const toggleCandle = () => {
    const nextHasCandle = !hasCandle;
    if (nextHasCandle) pickUpCandle();
    else putDownCandle();
    colyseusManager.setCandle(nextHasCandle);
  };

  return (
    <section className="candle-actions" aria-label="촛불 행동">
      <button
        type="button"
        className={`candle-toggle-btn ${hasCandle ? "active" : ""}`}
        onClick={toggleCandle}
        aria-pressed={hasCandle}
      >
        <span className="candle-icon" aria-hidden="true">🕯️</span>
        <span className="candle-label">{hasCandle ? "촛불 내려놓기" : "촛불 들기"}</span>
      </button>
    </section>
  );
};
