import { defineConfig } from "vite";
import { colyseus } from "colyseus/vite";

export default defineConfig(({ mode }) => ({
  server: {
    port: 5174,
    strictPort: true,
    cors: {
      origin: "http://localhost:5173",
      credentials: true,
    },
  },
  build: { outDir: "dist/client" },
  plugins: [
    // 플러그인은 두 번째 빌드 환경(dist/server)도 등록하므로 `vite build`는 양쪽을 모두 빌드한다.
    // 정적 클라이언트만 따로 배포할 때는 `--mode client`로 서버 빌드를 제외한다.
    // 이 모드에서는 Vite가 읽는 환경 파일도 .env.production 대신 .env.client로 바뀐다.
    // VITE_ 접두사가 붙은 변수를 추가한 경우에만 환경 파일 차이가 영향을 준다.
    ...(mode === "client" ? [] : [colyseus({ serverEntry: "/src/app.config.ts" })]),
  ],
}));
