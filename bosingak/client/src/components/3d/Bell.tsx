import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BELFRY_CONFIG } from "../../constants";

interface BellProps {
  isRinging?: boolean;
}

/**
 * 용뉴, 음통, 상대, 당좌, 하대 장식을 갖춘 보신각 대범종을 표현한다.
 */
export const Bell: React.FC<BellProps> = ({ isRinging = false }) => {
  const bellGroupRef = useRef<THREE.Group>(null);
  const swingAngle = useRef(0);
  const ringProgress = useRef(0);

  // 타격 시 종이 부드럽게 흔들리거나 진동하도록 애니메이션
  useFrame((_, delta) => {
    if (!bellGroupRef.current) return;

    if (isRinging) {
      ringProgress.current = 1.0;
    }

    if (ringProgress.current > 0) {
      ringProgress.current = Math.max(0, ringProgress.current - delta * 0.15);
      swingAngle.current += delta * 6;
      // X축을 중심으로 서서히 감쇠하는 흔들림
      const amp = ringProgress.current * 0.04;
      bellGroupRef.current.rotation.x = Math.sin(swingAngle.current) * amp;
      bellGroupRef.current.rotation.z = Math.cos(swingAngle.current * 0.8) * (amp * 0.4);
    } else {
      bellGroupRef.current.rotation.x = 0;
      bellGroupRef.current.rotation.z = 0;
    }
  });

  const bronzeMat = {
    color: BELFRY_CONFIG.colors.bellBronze,
    roughness: 0.45,
    metalness: 0.8,
  };

  const bronzeGoldMat = {
    color: BELFRY_CONFIG.colors.bellHighlight,
    roughness: 0.4,
    metalness: 0.85,
  };

  return (
    <group position={[0, BELFRY_CONFIG.bellElevation + 1.2, 0]}>
      {/* ============================================================ */}
      {/* 1. 종을 지지하는 위쪽 대들보와 쇠사슬 */}
      {/* ============================================================ */}
      {/* 무거운 가로 대들보 */}
      <mesh position={[0, 1.8, 0]} castShadow>
        <boxGeometry args={[0.7, 0.7, 8.8]} />
        <meshStandardMaterial color="#2d1c15" roughness={0.7} />
      </mesh>

      {/* 매달린 청동 띠와 쇠사슬 */}
      <mesh position={[0, 1.3, -0.4]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.9, 12]} />
        <meshStandardMaterial {...bronzeMat} />
      </mesh>
      <mesh position={[0, 1.3, 0.4]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.9, 12]} />
        <meshStandardMaterial {...bronzeMat} />
      </mesh>

      {/* ============================================================ */}
      {/* 2. 흔들리는 한국 전통 범종 본체 */}
      {/* ============================================================ */}
      <group ref={bellGroupRef} position={[0, 0.8, 0]}>
        {/* 용뉴: 종을 매다는 용 모양 고리 */}
        <mesh position={[0, 0.25, 0]} castShadow>
          <torusGeometry args={[0.35, 0.12, 16, 24]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>

        {/* 음통: 한국 범종 고유의 소리 울림 통로 */}
        <mesh position={[0.22, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.45, 16]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>

        {/* 천판: 종 윗면 */}
        <mesh position={[0, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.82, 0.92, 0.25, 32]} />
          <meshStandardMaterial {...bronzeMat} />
        </mesh>

        {/* 상대: 위쪽 장식 띠 */}
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.93, 0.96, 0.2, 32]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>

        {/* 종신 위쪽 부분 */}
        <mesh position={[0, -0.75, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.96, 1.15, 0.9, 32]} />
          <meshStandardMaterial {...bronzeMat} />
        </mesh>

        {/* 네 방향의 유곽 장식 */}
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle, idx) => (
          <group key={`yugwak-${idx}`} rotation={[0, angle, 0]} position={[0, -0.75, 0]}>
            <mesh position={[0, 0, 1.08]} castShadow>
              <boxGeometry args={[0.42, 0.42, 0.08]} />
              <meshStandardMaterial {...bronzeGoldMat} />
            </mesh>
          </group>
        ))}

        {/* 종신 가운데 부분 */}
        <mesh position={[0, -1.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.15, 1.34, 0.8, 32]} />
          <meshStandardMaterial {...bronzeMat} />
        </mesh>

        {/* 앞뒤 타격 지점인 당좌 */}
        <mesh position={[0, -1.5, 1.28]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.08, 24]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>
        <mesh position={[0, -1.5, -1.28]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.08, 24]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>

        {/* 아래쪽으로 넓어지는 종신 테두리 */}
        <mesh position={[0, -2.15, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.34, 1.48, 0.65, 32]} />
          <meshStandardMaterial {...bronzeMat} />
        </mesh>

        {/* 하대: 아래쪽 연꽃무늬 장식 띠 */}
        <mesh position={[0, -2.55, 0]} castShadow>
          <cylinderGeometry args={[1.49, 1.45, 0.25, 32]} />
          <meshStandardMaterial {...bronzeGoldMat} />
        </mesh>

        {/* 내부 빈 공간 */}
        <mesh position={[0, -1.4, 0]}>
          <cylinderGeometry args={[0.7, 1.25, 2.3, 24, 1, true]} />
          <meshStandardMaterial color="#1a150f" side={THREE.BackSide} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
};
