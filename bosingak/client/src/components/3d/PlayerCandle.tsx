import React from "react";
import { Candle } from "./Candle";

interface PlayerCandleProps {
  /** 종이 울리는지 여부(불꽃 흔들림) */
  isRinging?: boolean;
  /** 상체 그룹 기준 상대 위치(두 손으로 감싸 쥔 위치) */
  position?: [number, number, number];
}

/**
 * DAY 14: 로컬 또는 원격 플레이어가 들고 있는 촛불이다.
 * 두 손이 몸 앞에서 모이는 위치에 배치해 상체와 함께 움직인다.
 */
export const PlayerCandle: React.FC<PlayerCandleProps> = ({
  isRinging = false,
  position = [0, 0.52, 0.44],
}) => {
  return (
    <Candle
      position={position}
      isRinging={isRinging}
      scale={0.9}
    />
  );
};
