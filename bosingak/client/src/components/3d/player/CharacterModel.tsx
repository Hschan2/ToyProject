import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PlayerActionState } from "../../../types";
import type { PrayerType } from "../../../types";
import { DEFAULT_PALETTES, type CharacterPalette } from "./characterPalettes";

interface CharacterModelProps {
  state?: PlayerActionState | string;
  palette?: CharacterPalette;
  isLocal?: boolean;
  prayerType?: PrayerType | "";
}

/**
 * Korean Traditional Aesthetic 3D Character Model
 * Features Gat (갓), Hanbok Durumagi (두루마기), collar line, and rigged limbs
 * supporting procedural walking, breathing, and prayer animations.
 */
export const CharacterModel: React.FC<CharacterModelProps> = ({
  state = "IDLE",
  palette = DEFAULT_PALETTES.local,
  isLocal = false,
  prayerType = "",
}) => {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const walkPhaseRef = useRef(0);
  const idlePhaseRef = useRef(0);
  const ringPhaseRef = useRef(0);

  // Procedural skeletal animation updates at 60fps without requiring parent re-renders
  useFrame((_, delta) => {
    if (!bodyRef.current || !leftArmRef.current || !rightArmRef.current || !leftLegRef.current || !rightLegRef.current) {
      return;
    }

    const dt = Math.min(delta, 0.1);

    if (state === "WALKING") {
      walkPhaseRef.current += dt * 10;
      const phase = walkPhaseRef.current;

      // 1. Walking Cycle (Limbs swing in counter-phase)
      const legSwing = Math.sin(phase) * 0.65;
      const armSwing = Math.sin(phase) * 0.55;

      leftLegRef.current.rotation.x = legSwing;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = -legSwing;
      rightLegRef.current.position.z = 0;

      leftArmRef.current.rotation.x = -armSwing;
      leftArmRef.current.rotation.y = 0;
      leftArmRef.current.rotation.z = 0.08;

      rightArmRef.current.rotation.x = armSwing;
      rightArmRef.current.rotation.y = 0;
      rightArmRef.current.rotation.z = -0.08;

      // Vertical bounce & torso tilt
      bodyRef.current.position.y = Math.abs(Math.sin(phase * 2)) * 0.06;
      bodyRef.current.rotation.x = 0.06;
      bodyRef.current.rotation.z = Math.sin(phase) * 0.03;

      if (headRef.current) {
        headRef.current.rotation.x = -0.03;
        headRef.current.rotation.y = Math.sin(phase) * 0.04;
      }
    } else if (state === "PRAYING") {
      idlePhaseRef.current += dt * 1.5;

      // 2. Prayer Pose (Hands joined at chest level, head bowed gently)
      leftLegRef.current.rotation.x = 0;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = 0;
      rightLegRef.current.position.z = 0;

      // Small pose variations make the selected prayer style visible to others.
      const prayerPose = {
        BUDDHIST: { x: -1.05, y: 0.34 },
        PROTESTANT: { x: -0.82, y: 0.55 },
        CATHOLIC: { x: -0.96, y: 0.44 },
        EYES_CLOSED: { x: -0.9, y: 0.65 },
        GENERAL: { x: -0.72, y: 0.62 },
      }[prayerType || "GENERAL"];
      leftArmRef.current.rotation.x = prayerPose.x;
      leftArmRef.current.rotation.y = prayerPose.y;
      leftArmRef.current.rotation.z = -0.2;

      rightArmRef.current.rotation.x = prayerPose.x;
      rightArmRef.current.rotation.y = -prayerPose.y;
      rightArmRef.current.rotation.z = 0.2;

      // Torso & head calm breathing
      const breath = Math.sin(idlePhaseRef.current * 1.5) * 0.015;
      bodyRef.current.position.y = breath;
      bodyRef.current.rotation.x = 0.04;
      bodyRef.current.rotation.z = 0;

      if (headRef.current) {
        headRef.current.rotation.x = 0.25; // Gentle bow
        headRef.current.rotation.y = 0;
      }
    } else if (state === "HOLDING_ROPE" || state === "RINGING") {
      // 3. Rope Holding / Bell Ringing Pose (DAY 10: 발을 받침에 거는 애니메이션 & 줄 잡기 포즈)
      // Front foot stays planted, rear foot is braced back against the foothold base
      leftLegRef.current.rotation.x = 0.12;
      leftLegRef.current.position.z = 0.05;

      // Rear foot firmly anchored back on the foot support
      rightLegRef.current.rotation.x = -0.36;
      rightLegRef.current.position.z = -0.16;

      if (state === "RINGING") {
        ringPhaseRef.current += dt * 12;
      } else {
        ringPhaseRef.current = 0;
      }
      const pull = state === "RINGING" ? Math.sin(ringPhaseRef.current) * 0.28 : 0;

      // Both arms reach forward-upward to grip the suspended bell rope
      leftArmRef.current.rotation.x = -1.38 + pull;
      leftArmRef.current.rotation.y = 0.32;
      leftArmRef.current.rotation.z = -0.08;

      rightArmRef.current.rotation.x = -1.38 + pull;
      rightArmRef.current.rotation.y = -0.32;
      rightArmRef.current.rotation.z = 0.08;

      // Lowered center of gravity (기마 자세) & torso leaning back against the rope tension
      bodyRef.current.position.y = -0.04;
      bodyRef.current.rotation.x = state === "RINGING" ? -0.18 : 0.08;
      bodyRef.current.rotation.z = 0;

      if (headRef.current) {
        headRef.current.rotation.x = -0.22; // Looking upward toward the massive bell and striker
        headRef.current.rotation.y = 0;
      }
    } else {
      idlePhaseRef.current += dt * 1.5;
      const idlePhase = idlePhaseRef.current;

      // 4. Default Idle State (Calm breathing)
      leftLegRef.current.rotation.x = 0;
      leftLegRef.current.position.z = 0;
      rightLegRef.current.rotation.x = 0;
      rightLegRef.current.position.z = 0;

      const breath = Math.sin(idlePhase * 1.8) * 0.018;
      bodyRef.current.position.y = breath;
      bodyRef.current.rotation.x = 0;
      bodyRef.current.rotation.z = 0;

      leftArmRef.current.rotation.x = 0;
      leftArmRef.current.rotation.y = 0;
      leftArmRef.current.rotation.z = 0.06 + Math.sin(idlePhase * 1.2) * 0.02;

      rightArmRef.current.rotation.x = 0;
      rightArmRef.current.rotation.y = 0;
      rightArmRef.current.rotation.z = -0.06 - Math.sin(idlePhase * 1.2) * 0.02;

      if (headRef.current) {
        headRef.current.rotation.x = 0;
        headRef.current.rotation.y = Math.sin(idlePhase * 0.8) * 0.05;
      }
    }
  });

  return (
    <group name="CharacterMesh">
      {/* 1. Ground Contact Shadow Disc */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.35} />
      </mesh>

      {/* Local Player Selection Aura / Ring */}
      {isLocal && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.54, 32]} />
          <meshBasicMaterial color="#2dd4bf" transparent opacity={0.4} />
        </mesh>
      )}

      {/* 2. Main Character Body Hierarchy */}
      <group ref={bodyRef} position={[0, 0, 0]}>
        {/* ============================================================ */}
        {/* HEAD & GAT (갓)                                              */}
        {/* ============================================================ */}
        <group ref={headRef} position={[0, 1.48, 0]}>
          {/* Stylized Face & Head */}
          <mesh position={[0, 0.05, 0]} castShadow>
            <sphereGeometry args={[0.22, 20, 20]} />
            <meshStandardMaterial color="#f7e2ce" roughness={0.6} />
          </mesh>

          {/* Cute stylized eyes */}
          <mesh visible={state !== "PRAYING" || prayerType !== "EYES_CLOSED"} position={[-0.07, 0.07, 0.19]}>
            <sphereGeometry args={[0.024, 12, 12]} />
            <meshBasicMaterial color="#1a1a1a" />
          </mesh>
          <mesh visible={state !== "PRAYING" || prayerType !== "EYES_CLOSED"} position={[0.07, 0.07, 0.19]}>
            <sphereGeometry args={[0.024, 12, 12]} />
            <meshBasicMaterial color="#1a1a1a" />
          </mesh>

          {/* Warm blush on cheeks */}
          <mesh position={[-0.12, 0.02, 0.17]}>
            <sphereGeometry args={[0.032, 12, 12]} />
            <meshBasicMaterial color="#ff9e9e" transparent opacity={0.65} />
          </mesh>
          <mesh position={[0.12, 0.02, 0.17]}>
            <sphereGeometry args={[0.032, 12, 12]} />
            <meshBasicMaterial color="#ff9e9e" transparent opacity={0.65} />
          </mesh>

          {/* --- Traditional Gat (갓) --- */}
          <group position={[0, 0.2, 0]}>
            {/* Gat Wide Brim (양태 - 얇은 원반) */}
            <mesh position={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[0.45, 0.45, 0.02, 32]} />
              <meshStandardMaterial
                color="#121316"
                roughness={0.8}
                transparent
                opacity={0.92}
              />
            </mesh>

            {/* Gat Crown (총모자) */}
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 0.26, 24]} />
              <meshStandardMaterial
                color="#16181d"
                roughness={0.7}
                transparent
                opacity={0.94}
              />
            </mesh>

            {/* Gat Top Finial Rim (정자) */}
            <mesh position={[0, 0.27, 0]}>
              <sphereGeometry args={[0.03, 12, 12]} />
              <meshStandardMaterial color="#4a4d56" roughness={0.5} />
            </mesh>

            {/* Gat Straps (갓끈 - 양 볼을 타고 내려오는 끈) */}
            <mesh position={[-0.17, -0.22, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.44, 8]} />
              <meshBasicMaterial color="#18181c" />
            </mesh>
            <mesh position={[0.17, -0.22, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.44, 8]} />
              <meshBasicMaterial color="#18181c" />
            </mesh>
          </group>
        </group>

        {/* ============================================================ */}
        {/* TORSO / HANBOK DURUMAGI (두루마기)                          */}
        {/* ============================================================ */}
        {/* White Inner Collar (동정) */}
        <mesh position={[0, 1.34, 0.03]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.18, 0.07, 0.22]} />
          <meshStandardMaterial color={palette.trim} roughness={0.5} />
        </mesh>

        {/* Upper Robe Chest */}
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.26, 0.38, 16]} />
          <meshStandardMaterial color={palette.robe} roughness={0.65} />
        </mesh>

        {/* Waist Sash / Belt (전대 & 옷고름) */}
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.265, 0.265, 0.08, 16]} />
          <meshStandardMaterial color={palette.sash} roughness={0.5} />
        </mesh>

        {/* Hanging Ribbon Tails (옷고름 매듭 자락) */}
        <mesh position={[0.08, 0.78, 0.25]} rotation={[0.08, 0, -0.15]}>
          <boxGeometry args={[0.06, 0.26, 0.015]} />
          <meshStandardMaterial color={palette.sash} roughness={0.5} />
        </mesh>

        {/* Lower Robe Skirt (자연스럽게 퍼지는 두루마기 자락) */}
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.32, 0.42, 16]} />
          <meshStandardMaterial color={palette.robe} roughness={0.7} />
        </mesh>

        {/* ============================================================ */}
        {/* ARMS (어깨 및 한복 소매)                                     */}
        {/* ============================================================ */}
        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.3, 1.25, 0]}>
          {/* Shoulder & Sleeve */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.1, 0.36, 12]} />
            <meshStandardMaterial color={palette.robe} roughness={0.65} />
          </mesh>
          {/* Hand */}
          <mesh position={[0, -0.38, 0]} castShadow>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial color="#f7e2ce" roughness={0.6} />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.3, 1.25, 0]}>
          {/* Shoulder & Sleeve */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.1, 0.36, 12]} />
            <meshStandardMaterial color={palette.robe} roughness={0.65} />
          </mesh>
          {/* Hand */}
          <mesh position={[0, -0.38, 0]} castShadow>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial color="#f7e2ce" roughness={0.6} />
          </mesh>
        </group>

        {/* ============================================================ */}
        {/* LEGS (한복 바지 & 버선/신발)                                 */}
        {/* ============================================================ */}
        {/* Left Leg */}
        <group ref={leftLegRef} position={[-0.14, 0.5, 0]}>
          {/* Trousers (바지) */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.08, 0.36, 12]} />
            <meshStandardMaterial color="#dedede" roughness={0.8} />
          </mesh>
          {/* Traditional Shoes (버선 & 가죽신) */}
          <mesh position={[0, -0.42, 0.03]} castShadow>
            <boxGeometry args={[0.09, 0.08, 0.18]} />
            <meshStandardMaterial color="#22252a" roughness={0.7} />
          </mesh>
        </group>

        {/* Right Leg */}
        <group ref={rightLegRef} position={[0.14, 0.5, 0]}>
          {/* Trousers (바지) */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.08, 0.36, 12]} />
            <meshStandardMaterial color="#dedede" roughness={0.8} />
          </mesh>
          {/* Traditional Shoes (버선 & 가죽신) */}
          <mesh position={[0, -0.42, 0.03]} castShadow>
            <boxGeometry args={[0.09, 0.08, 0.18]} />
            <meshStandardMaterial color="#22252a" roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
