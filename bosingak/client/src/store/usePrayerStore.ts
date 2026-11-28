import { create } from "zustand";
import type { PrayerType } from "../types/index.ts";
import { soundManager } from "../audio/SoundManager.ts";

interface PrayerState {
  isPraying: boolean;
  prayerType: PrayerType | null;
  prayerStartedAt: number | null;
  isMenuOpen: boolean;

  startPrayer: (type: PrayerType) => void;
  stopPrayer: () => void;
  setMenuOpen: (open: boolean) => void;
  toggleMenu: () => void;
}

export const usePrayerStore = create<PrayerState>((set) => ({
  isPraying: false,
  prayerType: null,
  prayerStartedAt: null,
  isMenuOpen: false,

  startPrayer: (type) => {
    soundManager.playPrayerChime();
    set({
      isPraying: true,
      prayerType: type,
      prayerStartedAt: Date.now(),
      isMenuOpen: false,
    });
  },

  stopPrayer: () =>
    set({
      isPraying: false,
      prayerType: null,
      prayerStartedAt: null,
    }),

  setMenuOpen: (open) => set({ isMenuOpen: open }),
  toggleMenu: () => set((state) => ({ isMenuOpen: !state.isMenuOpen })),
}));
