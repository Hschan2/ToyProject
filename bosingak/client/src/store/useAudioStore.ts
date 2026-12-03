import { create } from "zustand";
import { soundManager } from "../audio/SoundManager";

interface AudioState {
  volume: number;
  isMuted: boolean;
  isWindActive: boolean;
  isWeatherAudioEnabled: boolean;

  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleWind: () => void;
  toggleWeatherAudio: () => void;
  ringBell: () => void;
}

export const useAudioStore = create<AudioState>((set, get) => ({
  volume: 0.7,
  isMuted: false,
  isWindActive: false,
  isWeatherAudioEnabled: true,

  setVolume: (val) => {
    soundManager.setVolume(val);
    set({ volume: val });
  },

  toggleMute: () => {
    const next = !get().isMuted;
    soundManager.setMuted(next);
    set({ isMuted: next });
  },

  toggleWind: () => {
    const next = !get().isWindActive;
    if (next) {
      soundManager.startWind();
    } else {
      soundManager.stopWind();
    }
    set({ isWindActive: next });
  },

  toggleWeatherAudio: () => set((state) => ({ isWeatherAudioEnabled: !state.isWeatherAudioEnabled })),

  ringBell: () => {
    soundManager.ringBell();
  },
}));
