// [2026.10.09] 개선 후보 보고서 읽기 — Claude Code(웹 루틴 "job 개선 후보 처리"·수동 "개선 후보 처리해줘")가 쓰는 도구.
// job이 매일 밤 토큰 0으로 만든 보고서(_개선후보.json)를 가져온다. 비밀키는 화면에 찍지 않는다.
//   node tools/improve-report.js         → 저장된 최신 보고서
//   node tools/improve-report.js --run   → 지금 새로 만들어서 가져오기
// 열쇠: 세무사님 PC는 %USERPROFILE%\.netax\secret.json(tools/nx-secret.js), 웹 Claude Code(클라우드)는 작업환경 변수 NX_GAS_URL·NX_API_SECRET.
const fs = require('fs');
// [2026-12-29] 일괄처리 주기 — Claude 쪽 예약은 매일 아침 깨어나고, 설정에서 고르신 날이 아니면 여기서 끝낸다.
//  고르신 시각이 아침 8시가 아니면 처리하는 날이어도 끝낸다 — 그 시각에 넥스가 따로 깨운다(--now).
//  예약이 깨우는 아침(한국 7시 30분~10시)에만 막고, 그 밖의 시각이나 --now는 사람이 직접 돌린 것으로 보고 그대로 준다.
function notDue(c, now, force) {
  const other = !!c && c.hour != null && c.hour !== 8;
  if (!c || force || (c.due && !other)) return '';
  const k = new Date(now.getTime() + 9 * 3600000), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (m < 450 || m >= 600) return '';
  return (c.due ? '[지금은 일괄처리하는 시각이 아닙니다]' : '[오늘은 일괄처리하는 날이 아닙니다]') + ' 정하신 주기: ' + c.label + (other && c.mode !== 'off' ? ' ' + c.hour + '시(그 시각에 넥스가 따로 깨웁니다)' : '') + (c.next ? ' · 다음 처리일: ' + c.next : '') + '\n여기서 끝내세요 — 고치거나 기록·수정안을 남기지 않습니다. (사람이 지금 하라고 직접 시켰으면 --now를 붙여 다시 부르세요)';
}
if (process.env.NX_IMPROVE_TEST) { module.exports = { notDue }; return; }
// 웹 Claude Code(클라우드): 보고서 전용 출입증만 쓴다 — node tools/improve-report.js --token=<출입증> [--now] [--run 은 안 됨, 저장된 최신 보고서만]
const tokArg = (process.argv.find(a => a.indexOf('--token=') === 0) || '').slice(8) || process.env.NX_REPORT_TOKEN;
if (tokArg) {
  const PUBLIC_URL = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
  fetch(PUBLIC_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'improve_report_public', token: tokArg }) })
    .then(r => r.text()).then(t => {
      let j; try { j = JSON.parse(t); } catch (e) { console.log('응답이 JSON이 아님:', t.slice(0, 200)); process.exit(1); }
      if (j.error) { console.log('job 응답: ' + j.error); process.exit(1); }
      const stop = notDue(j.cycle, new Date(), process.argv.includes('--now'));
      if (stop) { console.log(stop); return; }
      console.log(JSON.stringify(j.report, null, 1));
    }).catch(e => { console.log('job 서버에 연결하지 못했습니다: ' + e.message + ' — 웹 Claude Code 작업환경의 네트워크 접근에 script.google.com, script.googleusercontent.com 허용 필요'); process.exit(1); });
  return;
}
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
  }).catch(e => { console.log('job 서버에 연결하지 못했습니다: ' + e.message + ' (웹 Claude Code라면 작업환경의 네트워크 접근을 확인)'); process.exit(1); });
