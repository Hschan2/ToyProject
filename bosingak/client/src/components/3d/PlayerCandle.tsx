import React from "react";
import { Candle } from "./Candle";

interface PlayerCandleProps {
  /** 종이 울리는지 여부(불꽃 흔들림) */
  isRinging?: boolean;
}

/**
 * DAY 14: Candle held by the local or remote player.
 * Positioned relative to the character's right hand (~right-side, shoulder height).
 * This component is placed inside the player's <group> so it moves with the character.
 */
export const PlayerCandle: React.FC<PlayerCandleProps> = ({ isRinging = false }) => {
  // 캐릭터 로컬 좌표에서 오른손 기준 상대 위치
  // 캐릭터 높이는 약 1.7m이며 오른손은 대략 x:0.35, y:0.9, z:0.15 위치
  return (
    <Candle
      position={[0.38, 0.88, 0.14]}
      isRinging={isRinging}
      scale={0.9}
    />
  );
};
