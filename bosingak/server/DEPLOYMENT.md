# 서버 배포 (Railway 또는 Docker)

## Railway

1. Railway에서 저장소를 연결하고 Root Directory를 `server`로 설정합니다. `railway.toml`과 `Dockerfile`이 빌드·실행 설정을 제공합니다.
2. 배포가 끝나면 생성된 도메인의 `/health`가 `{"status":"ok"...}`를 반환하는지 확인합니다.
3. 도메인의 `wss://` 주소를 클라이언트 `VITE_SERVER_URL`에 등록하고 클라이언트를 다시 배포합니다.
4. 서버 로그에서 접속·재접속·오류를 확인하고, 별도 부하 테스트 뒤 동시 접속 성능을 기록합니다.

## 직접 Docker 실행

```sh
docker build -t bosingak-server .
docker run --rm -p 2567:2567 -e NODE_ENV=production bosingak-server
```

서버 포트는 Colyseus 기본 포트 2567을 사용합니다. 방 상태가 프로세스 메모리에 있으므로 여러 서버 인스턴스를 켜면 같은 방으로 모이지 않습니다. 수평 확장에는 공유 presence/driver 및 분산 배포 설정이 필요합니다. 공개 모니터/Playground는 production에서 비활성화됩니다.
