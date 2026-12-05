import React, { useState } from "react";
import { useAudioStore } from "../../store/useAudioStore";

export const AudioControl: React.FC = () => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { volume, isMuted, isWindActive, isWeatherAudioEnabled, setVolume, toggleMute, toggleWind, toggleWeatherAudio } = useAudioStore();
  return (
    <div className="audio-control-panel">
      <button className="settings-toggle-btn" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen}>설정</button>
      {settingsOpen && <section className="audio-settings-panel" aria-label="사운드 설정">
        <strong>환경 설정</strong>
        <label>전체 음량 <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={(event) => setVolume(Number(event.target.value))} /></label>
        <label><input type="checkbox" checked={!isMuted} onChange={toggleMute} /> 소리 켜기</label>
        <label><input type="checkbox" checked={isWindActive} onChange={toggleWind} /> 바람 소리</label>
        <label><input type="checkbox" checked={isWeatherAudioEnabled} onChange={toggleWeatherAudio} /> 날씨 환경음</label>
      </section>}
      <button className={`wind-toggle-btn ${isWindActive ? "active" : ""}`} onClick={toggleWind}>{isWindActive ? "바람 끄기" : "바람 켜기"}</button>
      <button className={`mute-btn ${isMuted ? "muted" : ""}`} onClick={toggleMute} aria-label={isMuted ? "소리 켜기" : "소리 끄기"}>{isMuted ? "🔇" : "🔊"}</button>
      <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={(event) => setVolume(Number(event.target.value))} className="volume-slider" aria-label="전체 음량" />
    </div>
  );
};
