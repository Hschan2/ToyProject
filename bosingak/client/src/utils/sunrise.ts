const SEOUL_LATITUDE = 37.5729;
const SEOUL_LONGITUDE = 126.9794;
const SEOUL_TIMEZONE = "Asia/Seoul";

export interface SolarDaylight {
  sunrise: Date;
  sunset: Date;
  progress: number;
  sunriseGlow: number;
}

// Speed up the apparent climb near sunrise while keeping noon and sunset aligned.
export function getSolarArcProgress(progress: number): number {
  if (progress < 0.5) return 0.5 * Math.pow(progress * 2, 0.72);
  return 1 - 0.5 * Math.pow((1 - progress) * 2, 0.72);
}

function getSeoulDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SEOUL_TIMEZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
}

export function getSeoulPreviewTimestamp(now: Date, time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  const { year, month, day } = getSeoulDateParts(now) as { year: number; month: number; day: number };
  // Convert the requested Seoul wall-clock time to UTC (Seoul is UTC+9).
  return Date.UTC(year, month - 1, day, hour - 9, minute);
}

// NOAA's sunrise equation, using the conventional -0.833 degree sunrise altitude.
function solarEventUtc(date: Date, isSunrise: boolean): Date {
  const { year, month, day } = getSeoulDateParts(date) as { year: number; month: number; day: number };
  const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000);
  const longitudeHour = SEOUL_LONGITUDE / 15;
  const approximateTime = dayOfYear + ((isSunrise ? 6 : 18) - longitudeHour) / 24;
  const meanAnomaly = 0.9856 * approximateTime - 3.289;
  const trueLongitude = meanAnomaly + 1.916 * Math.sin(meanAnomaly * Math.PI / 180)
    + 0.020 * Math.sin(2 * meanAnomaly * Math.PI / 180) + 282.634;
  const longitude = (trueLongitude + 360) % 360;
  let rightAscension = Math.atan(0.91764 * Math.tan(longitude * Math.PI / 180)) * 180 / Math.PI;
  rightAscension = (rightAscension + 360) % 360;
  rightAscension += Math.floor(longitude / 90) * 90 - Math.floor(rightAscension / 90) * 90;
  rightAscension /= 15;
  const sinDeclination = 0.39782 * Math.sin(longitude * Math.PI / 180);
  const cosDeclination = Math.cos(Math.asin(sinDeclination));
  const cosHourAngle = (Math.cos(90.833 * Math.PI / 180) - sinDeclination * Math.sin(SEOUL_LATITUDE * Math.PI / 180))
    / (cosDeclination * Math.cos(SEOUL_LATITUDE * Math.PI / 180));
  const hourAngle = (isSunrise ? 360 - Math.acos(cosHourAngle) * 180 / Math.PI : Math.acos(cosHourAngle) * 180 / Math.PI) / 15;
  const localMeanTime = hourAngle + rightAscension - 0.06571 * approximateTime - 6.622;
  const utcHour = (localMeanTime - longitudeHour + 24) % 24;
  // Seoul sunrise is usually after 15:00 UTC, which falls on the previous UTC date.
  const utcDateOffset = isSunrise && utcHour > 15 ? -86_400_000 : 0;
  return new Date(Date.UTC(year, month - 1, day) + utcHour * 3_600_000 + utcDateOffset);
}

export function getSeoulDaylight(now: Date): SolarDaylight {
  const sunrise = solarEventUtc(now, true);
  const sunset = solarEventUtc(now, false);
  // Warm dawn colors fade in before sunrise and linger briefly after it.
  const dawnOffset = (now.getTime() - sunrise.getTime()) / (45 * 60_000);
  const sunriseGlow = Math.exp(-0.5 * dawnOffset * dawnOffset);
  return {
    sunrise,
    sunset,
    sunriseGlow,
    progress: Math.max(0, Math.min(1, (now.getTime() - sunrise.getTime()) / (sunset.getTime() - sunrise.getTime()))),
  };
}
