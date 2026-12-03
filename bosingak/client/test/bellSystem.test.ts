import test from "node:test";
import assert from "node:assert";
import {
  ROPE_CONFIGS,
  MAX_ROPES,
  REQUIRED_SWINGS_TO_STRIKE,
  ROPE_INTERACTION_RADIUS,
} from "../src/constants/index.ts";
import { useBellStore } from "../src/store/useBellStore.ts";

test("Bell System: Rope Configuration and 5-Player Limit Constants", () => {
  assert.strictEqual(ROPE_CONFIGS.length, 5, "Exactly 5 rope configs defined");
  assert.strictEqual(MAX_ROPES, 5, "Maximum 5 ropes constant");
  assert.strictEqual(REQUIRED_SWINGS_TO_STRIKE, 4, "4 momentum swings to strike bell");
  assert.ok(ROPE_INTERACTION_RADIUS > 0, "Interaction radius is positive");

  // 모든 줄의 ID와 좌표가 서로 다른지 확인한다.
  const ids = new Set(ROPE_CONFIGS.map((r) => r.id));
  assert.strictEqual(ids.size, 5, "All rope IDs are unique (0-4)");

  // 중앙 줄을 확인한다.
  const mainRope = ROPE_CONFIGS.find((r) => r.id === 0);
  assert.ok(mainRope);
  assert.strictEqual(mainRope.x, 0);
  assert.strictEqual(mainRope.z, 5.6);
});

test("Bell System (DAY 9): Grab and release rope state flow", () => {
  const store = useBellStore.getState();

  // 처음에는 줄을 잡고 있지 않다.
  store.setHoldingRope(false);
  assert.strictEqual(store.isHoldingRope, false);
  assert.strictEqual(store.currentRopeIndex, -1);
  assert.strictEqual(store.getOccupiedCount(), 0);

  // 0번 중앙 줄을 잡는다.
  store.setHoldingRope(true, 0);
  const stateAfterGrab = useBellStore.getState();
  assert.strictEqual(stateAfterGrab.isHoldingRope, true);
  assert.strictEqual(stateAfterGrab.currentRopeIndex, 0);
  assert.strictEqual(stateAfterGrab.getOccupiedCount(), 1);
  assert.strictEqual(stateAfterGrab.occupiedRopes[0]?.sessionId, "local");

  // 줄을 놓는다.
  stateAfterGrab.setHoldingRope(false);
  const stateAfterRelease = useBellStore.getState();
  assert.strictEqual(stateAfterRelease.isHoldingRope, false);
  assert.strictEqual(stateAfterRelease.currentRopeIndex, -1);
  assert.strictEqual(stateAfterRelease.getOccupiedCount(), 0);
});

test("Bell System (DAY 9): Multi-player occupancy tracking up to 5 slots", () => {
  const store = useBellStore.getState();
  store.setHoldingRope(false);

  // 다른 플레이어가 나머지 줄 4개를 잡는다.
  for (let i = 1; i < 5; i++) {
    store.setOccupant(i, {
      sessionId: `session_${i}`,
      nickname: `플레이어_${i}`,
    });
  }

  assert.strictEqual(store.getOccupiedCount(), 4);

  // 남은 0번 줄을 잡는다.
  store.setHoldingRope(true, 0);
  assert.strictEqual(store.getOccupiedCount(), 5);

  // 원격 플레이어 한 명의 줄 점유를 해제한다.
  store.clearOccupantBySession("session_2");
  assert.strictEqual(store.getOccupiedCount(), 4);
  assert.strictEqual(useBellStore.getState().occupiedRopes[2], null);

  // 테스트 상태를 초기화한다.
  store.setHoldingRope(false);
  for (let i = 0; i < 5; i++) {
    store.setOccupant(i, null);
  }
});

test("Bell System (DAY 10): 1-Player swing momentum accumulation and bell strike", () => {
  const store = useBellStore.getState();
  store.setHoldingRope(true, 0);

  assert.strictEqual(useBellStore.getState().swingStep, 0);

  // 첫 번째 흔들기: GOOD
  const strike1 = store.recordSwing("GOOD");
  assert.strictEqual(strike1, false, "Not striking on 1st swing");
  assert.strictEqual(useBellStore.getState().swingStep, 1);
  assert.strictEqual(useBellStore.getState().lastQuality, "GOOD");

  // 두 번째 흔들기: MISS (반동 단계가 증가하지 않아야 한다.)
  const strike2 = store.recordSwing("MISS");
  assert.strictEqual(strike2, false, "Not striking on miss");
  assert.strictEqual(useBellStore.getState().swingStep, 1, "Swing step stays at 1 on miss");
  assert.strictEqual(useBellStore.getState().lastQuality, "MISS");

  // 세 번째 흔들기: PERFECT
  const strike3 = store.recordSwing("PERFECT");
  assert.strictEqual(strike3, false);
  assert.strictEqual(useBellStore.getState().swingStep, 2);

  // 네 번째 흔들기: GOOD
  const strike4 = store.recordSwing("GOOD");
  assert.strictEqual(strike4, false);
  assert.strictEqual(useBellStore.getState().swingStep, 3);

  // 다섯 번째 흔들기(네 번째 성공): PERFECT로 종이 울린다.
  const initialBellCount = useBellStore.getState().bellRungCount;
  const strike5 = store.recordSwing("PERFECT");
  assert.strictEqual(strike5, true, "Strikes bell on 4th successful swing");
  assert.strictEqual(useBellStore.getState().swingStep, 4);
  assert.strictEqual(useBellStore.getState().bellRungCount, initialBellCount + 1);
  assert.strictEqual(useBellStore.getState().isBellRinging, true);

  // 테스트 상태를 초기화한다.
  store.setHoldingRope(false);
});

test("Bell System (DAY 10): Server bell strike sync avoids double-counting self strikes", () => {
  const store = useBellStore.getState();
  store.setBellRungCount(0);
  store.setHoldingRope(true, 0);

  // 로컬 흔들기 4회 성공을 재현한다. 종 울림 횟수는 1이 된다.
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  assert.strictEqual(useBellStore.getState().bellRungCount, 1);

  // 서버가 내 bell_strike 횟수 1을 되돌려 보내도 2로 중복 증가하면 안 된다.
  store.syncRemoteBellStrike(1, true);
  assert.strictEqual(useBellStore.getState().bellRungCount, 1);

  // 원격 플레이어가 종을 치면 서버 횟수 2로 갱신하고 울림 상태를 시작한다.
  store.syncRemoteBellStrike(2, false);
  assert.strictEqual(useBellStore.getState().bellRungCount, 2);
  assert.strictEqual(useBellStore.getState().isBellRinging, true);

  // 테스트 상태를 초기화한다.
  store.setHoldingRope(false);
});
