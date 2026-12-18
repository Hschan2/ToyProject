import { DEFAULT_NICKNAME_PREFIX, MAX_NICKNAME_LENGTH } from "./constants.js";

/**
 * 보안 및 입력값 정리 유틸리티
 * XSS, 메모리 손상, 월드 범위를 벗어난 위치 입력을 방지한다.
 */

function createFallbackNickname(defaultPrefix: string): string {
  return `${defaultPrefix}_${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * 플레이어 닉네임을 정리하고 유효성을 검사한다.
 * - script 태그와 내부 코드를 제거한다.
 * - 그 밖의 HTML/XML 태그도 모두 제거한다.
 * - XSS 방지를 위해 위험한 문자를 제거한다.
 * - 글자 수를 1~12자로 제한한다.
 * - 비어 있거나 유효하지 않으면 안전한 기본값을 사용한다.
 */
export function sanitizeNickname(
  input: unknown,
  defaultPrefix: string = DEFAULT_NICKNAME_PREFIX
): string {
  if (typeof input !== "string") {
    return createFallbackNickname(defaultPrefix);
  }

  // 1. 스크립트 태그와 내부 내용을 모두 제거
  let cleaned = input.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

  // 2. 그 밖의 HTML 태그 제거
  cleaned = cleaned.replace(/<[^>]*>/g, "");

  // 3. 위험한 문장 부호, 제어 문자, 공백 연속 문자열 정리
  cleaned = cleaned
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>&"'`/\\]/g, "")
    // 한글, 영문자와 숫자, 공백, 밑줄, 하이픈만 허용
    .replace(/[^\w\s\uAC00-\uD7A3\u3131-\u318E-]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // 4. 최대 12자로 자르기
  cleaned = cleaned.slice(0, MAX_NICKNAME_LENGTH).trim();

  if (cleaned.length === 0) {
    return createFallbackNickname(defaultPrefix);
  }

  return cleaned;
}

/**
 * 3D 좌표 값을 정리하고 허용 범위 안으로 제한한다.
 * NaN, Infinity, 월드 바깥으로 순간 이동하는 입력을 차단한다.
 */
export function clampCoordinate(
  value: unknown,
  min: number,
  max: number,
  fallback: number = 0
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
}
