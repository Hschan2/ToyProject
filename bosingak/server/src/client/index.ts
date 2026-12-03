import { ColyseusSDK, Callbacks } from "@colyseus/sdk";
import { Predict } from "@colyseus/sdk/predict";
import type { default as server } from "../app.config.js";
import type { MoveInput } from "../rooms/schema/MyRoomState.js";
import { stepEntity } from "../shared/movement.js";

const statusEl = document.getElementById("status")!;
const arenaEl = document.getElementById("arena")!;

const client = new ColyseusSDK<typeof server>(
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`
);

const held = new Set<string>();
addEventListener("keydown", (e) => held.add(e.key.toLowerCase()));
addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));

/** 서로 반대 방향 키 입력은 상쇄되므로 축 값은 항상 -1, 0, 1 중 하나다. */
function axis(negative: string[], positive: string[]): -1 | 0 | 1 {
  const back = negative.some((k) => held.has(k));
  const forward = positive.some((k) => held.has(k));
  if (back === forward) { return 0; }
  return back ? -1 : 1;
}

async function main() {
  const room = await client.joinOrCreate("my_room");
  const predict = Predict.get(room);

  // 다른 플레이어의 입력은 직접 예측할 수 없으므로 최신 스냅샷을 향해 보간한다.
  // `smoothMs`는 보간 결과를 부드럽게 움직인다. 약 65ms의 표시 지연을 더해 스냅샷 간격이 불규칙해도
  // 속도가 연속적으로 보이게 한다. 렌더링 위치와 판정 위치가 정확히 일치해야 하는 곳에서는 0을 사용한다.
  predict.attachAll("players", { mode: "lerp", fields: ["x", "y"], smoothMs: 65 });

  const input = room.input<MoveInput>({ mode: "reliable" });

    // 첫 번째 패치로 내 플레이어를 생성한다.
  await new Promise<void>((resolve) => room.onStateChange.once(() => resolve()));
  const self = room.state.players.get(room.sessionId);

  predict.reconciler(self, {
    input,
    fields: ["x", "y", "vx", "vy"],
    // 서버와 동일한 함수를 실행해 결과를 결정적으로 유지한다.
    step: (ctx, predicted, command) => stepEntity(predicted, command, ctx.dt),
  });

  statusEl.textContent = `Connected as ${room.sessionId}`;

  const nodes = new Map<string, HTMLElement>();
  const callbacks = Callbacks.get(room);

  callbacks.onAdd("players", (_player, sessionId) => {
    const node = document.createElement("div");
    node.className = sessionId === room.sessionId ? "player self" : "player";
    arenaEl.appendChild(node);
    nodes.set(sessionId, node);
  });

  callbacks.onRemove("players", (_player, sessionId) => {
    nodes.get(sessionId)?.remove();
    nodes.delete(sessionId);
  });

  room.onLeave(() => {
    statusEl.textContent = "Disconnected";
    nodes.forEach((node) => node.remove());
    nodes.clear();
  });

  function frame(now: number) {
    // 예측, 보간, 상태 보정을 진행하고 실행해야 할 고정 단계 수를 반환한다.
    // 입력 빈도가 모니터 주사율이 아니라 시뮬레이션 속도를 따르게 한다.
    const steps = predict.tick(now);

    for (let i = 0; i < steps; i++) {
      input.data.moveX = axis(["a", "arrowleft"], ["d", "arrowright"]);
      input.data.moveY = axis(["w", "arrowup"], ["s", "arrowdown"]);
      input.send();
    }

    for (const [sessionId, player] of room.state.players) {
      const node = nodes.get(sessionId);
      if (!node) { continue; }
      // 내 플레이어는 예측하고 다른 플레이어는 보간해, 어느 경우든 한 번만 읽는다.
      node.style.transform = `translate(${predict.value(player, "x")}px, ${predict.value(player, "y")}px)`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((e) => {
  console.error(e);
  statusEl.textContent = "Could not connect";
});
