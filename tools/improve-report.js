// [2026.10.09] 개선 후보 보고서 읽기 — 이 PC의 밤 작업(tools/selfinnov-night.md)과 PC Claude가 쓰는 도구.
// job이 매일 밤 토큰 0으로 만든 보고서(_개선후보.json)를 가져온다. 비밀키는 화면에 찍지 않는다.
//   node tools/improve-report.js         → 저장된 최신 보고서
//   node tools/improve-report.js --run   → 지금 새로 만들어서 가져오기
// 열쇠: 세무사님 PC는 %USERPROFILE%\.netax\secret.json(tools/nx-secret.js).
const fs = require('fs');
// [2027-01-02] 웹 예약 전용 출입증(--token)과 「오늘 처리하는 날인가」 확인은 걷었다 — 고치는 손은 밤 작업 하나이고, 주기는 _셀프개선_요약.json의 cycle로 본다.
// [2026.10.19 보안] 열쇠: 작업환경 변수 NX_API_SECRET → 없으면 저장소 밖 개인 파일(tools/nx-secret.js 설명). 공개 저장소의 NETAX_Work/config.js는 더 이상 안 읽는다
const { key: KEY, gas: GAS } = require('./nx-secret.js').loadNxSecret();
const action = process.argv.includes('--run') ? 'improve_report_run' : 'improve_report_get';
fetch(GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, _key: KEY }) })
  .then(r => r.text()).then(t => {
    let j; try { j = JSON.parse(t); } catch (e) { console.log('응답이 JSON이 아님:', t.slice(0, 200)); process.exit(1); }
    if (!j.report) { console.log('아직 보고서가 없습니다. --run 으로 만드세요.'); return; }
    // 오류 상세에 섞일 수 있는 주민번호·전화번호는 가려서 출력
    const mask = s => String(s).replace(/\d{6}-?\d{7}/g, '######-#######').replace(/01\d[-\s]?\d{3,4}[-\s]?\d{4}/g, '010-****-****');
    console.log(mask(JSON.stringify(j.report, null, 1)));
  }).catch(e => { console.log('job 서버에 연결하지 못했습니다: ' + e.message); process.exit(1); });
