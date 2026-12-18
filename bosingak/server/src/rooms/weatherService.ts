import type { WeatherType } from "../shared/constants.js";

const SEOUL_WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=weather_code&timezone=Asia%2FSeoul";
const WEATHER_FETCH_TIMEOUT_MS = 8000;

/**
 * WMO 기상 코드를 보신각 3D 장면에서 사용하는 날씨 상태로 변환한다.
 */
export function mapWeatherCode(code: number): WeatherType {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "SNOW";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) return "RAIN";
  if (code === 1 || code === 2 || code === 3 || code === 45 || code === 48) return "CLOUDY";
  return "CLEAR";
}

/**
 * Open-Meteo에서 서울(보신각) 현재 날씨를 조회한다.
 */
export async function fetchSeoulWeather(
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch
): Promise<WeatherType> {
  const timeoutSignal = AbortSignal.timeout(WEATHER_FETCH_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const response = await fetchImpl(SEOUL_WEATHER_URL, { signal: requestSignal });
  if (!response.ok) {
    throw new Error(`Open-Meteo returned ${response.status}`);
  }

  const payload = (await response.json()) as { current?: { weather_code?: unknown } } | null;
  const code = payload?.current?.weather_code;
  if (typeof code !== "number" || !Number.isFinite(code)) {
    throw new Error("Missing weather code");
  }

  return mapWeatherCode(code);
}
