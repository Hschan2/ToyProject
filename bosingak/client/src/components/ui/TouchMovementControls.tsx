import React, { useEffect } from "react";

export type MovementDirection = "forward" | "backward" | "left" | "right";

// Shared with LocalPlayer so touch input follows the same movement path as the
// existing keyboard controls.
export const touchMovementState: Record<MovementDirection, boolean> = {
  forward: false,
  backward: false,
  left: false,
  right: false,
};

const directions: { direction: MovementDirection; label: string; symbol: string }[] = [
  { direction: "forward", label: "앞으로 이동", symbol: "▲" },
  { direction: "left", label: "왼쪽으로 이동", symbol: "◀" },
  { direction: "backward", label: "뒤로 이동", symbol: "▼" },
  { direction: "right", label: "오른쪽으로 이동", symbol: "▶" },
];

export const TouchMovementControls: React.FC = () => {
  useEffect(() => () => {
    for (const direction of Object.keys(touchMovementState) as MovementDirection[]) {
      touchMovementState[direction] = false;
    }
  }, []);

  return (
    <div className="touch-movement-controls" role="group" aria-label="캐릭터 이동">
      {directions.map(({ direction, label, symbol }) => {
        const release = () => { touchMovementState[direction] = false; };
        return (
          <button
            key={direction}
            type="button"
            className={`touch-move-${direction}`}
            aria-label={label}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              touchMovementState[direction] = true;
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          >
            {symbol}
          </button>
        );
      })}
    </div>
  );
};
