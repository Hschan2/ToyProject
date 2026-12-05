# 클라이언트 배포 (Vercel)

1. Vercel에서 이 저장소를 가져오고 Root Directory를 `client`로 지정합니다.
2. Framework Preset은 Vite, Build Command는 `npm run build`, Output Directory는 `dist`로 둡니다.
3. Production 환경 변수 `VITE_SERVER_URL`에 배포된 Colyseus 주소를 넣습니다. HTTPS 사이트라면 반드시 `wss://` 주소여야 합니다.
4. 배포 후 브라우저 개발자 도구에서 `/` 로드, 서버 연결, 이동·기도·촛불·종 상호작용과 오디오 재생을 확인합니다.

`vercel.json`의 SPA rewrite가 클라이언트 경로를 `index.html`로 전달합니다. Vite는 빌드 시 `VITE_SERVER_URL`을 포함하므로 환경 변수를 바꾼 뒤에는 다시 배포해야 합니다.
