/**
 * 클라이언트 보안과 입력값 정리
 */

export function sanitizeInput(input: string): string {
  if (typeof input !== "string") return "";

  // 1. script 태그와 내부 내용을 제거한다.
  let cleaned = input.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

  // 2. 그 밖의 HTML/XML 태그를 모두 제거한다.
  cleaned = cleaned.replace(/<[^>]*>/g, "");

  // 3. 위험한 문장 부호와 제어 문자를 제거한다.
  cleaned = cleaned.replace(/[<>&"'`/\\]/g, "").trim();

  // 4. 최대 12자로 자르기
  return cleaned.slice(0, 12);
}

export function validateNickname(name: string): { valid: boolean; message?: string } {
  const sanitized = sanitizeInput(name);
  if (!sanitized || sanitized.length === 0) {
    return { valid: false, message: "닉네임을 1자 이상 입력해주세요." };
  }
  if (sanitized.length > 12) {
    return { valid: false, message: "닉네임은 최대 12자까지 가능합니다." };
  }
  return { valid: true };
}
