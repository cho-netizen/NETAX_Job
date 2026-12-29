# 이 저장소 전용 규칙

## [2026-10-30] 일하는 순서 — 이 저장소를 여는 모든 세션(웹 루틴·클라우드 포함)
세무사님 PC의 세션은 1층 규칙(총괄관리자\Claude작업원칙\L1_core.md)으로 이 순서를 매번 받는다. PC 밖 세션은 이 단락으로 받는다.
원인: Claude의 고질병은 "방금 지적받은 그 자리만 서둘러 고치고 원인·전체·결과는 건너뛰는 것"이다(세무사님 "맞다").
0. 한 번에 몽땅, 말은 꼭 필요한 것만(세무사님 10-30 "하나씩 단계별로 하지말고 한번에 몽땅 처리하라 … 혼자말처럼 지껄이지 말라"): 남은 일이 여럿이면 "무엇부터"라고 묻지 말고 한 계획으로 끝까지 처리한다. 화면엔 할 일과 결과만, 진행 설명·혼잣말 금지. 남은 단계는 머리에 두지 말고 먼저 적는다(세무사님 10-30 "1번 처리하다가 2,3,4번 잊어버리잖아" / "다른세션에도 마찬가지로 적용되도록 하라"): 시작 전에 이번에 할 단계 전부를 ☐ 목록으로 적고(PC 세션은 할일목록 TODO.md "지금 하는 일" 칸, 그 밖은 작업 진행표), 끝날 때마다 ☑로 고치며, ☐가 남아 있으면 "끝"이라 하지 않고 다음 ☐로 간다. 대화가 요약된 직후엔 그 목록부터 읽는다.
1. 착수 전 세 줄(결과물보다 먼저, 보이게, 줄마다 한 문장): 지금 위치 / 이번 지시의 뜻 / 할 것·안 할 것·확인 방법. 불확실하면 손대지 말고 근거 붙여 묻는다.
2. 질책·지적을 받으면 고치기 전에 원인부터 말하고, 맞다고 하기 전엔 고치지 않는다.
3. 승인된 계획 순서대로만. 곁가지는 하지 말고 적어 둔다. 원본을 떠 두고 고치려던 것 말고는 바꾸지 않는다.
4. 끝내기 전 확인(보이게): 처음부터 끝까지 무엇으로 따라가 봤나(다시 돌려도 그대로인가) / 보지 못한 것 / 원본에서 고치려던 것 말고 바뀐 것. 빈칸이 있으면 "됐다"라고 하지 않는다.

## 이 저장소의 두 가지 역할
1. **루트의 `CNAME`/`index.html`** — job.netax.kr을 앱(`job.netax.kr/app/`)으로 자동 이동시키는
   리다이렉트 페이지. 깃허브 페이지로 서빙됨. [2026.10.19] 세무사님 "2번게이트로만 들어가도록 하겠다" —
   예전엔 구글 주소(`.../exec?app=manage`)로 보냈으나 앱으로 바꿈(54eaefc). 서버 용량(약 10MB 한도)
   때문에 큰 자료는 앱에만 넣으므로, 구글 주소 화면은 일부 기능(조견표 등)이 비어 보인다.
2. **`gs-backend/` 폴더** — 새 관리 앱("사건처리"부터 "작성관리"까지, `?app=manage`로 진입)의
   실제 소스코드. 2026-09-02에 `NETAX_Work-staging`(원래 종전 채팅앱의 스테이징 저장소)에서
   이 저장소로 옮겨왔다 — 종전 채팅앱은 언젠가 폐기될 예정이라, 그 폐기 시점에 새 관리 앱
   코드까지 같이 사라지는 걸 막기 위해 독립된 곳으로 분리한 것. `gs-backend/`는 여전히
   `NETAX_Work`/`NETAX_Work-staging`과 **같은 구글 앱스스크립트 프로젝트**(scriptId
   `1b85NoFaMldCQonIGKMRj2Fn8bXtaYGu51k9SiBZ3m5Mk6iylNMlxqnDm`)를 공유한다 — 예약/작업관리/
   고객관리 등 뒷단 로직(Code.js)은 원래부터 이 프로젝트 하나로 통합되어 있었고, 이번에 옮긴
   건 프론트엔드 코드(화면)의 "저장 위치"일 뿐, 배포 대상 자체는 그대로다.

깃허브 페이지가 이 저장소 안의 `gs-backend/` 폴더도 정적 파일로 서빙하긴 하지만(예:
`job.netax.kr/gs-backend/Code.js`), 아무도 그 경로로 링크를 안 거니 실질적으로 노출될 일은
없고, HTML 파일들은 구글 앱스스크립트가 처리해야 하는 템플릿 태그가 그대로 남아있어 깨진
상태로만 보인다 — 신경 쓸 필요 없음.

## [2026.10.08] 구조 전환 — 화면은 job.netax.kr이 직접 서빙
구글 앱스스크립트 틀(iframe) 안에서는 마이크·화면캡처가 막히고(허용목록에 없음) 휴대폰 앱 설치·
공유하기·확장프로그램 연결도 막혀서, 화면을 work.netax.kr처럼 깃허브 페이지에서 직접 띄우는 구조로
바꿨다. `gs-backend/manage/*.html`(원본)을 `tools/build-app.js`가 한 장으로 조립해 `app/index.html`을
만들고, 깃허브 페이지가 그것을 `job.netax.kr/app/`로 서빙한다. 서버 호출은 `manage/gasbridge.html`이
google.script.run 대신 doPost의 `__manage` 입구(Code.js `manageApp_dispatchHttpOnce_`)로 보낸다 —
요청번호(rid)로 같은 요청이 두 번 실행되지 않게 한다(구글 응답 2단계 중 결과 받아가기가 자주 실패하기 때문).
~~예전 구글 주소(`.../exec?app=manage`)도 그대로 동작한다~~ → [2026.10.19 보안·10.20 용량] 구글 주소는 이제 "job.netax.kr/app/에서
여세요" 글자만 돌려준다(그 화면의 google.script.run으로 누구나 서버 함수를 부를 수 있었음). 그래서 **화면 원본 `manage/*.html`은
서버에 올리지 않는다** — `gs-backend/.claspignore`에 들어 있고, 서버에 남는 화면 파일은 서버 세액 엔진 `manage/taxcalc-engine.html`
하나뿐이다(약 3.85MB 절약). 새 화면 파일을 만들면 `.claspignore`에 한 줄 더하고 `node tools/check-clasp-trim.js`로 확인한다.

**화면(`manage/*.html`)을 고쳤으면** 아래 GS 절차(clasp push/deploy)에 더해:
1. `node tools/build-app.js` — `app/index.html` 다시 만들기 (직접 고치지 말 것, 자동 생성 파일)
2. git commit/push — 깃허브 페이지에 올라가야 job.netax.kr/app/에 반영된다(커밋 승인은 전역 규칙대로)

## [2026.10.15] 휴대폰 창구 — `m/` (job.netax.kr/m/)
구조 전환을 보류한 대신, 휴대폰 앱 설치·"공유하기"만 담당하는 작은 정적 창구. 설치하면 앱 목록·공유 메뉴에
"NETAX job"이 뜨고, 앱으로 열면 곧바로 지금의 job(구글 주소)으로 넘어간다. 공유받은 파일은 `m/sw.js`가
받아 두고 `m/index.html`이 job 비밀번호 로그인(12시간 세션 토큰) 후 기존 `__manage` 입구의
listFolder/createFolder/uploadFile/moveItem/work_get_cases로 기본폴더 아래 `_휴대폰받은파일`에 올린 뒤
사건 폴더로 옮긴다. **서버(Code.js) 변경 없음** — 이 폴더만 고쳤으면 clasp 절차는 필요 없고 git push만 하면 된다.

## [2026.12.25] 구조 점검 — `node tools/structure-check.js` (약 15초, 올리기 전 점검이 저절로 돌림)
정의 없는 이름·같은 서버 안 같은 이름 둘·겹친 칸 이름·저장 실패를 버리는 줄·세액 계산 두 벌이면 올리지 못한다. 저장은 결과를 보지
않을 거면 `withLock_` 대신 `withLockStrict_`, `work_updateCase` 대신 `work_updateCaseMust_`(실패하면 예외)를 쓴다.
안 불리는 함수는 걷거나, 남길 까닭을 `tools/structure-allow.json`에 적는다. 점검기를 고치면 `node tools/structure-check-test.js`.

## GS(Apps Script) 코드 수정 시 반드시 지킬 절차
`gs-backend` 폴더 안의 `.js`/`.html`/`appsscript.json` 파일을 수정했다면, 코드 수정만으로는
실제 서비스에 반영되지 않는다. 아래 순서를 매번 빠짐없이 실행한다 (사용자에게 각 단계를 할지
묻지 말고, 커밋/푸시 승인 규칙과 별개로 이 기술적 절차는 자동으로 진행한다 — 단, git commit/push
자체의 승인은 전역 규칙을 그대로 따른다):

1. `clasp push` — 로컬 수정사항을 Apps Script 서버로 올린다. (`gs-backend` 폴더 안에서 실행)
2. `clasp deploy -i <기존 배포 ID>` — **반드시 기존 배포 ID를 재사용**한다. 새 배포를 만들면
   웹앱 URL이 바뀌어 리다이렉트 페이지(`index.html`)와 다른 프론트엔드들에 박힌 주소가 전부
   깨지므로, `clasp deploy` (ID 옵션 없이)로 새 배포를 만드는 것은 금지.
3. 위 두 단계가 끝난 뒤에만 `git commit`/`git push` 진행 여부를 평소 규칙대로 묻는다 (이건
   실제 반영과 무관한 기록/백업용이라 순서상 나중이어도 무방).
4. [2026.10.09] 푸시까지 끝났으면 `node tools/mark-deployed.js` — job 설정 › 운영·개발 탭 「운영 버전·반영」 카드의 「수정 반영」 단추가
   "운영 = 깃허브 main"으로 알게 한다(안 하면 이미 반영된 커밋이 "반영 대기"로 보임).
   **주의:** 이제 깃허브 main은 job이 「수정 반영」 단추로 그대로 받아 운영에 올리는 원본이다. 운영에 안 올린(또는
   검증 안 된) 코드를 main에 푸시해 두면, 세무사님이 「수정 반영」을 누를 때 그대로 운영에 들어간다.

### 이 저장소의 배포 ID
배포 ID = AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s
(`gs-backend/manage/aichat.html`의 `NXAI_GAS_URL`, 리다이렉트 `index.html`의 대상 주소와
동일한 ID인지 항상 확인할 것 — 다르면 잘못된 배포에 올리는 것임)

`NETAX_Work`/`NETAX_Work-staging`도 여전히 같은 scriptId/배포ID를 쓴다(뒷단 로직 공유,
[[project-netax-backend]] 참고) — 이 저장소와 그쪽 저장소 양쪽에서 `gs-backend/Code.js`를
동시에 건드리는 일이 없도록 주의(같은 프로젝트에 두 곳에서 clasp push하면 나중에 push한 쪽이
이긴다).
