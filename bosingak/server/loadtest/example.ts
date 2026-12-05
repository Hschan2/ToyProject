import { Client, Room } from "@colyseus/sdk";
import { cli, Options } from "@colyseus/loadtest";

export async function main(options: Options) {
  const client = new Client(options.endpoint);
  const room: Room = await client.joinOrCreate(options.roomName, {
    nickname: `load-${Math.random().toString(36).slice(2, 8)}`,
  });

  let updates = 0;
  let x = 0;
  let z = 18;
  const startedAt = Date.now();
  const movementTimer = setInterval(() => {
    x = x >= 8 ? -8 : x + 0.5;
    z = z <= 12 ? 18 : z - 0.5;
    room.send("update_position", {
      x,
      y: 0,
      z,
      rotationY: Math.PI,
      state: "WALKING",
      prayerType: "",
    });
    updates += 1;
  }, 1000);

  room.onMessage("bell_strike", () => {
    // Receive room-wide events while the simulated client stays connected.
  });

  room.onStateChange(() => {
    // Exercise schema patch delivery without logging the entire player map.
  });

  room.onLeave((code: number) => {
    clearInterval(movementTimer);
    const elapsedSeconds = Math.max(1, (Date.now() - startedAt) / 1000);
    console.log(
      `[loadtest] session=${room.sessionId} code=${code} updates=${updates} rate=${(updates / elapsedSeconds).toFixed(1)}/s`,
    );
  });
}

cli(main);
