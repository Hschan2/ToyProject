import React, { useEffect } from "react";
import { BosingakCanvas } from "./components/3d/BosingakCanvas";
import { Header } from "./components/ui/Header";
import { ViewModeSelector } from "./components/ui/ViewModeSelector";
import { AudioControl } from "./components/ui/AudioControl";
import { ConnectionModal } from "./components/ui/ConnectionModal";
import { RopeInteractionPrompt } from "./components/ui/RopeInteractionPrompt";
import { BellTimingGame } from "./components/ui/BellTimingGame";
import { PrayerActions } from "./components/ui/PrayerActions";
import { CandleActions } from "./components/ui/CandleActions";
import { QuickChat } from "./components/ui/QuickChat";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { useAudioStore } from "./store/useAudioStore";
import { useBellStore } from "./store/useBellStore";
import { colyseusManager } from "./network/colyseusClient";
import { useNetworkStore } from "./store/useNetworkStore";
import { soundManager } from "./audio/SoundManager";
import { ROPE_CONFIGS, ROPE_INTERACTION_RADIUS } from "./constants";
import { localPlayerState } from "./components/3d/player/localPlayerState";
import { fetchCurrentWeather } from "./utils/weather";
import { TouchMovementControls } from "./components/ui/TouchMovementControls";
import "./App.css";

export const App: React.FC = () => {
  const [isRopePromptDismissed, setIsRopePromptDismissed] = React.useState(false);
  const isBellRinging = useBellStore((state) => state.isBellRinging);
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const nearbyRopeIndex = useBellStore((state) => state.nearbyRopeIndex);

  useEffect(() => setIsRopePromptDismissed(false), [nearbyRopeIndex]);
  const weather = useNetworkStore((state) => state.weather);
  const weatherAudioEnabled = useAudioStore((state) => state.isWeatherAudioEnabled);

  useEffect(() => soundManager.setWeatherAmbient(weatherAudioEnabled ? weather : "CLEAR"), [weather, weatherAudioEnabled]);
  useEffect(() => {
    const controller = new AbortController();
    const refreshBosingakWeather = async () => {
      try {
        const current = await fetchCurrentWeather(37.5665, 126.978, controller.signal);
        useNetworkStore.getState().setWeather(current.weather, Date.now(), "Asia/Seoul", current.temperatureC);
      } catch {
        // Keep the latest room weather when the browser cannot reach the weather provider.
      }
    };
    void refreshBosingakWeather();
    const timer = window.setInterval(() => void refreshBosingakWeather(), 10 * 60 * 1000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, []);
  useEffect(() => {
    colyseusManager.connect(`친구_${Math.floor(1 + Math.random() * 99)}`);
    return () => colyseusManager.disconnect();
  }, []);

  useEffect(() => {
    const handleRopeKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        if (useBellStore.getState().isHoldingRope) colyseusManager.releaseRope();
        return;
      }
      if ((event.code !== "KeyE" && event.key.toLowerCase() !== "e") || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return;

      event.preventDefault();
      event.stopPropagation();
      const bell = useBellStore.getState();
      if (bell.isHoldingRope) {
        colyseusManager.releaseRope();
        return;
      }

      const { x, z } = localPlayerState.position;
      const nearest = ROPE_CONFIGS
        .map((rope, index) => ({ index, distance: Math.hypot(x - rope.x, z - rope.z) }))
        .filter(({ distance }) => distance <= ROPE_INTERACTION_RADIUS)
        .sort((a, b) => a.distance - b.distance)[0];
      const ropeIndex = nearest?.index ?? bell.nearbyRopeIndex;
      if (ropeIndex !== null) {
        colyseusManager.grabRope(ropeIndex);
      } else {
        bell.setRopeRejectionMessage("줄 가까이 이동한 뒤 E키를 눌러 잡으세요.");
      }
    };

    document.addEventListener("keydown", handleRopeKey, true);
    return () => document.removeEventListener("keydown", handleRopeKey, true);
  }, []);

  return (
    <ErrorBoundary>
      <div className="app-container">
        <div className="canvas-wrapper"><BosingakCanvas isRinging={isBellRinging} /></div>
        <div className="ui-overlay">
          <Header />
          {!isHoldingRope && (nearbyRopeIndex === null || isRopePromptDismissed) && <TouchMovementControls />}
          <RopeInteractionPrompt onDismiss={() => setIsRopePromptDismissed(true)} isDismissed={isRopePromptDismissed} />
          <div className="camera-action-bar"><PrayerActions /><CandleActions /><QuickChat /></div>
          <BellTimingGame />
          <div className="ui-bottom-bar"><ViewModeSelector /><AudioControl /></div>
        </div>
        <ConnectionModal />
      </div>
    </ErrorBoundary>
  );
};

export default App;
