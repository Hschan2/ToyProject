import type { WeatherType } from "../types";

interface OpenMeteoResponse {
  current?: {
    weather_code?: number;
    temperature_2m?: number;
  };
  timezone?: string;
}

export interface CurrentWeather {
  weather: WeatherType;
  temperatureC: number | null;
  timezone: string;
}

function mapWeatherCode(code: number): WeatherType {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "SNOW";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) return "RAIN";
  if ([1, 2, 3, 45, 48].includes(code)) return "CLOUDY";
  return "CLEAR";
}

export async function fetchCurrentWeather(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<CurrentWeather> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: "weather_code,temperature_2m",
    timezone: "auto",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!response.ok) throw new Error(`날씨 서버 응답 오류 (${response.status})`);

  const payload = await response.json() as OpenMeteoResponse;
  const code = payload.current?.weather_code;
  if (typeof code !== "number" || !Number.isFinite(code)) throw new Error("날씨 정보가 응답에 없습니다.");

  const temperature = payload.current?.temperature_2m;
  return {
    weather: mapWeatherCode(code),
    temperatureC: typeof temperature === "number" && Number.isFinite(temperature) ? temperature : null,
    timezone: typeof payload.timezone === "string" && payload.timezone ? payload.timezone : "Asia/Seoul",
  };
}
