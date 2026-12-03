import React, { useState, useEffect, useCallback } from "react";
import { BosingakCanvas } from "./components/3d/BosingakCanvas";
import { Header } from "./components/ui/Header";
import { ViewModeSelector } from "./components/ui/ViewModeSelector";
import { AudioControl } from "./components/ui/AudioControl";
import { ConnectionModal } from "./components/ui/ConnectionModal";
import { DayProgressHUD } from "./components/ui/DayProgressHUD";
import { RopeInteractionPrompt } from "./components/ui/RopeInteractionPrompt";
import { BellTimingGame } from "./components/ui/BellTimingGame";
import { PrayerActions } from "./components/ui/PrayerActions";
import { CandleActions } from "./components/ui/CandleActions";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { useAudioStore } from "./store/useAudioStore";
import { useBellStore } from "./store/useBellStore";
import { colyseusManager } from "./network/colyseusClient";
import { useNetworkStore } from "./store/useNetworkStore";
import { soundManager } from "./audio/SoundManager";
import "./App.css";

export const App: React.FC = () => {
  const [isRinging, setIsRinging] = useState(false);
  const ringBellAudio = useAudioStore((state) => state.ringBell);
  const isBellRingingStore = useBellStore((state) => state.isBellRinging);
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const weather = useNetworkStore((state) => state.weather);
  const weatherAudioEnabled = useAudioStore((state) => state.isWeatherAudioEnabled);

  useEffect(() => soundManager.setWeatherAmbient(weatherAudioEnabled ? weather : "CLEAR"), [weather, weatherAudioEnabled]);

  // 앱 시작 시 기본 게스트 닉네임으로 자동 접속
  useEffect(() => {
    const defaultNickname = `관람객_${Math.floor(1000 + Math.random() * 9000)}`;
    colyseusManager.connect(defaultNickname);

    return () => {
      colyseusManager.disconnect();
    };
  }, []);

  // 미니게임 중이 아닐 때 UI 또는 스페이스바 입력으로 종 울림 처리
  const handleRingBell = useCallback(() => {
    ringBellAudio();
    setIsRinging(true);
    // 타격 동작이 끝난 뒤 종 울림 상태 초기화
    setTimeout(() => {
      setIsRinging(false);
    }, 400);
  }, [ringBellAudio]);

  // 타이밍 게임에 참여하지 않을 때만 종을 직접 울리는 스페이스바 입력 처리
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        e.target === document.body &&
        !isHoldingRope
      ) {
        e.preventDefault();
        handleRingBell();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleRingBell, isHoldingRope]);

  return (
    <ErrorBoundary>
      <div className="app-container">
        {/* 3D WebGL 캔버스 레이어 */}
        <div className="canvas-wrapper">
          <BosingakCanvas isRinging={isRinging || isBellRingingStore} />
        </div>

        {/* 2D 유리 효과 UI 레이어 */}
        <div className="ui-overlay">
          {/* 상단 메뉴 및 상태 */}
          <Header />

          {/* DAY 9: 상황에 따른 줄 상호작용 안내 */}
          <RopeInteractionPrompt />

          <PrayerActions />
          <CandleActions />

          {/* DAY 10: 1인 종 치기 타이밍 미니게임 */}
          <BellTimingGame />

          {/* 진행 단계 HUD 팝업 */}
          <DayProgressHUD />

          {/* 하단 조작 메뉴 */}
          <div className="ui-bottom-bar">
            <ViewModeSelector />
            <AudioControl onRingBell={handleRingBell} />
          </div>
        </div>

        {/* 모달 창 */}
        <ConnectionModal />
      </div>
    </ErrorBoundary>
  );
};

export default App;
