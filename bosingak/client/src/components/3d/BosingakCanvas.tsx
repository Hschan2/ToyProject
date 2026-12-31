import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { CAMERA_PRESETS } from "../../constants";
import { useUIStore } from "../../store/useUIStore";
import { NightSky } from "./NightSky";
import { Lighting } from "./Lighting";
import { Ground } from "./Ground";
import { Belfry } from "./Belfry";
import { Bell } from "./Bell";
import { BellStrikerAndRopes } from "./BellStrikerAndRopes";
import { PlazaObjects } from "./PlazaObjects";
import { LocalPlayer } from "./player/LocalPlayer";
import { RemotePlayers } from "./player/RemotePlayers";
import { localPlayerState } from "./player/localPlayerState";
import { useNetworkStore } from "../../store/useNetworkStore";
import { WeatherEffects } from "./WeatherEffects";
import { getSeoulDaylight, getSeoulPreviewTimestamp, getSolarArcProgress } from "../../utils/sunrise";

interface BosingakCanvasProps {
  isRinging?: boolean;
}

/**
 * 카메라 프리셋 변경 시 위치와 시선을 부드럽게 이동하고 플레이어 시점에서는 로컬 플레이어를 따라간다.
 */
const CameraController: React.FC = () => {
  const cameraMode = useUIStore((state) => state.cameraMode);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const prevPlayerPos = useRef(new THREE.Vector3().copy(localPlayerState.position));
  const targetLookAt = useRef(new THREE.Vector3());
  const targetPosition = useRef(new THREE.Vector3());
  const moveDelta = useRef(new THREE.Vector3());

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);

    if (cameraMode === "PLAYER") {
      const playerPos = localPlayerState.position;
      targetLookAt.current.set(playerPos.x, playerPos.y + 1.35, playerPos.z);

      if (controlsRef.current) {
        // 플레이어 이동에 맞춰 카메라를 이동해 회전 각도와 거리를 부드럽게 유지
        moveDelta.current.subVectors(playerPos, prevPlayerPos.current);
        camera.position.add(moveDelta.current);
        prevPlayerPos.current.copy(playerPos);

        controlsRef.current.target.lerp(targetLookAt.current, dt * 12);
        controlsRef.current.update();
      }
    } else {
      const preset = CAMERA_PRESETS[cameraMode];
      if (!preset) return;

      // 목표 위치까지 부드럽게 보간
      targetPosition.current.set(...preset.position);
      camera.position.lerp(targetPosition.current, dt * 3.5);

      if (controlsRef.current) {
        targetLookAt.current.set(...preset.target);
        controlsRef.current.target.lerp(targetLookAt.current, dt * 3.5);
        controlsRef.current.update();
      }

      prevPlayerPos.current.copy(localPlayerState.position);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2 - 0.05} // 카메라가 지면 아래로 내려가지 않게 제한
      minDistance={2.5}
      maxDistance={65}
    />
  );
};

/**
 * 보신각 3D 장면을 렌더링하는 메인 캔버스
 */
export const BosingakCanvas: React.FC<BosingakCanvasProps> = ({ isRinging = false }) => {
  const weather = useNetworkStore((state) => state.weather);
  const sunrisePreview = typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get("sunrisePreview");
  const previewTimestamp = sunrisePreview ? getSeoulPreviewTimestamp(new Date(), sunrisePreview) : null;
  const [nowMs, setNowMs] = useState(() => {
    const current = new Date();
    return previewTimestamp ?? current.getTime();
  });
  useEffect(() => {
    if (previewTimestamp !== null) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [previewTimestamp]);
  const solarDaylight = useMemo(() => getSeoulDaylight(new Date(nowMs)), [nowMs]);
  const now = new Date(nowMs);
  const sunIsUp = now >= solarDaylight.sunrise && now <= solarDaylight.sunset;
  return (
    <Canvas
      shadows
      camera={{ position: [0, 4.5, 24.5], fov: 50, near: 0.1, far: 200 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.35,
      }}
      style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}
    >
      <CameraController />
      <NightSky weather={weather} daylight={solarDaylight.progress} solarArc={getSolarArcProgress(solarDaylight.progress)} sunriseGlow={solarDaylight.sunriseGlow} sunIsUp={sunIsUp} />
      <Lighting weather={weather} daylight={solarDaylight.progress} solarArc={getSolarArcProgress(solarDaylight.progress)} sunriseGlow={solarDaylight.sunriseGlow} />
      <Ground weather={weather} />
      <WeatherEffects weather={weather} />
      <Belfry />
      <Bell isRinging={isRinging} />
      <BellStrikerAndRopes isRinging={isRinging} />
      <PlazaObjects />
      <LocalPlayer />
      <RemotePlayers />
    </Canvas>
  );
};
