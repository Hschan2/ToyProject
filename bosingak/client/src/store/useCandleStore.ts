import { create } from "zustand";
import { soundManager } from "../audio/SoundManager.ts";

interface CandleState {
  hasCandle: boolean;
  candleLit: boolean; // Always true while holding

  // Actions
  pickUpCandle: () => void;
  putDownCandle: () => void;
}

export const useCandleStore = create<CandleState>((set, get) => ({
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
