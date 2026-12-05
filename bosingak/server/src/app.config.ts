import {
  defineServer,
  defineRoom,
  monitor,
  playground,
  createRouter,
  createEndpoint,
  LobbyRoom,
} from "colyseus";

/**
 * Room 파일을 불러온다.
 */
import { MyRoom } from "./rooms/MyRoom.js";

const server = defineServer({

  /**
   * Room 처리기를 등록한다.
   */
  rooms: {
    my_room: defineRoom(MyRoom).enableRealtimeListing(),
    lobby: defineRoom(LobbyRoom),
  },

  /**
   * 실험 기능: API 경로를 등록한다. Playground 및 SDK와 기본 연동된다.
   *
   * SDK 사용 예시:
   *   client.http.get("/api/hello").then((response) => {})
   *
   */
  routes: createRouter({
    api_hello: createEndpoint("/api/hello", { method: "GET" }, async (ctx) => {
      return { message: "Hello World" };
    }),
  }),

  /**
   * 사용자 정의 Express 경로를 여기에 연결한다.
   * 자세한 내용: https://expressjs.com/en/starter/basic-routing.html
   */
  express: (app) => {

    app.get("/health", (_req, res) => {
      res.status(200).json({ status: "ok", service: "bosingak-server" });
    });

    app.get("/hi", (req, res) => {
      res.send("It's time to kick ass and chew bubblegum!");
    });

    /**
     * @colyseus/monitor를 사용한다.
     * 운영 환경에 공개할 때는 비밀번호로 보호해야 한다.
     * https://docs.colyseus.io/tools/monitoring#password-protection
     */
    if (process.env.NODE_ENV !== "production") {
      app.use("/monitor", monitor());
    }

    /**
     * @colyseus/playground를 사용한다.
     * 운영 환경에서는 이 경로를 공개하지 않는 것이 좋다.
     */
    if (process.env.NODE_ENV !== "production") {
      app.use("/playground", playground());
    }
  }
});

export default server;

/** `colyseus/vite` 플러그인의 `serverEntry`가 읽는 이름 있는 내보내기다. */
export { server };
