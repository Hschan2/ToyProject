import React, { useRef, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PLAYER_CONFIG, ROPE_CONFIGS, ROPE_INTERACTION_RADIUS } from "../../../constants";
import { useKeyboardControls } from "../../../hooks/useKeyboardControls";
import { getTerrainHeight, resolveCollisions } from "../../../utils/terrainCollision";
import { colyseusManager } from "../../../network/colyseusClient";
import { useNetworkStore } from "../../../store/useNetworkStore";
import { useBellStore } from "../../../store/useBellStore";
import { usePrayerStore } from "../../../store/usePrayerStore";
import { CharacterModel } from "./CharacterModel";
import { DEFAULT_PALETTES } from "./characterPalettes";
import { PlayerNameplate } from "./PlayerNameplate";
import { PlayerCandle } from "../PlayerCandle";
import { useCandleStore } from "../../../store/useCandleStore";
import { localPlayerState } from "./localPlayerState";
import type { PlayerActionState } from "../../../types";

export const LocalPlayer: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const keysRef = useKeyboardControls();
  const nickname = useNetworkStore((state) => state.nickname);
  const prayerType = usePrayerStore((state) => state.prayerType);
  const hasCandle = useCandleStore((state) => state.hasCandle);
  const isBellRinging = useBellStore((state) => state.isBellRinging);

  // 프레임 간 유지되는 위치, 속도, 회전 벡터
  const pos = useRef(new THREE.Vector3(...PLAYER_CONFIG.spawnPosition));
  const vel = useRef(new THREE.Vector3(0, 0, 0));
  const rotationY = useRef(Math.PI); // Facing north (towards bell pavilion)
  const playerActionState = useRef<PlayerActionState>("IDLE");
  const [actionState, setActionState] = useState<PlayerActionState>("IDLE");

  const walkProgress = useRef(0);
  const idleProgress = useRef(0);

  const lastSyncTime = useRef(0);
  const lastSyncPos = useRef(new THREE.Vector3(...PLAYER_CONFIG.spawnPosition));
  const lastSyncRotation = useRef(Math.PI);
  const lastSyncState = useRef<string>("IDLE");

  // 마운트 시 초기 생성 위치를 서버와 동기화
  useEffect(() => {
    colyseusManager.sendPositionUpdate(
      pos.current.x,
      pos.current.y,
      pos.current.z,
      rotationY.current,
      playerActionState.current
    );
  }, []);

  // DAY 9: 처리 'E' interaction key to grab/release rope, and Escape to release
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 입력 필드에 내용을 입력 중이면 무시
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === "KeyE") {
        e.preventDefault();
        const bellStore = useBellStore.getState();
        if (bellStore.isHoldingRope) {
          colyseusManager.releaseRope();
        } else if (bellStore.nearbyRopeIndex !== null) {
          colyseusManager.grabRope(bellStore.nearbyRopeIndex);
        }
      } else if (e.code === "Escape") {
        const bellStore = useBellStore.getState();
        if (bellStore.isHoldingRope) {
          colyseusManager.releaseRope();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useFrame(({ camera }, delta) => {
    if (!groupRef.current) return;

    // 탭 전환이나 프레임 저하 시 순간 이동을 막기 위해 delta 제한
    const dt = Math.min(delta, 0.1);

    const bellStore = useBellStore.getState();
    const isHolding = bellStore.isHoldingRope;
    const ropeIdx = bellStore.currentRopeIndex;
    const isBellRinging = bellStore.isBellRinging;

    if (isHolding && ropeIdx >= 0 && ropeIdx < ROPE_CONFIGS.length) {
      // -------------------------------------------------------------
      // DAY 9 & 10: Holding Rope State (Lock in place, face the bell)
      // -------------------------------------------------------------
      const rope = ROPE_CONFIGS[ropeIdx];
      pos.current.x = THREE.MathUtils.lerp(pos.current.x, rope.x, dt * 10);
      pos.current.y = THREE.MathUtils.lerp(pos.current.y, rope.y, dt * 10);
      pos.current.z = THREE.MathUtils.lerp(pos.current.z, rope.z, dt * 10);

      // Face the bell pavilion (North / -Z: rotationY = Math.PI)
      let diff = Math.PI - rotationY.current;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      rotationY.current += diff * Math.min(1, dt * 12);

      vel.current.set(0, 0, 0);
      playerActionState.current = isBellRinging ? "RINGING" : "HOLDING_ROPE";
      idleProgress.current += dt * 1.5;
    } else if (usePrayerStore.getState().isPraying) {
      vel.current.set(0, 0, 0);
      playerActionState.current = "PRAYING";
      bellStore.setNearbyRope(null);
    } else {
      // -------------------------------------------------------------
      // Normal Free Movement & Nearby Rope Proximity Detection
      // -------------------------------------------------------------
      const keys = keysRef.current;
      let inputForward = 0;
      let inputRight = 0;

      if (keys.forward) inputForward += 1;
      if (keys.backward) inputForward -= 1;
      if (keys.right) inputRight += 1;
      if (keys.left) inputRight -= 1;

      const hasInput = inputForward !== 0 || inputRight !== 0;

      // 이동 계산
      if (hasInput) {
        // 카메라 방향 기준으로 이동 계산
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        camDir.y = 0;
        camDir.normalize();

        const camRight = new THREE.Vector3();
        camRight.crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();

        // 월드 좌표계 기준 목표 방향 벡터
        const desiredDir = new THREE.Vector3()
          .addScaledVector(camDir, inputForward)
          .addScaledVector(camRight, inputRight)
          .normalize();

        const speed = keys.sprint ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;
        const targetVel = desiredDir.multiplyScalar(speed);

        // 부드러운 가속
        vel.current.lerp(targetVel, dt * 14);
      } else {
        // 부드러운 감속 및 마찰 감쇠
        vel.current.lerp(new THREE.Vector3(0, 0, 0), dt * 16);
      }

      // 물리 속도를 사용해 위치 갱신
      const nextX = pos.current.x + vel.current.x * dt;
      const nextZ = pos.current.z + vel.current.z * dt;

      // 장애물 및 경계 충돌 처리
      const resolved = resolveCollisions(nextX, nextZ, pos.current.y);
      pos.current.x = resolved.x;
      pos.current.z = resolved.z;

      // 지형 높이(계단 및 누각 상층)
      const targetY = getTerrainHeight(pos.current.x, pos.current.z, pos.current.y);
      pos.current.y = THREE.MathUtils.lerp(pos.current.y, targetY, dt * 18);

      // 속도 및 애니메이션 상태
      const currentSpeedSq = vel.current.x * vel.current.x + vel.current.z * vel.current.z;
      const isMoving = currentSpeedSq > 0.04;

      if (isMoving) {
        playerActionState.current = "WALKING";
        walkProgress.current += dt * Math.sqrt(currentSpeedSq) * 2.8;

        // 이동 방향으로 부드럽게 회전
        const targetAngle = Math.atan2(vel.current.x, vel.current.z);
        let diff = targetAngle - rotationY.current;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        rotationY.current += diff * Math.min(1, dt * PLAYER_CONFIG.turnSpeed);
      } else {
        playerActionState.current = "IDLE";
        idleProgress.current += dt * 1.5;
      }

      // Check proximity to all 5 ropes (DAY 9: 줄 상호작용 영역 설정)
      let nearestIdx: number | null = null;
      let minDistance = ROPE_INTERACTION_RADIUS;

      for (let i = 0; i < ROPE_CONFIGS.length; i++) {
        const rope = ROPE_CONFIGS[i];
        const dist = Math.hypot(pos.current.x - rope.x, pos.current.z - rope.z);
        if (dist < minDistance) {
          minDistance = dist;
          nearestIdx = i;
        }
      }

      if (nearestIdx !== bellStore.nearbyRopeIndex) {
        bellStore.setNearbyRope(nearestIdx);
      }
    }

    // Update React state only on action state transitions so CharacterModel & Nameplate re-render
    if (playerActionState.current !== actionState) {
      setActionState(playerActionState.current);
    }

    // 3D 그룹에 적용
    groupRef.current.position.copy(pos.current);
    groupRef.current.rotation.y = rotationY.current;

    // 카메라 추적용 공유 상태 갱신
    localPlayerState.position.copy(pos.current);
    localPlayerState.rotationY = rotationY.current;
    localPlayerState.state = playerActionState.current;

    // 네트워크 동기화 빈도 제한(약 20Hz 또는 상태 변경 시)
    const now = performance.now();
    if (now - lastSyncTime.current > 50) {
      const movedDistSq = pos.current.distanceToSquared(lastSyncPos.current);
      const rotDiff = Math.abs(rotationY.current - lastSyncRotation.current);
      const stateChanged = playerActionState.current !== lastSyncState.current;

      if (movedDistSq > 0.0009 || rotDiff > 0.02 || stateChanged) {
        lastSyncTime.current = now;
        lastSyncPos.current.copy(pos.current);
        lastSyncRotation.current = rotationY.current;
        lastSyncState.current = playerActionState.current;

        colyseusManager.sendPositionUpdate(
          pos.current.x,
          pos.current.y,
          pos.current.z,
          rotationY.current,
          playerActionState.current,
          prayerType || ""
        );
      }
    }
  });

  return (
    <group ref={groupRef} name="LocalPlayer">
      <CharacterModel
        state={actionState}
        prayerType={prayerType || ""}
        palette={DEFAULT_PALETTES.local}
        isLocal
      />
      <PlayerNameplate
        nickname={nickname || "관람객"}
        state={actionState}
        isLocal
      />
      {hasCandle && <PlayerCandle isRinging={isBellRinging} />}
    </group>
  );
};
