/**
 * Security & Input Sanitization Utilities
 * Prevents XSS, memory corruption, and out-of-bounds positioning.
 */

/**
 * Sanitizes and validates a player's nickname.
 * - Strips all script tags along with their inner code
 * - Strips all other HTML/XML tags completely
 * - Removes unsafe characters to prevent XSS
 * - Enforces length between 1 and 12 characters
 * - Fallbacks to a safe default if invalid or empty
 */
export function sanitizeNickname(input: unknown, defaultPrefix: string = "관람객"): string {
  if (typeof input !== "string") {
    return `${defaultPrefix}_${Math.floor(1000 + Math.random() * 9000)}`;
  }

  // 1. 스크립트 태그와 내부 내용을 모두 제거
  let cleaned = input.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

  // 2. 그 밖의 HTML 태그 제거
  cleaned = cleaned.replace(/<[^>]*>/g, "");

  // 3. 위험한 문장 부호와 기호 제거
  cleaned = cleaned
    .replace(/[<>&"'`/\\]/g, "")
    // 한글, 영문자와 숫자, 공백, 밑줄, 하이픈만 허용
    .replace(/[^\w\s\uAC00-\uD7A3\u3131-\u318E-]/g, "")
    .trim();

  // 4. 최대 12자로 자르기
  cleaned = cleaned.slice(0, 12);

  if (cleaned.length === 0) {
    return `${defaultPrefix}_${Math.floor(1000 + Math.random() * 9000)}`;
  }

  return cleaned;
}

/**
 * Sanitizes and clamps numerical 3D coordinates.
 * Prevents NaN, Infinity, and out-of-world teleportation exploits.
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
