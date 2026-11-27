import { ColyseusSDK, Callbacks, Room } from "@colyseus/sdk";
import { SERVER_ENDPOINT, ROOM_NAME } from "../constants";
import { useNetworkStore } from "../store/useNetworkStore";
import { useBellStore, type TimingQuality } from "../store/useBellStore";
import type { RemotePlayer, PlayerActionState } from "../types";

interface SyncedPlayerSchema {
  nickname?: string;
  x?: number;
  y?: number;
  z?: number;
  rotationY?: number;
  state?: string;
  isHoldingRope?: boolean;
  ropeIndex?: number;
  hasCandle?: boolean;
  joinedAt?: number;
}

class ColyseusClientManager {
  private client: ColyseusSDK | null = null;
  private room: Room | null = null;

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

  public async connect(nickname: string): Promise<boolean> {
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

      // Listen for player additions and property changes
      callbacks.onAdd("players", (rawPlayer: unknown, key: unknown) => {
        const player = rawPlayer as SyncedPlayerSchema;
        const sessionId = String(key);
        const syncPlayer = () => {
          const remotePlayer: RemotePlayer = {
            sessionId,
            nickname: player.nickname || "관람객",
            x: player.x || 0,
            y: player.y || 0,
            z: player.z || 0,
            rotationY: player.rotationY || 0,
            state: (player.state as PlayerActionState) || "IDLE",
            isHoldingRope: !!player.isHoldingRope,
            ropeIndex: player.ropeIndex ?? -1,
            hasCandle: !!player.hasCandle,
            joinedAt: player.joinedAt || Date.now(),
          };
          useNetworkStore.getState().upsertPlayer(sessionId, remotePlayer);
        };

        syncPlayer();

        // Listen for realtime position and state property updates
        callbacks.onChange(player, () => {
          syncPlayer();
          // Update rope occupation state in useBellStore
          if (sessionId !== this.room?.sessionId) {
            if (player.isHoldingRope && typeof player.ropeIndex === "number" && player.ropeIndex >= 0) {
              useBellStore.getState().setOccupant(player.ropeIndex, {
                sessionId,
                nickname: player.nickname || "관람객",
              });
            } else {
              useBellStore.getState().clearOccupantBySession(sessionId);
            }
          }
        });
      });

      // Listen for player removals
      callbacks.onRemove("players", (_rawPlayer: unknown, key: unknown) => {
        const sessionId = String(key);
        useNetworkStore.getState().removePlayer(sessionId);
        useBellStore.getState().clearOccupantBySession(sessionId);
      });

      // DAY 9 & 10: Register real-time bell and rope network event listeners
      this.room.onMessage("rope_grab_result", (message: { success: boolean; ropeIndex?: number; reason?: string }) => {
        if (message.success && typeof message.ropeIndex === "number") {
          useBellStore.getState().setHoldingRope(true, message.ropeIndex);
        } else {
          console.warn("[ColyseusClientManager] Rope grab rejected:", message.reason);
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
              nickname: player?.nickname || "관람객",
            });
          } else if (message.action === "release") {
            useBellStore.getState().clearOccupantBySession(message.sessionId);
          }
        }
      });

      this.room.onMessage("bell_strike", (message: { sessionId: string; bellRungCount: number }) => {
        const isSelf = message.sessionId === this.room?.sessionId;
        useNetworkStore.getState().incrementBellRung();
        useBellStore.getState().syncRemoteBellStrike(message.bellRungCount, isSelf);
      });

      // Handle room leave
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

  public sendPositionUpdate(x: number, y: number, z: number, rotationY: number, state: string) {
    if (!this.room) return;
    try {
      this.room.send("update_position", { x, y, z, rotationY, state });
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
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send nickname:", err);
    }
  }

  /**
   * DAY 9: Request to grab a rope slot
   */
  public grabRope(ropeIndex?: number) {
    if (!this.room) {
      // Offline fallback: grab immediately in local store
      const target = typeof ropeIndex === "number" ? ropeIndex : 0;
      useBellStore.getState().setHoldingRope(true, target);
      return;
    }
    try {
      this.room.send("grab_rope", { ropeIndex });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send grab_rope:", err);
      // Fallback
      useBellStore.getState().setHoldingRope(true, ropeIndex ?? 0);
    }
  }

  /**
   * DAY 9: Release currently held rope
   */
  public releaseRope() {
    if (!this.room) {
      // Offline fallback: release immediately in local store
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
   * DAY 10: Send bell swinging momentum input
   */
  public sendBellSwingInput(swingStep: number, quality: TimingQuality) {
    if (!this.room) return;
    try {
      this.room.send("bell_swing_input", { swingStep, quality });
    } catch (err) {
      console.error("[ColyseusClientManager] Failed to send bell_swing_input:", err);
    }
  }
}

export const colyseusManager = new ColyseusClientManager();
