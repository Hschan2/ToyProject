import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROPE_CONFIGS } from "../../constants";
import { useBellStore } from "../../store/useBellStore";

interface BellStrikerAndRopesProps {
  isRinging?: boolean;
}

/**
 * 매달린 당목과 타종용 밧줄 5개를 표시한다.
 * 1인 또는 2~5인 협동을 위한 상호작용 바닥 표시도 함께 렌더링한다.
 * 반동에 따른 흔들림과 여러 플레이어의 줄 점유 상태를 반영한다.
 */
export const BellStrikerAndRopes: React.FC<BellStrikerAndRopesProps> = ({ isRinging = false }) => {
  const strikerGroupRef = useRef<THREE.Group>(null);
  const swingPhase = useRef(0);
  const visualMagnitude = useRef(0);

  const occupiedRopes = useBellStore((state) => state.occupiedRopes);
  const currentRopeIndex = useBellStore((state) => state.currentRopeIndex);
  const isHoldingRope = useBellStore((state) => state.isHoldingRope);
  const storeSwingMag = useBellStore((state) => state.swingMagnitude);
  const isBellRingingStore = useBellStore((state) => state.isBellRinging);

  useFrame((_, delta) => {
    if (!strikerGroupRef.current) return;

    const effectivelyRinging = isRinging || isBellRingingStore;

    if (effectivelyRinging) {
      visualMagnitude.current = 1.0;
    } else if (isHoldingRope && storeSwingMag > 0) {
      // 현재 반동 세기에 맞춰 부드럽게 전환
      visualMagnitude.current = THREE.MathUtils.lerp(
        visualMagnitude.current,
        storeSwingMag,
        delta * 3
      );
    } else {
      visualMagnitude.current = THREE.MathUtils.lerp(
        visualMagnitude.current,
        0,
        delta * 2
      );
    }

    if (visualMagnitude.current > 0.01) {
      swingPhase.current += delta * 6;
      // Z축을 중심으로 당목이 종 쪽으로 앞뒤로 흔들리게 함
      const offsetZ = Math.sin(swingPhase.current) * (visualMagnitude.current * 0.42);
      strikerGroupRef.current.position.z = 2.4 - offsetZ;
      strikerGroupRef.current.rotation.x = -offsetZ * 0.22;
    } else {
      strikerGroupRef.current.position.z = 2.4;
      strikerGroupRef.current.rotation.x = 0;
    }
  });

  return (
    <group position={[0, 3.2, 0]}>
      {/* ============================================================ */}
      {/* 1. 매달린 나무 당목 */}
      {/* ============================================================ */}
      <group ref={strikerGroupRef} position={[0, 0, 2.4]}>
        {/* 앞뒤 지지용 매다는 사슬 */}
        <mesh position={[0, 1.8, -0.7]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 3.6, 8]} />
          <meshStandardMaterial color="#4a4d52" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.8, 0.7]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 3.6, 8]} />
          <meshStandardMaterial color="#4a4d52" metalness={0.8} roughness={0.3} />
        </mesh>

        {/* 무거운 소나무 원목으로 만든 원통형 당목 */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.26, 2.8, 24]} />
          <meshStandardMaterial color="#5c3822" roughness={0.8} />
        </mesh>

        {/* 앞쪽 타격부를 보강하는 금속 덮개 */}
        <mesh position={[0, 0, -1.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.15, 24]} />
          <meshStandardMaterial color="#7a623a" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* 뒤쪽 줄 연결 고리 */}
        <mesh position={[0, 0, 1.35]}>
          <torusGeometry args={[0.16, 0.04, 12, 16]} />
          <meshStandardMaterial color="#4a4d52" metalness={0.8} />
        </mesh>
      </group>

      {/* ============================================================ */}
      {/* 2. 전통 타종용 밧줄 5개와 손잡이 */}
      {/* ============================================================ */}
      {ROPE_CONFIGS.map((rope) => {
        const isMyRope = isHoldingRope && currentRopeIndex === rope.id;
        const occupant = occupiedRopes[rope.id];
        const isOccupiedByOther = occupant !== null && !isMyRope;

        // 당목 끝 [0, 0, 3.75]에서 각 손잡이 위치 [x, -1.1, z]까지 줄을 그림
        const start = new THREE.Vector3(0, 0, 3.75);
        const end = new THREE.Vector3(rope.x, -1.1, rope.z);
        const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

        // 잡고 있을 때 줄을 팽팽하게, 대기 중에는 현수선 모양으로 늘어뜨림
        const sag = isMyRope || isOccupiedByOther ? -0.04 : -0.15;
        mid.y += sag;

        const curve = new THREE.CatmullRomCurve3([start, mid, end]);
        const ropeGeo = new THREE.TubeGeometry(curve, 16, 0.035, 8, false);

        // 상태에 따라 바닥 고리 색상 변경
        let ringColor = "#f5c542"; // 사용 가능한 줄은 금색으로 표시
        let ringOpacity = 0.65;
        if (isMyRope) {
          ringColor = "#2dd4bf"; // 내가 잡은 줄은 밝은 청록색으로 표시
          ringOpacity = 0.95;
        } else if (isOccupiedByOther) {
          ringColor = "#f43f5e"; // 다른 플레이어가 잡은 줄은 붉은색으로 표시
          ringOpacity = 0.85;
        }

        return (
          <group key={`rope-${rope.id}`}>
            {/* 매달린 줄 */}
            <mesh geometry={ropeGeo} castShadow>
              <meshStandardMaterial
                color={isMyRope ? "#e5c07b" : "#d4b584"}
                roughness={0.9}
              />
            </mesh>

            {/* 밧줄의 가죽·나무 매듭 */}
            <mesh position={[rope.x, -1.1, rope.z]} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 0.35, 12]} />
              <meshStandardMaterial
                color={isMyRope ? "#b45309" : "#8a4d28"}
                roughness={0.7}
              />
            </mesh>

            {/* 바닥의 줄 잡기 상호작용 영역 (DAY 9) */}
            <mesh position={[rope.x, -1.17, rope.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.28, 0.42, 32]} />
              <meshBasicMaterial
                color={ringColor}
                transparent
                opacity={ringOpacity}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
