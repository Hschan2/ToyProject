import React, { useState } from "react";
import { useAudioStore } from "../../store/useAudioStore";

interface AudioControlProps {
  onRingBell: () => void;
}

export const AudioControl: React.FC<AudioControlProps> = ({ onRingBell }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { volume, isMuted, isWindActive, isWeatherAudioEnabled, setVolume, toggleMute, toggleWind, toggleWeatherAudio } = useAudioStore();

  const handleRingClick = () => {
    onRingBell();
  };

  return (
    <div className="audio-control-panel">
      <button className="settings-toggle-btn" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen} aria-label="설정">⚙ 설정</button>
      {settingsOpen && <section className="audio-settings-panel" aria-label="사운드 설정">
        <strong>환경 설정</strong>
        <label>전체 음량 <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={(event) => setVolume(Number(event.target.value))} /></label>
        <label><input type="checkbox" checked={!isMuted} onChange={toggleMute} /> 소리 켜기</label>
        <label><input type="checkbox" checked={isWindActive} onChange={toggleWind} /> 바람 소리</label>
        <label><input type="checkbox" checked={isWeatherAudioEnabled} onChange={toggleWeatherAudio} /> 날씨 환경음</label>
      </section>}
      {/* 종소리 테스트 버튼 */}
      <button className="bell-strike-btn" onClick={handleRingClick}>
        <span className="bell-emoji">🔔</span>
        <span className="bell-text">보신각 대범종 타종 (울리기)</span>
      </button>

      {/* 바람 환경음 전환 */}
      <button
        className={`wind-toggle-btn ${isWindActive ? "active" : ""}`}
        onClick={toggleWind}
        title="은은한 밤바람 환경음 On/Off"
      >
        <span className="icon">{isWindActive ? "🍃" : "💨"}</span>
        <span>{isWindActive ? "바람 소리 켜짐" : "바람 소리 끄기"}</span>
      </button>

      {/* 음소거 버튼 */}
      <button
        className={`mute-btn ${isMuted ? "muted" : ""}`}
        onClick={toggleMute}
        title={isMuted ? "음소거 해제" : "음소거"}
      >
        {isMuted ? "🔇" : "🔊"}
      </button>

      {/* 음량 조절 슬라이더 */}
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={isMuted ? 0 : volume}
        onChange={(e) => setVolume(parseFloat(e.target.value))}
        className="volume-slider"
        title={`볼륨: ${Math.round(volume * 100)}%`}
      />
    </div>
  );
};
