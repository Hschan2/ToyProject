import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PlayerActionState } from "../../../types";
import { DEFAULT_PALETTES, type CharacterPalette } from "./characterPalettes";
import { PlayerCandle } from "../PlayerCandle";

interface CharacterModelProps {
  state?: PlayerActionState | string;
  palette?: CharacterPalette;
  isLocal?: boolean;
  hasCandle?: boolean;
  isBellRinging?: boolean;
}

const UPPER_BODY_PIVOT_Y = 0.55;

/** 촛불을 두 손으로 감싸 쥐는 양팔 목표 포즈로 보간한다. */
function applyCandleHoldingArms(
  leftArm: THREE.Group,
  rightArm: THREE.Group,
  blend: number
) {
  leftArm.position.x = THREE.MathUtils.lerp(leftArm.position.x, -0.26, blend);
  leftArm.position.z = THREE.MathUtils.lerp(leftArm.position.z, 0.12, blend);
  leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -1.25, blend);
  leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, 0, blend);
  leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.5, blend);

  rightArm.position.x = THREE.MathUtils.lerp(rightArm.position.x, 0.26, blend);
  rightArm.position.z = THREE.MathUtils.lerp(rightArm.position.z, 0.12, blend);
  rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -1.25, blend);
  rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, blend);
  rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, -0.5, blend);
}

/**
 * 갓과 두루마기, 옷깃을 갖춘 한국 전통 분위기의 3D 캐릭터 모델이다.
 * 관절 구조를 사용해 걷기, 호흡, 기도 애니메이션을 표현한다.
 */
export const CharacterModel: React.FC<CharacterModelProps> = ({
  state = "IDLE",
  palette = DEFAULT_PALETTES.local,
  isLocal = false,
  hasCandle = false,
  isBellRinging = false,
}) => {
  void palette;
  const bodyRef = useRef<THREE.Group>(null);
  const upperBodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const walkPhaseRef = useRef(0);
  const idlePhaseRef = useRef(0);
  const ringPhaseRef = useRef(0);

  // 부모 컴포넌트를 다시 렌더링하지 않고 초당 60회 관절 애니메이션을 갱신한다.
  useFrame((_, delta) => {
    if (
      !bodyRef.current ||
      !upperBodyRef.current ||
      !leftArmRef.current ||
      !rightArmRef.current ||
      !leftLegRef.current ||
      !rightLegRef.current
    ) {
      return;
    }

    const dt = Math.min(delta, 0.1);
    const armBlend = 1 - Math.exp(-dt * 10);

    if (state === "WALKING") {
      walkPhaseRef.current += dt * 10;
      const phase = walkPhaseRef.current;

      // 1. 걷기 동작: 팔다리가 서로 반대 위상으로 움직인다.
      const legSwing = Math.sin(phase) * 0.65;
      const armSwing = Math.sin(phase) * 0.55;

      leftLegRef.current.rotation.x = legSwing;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = -legSwing;
      rightLegRef.current.position.z = 0;

      if (hasCandle) {
        applyCandleHoldingArms(leftArmRef.current, rightArmRef.current, armBlend);
      } else {
        leftArmRef.current.position.x = -0.3;
        leftArmRef.current.position.z = 0;
        leftArmRef.current.rotation.x = -armSwing;
        leftArmRef.current.rotation.y = 0;
        leftArmRef.current.rotation.z = 0.08;

        rightArmRef.current.position.x = 0.3;
        rightArmRef.current.position.z = 0;
        rightArmRef.current.rotation.x = armSwing;
        rightArmRef.current.rotation.y = 0;
        rightArmRef.current.rotation.z = -0.08;
      }

      // 위아래로 움직이며 상체를 기울인다.
      bodyRef.current.position.y = Math.abs(Math.sin(phase * 2)) * 0.008;
      bodyRef.current.rotation.x = 0;
      bodyRef.current.rotation.z = 0;
      upperBodyRef.current.position.y = UPPER_BODY_PIVOT_Y;
      upperBodyRef.current.rotation.x = 0.06;
      upperBodyRef.current.rotation.z = Math.sin(phase) * (hasCandle ? 0.015 : 0.03);

      if (headRef.current) {
        headRef.current.rotation.x = -0.03;
        headRef.current.rotation.y = Math.sin(phase) * 0.04;
      }
    } else if (state === "PRAYING") {
      idlePhaseRef.current += dt * 1.5;

      // 2. 기도 자세: 하체는 바닥에 고정하고 가슴 앞에서 손을 모은 채 상체와 고개만 숙인다.
      leftLegRef.current.rotation.x = 0;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = 0;
      rightLegRef.current.position.z = 0;

      // 기도 종류에 따른 작은 자세 차이를 다른 플레이어도 볼 수 있게 한다.
      const poseBlend = 1 - Math.exp(-dt * 5);
      leftArmRef.current.position.x = THREE.MathUtils.lerp(leftArmRef.current.position.x, -0.34, poseBlend);
      leftArmRef.current.position.z = THREE.MathUtils.lerp(leftArmRef.current.position.z, 0, poseBlend);
      rightArmRef.current.position.x = THREE.MathUtils.lerp(rightArmRef.current.position.x, 0.34, poseBlend);
      rightArmRef.current.position.z = THREE.MathUtils.lerp(rightArmRef.current.position.z, 0, poseBlend);
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.9, poseBlend);
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.9, poseBlend);
      leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, 0.08, poseBlend);
      rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, -0.08, poseBlend);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.12, poseBlend);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.12, poseBlend);

      const breathPhase = idlePhaseRef.current * 1.5;
      bodyRef.current.position.y = 0;
      bodyRef.current.rotation.x = 0;
      bodyRef.current.rotation.z = 0;
      upperBodyRef.current.position.y = UPPER_BODY_PIVOT_Y + Math.sin(breathPhase) * 0.006;
      upperBodyRef.current.rotation.x = THREE.MathUtils.lerp(
        upperBodyRef.current.rotation.x,
        THREE.MathUtils.degToRad(15) + Math.sin(breathPhase) * 0.008,
        poseBlend
      );
      upperBodyRef.current.rotation.z = 0;
      if (headRef.current) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0.12 + Math.sin(breathPhase - 0.5) * 0.015, poseBlend);
        headRef.current.rotation.y = 0;
      }
    } else if (state === "HOLDING_ROPE" || state === "RINGING") {
      // 3. 줄을 잡고 종을 치는 자세 (DAY 10: 발을 받침에 거는 동작)
      // 앞발은 바닥에 두고 뒷발은 발 받침에 걸친다.
      leftLegRef.current.rotation.x = 0.12;
      leftLegRef.current.position.z = 0.05;

      // 뒷발을 발 받침에 단단히 고정한다.
      rightLegRef.current.rotation.x = -0.36;
      rightLegRef.current.position.z = -0.16;

      if (state === "RINGING") {
        ringPhaseRef.current += dt * 12;
      } else {
        ringPhaseRef.current = 0;
      }
      const pull = state === "RINGING" ? Math.sin(ringPhaseRef.current) * 0.28 : 0;

      // 두 팔을 앞으로 위쪽으로 뻗어 매달린 종 줄을 잡는다.
      leftArmRef.current.position.x = -0.3;
      leftArmRef.current.position.z = 0;
      leftArmRef.current.rotation.x = -1.38 + pull;
      leftArmRef.current.rotation.y = 0.32;
      leftArmRef.current.rotation.z = -0.08;

      rightArmRef.current.position.x = 0.3;
      rightArmRef.current.position.z = 0;
      rightArmRef.current.rotation.x = -1.38 + pull;
      rightArmRef.current.rotation.y = -0.32;
      rightArmRef.current.rotation.z = 0.08;

      // 기마 자세로 무게중심을 낮추고 줄의 장력에 맞서 상체를 뒤로 젖힌다.
      bodyRef.current.position.y = -0.04;
      bodyRef.current.rotation.x = 0;
      bodyRef.current.rotation.z = 0;
      upperBodyRef.current.position.y = UPPER_BODY_PIVOT_Y;
      upperBodyRef.current.rotation.x = state === "RINGING" ? -0.18 : 0.08;
      upperBodyRef.current.rotation.z = 0;

      if (headRef.current) {
        headRef.current.rotation.x = -0.22; // 큰 종과 당목 쪽을 올려다본다.
        headRef.current.rotation.y = 0;
      }
    } else {
      idlePhaseRef.current += dt * 1.5;
      const idlePhase = idlePhaseRef.current;

      // 4. 기본 대기 자세: 하체는 고정하고 상체로 차분하게 호흡한다.
      leftLegRef.current.rotation.x = 0;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = 0;
      rightLegRef.current.position.z = 0;

      const breath = Math.sin(idlePhase * 1.8) * 0.003;
      bodyRef.current.position.y = 0;
      bodyRef.current.rotation.x = 0;
      bodyRef.current.rotation.z = 0;
      upperBodyRef.current.position.y = UPPER_BODY_PIVOT_Y + breath;
      upperBodyRef.current.rotation.x = THREE.MathUtils.lerp(upperBodyRef.current.rotation.x, 0, armBlend);
      upperBodyRef.current.rotation.z = 0;

      if (hasCandle) {
        applyCandleHoldingArms(leftArmRef.current, rightArmRef.current, armBlend);
      } else {
        leftArmRef.current.position.x = THREE.MathUtils.lerp(leftArmRef.current.position.x, -0.3, armBlend);
        leftArmRef.current.position.z = THREE.MathUtils.lerp(leftArmRef.current.position.z, 0, armBlend);
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0, armBlend);
        leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, 0, armBlend);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.z,
          0.06 + Math.sin(idlePhase * 1.2) * 0.02,
          armBlend
        );

        rightArmRef.current.position.x = THREE.MathUtils.lerp(rightArmRef.current.position.x, 0.3, armBlend);
        rightArmRef.current.position.z = THREE.MathUtils.lerp(rightArmRef.current.position.z, 0, armBlend);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0, armBlend);
        rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, 0, armBlend);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          -0.06 - Math.sin(idlePhase * 1.2) * 0.02,
          armBlend
        );
      }

      if (headRef.current) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0, armBlend);
        headRef.current.rotation.y = Math.sin(idlePhase * 0.8) * 0.05;
      }
    }
  });

  return (
    <group name="CharacterMesh">
      {/* 1. 바닥에 드리운 그림자 */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.35} />
      </mesh>

      {/* 로컬 플레이어 표시 원형 효과 */}
      {isLocal && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.54, 32]} />
          <meshBasicMaterial color="#2dd4bf" transparent opacity={0.4} />
        </mesh>
      )}

      {/* 2. 캐릭터 본체 구조 */}
      <group ref={bodyRef} position={[0, 0, 0]}>
        {/* 상체 그룹: 허리 높이를 회전축으로 삼아 하체는 고정한 채 상체만 숙인다. */}
        <group ref={upperBodyRef} position={[0, UPPER_BODY_PIVOT_Y, 0]}>
          {/* ============================================================ */}
          {/* 머리와 갓 */}
          {/* ============================================================ */}
          <group ref={headRef} position={[0, 1.0, 0]}>
            {/* 양식화한 얼굴과 머리 */}
            <mesh position={[0, 0.05, 0]} castShadow>
              <sphereGeometry args={[0.34, 32, 28]} />
              <meshStandardMaterial color="#f4c8a8" roughness={0.72} />
            </mesh>

            {/* 귀엽게 표현한 눈 */}
            <mesh position={[-0.13, 0.04, 0.284]}>
              <sphereGeometry args={[0.075, 20, 20]} />
              <meshStandardMaterial color="#483b38" roughness={0.25} />
            </mesh>
            <mesh position={[0.13, 0.04, 0.284]}>
              <sphereGeometry args={[0.075, 20, 20]} />
              <meshStandardMaterial color="#483b38" roughness={0.25} />
            </mesh>
            <mesh position={[0, -0.015, 0.34]}>
              <sphereGeometry args={[0.045, 16, 12]} />
              <meshStandardMaterial color="#d88968" roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.12, 0.322]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.07, 0.018, 10, 24, Math.PI]} />
              <meshStandardMaterial color="#8f403b" />
            </mesh>

            {/* 볼의 따뜻한 홍조 */}
            <mesh position={[-0.22, -0.09, 0.255]}>
              <sphereGeometry args={[0.065, 16, 12]} />
              <meshBasicMaterial color="#ef9285" transparent opacity={0.55} />
            </mesh>
            <mesh position={[0.22, -0.09, 0.255]}>
              <sphereGeometry args={[0.065, 16, 12]} />
              <meshBasicMaterial color="#ef9285" transparent opacity={0.55} />
            </mesh>

            {/* 흰색 겨울 비니 */}
            <group position={[0, 0.12, 0]}>
              <mesh position={[0, 0.03, 0]} castShadow>
                <cylinderGeometry args={[0.31, 0.34, 0.16, 32]} />
                <meshStandardMaterial color="#e8d9c5" roughness={1} />
              </mesh>
              <mesh position={[0, 0.12, 0]} castShadow>
                <sphereGeometry args={[0.31, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#ded0bd" roughness={1} />
              </mesh>
              <mesh position={[0, 0.42, 0]} castShadow><sphereGeometry args={[0.13, 16, 14]} /><meshStandardMaterial color="#e8d9c5" roughness={1} /></mesh>
              {[-1, 1].map((side) => <group key={side} position={[side * 0.3, -0.23, 0]}><mesh><cylinderGeometry args={[0.045, 0.04, 0.38, 12]} /><meshStandardMaterial color="#e8d9c5" roughness={1} /></mesh><mesh position={[0, -0.22, 0]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color="#e8d9c5" roughness={1} /></mesh></group>)}
            </group>
            <mesh position={[0, 0.20, 0.18]} scale={[0.82, 0.28, 0.38]}><sphereGeometry args={[0.24, 20, 16]} /><meshStandardMaterial color="#a96f45" roughness={0.85} /></mesh>
          </group>

          {/* ============================================================ */}
          {/* 몸통과 한복 두루마기 */}
          {/* ============================================================ */}
          {/* 겨울 패딩의 밝은 안쪽 목깃 */}
          <mesh position={[0, 0.8, 0.03]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[0.3, 0.10, 0.30]} />
            <meshStandardMaterial color="#b67c5b" roughness={0.95} />
          </mesh>

          {/* 검정 패딩 몸통 */}
          <mesh position={[0, 0.57, 0]} scale={[0.38, 0.44, 0.29]} castShadow receiveShadow>
            <sphereGeometry args={[1, 24, 20]} />
            <meshStandardMaterial color="#e8d8bd" roughness={0.95} />
          </mesh>

          <mesh position={[0, 0.57, 0.27]} scale={[0.19, 0.28, 0.035]}><sphereGeometry args={[1, 16, 16]} /><meshStandardMaterial color="#b96f4d" roughness={1} /></mesh>
          {[0.67, 0.55, 0.43].map((y) => <mesh key={y} position={[0, y, 0.31]}><sphereGeometry args={[0.025, 10, 10]} /><meshStandardMaterial color="#d4ad63" roughness={0.75} /></mesh>)}
          <mesh position={[0, 0.84, 0.10]} scale={[0.34, 0.11, 0.30]}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color="#a95137" roughness={1} /></mesh>
          <mesh position={[0.19, 0.62, 0.30]} rotation={[0, 0, -0.12]}><boxGeometry args={[0.12, 0.42, 0.09]} /><meshStandardMaterial color="#a95137" roughness={1} /></mesh>

          {/* 패딩 밑단 */}
          <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.31, 0.34, 0.42, 20]} />
            <meshStandardMaterial color="#e8d8bd" roughness={0.95} />
          </mesh>

          {/* ============================================================ */}
          {/* 어깨와 한복 소매 */}
          {/* ============================================================ */}
          {/* 왼팔 */}
          <group ref={leftArmRef} position={[-0.3, 0.7, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.14, 0.36, 16]} />
              <meshStandardMaterial color="#e8d8bd" roughness={0.95} />
            </mesh>
            <mesh position={[0, -0.38, 0]} castShadow>
              <sphereGeometry args={[0.075, 16, 14]} />
              <meshStandardMaterial color="#d9b99a" roughness={0.9} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.3, 0.7, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.14, 0.36, 16]} />
              <meshStandardMaterial color="#e8d8bd" roughness={0.95} />
            </mesh>
            <mesh position={[0, -0.38, 0]} castShadow>
              <sphereGeometry args={[0.075, 16, 14]} />
              <meshStandardMaterial color="#d9b99a" roughness={0.9} />
            </mesh>
          </group>

          {hasCandle && state !== "HOLDING_ROPE" && state !== "RINGING" && (
            <PlayerCandle isRinging={isBellRinging} />
          )}
        </group>

        {/* 왼쪽 다리 */}
        <group ref={leftLegRef} position={[-0.14, 0.5, 0]}>
          {/* 바지 */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.09, 0.36, 14]} />
            <meshStandardMaterial color="#795334" roughness={1} />
          </mesh>
          {/* 버선과 가죽신 */}
          <mesh position={[0, -0.42, 0.03]} castShadow>
            <boxGeometry args={[0.20, 0.16, 0.28]} />
            <meshStandardMaterial color="#b78655" roughness={0.9} />
          </mesh>
        </group>

        {/* 오른쪽 다리 */}
        <group ref={rightLegRef} position={[0.14, 0.5, 0]}>
          {/* 바지 */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.09, 0.36, 14]} />
            <meshStandardMaterial color="#795334" roughness={1} />
          </mesh>
          {/* 버선과 가죽신 */}
          <mesh position={[0, -0.42, 0.03]} castShadow>
            <boxGeometry args={[0.20, 0.16, 0.28]} />
            <meshStandardMaterial color="#b78655" roughness={0.9} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
