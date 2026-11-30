import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface CandleProps {
  /** 촛불 밑면의 월드 좌표 */
  position?: [number, number, number];
  /** Whether the bell is currently ringing (triggers flicker) */
  isRinging?: boolean;
  /** 크기 배율(기본값 1.0) */
  scale?: number;
}

/**
 * DAY 14: Single 3D Candle with procedural flame animation.
 * Features a wax pillar, animated flame mesh, and a dynamic point light.
 * When isRinging is true the flame flickers vigorously.
 */
export const Candle: React.FC<CandleProps> = ({
  position = [0, 0, 0],
  isRinging = false,
  scale = 1,
}) => {
  const flameRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const timeRef = useRef(Math.random() * 100); // Random phase offset per candle

  // 촛불마다 다른 흔들림을 만들기 위한 시드
  const noiseSeed = useMemo(() => Math.random() * 1000, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    timeRef.current += dt;
    const t = timeRef.current;

    if (!flameRef.current || !lightRef.current) return;

    // 자연스러운 흔들림을 위한 단순화된 노이즈
    const baseFlicker = Math.sin(t * 8.3 + noiseSeed) * 0.5 +
      Math.sin(t * 13.7 + noiseSeed * 0.5) * 0.3 +
      Math.sin(t * 21.1 + noiseSeed * 0.3) * 0.2;

    // 종이 울릴 때 불꽃 흔들림 추가
    const ringFlicker = isRinging
      ? (Math.sin(t * 40) * 0.8 + Math.sin(t * 55) * 0.5)
      : 0;

    const flicker = (baseFlicker + ringFlicker) * 0.5;

    // 불꽃 크기 변화
    const flameScaleX = 1.0 + flicker * 0.18;
    const flameScaleY = 1.0 + Math.abs(flicker) * 0.12;
    flameRef.current.scale.set(flameScaleX, flameScaleY, flameScaleX);

    // 바람에 따른 불꽃의 약한 기울어짐
    flameRef.current.rotation.z = flicker * 0.08 + (isRinging ? Math.sin(t * 30) * 0.12 : 0);
    flameRef.current.rotation.x = flicker * 0.04;

    // 조명 세기 변화
    const baseIntensity = 1.2;
    const flickerIntensity = baseIntensity + flicker * 0.4 + (isRinging ? Math.abs(ringFlicker) * 0.3 : 0);
    lightRef.current.intensity = Math.max(0.4, flickerIntensity);
  });

  const s = scale;

  return (
    <group position={position} scale={[s, s, s]}>
      {/* 밀랍 몸체 */}
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.16, 10]} />
        <meshStandardMaterial color="#f9f3e3" roughness={0.8} />
      </mesh>

      {/* 밀랍이 흘러내린 부분 */}
      <mesh position={[0.03, 0.09, 0.02]}>
        <sphereGeometry args={[0.018, 6, 6]} />
        <meshStandardMaterial color="#f0e8d6" roughness={0.9} />
      </mesh>

      {/* 심지 */}
      <mesh position={[0, 0.165, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.012, 5]} />
        <meshStandardMaterial color="#2c1a0e" roughness={1} />
      </mesh>

      {/* 회전체 지오메트리로 만든 물방울 모양 불꽃 메시 */}
      <mesh ref={flameRef} position={[0, 0.205, 0]}>
        <coneGeometry args={[0.025, 0.07, 8]} />
        <meshStandardMaterial
          color="#ff9933"
          emissive="#ff6600"
          emissiveIntensity={2.5}
          transparent
          opacity={0.92}
          depthWrite={false}
        />
      </mesh>

      {/* 불꽃 안쪽의 밝은 중심 */}
      <mesh position={[0, 0.195, 0]}>
        <coneGeometry args={[0.012, 0.038, 6]} />
        <meshStandardMaterial
          color="#ffe4a0"
          emissive="#ffdd55"
          emissiveIntensity={4.0}
          transparent
          opacity={0.85}
          depthWrite={false}
        />
      </mesh>

      {/* 촛불의 동적 조명 */}
      <pointLight
        ref={lightRef}
        position={[0, 0.25, 0]}
        color="#ff8822"
        intensity={1.2}
        distance={3.5}
        decay={2}
        castShadow={false}
      />
    </group>
  );
};
