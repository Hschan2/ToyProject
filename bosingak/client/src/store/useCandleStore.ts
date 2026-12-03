import { create } from "zustand";
import { soundManager } from "../audio/SoundManager.ts";

interface CandleState {
  hasCandle: boolean;
  candleLit: boolean; // 촛불을 들고 있으면 항상 켜져 있다.

  // 상태 변경 동작
  pickUpCandle: () => void;
  putDownCandle: () => void;
}

export const useCandleStore = create<CandleState>((set) => ({
  hasCandle: false,
  candleLit: false,

  pickUpCandle: () => {
    soundManager.playCandlePickup();
    set({ hasCandle: true, candleLit: true });
  },

  putDownCandle: () => {
    set({ hasCandle: false, candleLit: false });
  },
}));
