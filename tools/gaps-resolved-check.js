#!/usr/bin/env node
// [2026-12-24 셀프혁신] 넥스가 신고한 「빠진 도구」의 처리 장부(docs/gaps-resolved.json) 검사 — 서버가 깃허브 main의 이 파일을 읽어, 짝이 맞는 신고를 「처리됨」으로 빼고
//  넥스에게 처리 내용을 알려 준다(Federation.js commGapStatus_). 칸이 빠지거나 근거 커밋이 운영 가지에 없으면 고치지 않은 일이 고친 것으로 빠지므로 여기서 잡는다.
// 사용: node tools/gaps-resolved-check.js [신고 파일 경로]   (경로를 주면 이 PC에서 몇 건이 처리됨으로 빠지는지도 셈 — 글은 찍지 않음)
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), bad = [];
const F = fs.readFileSync(path.join(ROOT, 'gs-backend/Federation.js'), 'utf8').replace(/\r/g, '');
const cut = (n) => { const i = F.indexOf('function ' + n + '('), one = F.slice(i, F.indexOf('\n', i)); return /\}\s*(\/\/.*)?$/.test(one) ? one : F.slice(i, F.indexOf('\n}', i) + 2); };
const C = {}; vm.createContext(C); vm.runInContext(['commGapNorm_', 'commGapStatus_', 'commGapsOpen_'].map(cut).join('\n'), C);
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/gaps-resolved.json'), 'utf8')), seen = {};
L.forEach((r, i) => {
  const at = '줄 ' + (i + 1) + ': ', k = C.commGapNorm_(r.want);
  if (!r.want || r.want.length < 12) bad.push(at + 'want가 너무 짧음 — 다른 신고까지 처리됨으로 빠짐');
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(r.at || '')) bad.push(at + 'at 모양이 yyyy-MM-dd HH:mm 아님');
  if (String(r.처리 || '').length < 10) bad.push(at + '처리 글이 없음');
  if (/\d{1,3}(,\d{3}){2,}/.test(r.want) || /\d{6}-\d{7}|01\d-?\d{3,4}-?\d{4}/.test(JSON.stringify(r))) bad.push(at + '고객 금액·번호로 보이는 글');
  if (seen[k]) bad.push(at + '같은 want가 두 번'); seen[k] = 1;
  const sha = (String(r.근거 || '').match(/^[0-9a-f]{7,40}\b/) || [])[0];
  if (!sha) bad.push(at + '근거가 커밋 번호로 시작하지 않음');
  else try { cp.execFileSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { cwd: ROOT, stdio: 'ignore' }); } catch (e) { bad.push(at + '근거 커밋 ' + sha + '이(가) 이 가지에 없음'); }
  const s = (t) => C.commGapStatus_({ want: r.want + ' 뒤에 붙은 글', at: t }, [r]).상태;
  if (s('2026-01-01 00:00') !== '처리됨' || s('2099-01-01 00:00') !== '다시 신고') bad.push(at + '서버 짝 맞추기가 처리됨/다시 신고를 못 가름');
});
if (C.commGapStatus_({ want: '전혀 다른 신고', at: '2026-01-01 00:00' }, L).상태 !== '미처리') bad.push('다른 신고까지 처리됨으로 빠짐');
if (process.argv[2]) { const g = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), a = Array.isArray(g) ? g : (g.items || g.list || Object.values(g).find(Array.isArray)) || []; const r = C.commGapsOpen_(a, L); console.log('신고 ' + a.length + '건 · 처리됨 ' + r.done + ' · 열림 ' + r.open.length); }
console.log(bad.length ? '✗ ' + bad.join('\n✗ ') : '빠진 도구 처리 장부 ' + L.length + '줄 — 모두 통과'); process.exit(bad.length ? 1 : 0);
