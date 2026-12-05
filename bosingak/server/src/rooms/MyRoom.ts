import { Room, Client, CloseCode, type Delayed, type StepContext } from "colyseus";
import { MyRoomState, Player, MoveInput } from "./schema/MyRoomState.js";
import { stepEntity } from "../shared/movement.js";
import {
  TICK_RATE,
  ARENA_WIDTH,
  ARENA_HEIGHT,
  MAX_ROOM_CLIENTS,
  WORLD_BOUNDS,
  PLAYER_STATES,
  VALID_PRAYER_TYPES,
  MAX_ROPES,
  ROPE_CONFIGS,
  REQUIRED_SWINGS_TO_STRIKE,
  TIMING_CONFIG,
  type TimingQuality,
} from "../shared/constants.js";
import { evaluateServerTimingWithTolerance } from "../shared/bellTiming.js";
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
  prayerType?: string;
}

interface BellSwingInputMessage {
  roundId?: number;
  swingStep?: number;
  needlePos?: number;
  quality?: string;
}

interface SwingSubmission {
  sessionId: string;
  nickname: string;
  ropeIndex: number;
  quality: TimingQuality;
  needlePos: number;
  timedOut?: boolean;
}

export class MyRoom extends Room<{ state: MyRoomState; input: MoveInput }> {
  // 기획에 따라 가상 보신각 공간에 최대 100명 입장
  maxClients = MAX_ROOM_CLIENTS;
  state = new MyRoomState();

  /**
   * 2D 및 예측 대체 처리에 사용하는 클라이언트별 입력 버퍼
   */
  inputs = this.defineInput(MoveInput, {
    bufferMaxSize: 64,
    sanitize: { moveX: [-1, 1], moveY: [-1, 1] },
  });

  private joinCount = 0;

    // DAY 11~12: 협동 종 치기 라운드 상태
  private roundActive = false;
  private cycleStartTime = 0;
  private isBellStriking = false;
  private roundParticipants = new Set<string>();
  private roundSubmissions = new Map<string, SwingSubmission>();
  private collectTimer: Delayed | null = null;
  private autoReleaseTimer: Delayed | null = null;
  private weatherTimer: Delayed | null = null;

  private async refreshWeather() {
    try {
      const url = "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=weather_code&timezone=Asia%2FSeoul";
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
      const payload = await response.json() as { current?: { weather_code?: unknown } };
      const code = payload.current?.weather_code;
      if (typeof code !== "number" || !Number.isFinite(code)) throw new Error("Missing weather code");
      const weather = code >= 71 && code <= 77 || code === 85 || code === 86 ? "SNOW"
        : code >= 51 && code <= 67 || code >= 80 && code <= 82 || code >= 95 && code <= 99 ? "RAIN"
        : code === 1 || code === 2 || code === 3 || code === 45 || code === 48 ? "CLOUDY"
        : "CLEAR";
      this.state.weather = weather;
      this.state.weatherUpdatedAt = Date.now();
    } catch (error) {
      // 마지막으로 확인한 값을 유지한다. 새 방은 CLEAR 상태에서 시작한다.
      console.warn("[MyRoom] Weather refresh failed; keeping last known weather:", error);
    }
  }

  private clearCollectTimer() {
    if (this.collectTimer) {
      this.collectTimer.clear();
      this.collectTimer = null;
    }
  }

  private clearAutoReleaseTimer() {
    if (this.autoReleaseTimer) {
      this.autoReleaseTimer.clear();
      this.autoReleaseTimer = null;
    }
  }

  private getRopeHolders(): Array<{ sessionId: string; player: Player }> {
    const holders: Array<{ sessionId: string; player: Player }> = [];
    for (const [sessionId, player] of this.state.players) {
      if (player.isHoldingRope && player.ropeIndex >= 0 && player.ropeIndex < MAX_ROPES) {
        holders.push({ sessionId, player });
      }
    }
    holders.sort((a, b) => a.player.ropeIndex - b.player.ropeIndex);
    return holders;
  }

  private buildCoopRoundPayload() {
    const holders = this.getRopeHolders();
    return {
      active: this.roundActive,
      roundId: this.state.coopRoundId,
      swingStep: this.state.swingStep,
      cycleStartTime: this.cycleStartTime,
      serverNow: Date.now(),
      participantCount: holders.length,
      participants: holders.map(({ sessionId, player }) => ({
        sessionId,
        nickname: player.nickname,
        ropeIndex: player.ropeIndex,
      })),
    };
  }

  private startNewCoopRound(preserveStep = true) {
    this.clearCollectTimer();
    this.roundSubmissions.clear();

    const holders = this.getRopeHolders();
    if (holders.length === 0 || this.isBellStriking) {
      this.roundActive = false;
      this.roundParticipants.clear();
      if (!preserveStep) {
        this.state.swingStep = 0;
      }
      this.broadcast("coop_round_state", this.buildCoopRoundPayload());
      return;
    }

    this.state.coopRoundId += 1;
    this.roundActive = true;
    this.cycleStartTime = Date.now();
    this.roundParticipants = new Set(holders.map((h) => h.sessionId));
    this.broadcast("coop_round_state", this.buildCoopRoundPayload());
  }

  private resolveCoopRound(timedOut = false) {
    this.clearCollectTimer();
    if (!this.roundActive) return;

    const results: SwingSubmission[] = [];
    for (const sessionId of this.roundParticipants) {
      const sub = this.roundSubmissions.get(sessionId);
      if (sub) {
        results.push(sub);
      } else {
        const player = this.state.players.get(sessionId);
        if (player && player.isHoldingRope) {
          results.push({
            sessionId,
            nickname: player.nickname,
            ropeIndex: player.ropeIndex,
            quality: "MISS",
            needlePos: 0,
            timedOut,
          });
        }
      }
    }

    if (results.length === 0) {
      this.startNewCoopRound(false);
      return;
    }

    const allSucceeded = results.every((r) => r.quality !== "MISS");

    if (allSucceeded) {
      this.state.swingStep = Math.min(REQUIRED_SWINGS_TO_STRIKE, this.state.swingStep + 1);
      const bellStrike = this.state.swingStep >= REQUIRED_SWINGS_TO_STRIKE;

      this.broadcast("coop_round_result", {
        roundId: this.state.coopRoundId,
        success: true,
        swingStep: this.state.swingStep,
        results,
        bellStrike,
      });

      if (bellStrike) {
        this.isBellStriking = true;
        this.roundActive = false;
        this.state.bellRungCount += 1;

        const holders = this.getRopeHolders();
        for (const { player } of holders) {
          player.state = PLAYER_STATES.RINGING;
        }

        this.broadcast("bell_strike", {
          sessionId: results[0].sessionId,
          participants: holders.map((h) => h.sessionId),
          bellRungCount: this.state.bellRungCount,
        });

        this.clearAutoReleaseTimer();
        this.autoReleaseTimer = this.clock.setTimeout(() => {
          this.autoReleaseTimer = null;
          const currentHolders = this.getRopeHolders();
          for (const { sessionId, player } of currentHolders) {
            const releasedRope = player.ropeIndex;
            player.isHoldingRope = false;
            player.ropeIndex = -1;
            player.state = PLAYER_STATES.IDLE;

            const client = this.clients.find((c) => c.sessionId === sessionId);
            if (client) {
              client.send("rope_release_result", { success: true, autoReleased: true });
            }
            this.broadcast("rope_state_changed", {
              sessionId,
              action: "release",
              ropeIndex: releasedRope,
            });
          }
          this.state.swingStep = 0;
          this.isBellStriking = false;
          this.startNewCoopRound(false);
        }, 1800);
      } else {
        this.startNewCoopRound(true);
      }
    } else {
      // 한 명 이상 놓친 경우 이전 swingStep은 유지하고 실패한 단계만 재시도
      this.broadcast("coop_round_result", {
        roundId: this.state.coopRoundId,
        success: false,
        swingStep: this.state.swingStep,
        results,
        bellStrike: false,
      });
      this.startNewCoopRound(true);
    }
  }

  onCreate(options: unknown) {
    this.state.weather = "CLEAR";
    this.state.weatherUpdatedAt = 0;
    this.state.bellRungCount = 0;
    this.state.swingStep = 0;
    this.state.coopRoundId = 0;
    this.state.serverTime = Date.now();
    void this.refreshWeather();
    this.weatherTimer = this.clock.setInterval(() => void this.refreshWeather(), 10 * 60 * 1000);

    this.setFixedTimestep((ctx) => this.step(ctx), TICK_RATE);

    // 보안 범위 제한을 적용해 3D 위치 동기화 메시지 등록
    this.onMessage("update_position", (client, message: UpdatePositionMessage) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      try {
        if (typeof message.x === "number") {
          const next = clampCoordinate(message.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, player.x);
          if (next !== player.x) player.x = next;
        }
        if (typeof message.y === "number") {
          const next = clampCoordinate(message.y, WORLD_BOUNDS.minY, WORLD_BOUNDS.maxY, player.y);
          if (next !== player.y) player.y = next;
        }
        if (typeof message.z === "number") {
          const next = clampCoordinate(message.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ, player.z);
          if (next !== player.z) player.z = next;
        }
        if (typeof message.rotationY === "number" && Number.isFinite(message.rotationY)) {
          if (message.rotationY !== player.rotationY) player.rotationY = message.rotationY;
        }
        if (typeof message.state === "string" && message.state in PLAYER_STATES) {
          if (player.state !== message.state) player.state = message.state;
          if (message.state === PLAYER_STATES.PRAYING) {
            if (typeof message.prayerType === "string" && VALID_PRAYER_TYPES.has(message.prayerType)) {
              if (player.prayerType !== message.prayerType) player.prayerType = message.prayerType;
            }
          } else {
            if (player.prayerType !== "") player.prayerType = "";
          }
        }
      } catch (err) {
        console.error(`[MyRoom] Error updating position for ${client.sessionId}:`, err);
      }
    });

    // 닉네임 정제 후 변경 메시지 등록
    this.onMessage("set_nickname", (client, newNickname: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      player.nickname = sanitizeNickname(newNickname);
    });

    // 상태 변경 메시지 등록(예: PRAYING, IDLE)
    this.onMessage("set_state", (client, newState: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      if (typeof newState === "string" && newState in PLAYER_STATES) {
        player.state = newState;
        if (newState !== PLAYER_STATES.PRAYING) {
          player.prayerType = "";
        }
      }
    });

    // 13일 차: 기도 시작 및 종료 동작
    this.onMessage("start_prayer", (client, message?: { prayerType?: string }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.isHoldingRope || player.hasCandle) return;

      const requested = typeof message?.prayerType === "string" ? message.prayerType : "";
      const prayerType = VALID_PRAYER_TYPES.has(requested) ? requested : "GENERAL";

      player.state = PLAYER_STATES.PRAYING;
      player.prayerType = prayerType;

      this.broadcast("player_prayer_changed", {
        sessionId: client.sessionId,
        state: PLAYER_STATES.PRAYING,
        prayerType,
      });
    });

    this.onMessage("stop_prayer", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      if (player.state === PLAYER_STATES.PRAYING) {
        player.state = PLAYER_STATES.IDLE;
      }
      player.prayerType = "";

      this.broadcast("player_prayer_changed", {
        sessionId: client.sessionId,
        state: player.state,
        prayerType: "",
      });
    });

    // 14일 차: 촛불 상태는 서버가 관리하며 줄 잡기·기도와 동시에 할 수 없음
    this.onMessage("set_candle", (client, message?: { hasCandle?: boolean }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof message?.hasCandle !== "boolean") return;
      if (message.hasCandle && player.isHoldingRope) return;

      player.hasCandle = message.hasCandle;
      if (message.hasCandle && player.state === PLAYER_STATES.PRAYING) {
        player.state = PLAYER_STATES.IDLE;
        player.prayerType = "";
        this.broadcast("player_prayer_changed", {
          sessionId: client.sessionId,
          state: PLAYER_STATES.IDLE,
          prayerType: "",
        });
      }
    });

    // 9·12일 차: 줄 잡기 상호작용(최대 5명, 서버에서 판정)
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

      if (this.isBellStriking) {
        client.send("rope_grab_result", {
          success: false,
          reason: "대종 타종이 진행 중입니다. 잠시 후 다시 시도해주세요.",
        });
        return;
      }

      // 점유 중인 줄 확인
      const occupiedRopes = new Map<number, string>();
      for (const [sId, p] of this.state.players) {
        if (p.isHoldingRope && p.ropeIndex >= 0 && p.ropeIndex < MAX_ROPES) {
          occupiedRopes.set(p.ropeIndex, sId);
        }
      }

      // 최대 5명 제한 적용
      if (occupiedRopes.size >= MAX_ROPES) {
        client.send("rope_grab_result", {
          success: false,
          reason: "최대 5명까지만 줄을 잡을 수 있습니다.",
        });
        return;
      }

      let targetIndex = typeof message?.ropeIndex === "number" ? message.ropeIndex : -1;
      if (targetIndex < 0 || targetIndex >= MAX_ROPES || occupiedRopes.has(targetIndex)) {
        // 첫 번째 빈 줄 찾기(0부터 4까지 순서대로)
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
      player.hasCandle = false;
      player.ropeIndex = targetIndex;
      player.state = PLAYER_STATES.HOLDING_ROPE;
      player.prayerType = "";
      player.x = ropeCfg.x;
      player.y = ropeCfg.y;
      player.z = ropeCfg.z;
      player.rotationY = Math.PI; // 북쪽(-Z 방향)의 종을 바라본다.

      client.send("rope_grab_result", {
        success: true,
        ropeIndex: targetIndex,
      });

      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "grab",
        ropeIndex: targetIndex,
      });

      if (!this.roundActive) {
        this.startNewCoopRound(true);
      } else if (this.roundSubmissions.size === 0) {
        this.roundParticipants.add(client.sessionId);
        this.broadcast("coop_round_state", this.buildCoopRoundPayload());
      } else {
        client.send("coop_round_state", this.buildCoopRoundPayload());
      }
    });

    // 9·12일 차: 줄 놓기 상호작용
    this.onMessage("release_rope", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.isHoldingRope) return;

      const prevIndex = player.ropeIndex;
      player.isHoldingRope = false;
      player.ropeIndex = -1;
      player.state = PLAYER_STATES.IDLE;

      this.roundParticipants.delete(client.sessionId);
      this.roundSubmissions.delete(client.sessionId);

      client.send("rope_release_result", { success: true });

      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "release",
        ropeIndex: prevIndex,
      });

      const remaining = this.getRopeHolders();
      if (remaining.length === 0) {
        this.startNewCoopRound(false);
      } else if (this.roundActive) {
        if (this.roundParticipants.size === 0) {
          this.startNewCoopRound(true);
        } else {
          const allSubmitted = Array.from(this.roundParticipants).every((id) =>
            this.roundSubmissions.has(id)
          );
          if (allSubmitted) {
            this.resolveCoopRound(false);
          } else {
            this.broadcast("coop_round_state", this.buildCoopRoundPayload());
          }
        }
      }
    });

    // DAY 10~12: 협동 종 치기의 타이밍 및 반동 입력
    this.onMessage(
      "bell_swing_input",
      (client, message?: BellSwingInputMessage) => {
        const player = this.state.players.get(client.sessionId);
        if (!player || !player.isHoldingRope || this.isBellStriking) return;

        if (!this.roundActive) {
          this.startNewCoopRound(true);
        }

        if (
          typeof message?.roundId === "number" &&
          message.roundId !== this.state.coopRoundId
        ) {
          // 지난 라운드의 입력은 무시
          return;
        }

        if (this.roundSubmissions.has(client.sessionId)) {
          // 같은 라운드에서 중복 입력 방지
          return;
        }

        let quality: TimingQuality;
        let needlePos = 0.5;

        if (typeof message?.needlePos === "number") {
          const evaluated = evaluateServerTimingWithTolerance(
            Date.now(),
            this.cycleStartTime,
            this.state.swingStep,
            message.needlePos
          );
          quality = evaluated.quality;
          needlePos = evaluated.needlePos;
        } else {
          // 타이밍은 서버가 판정한다. 요청에는 서버와 동기화된 진자 위치로 검증할 수 있는 값이 포함되어야 한다.
          quality = "MISS";
        }

        this.roundParticipants.add(client.sessionId);
        this.roundSubmissions.set(client.sessionId, {
          sessionId: client.sessionId,
          nickname: player.nickname,
          ropeIndex: player.ropeIndex,
          quality,
          needlePos,
        });

        this.broadcast("bell_swing_event", {
          sessionId: client.sessionId,
          nickname: player.nickname,
          ropeIndex: player.ropeIndex,
          roundId: this.state.coopRoundId,
          swingStep: this.state.swingStep,
          quality,
          submittedCount: this.roundSubmissions.size,
          totalParticipants: this.roundParticipants.size,
        });

        const allSubmitted = Array.from(this.roundParticipants).every((id) =>
          this.roundSubmissions.has(id)
        );

        if (allSubmitted) {
          this.resolveCoopRound(false);
        } else if (!this.collectTimer) {
          this.collectTimer = this.clock.setTimeout(() => {
            this.resolveCoopRound(true);
          }, TIMING_CONFIG.coopCollectWindowMs);
        }
      }
    );

    // 날씨 및 서버 시간 갱신용 주기 타이머
    this.clock.setInterval(() => {
      this.state.serverTime = Date.now();
    }, 1000);
  }

  onJoin(client: Client, options?: JoinOptions) {
    const rawNickname = options?.nickname;
    const nickname = sanitizeNickname(rawNickname);

    // 순서가 일정한 원형 생성 위치
    const angle = this.joinCount++ * 2.399963;
    const spawnZ = 12 + Math.cos(angle) * 4;

    const player = new Player({
      x: ARENA_WIDTH / 2 + Math.cos(angle) * 80, // 2D 호환 테스트를 위한 위치
      y: 0,
      z: spawnZ,
      vx: 0,
      vy: 0,
      rotationY: Math.PI, // 북쪽 누각을 바라보는 방향
      nickname,
      state: PLAYER_STATES.IDLE,
      prayerType: "",
      isHoldingRope: false,
      ropeIndex: -1,
      hasCandle: false,
      joinedAt: Date.now(),
    });

    this.state.players.set(client.sessionId, player);

    // 새로 입장한 플레이어와 관전자에게 진행 중인 협동 라운드 상태 전송
    client.send("coop_round_state", this.buildCoopRoundPayload());
  }

  onLeave(client: Client, code: CloseCode) {
    const player = this.state.players.get(client.sessionId);
    const wasHolding = Boolean(player && player.isHoldingRope);
    const prevRopeIndex = player ? player.ropeIndex : -1;

    this.roundParticipants.delete(client.sessionId);
    this.roundSubmissions.delete(client.sessionId);
    this.state.players.delete(client.sessionId);

    if (wasHolding) {
      this.broadcast("rope_state_changed", {
        sessionId: client.sessionId,
        action: "release",
        ropeIndex: prevRopeIndex,
      });

      const remaining = this.getRopeHolders();
      if (remaining.length === 0) {
        this.startNewCoopRound(false);
      } else if (this.roundActive) {
        const allSubmitted =
          this.roundParticipants.size > 0 &&
          Array.from(this.roundParticipants).every((id) => this.roundSubmissions.has(id));
        if (allSubmitted) {
          this.resolveCoopRound(false);
        } else if (this.roundParticipants.size === 0) {
          this.startNewCoopRound(true);
        } else {
          this.broadcast("coop_round_state", this.buildCoopRoundPayload());
        }
      }
    }
  }

  onDispose() {
    this.clearCollectTimer();
    this.clearAutoReleaseTimer();
    if (this.weatherTimer) this.weatherTimer.clear();
  }

  /**
   * 입력 예측 대상에 적용하는 고정 물리 단계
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
    console.info(`[MyRoom] Client ${client.sessionId} dropped (code ${code}); holding seat for 30 seconds.`);
    this.allowReconnection(client, 30).catch(() => {});
  }

  onReconnect(client: Client) {
    // 재접속 완료
  }
}
