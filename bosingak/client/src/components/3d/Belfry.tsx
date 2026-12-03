import React, { useMemo } from "react";
import * as THREE from "three";
import { BELFRY_CONFIG } from "../../constants";

/**
 * '普信閣' 현판의 캔버스 질감을 절차적으로 생성한다.
 */
function createSignboardTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 전통 방식의 어두운 옻칠 바탕
  ctx.fillStyle = "#121110";
  ctx.fillRect(0, 0, 512, 160);

  // 화려한 금빛 테두리
  ctx.strokeStyle = "#c89f4b";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.strokeStyle = "#5f4820";
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 120);

  // 한자 현판 글씨: 普 信 閣
  ctx.fillStyle = "#f5c542";
  ctx.shadowColor = "#f5c542";
  ctx.shadowBlur = 8;
  ctx.font = "bold 64px 'Noto Serif KR', 'Batang', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("普  信  閣", 256, 80);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * 2단 석축, 기둥 12개, 난간, 공포, 처마, 추녀, 팔작지붕과 현판을 갖춘 보신각 누각을 렌더링한다.
 */
export const Belfry: React.FC = () => {
  const { colors } = BELFRY_CONFIG;

  const signboardTex = useMemo(() => createSignboardTexture(), []);

  // 기둥 12개 배치 좌표: X축 방향 4개, Z축 방향 3개
  const pillars = useMemo(() => {
    const coords: [number, number, number][] = [];
    const xOffsets = [-7.8, -2.6, 2.6, 7.8];
    const zOffsets = [-4.8, 0, 4.8];

    xOffsets.forEach((x) => {
      zOffsets.forEach((z) => {
        coords.push([x, 2.0, z]);
      });
    });
    return coords;
  }, []);

  return (
    <group name="BosingakPavilion" position={[0, 0, 0]}>
      {/* ============================================================ */}
      {/* 1. 2단 석조 기단과 정면 계단 */}
      {/* ============================================================ */}
      {/* 아래 기단 */}
      <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
        <boxGeometry args={[26, 0.8, 20]} />
        <meshStandardMaterial color={colors.stoneBase} roughness={0.85} metalness={0.15} />
      </mesh>

      {/* 위 기단 */}
      <mesh position={[0, 1.4, 0]} receiveShadow castShadow>
        <boxGeometry args={[22, 1.2, 16]} />
        <meshStandardMaterial color={colors.stoneBase} roughness={0.8} metalness={0.15} />
      </mesh>

      {/* 남쪽(+Z 방향)을 향한 정면 돌계단 */}
      {[0, 1, 2, 3, 4].map((step) => (
        <mesh
          key={`stair-${step}`}
          position={[0, 0.2 + step * 0.25, 10.3 + (4 - step) * 0.45]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[6.5, 0.25, 0.9]} />
          <meshStandardMaterial color="#4d4f56" roughness={0.8} metalness={0.1} />
        </mesh>
      ))}

      {/* 상층 기단 위 목재 마루 */}
      <mesh position={[0, 2.02, 0]} receiveShadow>
        <boxGeometry args={[21.4, 0.08, 15.4]} />
        <meshStandardMaterial color={colors.woodDark} roughness={0.65} metalness={0.05} />
      </mesh>

      {/* ============================================================ */}
      {/* 2. 전통 붉은 옻칠 원목 기둥 12개 */}
      {/* ============================================================ */}
      {pillars.map(([px, py, pz], idx) => (
        <group key={`pillar-group-${idx}`} position={[px, py, pz]}>
          {/* 기둥 초석 (초석) */}
          <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.48, 0.3, 16]} />
            <meshStandardMaterial color="#686b73" roughness={0.9} />
          </mesh>

          {/* 붉은 옻칠을 한 배흘림 기둥 */}
          <mesh position={[0, 2.65, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.3, 4.8, 20]} />
            <meshStandardMaterial color={colors.pillarRed} roughness={0.5} metalness={0.1} />
          </mesh>

          {/* 단청을 올린 기둥머리 주두와 공포 */}
          <mesh position={[0, 5.15, 0]} castShadow>
            <boxGeometry args={[0.85, 0.4, 0.85]} />
            <meshStandardMaterial color={colors.dancheongTeal} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* ============================================================ */}
      {/* 3. 창방, 평방, 도리와 공포 */}
      {/* ============================================================ */}
      {/* 앞뒤를 잇는 주보(X축) */}
      {[-4.8, 0, 4.8].map((zPos, idx) => (
        <mesh key={`beam-x-${idx}`} position={[0, 7.15, zPos]} castShadow>
          <boxGeometry args={[16.8, 0.45, 0.45]} />
          <meshStandardMaterial color={colors.dancheongTeal} roughness={0.6} />
        </mesh>
      ))}

      {/* 양옆을 잇는 주보(Z축) */}
      {[-7.8, -2.6, 2.6, 7.8].map((xPos, idx) => (
        <mesh key={`beam-z-${idx}`} position={[xPos, 7.15, 0]} castShadow>
          <boxGeometry args={[0.45, 0.45, 10.5]} />
          <meshStandardMaterial color={colors.dancheongTeal} roughness={0.6} />
        </mesh>
      ))}

      {/* 전통 단청의 꽃무늬·기하무늬 띠 */}
      <mesh position={[0, 7.45, 0]}>
        <boxGeometry args={[17.2, 0.25, 10.9]} />
        <meshStandardMaterial color={colors.dancheongGold} roughness={0.5} metalness={0.2} />
      </mesh>

      {/* ============================================================ */}
      {/* 4. 계자난간 */}
      {/* ============================================================ */}
      {/* 남쪽 정면 좌우 난간. 가운데 입구는 비워 둔다. */}
      <mesh position={[-6.8, 2.6, 7.3]} castShadow>
        <boxGeometry args={[6.2, 0.9, 0.12]} />
        <meshStandardMaterial color={colors.pillarRed} roughness={0.7} />
      </mesh>
      <mesh position={[6.8, 2.6, 7.3]} castShadow>
        <boxGeometry args={[6.2, 0.9, 0.12]} />
        <meshStandardMaterial color={colors.pillarRed} roughness={0.7} />
      </mesh>

      {/* 북쪽 뒤편 전체 난간 */}
      <mesh position={[0, 2.6, -7.3]} castShadow>
        <boxGeometry args={[20.2, 0.9, 0.12]} />
        <meshStandardMaterial color={colors.pillarRed} roughness={0.7} />
      </mesh>

      {/* 서쪽과 동쪽 난간 */}
      <mesh position={[-10.1, 2.6, 0]} castShadow>
        <boxGeometry args={[0.12, 0.9, 14.6]} />
        <meshStandardMaterial color={colors.pillarRed} roughness={0.7} />
      </mesh>
      <mesh position={[10.1, 2.6, 0]} castShadow>
        <boxGeometry args={[0.12, 0.9, 14.6]} />
        <meshStandardMaterial color={colors.pillarRed} roughness={0.7} />
      </mesh>

      {/* ============================================================ */}
      {/* 5. 한국 전통 팔작지붕과 처마 곡선 */}
      {/* ============================================================ */}
      {/* 아래쪽 처마 층 */}
      <mesh position={[0, 7.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[20.8, 0.45, 14.4]} />
        <meshStandardMaterial color={colors.roofTiles} roughness={0.8} />
      </mesh>

      {/* 지붕 경사 1단 */}
      <mesh position={[0, 8.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[18.4, 0.8, 12.2]} />
        <meshStandardMaterial color={colors.roofTiles} roughness={0.75} />
      </mesh>

      {/* 지붕 경사 2단 */}
      <mesh position={[0, 9.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[15.6, 0.9, 9.8]} />
        <meshStandardMaterial color={colors.roofTiles} roughness={0.75} />
      </mesh>

      {/* 동쪽과 서쪽의 합각 벽 */}
      <mesh position={[-6.8, 9.2, 0]} castShadow>
        <boxGeometry args={[0.2, 0.9, 8.2]} />
        <meshStandardMaterial color="#8b2522" roughness={0.6} />
      </mesh>
      <mesh position={[6.8, 9.2, 0]} castShadow>
        <boxGeometry args={[0.2, 0.9, 8.2]} />
        <meshStandardMaterial color="#8b2522" roughness={0.6} />
      </mesh>

      {/* 용마루: 지붕 맨 위 능선 */}
      <mesh position={[0, 9.75, 0]} castShadow>
        <boxGeometry args={[13.2, 0.35, 0.6]} />
        <meshStandardMaterial color="#191b1f" roughness={0.8} />
      </mesh>

      {/* 취두와 용두: 용마루 양 끝 장식 */}
      <mesh position={[-6.6, 10.0, 0]} castShadow>
        <boxGeometry args={[0.5, 0.7, 0.7]} />
        <meshStandardMaterial color="#2d3036" roughness={0.7} />
      </mesh>
      <mesh position={[6.6, 10.0, 0]} castShadow>
        <boxGeometry args={[0.5, 0.7, 0.7]} />
        <meshStandardMaterial color="#2d3036" roughness={0.7} />
      </mesh>

      {/* ============================================================ */}
      {/* 6. '普信閣' 보신각 현판 */}
      {/* ============================================================ */}
      {signboardTex && (
        <group position={[0, 6.75, 5.15]} rotation={[-0.1, 0, 0]}>
          {/* 현판 받침 틀 */}
          <mesh castShadow>
            <boxGeometry args={[4.2, 1.4, 0.15]} />
            <meshStandardMaterial color="#1a140f" roughness={0.8} />
          </mesh>
          {/* 금빛 글씨 질감을 입힌 앞면 */}
          <mesh position={[0, 0, 0.08]}>
            <planeGeometry args={[4.0, 1.25]} />
            <meshStandardMaterial
              map={signboardTex}
              roughness={0.4}
              metalness={0.2}
              emissive="#382810"
              emissiveIntensity={0.25}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};
