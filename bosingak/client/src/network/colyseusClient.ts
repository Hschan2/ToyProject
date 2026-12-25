import { ColyseusSDK, Callbacks, Room } from "@colyseus/sdk";
import { SERVER_ENDPOINT, ROOM_NAME } from "../constants";
import { useNetworkStore } from "../store/useNetworkStore";
import {
  useBellStore,
  type TimingQuality,
  type CoopRoundStatePayload,
  type CoopRoundResultPayload,
} from "../store/useBellStore";
import { usePrayerStore } from "../store/usePrayerStore";
import { useCandleStore } from "../store/useCandleStore";
import type { RemotePlayer, PlayerActionState, PrayerType } from "../types";

interface SyncedPlayerSchema {
  nickname?: string;
  x?: number;
  y?: number;
  z?: number;
  rotationY?: number;
  state?: string;
  prayerType?: string;
  isHoldingRope?: boolean;
  ropeIndex?: number;
  hasCandle?: boolean;
  chatMessage?: string;
  chatMessageAt?: number;
  joinedAt?: number;
}

class ColyseusClientManager {
  private client: ColyseusSDK | null = null;
  private room: Room | null = null;
  private connectionPromise: Promise<boolean> | null = null;

  constructor() {
    this.initClient();
  }

  private initClient() {
    try {
      this.client = new ColyseusSDK(SERVER_ENDPOINT);
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to init client:", err);
    }
  }

  public connect(nickname: string): Promise<boolean> {
    if (this.room) return Promise.resolve(true);
    if (this.connectionPromise) return this.connectionPromise;

    const attempt = this.connectInternal(nickname);
    this.connectionPromise = attempt;
    const clearPending = () => {
      if (this.connectionPromise === attempt) this.connectionPromise = null;
    };
    void attempt.then(clearPending, clearPending);
    return attempt;
  }

  private async connectInternal(nickname: string): Promise<boolean> {
    const store = useNetworkStore.getState();
    store.setConnecting(true);
    store.setConnectionError(null);

    if (!this.client) {
      this.initClient();
    }

    if (!this.client) {
      store.setConnectionError("Colyseus SDK를 초기화할 수 없습니다.");
      return false;
    }

    try {
      this.room = await this.client.joinOrCreate(ROOM_NAME, { nickname });

      store.setConnected(true, this.room.sessionId);
      store.setNickname(nickname);

      const callbacks = Callbacks.get(this.room);
      callbacks.onChange(this.room.state, () => {
        const state = this.room?.state as unknown as { weather?: string; weatherUpdatedAt?: number } | undefined;
        const validWeather = ["CLEAR", "CLOUDY", "RAIN", "SNOW"];
        if (state?.weather && validWeather.includes(state.weather) && typeof state.weatherUpdatedAt === "number" && state.weatherUpdatedAt > 0) {
          useNetworkStore.getState().setWeather(state.weather as "CLEAR" | "CLOUDY" | "RAIN" | "SNOW", state.weatherUpdatedAt);
        }
      });

      // 플레이어 추가 및 속성 변경 수신
      callbacks.onAdd("players", (rawPlayer: unknown, key: unknown) => {
        const player = rawPlayer as SyncedPlayerSchema;
        const sessionId = String(key);
        const syncPlayer = () => {
          const remotePlayer: RemotePlayer = {
            sessionId,
            nickname: player.nickname || "친구",
            x: player.x || 0,
            y: player.y || 0,
            z: player.z || 0,
            rotationY: player.rotationY || 0,
            state: (player.state as PlayerActionState) || "IDLE",
            prayerType: (player.prayerType as PrayerType) || "",
            isHoldingRope: !!player.isHoldingRope,
            ropeIndex: player.ropeIndex ?? -1,
            hasCandle: !!player.hasCandle,
            chatMessage: player.chatMessage || "",
            chatMessageAt: player.chatMessageAt || 0,
            joinedAt: player.joinedAt || Date.now(),
          };
          if (sessionId === this.room?.sessionId && player.nickname) {
            useNetworkStore.getState().setNickname(player.nickname);
          }
          useNetworkStore.getState().upsertPlayer(sessionId, remotePlayer);
        };

        syncPlayer();

        // 실시간 위치 및 상태 속성 변경 수신
        callbacks.onChange(player, () => {
          syncPlayer();
          // useBellStore의 줄 점유 상태 갱신
          if (sessionId !== this.room?.sessionId) {
            if (player.isHoldingRope && typeof player.ropeIndex === "number" && player.ropeIndex >= 0) {
              useBellStore.getState().setOccupant(player.ropeIndex, {
                sessionId,
                nickname: player.nickname || "친구",
              });
            } else {
              useBellStore.getState().clearOccupantBySession(sessionId);
            }
          }
        });
      });

      // 플레이어 퇴장 수신
      callbacks.onRemove("players", (_rawPlayer: unknown, key: unknown) => {
        const sessionId = String(key);
        useNetworkStore.getState().removePlayer(sessionId);
        useBellStore.getState().clearOccupantBySession(sessionId);
      });

      // DAY 9~10: 종과 줄 관련 실시간 네트워크 이벤트를 등록한다.
      this.room.onMessage("rope_grab_result", (message: { success: boolean; ropeIndex?: number; reason?: string }) => {
        if (message.success && typeof message.ropeIndex === "number") {
          usePrayerStore.getState().stopPrayer();
          useCandleStore.getState().putDownCandle();
          useBellStore.getState().setHoldingRope(true, message.ropeIndex);
        } else {
          console.warn("[ColyseusClientManager] Rope grab rejected:", message.reason);
          if (message.reason) {
            useBellStore.getState().setRopeRejectionMessage(message.reason);
          }
        }
      });

      this.room.onMessage("rope_release_result", (message: { success: boolean; autoReleased?: boolean }) => {
        if (message.success) {
          useBellStore.getState().setHoldingRope(false);
        }
      });

      this.room.onMessage("rope_state_changed", (message: { sessionId: string; action: string; ropeIndex: number }) => {
        const mySessionId = this.room?.sessionId;
        if (message.sessionId !== mySessionId) {
          if (message.action === "grab") {
            const player = useNetworkStore.getState().players.get(message.sessionId);
            useBellStore.getState().setOccupant(message.ropeIndex, {
              sessionId: message.sessionId,
              nickname: player?.nickname || "친구",
            });
          } else if (message.action === "release") {
            useBellStore.getState().clearOccupantBySession(message.sessionId);
          }
        }
      });

      // DAY 11~12: 협동 종 치기 타이밍을 동기화한다.
      this.room.onMessage("coop_round_state", (payload: CoopRoundStatePayload) => {
        useBellStore.getState().syncCoopRoundState(payload);
      });

      this.room.onMessage(
        "bell_swing_event",
        (event: {
          sessionId: string;
          nickname: string;
          ropeIndex: number;
          roundId?: number;
          quality: TimingQuality;
        }) => {
          useBellStore.getState().recordParticipantSwing(event);
        }
      );

      this.room.onMessage("coop_round_result", (payload: CoopRoundResultPayload) => {
        useBellStore.getState().applyCoopRoundResult(payload, this.room?.sessionId);
      });

      this.room.onMessage("bell_strike", (message: { sessionId: string; participants?: string[]; bellRungCount: number }) => {
        const myId = this.room?.sessionId;
        const isSelf =
          message.sessionId === myId ||
          (Array.isArray(message.participants) && Boolean(myId && message.participants.includes(myId)));
        useNetworkStore.getState().incrementBellRung();
        useBellStore.getState().syncRemoteBellStrike(message.bellRungCount, isSelf);
      });

      // DAY 13: 기도 상태를 브로드캐스트한다.
      this.room.onMessage(
        "player_prayer_changed",
        (message: { sessionId: string; state: string; prayerType: PrayerType | "" }) => {
          const netStore = useNetworkStore.getState();
          const existing = netStore.players.get(message.sessionId);
          if (existing) {
            netStore.upsertPlayer(message.sessionId, {
              ...existing,
              state: message.state,
              prayerType: message.prayerType || "",
            });
          }
        }
      );

      // 방 퇴장 처리
      this.room.onLeave((code) => {
        console.warn(`[ColyseusClientManager] Left room with code: ${code}`);
        useNetworkStore.getState().reset();
      });

      this.room.onError((code, message) => {
        console.error(`[ColyseusClientManager] Room error [${code}]:`, message);
        useNetworkStore.getState().setConnectionError(`오류 (${code}): ${message}`);
      });

      return true;
    } catch (err: unknown) {
      console.warn("[ColyseusClientManager] Connection failed (server may be offline):", err);
      store.setConnectionError("서버에 연결할 수 없습니다. 오프라인 관람 모드로 진행합니다.");
      return false;
    }
  }

  public disconnect() {
    if (this.room) {
      try {
        this.room.leave();
      } catch (err) {
        console.warn("[ColyseusClientManager] Leave error:", err);
      }
      this.room = null;
    }
    useNetworkStore.getState().reset();
  }

  public sendPositionUpdate(
    x: number,
    y: number,
    z: number,
    rotationY: number,
    state: string,
    prayerType?: PrayerType | ""
  ) {
    if (!this.room) return;
    try {
      this.room.send("update_position", { x, y, z, rotationY, state, prayerType: prayerType || "" });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send position update:", err);
    }
  }

  public sendState(newState: string) {
    if (!this.room) return;
    try {
      this.room.send("set_state", newState);
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send state:", err);
    }
  }

  public sendNickname(newNickname: string) {
    if (!this.room) return;
    try {
      this.room.send("set_nickname", newNickname);
      useNetworkStore.getState().setNickname(newNickname);
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send nickname:", err);
    }
  }

  public sendQuickChat(message: string) {
    if (!this.room) return;
    this.room.send("quick_chat", message);
  }

  /**
   * 줄 자리 하나를 서버에 요청해 잡는다. (DAY 9)
   */
  public grabRope(ropeIndex?: number) {
    if (!this.room) {
      // 오프라인 대체 동작: 로컬 저장소에서 즉시 줄 잡기 처리
      const target = typeof ropeIndex === "number" ? ropeIndex : 0;
      useBellStore.getState().setHoldingRope(true, target);
      return;
    }
    try {
      this.room.send("grab_rope", { ropeIndex });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send grab_rope:", err);
      // 대체 처리
      useBellStore.getState().setHoldingRope(true, ropeIndex ?? 0);
    }
  }

  /**
   * 현재 잡은 줄을 서버에 놓도록 요청한다. (DAY 9)
   */
  public releaseRope() {
    if (!this.room) {
      // 오프라인 대체 동작: 로컬 저장소에서 즉시 줄 놓기 처리
      useBellStore.getState().setHoldingRope(false);
      return;
    }
    try {
      this.room.send("release_rope");
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send release_rope:", err);
      useBellStore.getState().setHoldingRope(false);
    }
  }

  /**
   * 종을 흔드는 반동 입력을 서버에 전송한다. (DAY 10~12)
   */
  public sendBellSwingInput(
    swingStep: number,
    quality: TimingQuality,
    roundId?: number,
    needlePos?: number
  ) {
    if (!this.room) return;
    try {
      this.room.send("bell_swing_input", { swingStep, quality, roundId, needlePos });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send bell_swing_input:", err);
    }
  }

  /**
   * 기도 동작을 시작하거나 종료한다. (DAY 13)
   */
  public startPrayer(prayerType: PrayerType) {
    if (useBellStore.getState().isHoldingRope || useCandleStore.getState().hasCandle) return;
    usePrayerStore.getState().startPrayer(prayerType);
    if (!this.room) return;
    try {
      this.room.send("start_prayer", { prayerType });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send start_prayer:", err);
    }
  }

  public stopPrayer() {
    usePrayerStore.getState().stopPrayer();
    if (!this.room) return;
    try {
      this.room.send("stop_prayer");
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send stop_prayer:", err);
    }
  }

  /** DAY 14: 로컬 플레이어의 촛불 소지 상태 동기화 */
  public setCandle(hasCandle: boolean) {
    if (!this.room) return;
    try {
      this.room.send("set_candle", { hasCandle });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to update candle state:", err);
    }
  }
}

export const colyseusManager = new ColyseusClientManager();
