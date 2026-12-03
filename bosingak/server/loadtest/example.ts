import { Client, Room } from "@colyseus/sdk";
import { cli, Options } from "@colyseus/loadtest";

export async function main(options: Options) {
  const client = new Client(options.endpoint);
  const room: Room = await client.joinOrCreate(options.roomName, {
    // 입장 옵션을 여기에 입력한다.
  });

  console.log("joined successfully!");

  room.onMessage("message-type", (payload: any) => {
    // 부하 테스트 동작
  });

  room.onStateChange((state: any) => {
    console.log("state change:", state);
  });

  room.onLeave((code: number) => {
    console.log("left");
  });
}

cli(main);
