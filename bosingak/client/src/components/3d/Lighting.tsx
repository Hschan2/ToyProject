import React from "react";
import * as THREE from "three";
import type { WeatherType } from "../../types";

/**
 * 보신각의 밤 분위기를 위한 조명과 그림자를 설정한다.
 * 차가운 달빛과 전통 누각의 따뜻한 등불빛을 함께 표현한다.
 */
export const Lighting: React.FC<{ weather?: WeatherType; daylight?: number; solarArc?: number; sunriseGlow?: number }> = ({ weather = "CLEAR", daylight = 0, solarArc = daylight, sunriseGlow = 0 }) => {
  const sunStrength = Math.sin(solarArc * Math.PI);
  const dayBlend = Math.min(1, sunStrength * 1.5);
  const cloudFactor = weather === "CLOUDY" || weather === "RAIN" || weather === "SNOW" ? 0.82 : 1;
  return (
    <group name="SceneLighting">
      {/* 1. 차가운 달빛을 기본으로 한 주변광 */}
      <ambientLight color={new THREE.Color("#9bb8e0").lerp(new THREE.Color("#fff1d6"), dayBlend).lerp(new THREE.Color("#ff9b75"), sunriseGlow * (1 - dayBlend))} intensity={(2.6 - dayBlend * 0.8 + sunriseGlow * 0.25) * cloudFactor} />

      {/* 2. 달 위치에서 비추며 그림자를 만드는 방향광 */}
      <directionalLight
        position={[28, 38, -32]}
        color={new THREE.Color("#a9c2e6").lerp(new THREE.Color("#ffe2ad"), dayBlend).lerp(new THREE.Color("#ff805c"), sunriseGlow * (1 - dayBlend))}
        intensity={(0.65 + sunStrength * 2.2) * cloudFactor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={120}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0003}
      />

      {/* 3. 종과 누각 서까래를 비추는 따뜻한 실내 조명 */}
      <pointLight
        position={[0, 5.8, 0]}
        color="#ffaa44"
        intensity={4.2}
        distance={16}
        decay={2}
        castShadow
      />

      {/* 4. 종 위에서 부드럽게 비추는 조명 */}
      <spotLight
        position={[0, 8.2, 0]}
        target-position={[0, 3.5, 0]}
        color="#ffd38c"
        intensity={3.5}
        angle={Math.PI / 4}
        penumbra={0.6}
        distance={12}
        decay={2}
      />

      {/* 5. 정면 누각 현판을 돋보이게 하는 강조 조명 */}
      <pointLight
        position={[0, 6.2, 5.8]}
        color="#ffc766"
        intensity={2.0}
        distance={9}
        decay={2}
      />
    </group>
  );
};
