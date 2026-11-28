import React from "react";
import { useBellStore } from "../../store/useBellStore";
import { usePrayerStore } from "../../store/usePrayerStore";
import { colyseusManager } from "../../network/colyseusClient";
import type { PrayerType } from "../../types";

const PRAYER_OPTIONS: Array<{ type: PrayerType; label: string; description: string }> = [
  { type: "EYES_CLOSED", label: "눈 감고 기도", description: "눈을 감고 조용히 마음을 모읍니다." },
  { type: "BUDDHIST", label: "불교식 합장", description: "두 손을 모아 합장합니다." },
  { type: "PROTESTANT", label: "기독교식 기도", description: "두 손을 모으고 고개를 숙입니다." },
  { type: "CATHOLIC", label: "천주교식 기도", description: "기도하는 자세로 잠시 머뭅니다." },
  { type: "GENERAL", label: "일반 기도", description: "편안한 자세로 기도합니다." },
];

export const PrayerActions: React.FC = () => {
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const isPraying = usePrayerStore((state) => state.isPraying);
  const prayerType = usePrayerStore((state) => state.prayerType);
  const isMenuOpen = usePrayerStore((state) => state.isMenuOpen);
  const toggleMenu = usePrayerStore((state) => state.toggleMenu);

  if (isHoldingRope) return null;

  return (
    <section className="prayer-actions" aria-label="기도 행동">
      {isPraying ? (
        <div className="prayer-active-card" aria-live="polite">
          <span>{PRAYER_OPTIONS.find((option) => option.type === prayerType)?.label || "기도 중"}</span>
          <button type="button" onClick={() => colyseusManager.stopPrayer()}>기도 마치기</button>
        </div>
      ) : (
        <>
          <button type="button" className="prayer-menu-toggle" onClick={toggleMenu} aria-expanded={isMenuOpen}>
            {isMenuOpen ? "기도 방식 닫기" : "🙏 기도하기"}
          </button>
          {isMenuOpen && (
            <div className="prayer-menu" role="group" aria-label="기도 방식 선택">
              {PRAYER_OPTIONS.map((option) => (
                <button key={option.type} type="button" onClick={() => colyseusManager.startPrayer(option.type)}>
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};
