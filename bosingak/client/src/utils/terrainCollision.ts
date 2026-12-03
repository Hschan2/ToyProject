import { PLAYER_CONFIG } from "../constants/index.ts";

export interface Position2D {
  x: number;
  z: number;
}

export interface PillarCoords {
  x: number;
  z: number;
  radius: number;
}

/**
 * 누각 기둥 12개의 배치
 */
const BELFRY_PILLARS: PillarCoords[] = [];
[-7.8, -2.6, 2.6, 7.8].forEach((x) => {
  [-4.8, 0, 4.8].forEach((z) => {
    BELFRY_PILLARS.push({ x, z, radius: 0.35 });
  });
});

/**
 * 광장의 장애물인 석등과 소나무
 */
const PLAZA_OBSTACLES: PillarCoords[] = [
  // 석등 4개
  { x: -12, z: 12, radius: 0.75 },
  { x: 12, z: 12, radius: 0.75 },
  { x: -12, z: -12, radius: 0.75 },
  { x: 12, z: -12, radius: 0.75 },
  // 소나무 4그루
  { x: -17, z: 6, radius: 0.7 },
  { x: 17, z: 8, radius: 0.7 },
  { x: -16, z: -8, radius: 0.7 },
  { x: 16, z: -10, radius: 0.7 },
];

/**
 * (X, Z) 위치의 지면 높이(Y)를 계산한다.
 * 광장 바닥, 정면 계단 경사로, 누각 윗마루의 높이를 계산한다.
 */
export function getTerrainHeight(x: number, z: number, currentY: number = 0): number {
  // 1. 정면 계단 통로: X 범위는 [-3.25, 3.25]
  if (Math.abs(x) <= 3.25) {
    // 계단은 z=12.3, y=0에서 시작해 z=9.8, y=2.02의 윗마루까지 이어진다.
    if (z >= 9.8 && z <= 12.3) {
      const progress = (12.3 - z) / (12.3 - 9.8);
      return Math.min(2.02, Math.max(0, progress * 2.02));
    }
  }

  // 2. 누각 윗마루: X는 [-10.7, 10.7], Z는 [-7.7, 7.7] 범위다. 정면 입구는 z=9.8까지 포함한다.
  const isInsideUpperDeck = Math.abs(x) <= 10.7 && z >= -7.7 && z <= 9.8;
  if (isInsideUpperDeck) {
    // 플레이어가 계단을 올라왔거나 마루 위에 있는 경우
    if (currentY >= 1.0 || (Math.abs(x) <= 3.25 && z <= 10.5)) {
      return 2.02;
    }
  }

  // 3. 아래쪽 석축 가장자리(높이 0.8)
  const isInsideLowerPlatform = Math.abs(x) <= 13.0 && Math.abs(z) <= 10.0;
  if (isInsideLowerPlatform && currentY >= 0.5) {
    return 0.8;
  }

  // 4. 기본 광장 바닥
  return 0.0;
}

/**
 * (x, z)에 있는 플레이어와 장애물·경계의 충돌을 처리한다.
 * 기둥, 종, 석등, 월드 경계를 통과하지 못하게 한다.
 */
export function resolveCollisions(
  x: number,
  z: number,
  currentY: number = 0,
  playerRadius: number = PLAYER_CONFIG.colliderRadius
): Position2D {
  let resolvedX = x;
  let resolvedZ = z;

  // 1. 광장 월드 바깥 경계로 제한
  const maxBound = 35.0;
  resolvedX = Math.max(-maxBound, Math.min(maxBound, resolvedX));
  resolvedZ = Math.max(-maxBound, Math.min(maxBound, resolvedZ));

  // 2. 누각 수직 벽 충돌
  // 플레이어가 지면 높이(currentY < 1.0)에 있으면 남쪽 계단 입구(|x| <= 3.25)를 통하지 않고는 윗마루에 들어갈 수 없다.
  if (currentY < 1.0) {
    const insideUpperDeckX = Math.abs(resolvedX) <= 10.7 + playerRadius;
    const insideUpperDeckZ = resolvedZ >= -7.7 - playerRadius && resolvedZ <= 8.8;

    if (insideUpperDeckX && insideUpperDeckZ) {
      // 계단 통로 바깥에 있으면 플레이어를 바깥으로 밀어낸다.
      if (Math.abs(resolvedX) > 3.25) {
        // 가장 가까운 축을 따라 밀어낸다.
        const distWest = Math.abs(resolvedX - (-10.7));
        const distEast = Math.abs(resolvedX - 10.7);
        const distNorth = Math.abs(resolvedZ - (-7.7));
        const distSouth = Math.abs(resolvedZ - 8.8);

        const minDist = Math.min(distWest, distEast, distNorth, distSouth);
        if (minDist === distWest) resolvedX = -10.7 - playerRadius;
        else if (minDist === distEast) resolvedX = 10.7 + playerRadius;
        else if (minDist === distNorth) resolvedZ = -7.7 - playerRadius;
        else resolvedZ = 8.8 + playerRadius;
      }
    }
  }

  // 3. 윗마루(currentY >= 1.2)에서는 난간 안쪽으로 제한
  if (currentY >= 1.2) {
    // 서쪽·동쪽 난간 경계
    resolvedX = Math.max(-10.1 + playerRadius, Math.min(10.1 - playerRadius, resolvedX));
    // 북쪽 난간 경계
    resolvedZ = Math.max(-7.3 + playerRadius, resolvedZ);
    // 남쪽 난간 경계. |x| <= 3.25인 계단 통로는 제외한다.
    if (Math.abs(resolvedX) > 3.25) {
      resolvedZ = Math.min(7.3 - playerRadius, resolvedZ);
    }
  }

  // 4. 중앙 대종 충돌(누각 중앙의 종과 당목 영역)
  const bellRadius = 1.8 + playerRadius;
  const distToBellSq = resolvedX * resolvedX + resolvedZ * resolvedZ;
  if (distToBellSq < bellRadius * bellRadius && distToBellSq > 0.0001) {
    const dist = Math.sqrt(distToBellSq);
    const overlap = bellRadius - dist;
    resolvedX += (resolvedX / dist) * overlap;
    resolvedZ += (resolvedZ / dist) * overlap;
  }

  // 5. 누각 기둥 12개 충돌(윗마루 위나 기단 근처에서 적용)
  if (currentY >= 0.6) {
    for (const pillar of BELFRY_PILLARS) {
      const minDistance = pillar.radius + playerRadius;
      const dx = resolvedX - pillar.x;
      const dz = resolvedZ - pillar.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDistance * minDistance && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = minDistance - dist;
        resolvedX += (dx / dist) * push;
        resolvedZ += (dz / dist) * push;
      }
    }
  }

  // 6. 광장 장애물(석등과 소나무)
  for (const obs of PLAZA_OBSTACLES) {
    const minDistance = obs.radius + playerRadius;
    const dx = resolvedX - obs.x;
    const dz = resolvedZ - obs.z;
    const distSq = dx * dx + dz * dz;

    if (distSq < minDistance * minDistance && distSq > 0.00001) {
      const dist = Math.sqrt(distSq);
      const push = minDistance - dist;
      resolvedX += (dx / dist) * push;
      resolvedZ += (dz / dist) * push;
    }
  }

  return { x: resolvedX, z: resolvedZ };
}
