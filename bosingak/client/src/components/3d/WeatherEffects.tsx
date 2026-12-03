import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WeatherType } from "../../types";

/** 강수 입자를 한 번의 렌더링 호출로 그려 성능 부담을 줄인다. */
export const WeatherEffects: React.FC<{ weather: WeatherType }> = ({ weather }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const count = weather === "RAIN" ? 900 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 76;
      positions[i * 3 + 1] = Math.random() * 34 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return result;
  }, [weather]);

  useFrame((_, delta) => {
    if (weather !== "RAIN" && weather !== "SNOW") return;
    const attribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    const positions = attribute.array as Float32Array;
    const speed = weather === "RAIN" ? 24 : 2.8;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i + 1] -= speed * delta;
      if (weather === "SNOW") positions[i] += Math.sin(positions[i + 1] * 0.3 + i) * delta * 0.45;
      if (positions[i + 1] < 0) {
        positions[i + 1] = 32;
        positions[i] = (Math.random() - 0.5) * 76;
        positions[i + 2] = (Math.random() - 0.5) * 76;
      }
    }
    attribute.needsUpdate = true;
  });

  if (weather !== "RAIN" && weather !== "SNOW") return null;
  return <points ref={pointsRef} geometry={geometry}>
    <pointsMaterial color={weather === "RAIN" ? "#a9c9e8" : "#f4f8ff"} size={weather === "RAIN" ? 0.11 : 0.2} transparent opacity={weather === "RAIN" ? 0.48 : 0.82} sizeAttenuation depthWrite={false} />
  </points>;
};
