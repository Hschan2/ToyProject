import { ARENA_WIDTH, ARENA_HEIGHT, PLAYER_HALF, PLAYER_SPEED } from "./constants.js";

/**
 * 서버 Schema 인스턴스와 클라이언트 보정기의 예측 복사본에서 같은 계산을 수행하도록
 * 구조적 타입을 사용한다. 시뮬레이션에는 스키마 런타임이 개입하지 않는다.
 */
export interface EntityState { x: number; y: number; vx: number; vy: number; }
export interface MoveInputLike { moveX: number; moveY: number; }

const clamp = (value: number, min: number, max: number) =>
  (value < min ? min : value > max ? max : value);

/**
 * 서버는 입력을 받을 때마다, 클라이언트 보정기는 예측 후 롤백을 재생할 때마다
 * 동일하게 실행하는 단일 이동 단계다.
 *
 * (state, input, dt)만 사용하는 순수 함수다. 시계나 난수를 쓰지 않고 인자 밖의 값을 읽지 않는다.
 * 이 규칙이 깨지면 클라이언트 예측이 서버 상태와 계속 어긋난다.
 */
export function stepEntity(entity: EntityState, input: MoveInputLike, dt: number): void {
  let dirX = input.moveX;
  let dirY = input.moveY;

  // 대각선 이동 속도가 직선 이동보다 빨라지지 않도록 정규화
  if (dirX !== 0 && dirY !== 0) {
    dirX *= Math.SQRT1_2;
    dirY *= Math.SQRT1_2;
  }

  let vx = dirX * PLAYER_SPEED;
  let vy = dirY * PLAYER_SPEED;

  const x = entity.x + vx * dt;
  const y = entity.y + vy * dt;

  const clampedX = clamp(x, PLAYER_HALF, ARENA_WIDTH - PLAYER_HALF);
  const clampedY = clamp(y, PLAYER_HALF, ARENA_HEIGHT - PLAYER_HALF);

  // 벽에 부딪히면 벽 방향 속도도 제거해 보정 로직이
  // 서버와 동일한 정지 동작을 재현하도록 함
  if (clampedX !== x) { vx = 0; }
  if (clampedY !== y) { vy = 0; }

  entity.x = clampedX;
  entity.y = clampedY;
  entity.vx = vx;
  entity.vy = vy;
}
