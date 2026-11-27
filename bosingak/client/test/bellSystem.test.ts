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

  // Verify all ropes have unique IDs and coordinates
  const ids = new Set(ROPE_CONFIGS.map((r) => r.id));
  assert.strictEqual(ids.size, 5, "All rope IDs are unique (0-4)");

  // Center main rope check
  const mainRope = ROPE_CONFIGS.find((r) => r.id === 0);
  assert.ok(mainRope);
  assert.strictEqual(mainRope.x, 0);
  assert.strictEqual(mainRope.z, 5.6);
});

test("Bell System (DAY 9): Grab and release rope state flow", () => {
  const store = useBellStore.getState();

  // Initially not holding rope
  store.setHoldingRope(false);
  assert.strictEqual(store.isHoldingRope, false);
  assert.strictEqual(store.currentRopeIndex, -1);
  assert.strictEqual(store.getOccupiedCount(), 0);

  // Grab rope index 0 (Center rope)
  store.setHoldingRope(true, 0);
  const stateAfterGrab = useBellStore.getState();
  assert.strictEqual(stateAfterGrab.isHoldingRope, true);
  assert.strictEqual(stateAfterGrab.currentRopeIndex, 0);
  assert.strictEqual(stateAfterGrab.getOccupiedCount(), 1);
  assert.strictEqual(stateAfterGrab.occupiedRopes[0]?.sessionId, "local");

  // Release rope
  stateAfterGrab.setHoldingRope(false);
  const stateAfterRelease = useBellStore.getState();
  assert.strictEqual(stateAfterRelease.isHoldingRope, false);
  assert.strictEqual(stateAfterRelease.currentRopeIndex, -1);
  assert.strictEqual(stateAfterRelease.getOccupiedCount(), 0);
});

test("Bell System (DAY 9): Multi-player occupancy tracking up to 5 slots", () => {
  const store = useBellStore.getState();
  store.setHoldingRope(false);

  // Occupy 4 other ropes with remote players
  for (let i = 1; i < 5; i++) {
    store.setOccupant(i, {
      sessionId: `session_${i}`,
      nickname: `플레이어_${i}`,
    });
  }

  assert.strictEqual(store.getOccupiedCount(), 4);

  // Grab remaining rope 0
  store.setHoldingRope(true, 0);
  assert.strictEqual(store.getOccupiedCount(), 5);

  // Clear one remote player
  store.clearOccupantBySession("session_2");
  assert.strictEqual(store.getOccupiedCount(), 4);
  assert.strictEqual(useBellStore.getState().occupiedRopes[2], null);

  // Cleanup
  store.setHoldingRope(false);
  for (let i = 0; i < 5; i++) {
    store.setOccupant(i, null);
  }
});

test("Bell System (DAY 10): 1-Player swing momentum accumulation and bell strike", () => {
  const store = useBellStore.getState();
  store.setHoldingRope(true, 0);

  assert.strictEqual(useBellStore.getState().swingStep, 0);

  // 1st Swing: GOOD
  const strike1 = store.recordSwing("GOOD");
  assert.strictEqual(strike1, false, "Not striking on 1st swing");
  assert.strictEqual(useBellStore.getState().swingStep, 1);
  assert.strictEqual(useBellStore.getState().lastQuality, "GOOD");

  // 2nd Swing: MISS (momentum should not increase)
  const strike2 = store.recordSwing("MISS");
  assert.strictEqual(strike2, false, "Not striking on miss");
  assert.strictEqual(useBellStore.getState().swingStep, 1, "Swing step stays at 1 on miss");
  assert.strictEqual(useBellStore.getState().lastQuality, "MISS");

  // 3rd Swing: PERFECT
  const strike3 = store.recordSwing("PERFECT");
  assert.strictEqual(strike3, false);
  assert.strictEqual(useBellStore.getState().swingStep, 2);

  // 4th Swing: GOOD
  const strike4 = store.recordSwing("GOOD");
  assert.strictEqual(strike4, false);
  assert.strictEqual(useBellStore.getState().swingStep, 3);

  // 5th Swing (4th successful swing): PERFECT -> triggers bell strike!
  const initialBellCount = useBellStore.getState().bellRungCount;
  const strike5 = store.recordSwing("PERFECT");
  assert.strictEqual(strike5, true, "Strikes bell on 4th successful swing");
  assert.strictEqual(useBellStore.getState().swingStep, 4);
  assert.strictEqual(useBellStore.getState().bellRungCount, initialBellCount + 1);
  assert.strictEqual(useBellStore.getState().isBellRinging, true);

  // Cleanup
  store.setHoldingRope(false);
});

test("Bell System (DAY 10): Server bell strike sync avoids double-counting self strikes", () => {
  const store = useBellStore.getState();
  store.setBellRungCount(0);
  store.setHoldingRope(true, 0);

  // Simulate 4 local swings completing strike (bellRungCount becomes 1)
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  store.recordSwing("PERFECT");
  assert.strictEqual(useBellStore.getState().bellRungCount, 1);

  // Server echoes bell_strike for self with bellRungCount: 1 -> must NOT double-increment to 2
  store.syncRemoteBellStrike(1, true);
  assert.strictEqual(useBellStore.getState().bellRungCount, 1);

  // Remote player strikes bell -> updates to server count 2 and triggers ringing state
  store.syncRemoteBellStrike(2, false);
  assert.strictEqual(useBellStore.getState().bellRungCount, 2);
  assert.strictEqual(useBellStore.getState().isBellRinging, true);

  // Cleanup
  store.setHoldingRope(false);
});
