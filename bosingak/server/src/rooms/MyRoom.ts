import { Room, Client, CloseCode, type StepContext } from "colyseus";
import { MyRoomState, Player, MoveInput } from "./schema/MyRoomState.js";
import { stepEntity } from "../shared/movement.js";
import {
  TICK_RATE,
  ARENA_WIDTH,
  ARENA_HEIGHT,
  MAX_ROOM_CLIENTS,
  WORLD_BOUNDS,
  PLAYER_STATES,
  MAX_ROPES,
  ROPE_CONFIGS,
} from "../shared/constants.js";
import { sanitizeNickname, clampCoordinate } from "../shared/security.js";

interface JoinOptions {
  nickname?: string;
  [key: string]: unknown;
}

interface UpdatePositionMessage {
  x?: number;
  y?: number;
  z?: number;
  rotationY?: number;
  state?: string;
}

export class MyRoom extends Room<{ state: MyRoomState; input: MoveInput }> {
  // Up to 100 players in one virtual Bosingak space as planned
  maxClients = MAX_ROOM_CLIENTS;
  state = new MyRoomState();

  /**
   * Per-client input buffer for 2D/prediction fallback
   */
  inputs = this.defineInput(MoveInput, {
    bufferMaxSize: 64,
    sanitize: { moveX: [-1, 1], moveY: [-1, 1] },
  });

  private joinCount = 0;

  onCreate(options: unknown) {
    this.state.weather = "CLEAR";
    this.state.bellRungCount = 0;
    this.state.serverTime = Date.now();

    this.setFixedTimestep((ctx) => this.step(ctx), TICK_RATE);

    // Register 3D position synchronization message with security clamping
    this.onMessage("update_position", (client, message: UpdatePositionMessage) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      try {
        if (typeof message.x === "number") {
          player.x = clampCoordinate(message.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, player.x);
        }
        if (typeof message.y === "number") {
          player.y = clampCoordinate(message.y, WORLD_BOUNDS.minY, WORLD_BOUNDS.maxY, player.y);
        }
        if (typeof message.z === "number") {
          player.z = clampCoordinate(message.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ, player.z);
        }
        if (typeof message.rotationY === "number" && Number.isFinite(message.rotationY)) {
          player.rotationY = message.rotationY;
        }
        if (typeof message.state === "string" && message.state in PLAYER_STATES) {
          player.state = message.state;
        }
      } catch (err) {
        console.error(`[MyRoom] Error updating position for ${client.sessionId}:`, err);
      }
    });

    // Register nickname change message with sanitization
    this.onMessage("set_nickname", (client, newNickname: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      player.nickname = sanitizeNickname(newNickname);
    });

    // Register state change message (e.g. PRAYING, IDLE)
    this.onMessage("set_state", (client, newState: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      if (typeof newState === "string" && newState in PLAYER_STATES) {
        player.state = newState;
      }
    });

    // DAY 9: Grab rope interaction (Max 5 players, server authority)
    this.onMessage("grab_rope", (client, message?: { ropeIndex?: number }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      if (player.isHoldingRope) {
        client.send("rope_grab_result", {
          success: false,
          reason: "이미 줄을 잡고 있습니다.",
          ropeIndex: player.ropeIndex,
        });
        return;
      }

      // Collect occupied ropes
      const occupiedRopes = new Map<number, string>();
      for (const [sId, p] of this.state.players) {
        if (p.isHoldingRope && p.ropeIndex >= 0 && p.ropeIndex < MAX_ROPES) {
          occupiedRopes.set(p.ropeIndex, sId);
        }
      }

      // Enforce 5 players maximum limit
      if (occupiedRopes.size >= MAX_ROPES) {
        client.send("rope_grab_result", {
          success: false,
          reason: "최대 5명까지만 줄을 잡을 수 있습니다.",
        });
        return;
      }

      let targetIndex = typeof message?.ropeIndex === "number" ? message.ropeIndex : -1;
      if (targetIndex < 0 || targetIndex >= MAX_ROPES || occupiedRopes.has(targetIndex)) {
        // Find first available slot (0 -> 1 -> 2 -> 3 -> 4)
        for (let i = 0; i < MAX_ROPES; i++) {
          if (!occupiedRopes.has(i)) {
            targetIndex = i;
            break;
          }
        }
      }

      if (targetIndex < 0 || targetIndex >= MAX_ROPES || occupiedRopes.has(targetIndex)) {
        client.send("rope_grab_result", {
          success: false,
          reason: "사용 가능한 줄이 없습니다.",
        });
        return;
      }

      const ropeCfg = ROPE_CONFIGS[targetIndex];
      player.isHoldingRope = true;
      player.ropeIndex = targetIndex;
      player.state = PLAYER_STATES.HOLDING_ROPE;
      player.x = ropeCfg.x;
      player.y = ropeCfg.y;
      player.z = ropeCfg.z;
      player.rotationY = Math.PI; // Face north (-Z) towards the bell

      client.send("rope_grab_result", {
        success: true,
        ropeIndex: targetIndex,
      });

      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "grab",
        ropeIndex: targetIndex,
      });
    });

    // DAY 9: Release rope interaction
    this.onMessage("release_rope", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.isHoldingRope) return;

      const prevIndex = player.ropeIndex;
      player.isHoldingRope = false;
      player.ropeIndex = -1;
      player.state = PLAYER_STATES.IDLE;

      client.send("rope_release_result", { success: true });

      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "release",
        ropeIndex: prevIndex,
      });
    });

    // DAY 10: 1-Player Bell Striking Timing Momentum Input
    this.onMessage(
      "bell_swing_input",
      (client, message?: { swingStep?: number; quality?: string }) => {
        const player = this.state.players.get(client.sessionId);
        if (!player || !player.isHoldingRope) return;

        const quality = message?.quality || "GOOD";
        const step = message?.swingStep ?? 1;

        // Broadcast swing event for cooperative and spectator visualization
        this.broadcast("bell_swing_event", {
          sessionId: client.sessionId,
          nickname: player.nickname,
          ropeIndex: player.ropeIndex,
          swingStep: step,
          quality,
        });

        // 4 swings required to strike the bell
        if (step >= 4) {
          this.state.bellRungCount += 1;
          player.state = PLAYER_STATES.RINGING;

          this.broadcast("bell_strike", {
            sessionId: client.sessionId,
            bellRungCount: this.state.bellRungCount,
          });

          // Automatically release rope after bell ringing is complete
          this.clock.setTimeout(() => {
            const currentPlayer = this.state.players.get(client.sessionId);
            if (currentPlayer && currentPlayer.isHoldingRope) {
              const releasedRope = currentPlayer.ropeIndex;
              currentPlayer.isHoldingRope = false;
              currentPlayer.ropeIndex = -1;
              currentPlayer.state = PLAYER_STATES.IDLE;
              client.send("rope_release_result", { success: true, autoReleased: true });
              this.broadcast("rope_state_changed", {
                sessionId: client.sessionId,
                action: "release",
                ropeIndex: releasedRope,
              });
            }
          }, 1500);
        }
      }
    );

    // Heartbeat clock for weather and server time
    this.clock.setInterval(() => {
      this.state.serverTime = Date.now();
    }, 1000);
  }

  onJoin(client: Client, options?: JoinOptions) {
    const rawNickname = options?.nickname;
    const nickname = sanitizeNickname(rawNickname);

    // Deterministic spawn ring
    const angle = this.joinCount++ * 2.399963;
    const spawnZ = 12 + Math.cos(angle) * 4;

    const player = new Player({
      x: ARENA_WIDTH / 2 + Math.cos(angle) * 80, // for 2D compatibility tests
      y: 0,
      z: spawnZ,
      vx: 0,
      vy: 0,
      rotationY: Math.PI, // Facing the belfry (north)
      nickname,
      state: PLAYER_STATES.IDLE,
      isHoldingRope: false,
      ropeIndex: -1,
      hasCandle: false,
      joinedAt: Date.now(),
    });

    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client, code: CloseCode) {
    const player = this.state.players.get(client.sessionId);
    if (player && player.isHoldingRope) {
      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "release",
        ropeIndex: player.ropeIndex,
      });
    }
    this.state.players.delete(client.sessionId);
  }

  onDispose() {
    // Room cleanup
  }

  /**
   * Fixed physics step for input-predicted entities
   */
  private step(ctx: StepContext) {
    for (const [sessionId, player] of this.state.players) {
      const channel = this.inputs.get(sessionId);
      if (!channel) continue;

      for (const input of channel) {
        stepEntity(player, input, ctx.dt);
      }
    }
  }

  onDrop(client: Client, code: CloseCode) {
    this.allowReconnection(client, 30).catch(() => {});
  }

  onReconnect(client: Client) {
    // Reconnected
  }
}
