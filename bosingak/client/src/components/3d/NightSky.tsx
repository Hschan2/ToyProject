import React, { useMemo, useRef } from "react";
import { Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WeatherType } from "../../types";

/**
 * 은은한 분화구와 달의 바다를 절차적으로 그려 달 표면 질감을 만든다.
 */
function createMoonTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 달의 옅은 상아색 바탕
  ctx.fillStyle = "#fff8e7";
  ctx.fillRect(0, 0, 512, 512);

  // 달의 어두운 현무암 평원
  ctx.fillStyle = "#d8cfbc";
  const mariaPlains = [
    { x: 180, y: 160, r: 85 },
    { x: 300, y: 190, r: 70 },
    { x: 230, y: 280, r: 95 },
    { x: 340, y: 320, r: 60 },
  ];
  mariaPlains.forEach(({ x, y, r }) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // 은은한 달 표면 노이즈
  for (let i = 0; i < 4000; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const gray = Math.floor(190 + Math.random() * 55);
    ctx.fillStyle = `rgba(${gray}, ${gray - 5}, ${gray - 15}, 0.15)`;
    ctx.fillRect(px, py, 3, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * 깊은 밤하늘과 달무리, 반짝이는 별을 표현한다.
 */
export const NightSky: React.FC<{ weather?: WeatherType; daylight?: number; solarArc?: number; sunriseGlow?: number; sunIsUp?: boolean }> = ({ weather = "CLEAR", daylight = 0, solarArc = daylight, sunriseGlow = 0, sunIsUp = false }) => {
  const moonTexture = useMemo(() => createMoonTexture(), []);
  const sunStrength = Math.sin(solarArc * Math.PI);
  const skyColor = new THREE.Color("#060913")
    .lerp(new THREE.Color("#668bb7"), Math.min(1, sunStrength * 1.6))
    .lerp(new THREE.Color("#ed8067"), Math.min(0.78, sunriseGlow * (1 - Math.min(1, sunStrength * 1.5))));
  const isDay = sunStrength > 0.58;
  const isCloudy = weather === "CLOUDY" || weather === "RAIN" || weather === "SNOW";
  const moonSetting = Math.min(1, Math.max(0, daylight / 0.12));
  const moonOpacity = 1 - moonSetting;

  // 남동쪽 하늘 높이 위치한 달
  const moonPosition: [number, number, number] = [28, 38, -32];

  return (
    <group name="NightSky">
      {/* 1. 깊은 자정 하늘 배경 */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[95, 32, 32]} />
        <meshBasicMaterial
          color={skyColor}
          side={THREE.BackSide}
        />
      </mesh>

      {/* 2. 깊은 밤하늘에 반짝이는 별 */}
      {!isDay && !isCloudy && <Stars
        radius={85}
        depth={40}
        count={2500}
        factor={4.5}
        saturation={0.3}
        fade
        speed={1.2}
      />}

      {sunIsUp && <group position={[Math.cos(solarArc * Math.PI) * 48, Math.max(0.35, sunStrength * 34), -48]}>
        <mesh>
          <sphereGeometry args={[3.1, 24, 24]} />
          <meshBasicMaterial color="#ffd37a" />
        </mesh>
        <mesh>
          <sphereGeometry args={[5.8, 24, 24]} />
          <meshBasicMaterial color="#ffae54" transparent opacity={0.18} depthWrite={false} />
        </mesh>
      </group>}

      {/* 3. 빛나는 보름달 */}
      {!isDay && moonOpacity > 0 && <group position={[moonPosition[0], 38 - moonSetting * 44, moonPosition[2]]}>
        {/* 달 구체 본체 */}
        <mesh>
          <sphereGeometry args={[4.2, 32, 32]} />
          <meshBasicMaterial
            map={moonTexture || undefined}
            color="#fff8e6"
            transparent
            opacity={moonOpacity}
          />
        </mesh>

        {/* 부드러운 달무리 및 대기광 */}
        <mesh position={[0, 0, 0.2]}>
          <planeGeometry args={[14, 14]} />
          <meshBasicMaterial
            color="#ffecc7"
            transparent
            opacity={0.22 * moonOpacity}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, 0.4]}>
          <planeGeometry args={[22, 22]} />
          <meshBasicMaterial
            color="#ffe0a3"
            transparent
            opacity={0.10 * moonOpacity}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>}
      {isCloudy && <CloudLayer />}
    </group>
  );
};

const CloudLayer: React.FC = () => {
  const clouds = useRef<THREE.Group>(null);
  useFrame(() => { if (clouds.current) clouds.current.position.x = Math.sin(performance.now() * 0.000025) * 2; });
  return <group ref={clouds} position={[0, 25, -24]}>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i - 4) * 10, Math.sin(i * 2) * 2, (i % 3) * -4]}>
      <sphereGeometry args={[5 + (i % 3), 12, 8]} />
      <meshBasicMaterial color="#536174" transparent opacity={0.58} depthWrite={false} />
    </mesh>)}
  </group>;
};
