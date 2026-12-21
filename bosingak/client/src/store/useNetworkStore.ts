import { create } from "zustand";
import type { RemotePlayer, WeatherType } from "../types";

interface NetworkState {
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: string | null;
  mySessionId: string | null;
  nickname: string;
  localChatMessage: string;
  localChatMessageAt: number;
  weather: WeatherType;
  weatherUpdatedAt: number;
  weatherLocation: string;
  weatherTimezone: string;
  weatherTemperatureC: number | null;
  weatherSource: "BOSINGAK" | "DEVICE";
  serverWeather: WeatherType;
  serverWeatherUpdatedAt: number;
  bellRungCount: number;
  players: Map<string, RemotePlayer>;

  setConnecting: (val: boolean) => void;
  setConnected: (val: boolean, sessionId?: string) => void;
  setConnectionError: (err: string | null) => void;
  setNickname: (name: string) => void;
  setLocalChatMessage: (message: string) => void;
  setWeather: (weather: WeatherType, updatedAt?: number, timezone?: string, temperatureC?: number | null) => void;
  setDeviceWeather: (weather: WeatherType, updatedAt: number, timezone: string, temperatureC: number | null) => void;
  useBosingakWeather: () => void;
  incrementBellRung: () => void;
  upsertPlayer: (sessionId: string, player: RemotePlayer) => void;
  removePlayer: (sessionId: string) => void;
  reset: () => void;
}

export const useNetworkStore = create<NetworkState>((set) => ({
  isConnected: false,
  isConnecting: false,
  connectionError: null,
  mySessionId: null,
  nickname: "",
  localChatMessage: "",
  localChatMessageAt: 0,
  weather: "CLEAR",
  weatherUpdatedAt: 0,
  weatherLocation: "보신각",
  weatherTimezone: "Asia/Seoul",
  weatherTemperatureC: null,
  weatherSource: "BOSINGAK",
  serverWeather: "CLEAR",
  serverWeatherUpdatedAt: 0,
  bellRungCount: 0,
  players: new Map(),

  setConnecting: (val) => set({ isConnecting: val }),
  setConnected: (val, sessionId) =>
    set({ isConnected: val, isConnecting: false, mySessionId: sessionId || null, connectionError: null }),
  setConnectionError: (err) => set({ connectionError: err, isConnecting: false }),
  setNickname: (nickname) => set({ nickname }),
  setLocalChatMessage: (localChatMessage) => set({ localChatMessage, localChatMessageAt: Date.now() }),
  setWeather: (weather, weatherUpdatedAt = Date.now(), timezone = "Asia/Seoul", temperatureC) =>
    set((state) => {
      if (weatherUpdatedAt < state.serverWeatherUpdatedAt) return {};
      return {
        serverWeather: weather,
        serverWeatherUpdatedAt: weatherUpdatedAt,
        ...(state.weatherSource === "DEVICE"
          ? {}
          : {
              weather,
              weatherUpdatedAt,
              weatherLocation: "보신각",
              weatherTimezone: timezone,
              ...(temperatureC === undefined ? {} : { weatherTemperatureC: temperatureC }),
            }),
      };
    }),
  setDeviceWeather: (weather, weatherUpdatedAt, timezone, temperatureC) =>
    set({ weather, weatherUpdatedAt, weatherLocation: "내 위치", weatherTimezone: timezone, weatherTemperatureC: temperatureC, weatherSource: "DEVICE" }),
  useBosingakWeather: () =>
    set((state) => ({
      weather: state.serverWeather,
      weatherUpdatedAt: state.serverWeatherUpdatedAt,
      weatherLocation: "보신각",
      weatherTimezone: "Asia/Seoul",
      weatherTemperatureC: null,
      weatherSource: "BOSINGAK",
    })),
  incrementBellRung: () => set((state) => ({ bellRungCount: state.bellRungCount + 1 })),
  upsertPlayer: (sessionId, player) =>
    set((state) => {
      const next = new Map(state.players);
      next.set(sessionId, player);
      return { players: next };
    }),
  removePlayer: (sessionId) =>
    set((state) => {
      const next = new Map(state.players);
      next.delete(sessionId);
      return { players: next };
    }),
  reset: () =>
    set({
      isConnected: false,
      isConnecting: false,
      connectionError: null,
      mySessionId: null,
      localChatMessage: "",
      localChatMessageAt: 0,
      weather: "CLEAR",
      weatherUpdatedAt: 0,
      weatherLocation: "보신각",
      weatherTimezone: "Asia/Seoul",
      weatherTemperatureC: null,
      weatherSource: "BOSINGAK",
      serverWeather: "CLEAR",
      serverWeatherUpdatedAt: 0,
      players: new Map(),
    }),
}));
