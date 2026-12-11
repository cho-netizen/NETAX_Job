# 세무관청 서버(gs-gov) — 홈택스·위택스 몫

- 2026-12-11 세무사님 「별도서버 승인」·「이 홈택스관련서버에 위택스도 넣어도 되겠지?」·「홈택스관련만 모두 진행하라」.
- job 서버가 구글 크기 한도(10MB) 가까이 차 있어, 홈택스·위택스 일은 이 서버가 맡는다. job 서버엔 넥스 도구 입구(gs-backend/HtxJob.js)만 남는다.
- 위택스는 이 서버에 같이 들어가되, 지금은 「회계파일 만들기」 몫만(위택스 세션 결정 ㉢).

## 길
넥스 도구 `hometax`(job) → `htx_nex_` → `__govlink`(연결 열쇠) → 이 서버 `htx_put_` 일감 줄 → NX 커넥터 1.10.0이 `{action:'htx_conn'}`으로 일감을 받아 세무사님이 로그인해 두신 홈택스 탭에서 함 → 답 → `htx_wait_` → 넥스.
다 등급(발급·제출·수임동의 단추)은 넥스 카드 `hometax_press` → 세무사님 [실행] → `htx_approve_`(10분·한 번 승인 표) → 커넥터가 `apv`로 표를 다시 확인한 뒤 그 단추 한 번. 결제·납부는 하지 않는다.

## 처음 한 번 (커푸배 때)
1. `clasp create --type standalone --title "NETAX 세무관청 서버(gs-gov)" --rootDir .` → `.clasp.json` 생김 → `clasp push`.
2. 편집기에서 배포 → 새 배포 → 웹 앱 → 나로 실행 → 모든 사용자 → 받은 주소를 `server-url.txt`에 적는다(첫 배포 403이면 편집기 수동 배포 — 작업원칙 L2_deploy).
3. 그 주소를 `gs-backend/HtxJob.js`의 `GOV_SERVER_URL_`, NX 커넥터 `hometax-bg.js`의 `HT_GOV`에 넣는다(비어 있으면 커넥터 직통은 쉬고, 넥스 도구는 「세무관청 서버 주소가 없음」이라 답한다).
4. job 서버 스크립트 속성 `GOV_LINK_KEY`는 job이 처음 부를 때 저절로 만들어 이 서버에 넘긴다(이 서버엔 지문 `GOV_LINK_HASH`만 남음).
5. 텔레그램 알림은 job 서버의 봇을 빌려 쓴다(`tg_send_`).

## 시험
- `node tools/htx-check.js` — 이 서버·job 입구 흉내(일감·열쇠·승인 표·화면 사전)
- `node tools/htx-conn-check.js` — 커넥터 hometax-bg.js 흉내
