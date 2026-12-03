import React, { useMemo } from "react";
import * as THREE from "three";
import { BELFRY_CONFIG } from "../../constants";
import type { WeatherType } from "../../types";

function createFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 화강암 바탕색
  ctx.fillStyle = "#2b2e35";
  ctx.fillRect(0, 0, 512, 512);

  // 석재 타일 경계선
  ctx.strokeStyle = "#1b1d22";
  ctx.lineWidth = 4;
  const tileSize = 64;

  for (let x = 0; x <= 512; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // 돌 질감을 위한 은은한 노이즈 무늬
  for (let i = 0; i < 3000; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const gray = Math.floor(35 + Math.random() * 30);
    ctx.fillStyle = `rgb(${gray}, ${gray + 2}, ${gray + 5})`;
    ctx.fillRect(px, py, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(20, 20);
  return texture;
}

/**
 * 석재 타일 광장 바닥과 주변 바닥 장식을 렌더링한다.
 */
export const Ground: React.FC<{ weather?: WeatherType }> = ({ weather = "CLEAR" }) => {
  // 광장 바닥용 화강암 타일 질감을 절차적으로 생성
  const floorTexture = useMemo(() => createFloorTexture(), []);

  return (
    <group name="PlazaGround">
      {/* 주 바닥면 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial
          map={floorTexture || undefined}
          color={weather === "SNOW" ? "#dce8f1" : weather === "RAIN" ? "#657789" : BELFRY_CONFIG.colors.stoneFloor}
          roughness={weather === "RAIN" ? 0.28 : weather === "SNOW" ? 0.95 : 0.88}
          metalness={0.12}
        />
      </mesh>

      {/* 광장 바깥쪽 돌 테두리 */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <ringGeometry args={[24, 25.5, 64]} />
        <meshStandardMaterial
          color="#3e434d"
          roughness={0.7}
          metalness={0.2}
        />
      </mesh>
    </group>
  );
};
