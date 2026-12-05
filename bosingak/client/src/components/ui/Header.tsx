import React, { useState, useEffect } from "react";
import { useNetworkStore } from "../../store/useNetworkStore";
import { useUIStore } from "../../store/useUIStore";
import { fetchCurrentWeather } from "../../utils/weather";

export const Header: React.FC = () => {
  const { isConnected, isConnecting, players, nickname, weather, weatherUpdatedAt, weatherLocation, weatherTimezone, weatherTemperatureC, weatherSource } = useNetworkStore();
  const setShowNicknameModal = useUIStore((state) => state.setShowNicknameModal);

  const [timeString, setTimeString] = useState<string>("");
  const [locationFeedback, setLocationFeedback] = useState("");
  const [isFindingLocation, setIsFindingLocation] = useState(false);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTimeString(
        new Intl.DateTimeFormat("ko-KR", { timeZone: weatherTimezone,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(now)
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [weatherTimezone]);

  const handleLocationWeather = () => {
    if (weatherSource === "DEVICE") {
      useNetworkStore.getState().useBosingakWeather();
      setLocationFeedback("보신각(서울) 날씨를 표시합니다.");
      return;
    }
    if (!navigator.geolocation) {
      setLocationFeedback("이 브라우저는 위치 정보를 지원하지 않습니다. 보신각 날씨를 표시합니다.");
      return;
    }

    setIsFindingLocation(true);
    setLocationFeedback("브라우저 위치 권한을 기다리는 중입니다.");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const current = await fetchCurrentWeather(coords.latitude, coords.longitude, AbortSignal.timeout(8000));
        useNetworkStore.getState().setDeviceWeather(current.weather, Date.now(), current.timezone, current.temperatureC);
        setLocationFeedback("내 위치의 현재 날씨와 시간대를 적용했습니다.");
      } catch (error) {
        setLocationFeedback(error instanceof Error ? `${error.message} 보신각 날씨를 계속 표시합니다.` : "날씨를 가져오지 못했습니다. 보신각 날씨를 표시합니다.");
      } finally {
        setIsFindingLocation(false);
      }
    }, (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? "위치 권한이 거부되었습니다. 브라우저 설정에서 허용하면 내 위치 날씨를 사용할 수 있습니다."
        : "현재 위치를 확인하지 못했습니다. 보신각 날씨를 계속 표시합니다.";
      setLocationFeedback(message);
      setIsFindingLocation(false);
    }, { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 10000 });
  };

  const totalPlayers = Math.max(1, players.size);
  const weatherLabel = {
    CLEAR: "맑음",
    CLOUDY: "흐림",
    RAIN: "비",
    SNOW: "눈",
  }[weather];

  return (
    <header className="bosingak-header">
      <div className="header-brand">
        <h1 className="brand-title">보신각 普信閣</h1>
        <span className="brand-subtitle">BOSINGAK · 온라인 소셜 힐링</span>
      </div>

      <div className="header-status-group">
        {/* 실시간 시계 */}
        <div className="time-badge">
          <span className="time-icon">🌙</span>
          <span className="time-text">{weatherLocation} {timeString}</span>
        </div>

        <div className="time-badge" title={weatherUpdatedAt ? `${weatherLocation} 실시간 날씨 · 갱신 ${new Date(weatherUpdatedAt).toLocaleTimeString("ko-KR", { timeZone: weatherTimezone })}` : `${weatherLocation} 날씨 정보를 기다리는 중`}>
          <span aria-hidden="true">{weather === "RAIN" ? "🌧️" : weather === "SNOW" ? "❄️" : weather === "CLOUDY" ? "☁️" : "☀️"}</span>
          <span className="time-text">{weatherLocation} {weatherLabel}{weatherTemperatureC === null ? "" : ` ${Math.round(weatherTemperatureC)}°`}</span>
        </div>

        <button
          className="location-weather-button"
          onClick={handleLocationWeather}
          disabled={isFindingLocation}
          title={locationFeedback || "허용하면 위치 좌표를 Open-Meteo에 보내 현재 날씨와 시간대를 조회합니다."}
          aria-label={weatherSource === "DEVICE" ? "보신각 날씨로 돌아가기" : "내 위치 날씨 사용, 브라우저 위치 권한 요청"}
        >
          {isFindingLocation ? "위치 확인 중…" : weatherSource === "DEVICE" ? "보신각 날씨" : "내 위치 날씨"}
        </button>
        {locationFeedback && <span className="location-weather-feedback" role="status">{locationFeedback}</span>}

        {/* 서버 연결 상태 */}
        <div
          className={`server-badge ${isConnected ? "online" : isConnecting ? "connecting" : "offline"}`}
          onClick={() => setShowNicknameModal(true)}
          title="클릭하여 서버 연결 설정"
        >
          <span className="status-dot" />
          <span className="status-text">
            {isConnected
              ? `${nickname || "관람객"} (동시 접속 ${totalPlayers}명)`
              : isConnecting
              ? "서버 연결 중..."
              : "오프라인 뷰어 (클릭하여 서버 접속)"}
          </span>
        </div>

      </div>
    </header>
  );
};
