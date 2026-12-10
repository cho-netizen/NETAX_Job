# 기장 서버(gs-bk) — 기장대행·위하고만 도는 구글 앱스스크립트 프로젝트

- 왜: 세무사님 「분리하라」(2026-12-10) — job 서버가 구글 코드 크기 한도(약 10MB)에 닿아 위하고 7단계를 못 올렸다. 기장 몫(Bookkeep*.js·Wehago*.js·BizVatJob.js)을 떼어 여기서 돌린다. 사업 세액계산(일반 서비스)은 job 서버에 남는다.
- 원본은 여전히 `gs-backend/`에 있다(고치는 곳은 거기 하나). `node tools/build-bk.js`가
  - `gs-bk/src/` 기장 파일 사본, `gs-bk/Generated.js`(기장 파일이 쓰는 job 함수 사본·job 되묻기 대리·판정 서버 대리), `gs-bk/Seams.js`(배포 점검 줄)
  - `gs-backend/bk-remote/BkRemote.js`(job 서버에 올라가는 대리 파일)
  - 화면 길 주소(`gs-backend/manage/gasbridge.html`의 `BK_SERVER_URL`)
  를 만든다. `Bk.js`(입구)만 손으로 고친다.
- 기장 원본을 고쳤으면: `node tools/build-bk.js` → `node tools/bk-split-check.js` → `node tools/build-app.js`(화면 길이 바뀌었을 때) → 이 폴더에서 `clasp push` → `clasp deploy -i <기장 서버 배포 ID>` → job 서버도 올림(대리 파일 판 번호가 같아야 배포 직후 점검이 통과).
- 들어오는 길: job 서버 대리(연결 열쇠) · 화면(로그인 표, job 서버에 확인) · 자기 예약(5분 bkTickRun_ · 새벽 2시 bkNightRun_).
- 처음 한 번: 편집기에서 `doGet`을 실행해 권한 승인(예약도 걸림). job 서버가 처음 부를 때 기장 스크립트 속성(BK·bk로 시작 + 업무관리자 폴더 번호 등)을 옮겨 온다.
- 주소: `server-url.txt`(웹앱 /exec 주소 한 줄) — 바꾸면 build-bk 다시.
