# 보신각 멀티플레이 MVP

브라우저에서 보신각 공간을 함께 둘러보고, 종 치기와 기도·촛불 기능을 체험하는 멀티플레이 웹 프로젝트입니다.

## 구성

- `client/`: React, Three.js, Vite 클라이언트
- `server/`: Colyseus 멀티플레이 서버 및 100명 부하 테스트 도구
- 종 치기 참여자는 최대 5명이며, 한 방은 최대 100명까지 받도록 설정되어 있습니다.

## 로컬 실행

서버와 클라이언트 의존성을 각각 설치한 뒤 두 개발 서버를 실행합니다.

```sh
cd server
npm ci
npm start
```

```sh
cd client
npm ci
npm run dev
```

클라이언트는 기본적으로 현재 호스트의 2567 포트에 연결합니다. 다른 서버를 쓸 때 `client/.env.local`에 `VITE_SERVER_URL=ws://localhost:2567`을 설정할 수 있습니다.

## 배포

- 클라이언트는 Vercel 프로젝트의 Root Directory를 `client`로, Build Command를 `npm run build`, Output Directory를 `dist`로 설정합니다. 환경 변수 `VITE_SERVER_URL`에 서버의 `wss://` 주소를 입력합니다.
- 서버는 Railway 프로젝트의 Root Directory를 `server`로 설정하고 Dockerfile 배포를 사용합니다. `/health`가 상태 확인 경로입니다.
- 웹소켓은 HTTPS 클라이언트에서 `wss://`를 사용해야 합니다. 서버 한 대가 한 방의 상태를 관리하므로 여러 인스턴스로 확장할 때는 Colyseus presence/driver 구성이 먼저 필요합니다.

세부 절차는 [클라이언트 배포 안내](client/DEPLOYMENT.md), [서버 배포 안내](server/DEPLOYMENT.md)를 참고하세요.

## 검증 및 부하 측정

```sh
cd client && npm test && npm run build
cd ../server && npm test && npm run build
```

서버를 실행한 상태에서 `cd server && npm run loadtest -- --numClients 100 --endpoint ws://127.0.0.1:2567`로 100개 연결을 시도할 수 있습니다. 실제 100명 성능 검증은 호스팅 환경과 부하 테스트 결과를 함께 기록해야 완료로 볼 수 있습니다.
