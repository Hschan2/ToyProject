import assert from "assert";
import { ColyseusTestServer, boot } from "@colyseus/testing";
import appConfig from "../src/app.config.js";
import { MyRoomState, type MoveInput } from "../src/rooms/schema/MyRoomState.js";
import { PLAYER_SPEED, TICK_RATE, PLAYER_STATES, WORLD_BOUNDS } from "../src/shared/constants.js";
import { computePendulumNeedlePosition } from "../src/shared/bellTiming.js";

describe("Bosingak Colyseus Server Test Suite", () => {
  let colyseus: ColyseusTestServer<typeof appConfig>;

  before(async () => {
    colyseus = await boot(appConfig);
  });

  after(async () => {
    await colyseus.shutdown();
  });

  beforeEach(async () => {
    await colyseus.cleanup();
  });

  it("advances a player from its buffered input", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client1 = await colyseus.connectTo(room);

    const player = room.state.players.get(client1.sessionId);
    assert.ok(player, "a Player is created on join");
    const startX = player.x;

    const input = client1.input<MoveInput>({ mode: "reliable" });
    input.data.moveX = 1;
    input.data.moveY = 0;
    input.send();

    await room.waitForNextMessage();  // the input reaches the server
    await room.waitForNextTimestep(); // the step that consumes it runs

    assert.ok(player.x > startX, "the buffered input advanced the player");
  });

  it("clamps input that is out of range", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client1 = await colyseus.connectTo(room);

    const player = room.state.players.get(client1.sessionId);
    const startX = player.x;

    const input = client1.input<MoveInput>({ mode: "reliable" });
    input.data.moveX = 100 as any;
    input.send();

    await room.waitForNextMessage();
    await room.waitForNextTimestep();

    assert.strictEqual(player.x, startX + PLAYER_SPEED * (1 / TICK_RATE));
  });

  it("sanitizes malicious nicknames to prevent XSS", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client = await colyseus.connectTo(room, {
      nickname: "<script>alert('xss')</script>보신각",
    });

    const player = room.state.players.get(client.sessionId);
    assert.ok(player, "Player is present in room");
    assert.ok(!player.nickname.includes("<script>"), "Tags are completely removed");
    assert.ok(player.nickname.includes("보신각"), "Valid Korean text is preserved");
  });

  it("updates and clamps 3D position safely", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client = await colyseus.connectTo(room, { nickname: "테스터" });

    const player = room.state.players.get(client.sessionId);
    assert.ok(player, "Player exists");

    // Send valid 3D coordinates
    client.send("update_position", {
      x: 12.5,
      y: 0,
      z: -18.2,
      rotationY: Math.PI / 4,
      state: PLAYER_STATES.WALKING,
    });

    await room.waitForNextMessage();

    assert.strictEqual(player.x, 12.5);
    assert.strictEqual(player.y, 0);
    assert.strictEqual(player.z, -18.2);
    assert.strictEqual(player.rotationY, Math.PI / 4);
    assert.strictEqual(player.state, PLAYER_STATES.WALKING);

    // Send extreme out-of-world coordinates (anti-exploit test)
    client.send("update_position", {
      x: 999999,
      z: -999999,
    });

    await room.waitForNextMessage();

    assert.strictEqual(player.x, WORLD_BOUNDS.maxX);
    assert.strictEqual(player.z, WORLD_BOUNDS.minZ);
  });

  it("handles player state updates and leave events", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client = await colyseus.connectTo(room, { nickname: "기도자" });

    const player = room.state.players.get(client.sessionId);
    assert.ok(player);

    client.send("set_state", PLAYER_STATES.PRAYING);
    await room.waitForNextMessage();
    assert.strictEqual(player.state, PLAYER_STATES.PRAYING);

    assert.strictEqual(room.state.players.size, 1);
    await client.leave();
    assert.strictEqual(room.state.players.size, 0);
  });

  it("synchronizes prayer, candle, movement, and animation state to room observers (DAY 16)", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const actor = await colyseus.connectTo(room, { nickname: "행동 테스트" });
    const observer = await colyseus.connectTo(room, { nickname: "관람자" });
    const player = room.state.players.get(actor.sessionId);
    assert.ok(player);

    actor.send("start_prayer", { prayerType: "BUDDHIST" });
    await room.waitForNextMessage();
    assert.strictEqual(room.state.players.get(actor.sessionId)?.state, PLAYER_STATES.PRAYING);
    assert.strictEqual(room.state.players.get(actor.sessionId)?.prayerType, "BUDDHIST");
    assert.ok(room.state.players.has(observer.sessionId));

    actor.send("stop_prayer");
    await room.waitForNextMessage();
    actor.send("set_candle", { hasCandle: true });
    await room.waitForNextMessage();
    actor.send("update_position", { x: 3, z: -4, rotationY: 1.2, state: PLAYER_STATES.WALKING });
    await room.waitForNextMessage();

    const synced = room.state.players.get(actor.sessionId);
    assert.strictEqual(synced?.hasCandle, true);
    assert.strictEqual(synced?.x, 3);
    assert.strictEqual(synced?.z, -4);
    assert.strictEqual(synced?.rotationY, 1.2);
    assert.strictEqual(synced?.state, PLAYER_STATES.WALKING);
  });

  it("runs the DAY 19 multiplayer integration flow with multiple connected clients", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const first = await colyseus.connectTo(room, { nickname: "integration-first" });
    const second = await colyseus.connectTo(room, { nickname: "integration-second" });
    const observer = await colyseus.connectTo(room, { nickname: "integration-observer" });
    const firstPlayer = room.state.players.get(first.sessionId);
    const secondPlayer = room.state.players.get(second.sessionId);
    assert.ok(firstPlayer && secondPlayer);
    assert.strictEqual(room.state.players.size, 3, "multiple clients share one room");

    first.send("update_position", { x: 6, z: -8, state: PLAYER_STATES.WALKING });
    await room.waitForNextMessage();
    assert.strictEqual(room.state.players.get(first.sessionId)?.x, 6, "movement is applied to shared state");

    const prayerEvent = observer.waitForMessage("player_prayer_changed");
    first.send("start_prayer", { prayerType: "BUDDHIST" });
    const prayer = await prayerEvent;
    assert.strictEqual(prayer.sessionId, first.sessionId, "another client receives prayer updates");
    assert.strictEqual(room.state.players.get(first.sessionId)?.prayerType, "BUDDHIST");

    first.send("stop_prayer");
    await room.waitForNextMessage();
    first.send("set_candle", { hasCandle: true });
    await room.waitForNextMessage();
    assert.strictEqual(room.state.players.get(first.sessionId)?.hasCandle, true, "candle state is shared");

    const grabBroadcast = observer.waitForMessage("rope_state_changed");
    first.send("grab_rope", { ropeIndex: 0 });
    const grabbed = await grabBroadcast;
    assert.strictEqual(grabbed.sessionId, first.sessionId);
    assert.strictEqual(grabbed.action, "grab");
    assert.strictEqual(room.state.players.get(first.sessionId)?.hasCandle, false, "grabbing a rope puts down the candle");

    const secondGrabBroadcast = observer.waitForMessage("rope_state_changed");
    second.send("grab_rope", { ropeIndex: 1 });
    assert.strictEqual((await secondGrabBroadcast).sessionId, second.sessionId);

    const releaseBroadcast = observer.waitForMessage("rope_state_changed");
    await first.leave();
    const released = await releaseBroadcast;
    assert.strictEqual(released.sessionId, first.sessionId, "leaving frees the held rope for everyone");
    assert.strictEqual(room.state.players.has(first.sessionId), false);
    assert.strictEqual(room.state.players.get(second.sessionId)?.isHoldingRope, true);

    await second.leave();
    await observer.leave();
  });

  it("shares rope assignment and cooperative swing progress in the room schema (DAY 17)", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const first = await colyseus.connectTo(room);
    const second = await colyseus.connectTo(room);

    first.send("grab_rope", { ropeIndex: 1 });
    await room.waitForNextMessage();
    second.send("grab_rope", { ropeIndex: 3 });
    await room.waitForNextMessage();

    assert.strictEqual(room.state.players.get(first.sessionId)?.ropeIndex, 1);
    assert.strictEqual(room.state.players.get(second.sessionId)?.ropeIndex, 3);
    assert.strictEqual(room.state.players.get(first.sessionId)?.isHoldingRope, true);
    assert.strictEqual(room.state.players.get(second.sessionId)?.isHoldingRope, true);
  });

  it("handles rope grabbing and enforces maximum 5 players limit (DAY 9)", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const clients = [];

    // Connect 5 clients
    for (let i = 0; i < 5; i++) {
      const c = await colyseus.connectTo(room, { nickname: `타종참여자_${i + 1}` });
      clients.push(c);
    }

    // All 5 clients grab a rope
    for (let i = 0; i < 5; i++) {
      const waitGrab = room.waitForMessage("grab_rope");
      clients[i].send("grab_rope", { ropeIndex: i });
      await waitGrab;
    }

    // Verify all 5 have distinct ropes, HOLDING_ROPE state, and face north towards the bell
    const assignedRopes = new Set<number>();
    for (const [_, player] of room.state.players) {
      assert.strictEqual(player.isHoldingRope, true);
      assert.strictEqual(player.state, PLAYER_STATES.HOLDING_ROPE);
      assert.strictEqual(player.rotationY, Math.PI, "Player faces north towards the bell");
      assignedRopes.add(player.ropeIndex);
    }
    assert.strictEqual(assignedRopes.size, 5, "All 5 rope slots are occupied");

    // 6th client joins and attempts to grab a rope
    const client6 = await colyseus.connectTo(room, { nickname: "대기자_6" });
    const waitRejectedGrab = room.waitForMessage("grab_rope");
    client6.send("grab_rope");
    await waitRejectedGrab;

    const player6 = room.state.players.get(client6.sessionId);
    assert.strictEqual(player6?.isHoldingRope, false, "6th player cannot grab rope when 5 are holding");
    assert.strictEqual(player6?.ropeIndex, -1);

    // 1st client releases rope
    const waitRelease = room.waitForMessage("release_rope");
    clients[0].send("release_rope");
    await waitRelease;

    const player1 = room.state.players.get(clients[0].sessionId);
    assert.strictEqual(player1?.isHoldingRope, false);
    assert.strictEqual(player1?.ropeIndex, -1);

    // 6th client can now grab the freed rope
    const waitAcceptedGrab = room.waitForMessage("grab_rope");
    client6.send("grab_rope");
    await waitAcceptedGrab;
    assert.strictEqual(player6?.isHoldingRope, true);
    assert.strictEqual(player6?.ropeIndex, 0);
  });

  it("judges synchronized swing timing and strikes after four successful rounds (DAY 11-12)", async () => {
    const room = await colyseus.createRoom<MyRoomState>("my_room", {});
    const client = await colyseus.connectTo(room, { nickname: "단독타종자" });

    const observer = await colyseus.connectTo(room, { nickname: "bell-observer" });
    const observerStrike = observer.waitForMessage("bell_strike");
    const firstRoundPromise = client.waitForMessage("coop_round_state");
    const waitGrab = room.waitForMessage("grab_rope");
    client.send("grab_rope", { ropeIndex: 0 });
    await waitGrab;
    let roundState = await firstRoundPromise;

    const player = room.state.players.get(client.sessionId);
    assert.ok(player?.isHoldingRope);
    assert.strictEqual(player?.ropeIndex, 0);
    assert.strictEqual(player?.rotationY, Math.PI);

    const initialBellCount = room.state.bellRungCount;

    // Submit a position that matches the shared server pendulum phase.
    for (let step = 1; step <= 4; step++) {
      let needlePos = computePendulumNeedlePosition(Date.now(), roundState.cycleStartTime, roundState.swingStep);
      while (needlePos < 0.46 || needlePos > 0.54) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        needlePos = computePendulumNeedlePosition(Date.now(), roundState.cycleStartTime, roundState.swingStep);
      }

      const waitSwing = room.waitForMessage("bell_swing_input");
      const nextRoundPromise = step < 4 ? client.waitForMessage("coop_round_state") : null;
      const resultPromise = step === 4 ? client.waitForMessage("coop_round_result") : null;
      client.send("bell_swing_input", {
        roundId: roundState.roundId,
        swingStep: roundState.swingStep,
        needlePos,
      });
      await waitSwing;
      if (nextRoundPromise) roundState = await nextRoundPromise;
      if (step < 4) assert.strictEqual(room.state.bellRungCount, initialBellCount);
      if (resultPromise) {
        const result = await resultPromise;
        assert.strictEqual(result.success, true, "server accepts a position in the timing zone");
        assert.strictEqual(result.bellStrike, true, "fourth successful round strikes the bell");
      }
    }

    assert.strictEqual(room.state.bellRungCount, initialBellCount + 1, "Bell count increments at 4th swing");
    assert.strictEqual(player?.state, PLAYER_STATES.RINGING, "Player enters RINGING state");
    assert.strictEqual((await observerStrike).bellRungCount, initialBellCount + 1, "another client receives the bell strike");
  });
});
