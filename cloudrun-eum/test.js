// 이음챗 출입증 서버 시험 — 파이어베이스 무료 몫 지킴이(2026-12-02). 실행: node cloudrun-eum/test.js
//  가짜 구글 사용량 기록·가짜 관리 서버를 띄우고, 진짜 server.js를 FAKE_FS=1(가짜 저장소)로 띄워 /fsuse·/token을 부른다.
'use strict';
const http = require('http'), cp = require('child_process'), path = require('path');
const P = 18700 + Math.floor(Math.random() * 200), PM = P + 1, PL = P + 2;
let mon = { reads: 0, readsOps: 0, writes: 0, deletes: 0, code: 200 }, lastQ = null, allQ = [], light = { fb: 1, mode: 'all' };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };

http.createServer((req, res) => { // 가짜 Cloud Monitoring
  if (/run\.googleapis\.com\/request_count/.test(decodeURIComponent(req.url))) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ timeSeries: [{ resource: { labels: { service_name: 'a' } }, points: [{ value: { int64Value: '18000' } }] }, { resource: { labels: { service_name: 'b' } }, points: [{ value: { int64Value: '2000' } }] }] })); }
  lastQ = new URL(req.url, 'http://x'); allQ.push(lastQ);
  if (req.headers.authorization !== 'Bearer G') { res.writeHead(401); return res.end('{}'); }
  if (mon.code !== 200) { res.writeHead(mon.code); return res.end('{"error":{}}'); }
  // 진짜 구글처럼 — 기록 이름 하나만 받는다(여럿이면 400)
  const fm = (lastQ.searchParams.get('filter') || '').match(/firestore\.googleapis\.com\/document\/[a-z_]+/g) || [];
  if (fm.length !== 1) { res.writeHead(400); return res.end('{"error":{"message":"The provided filter matches more than one metric."}}'); }
  const ts = [];
  const add = (t, v) => { if (v && fm[0].endsWith('/' + t)) ts.push({ metric: { type: 'firestore.googleapis.com/document/' + t }, points: [{ value: { int64Value: String(v) } }] }); };
  add('read_count', mon.reads); add('read_ops_count', mon.readsOps); add('write_count', mon.writes); add('delete_count', mon.deletes);
  res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ timeSeries: ts }));
}).listen(PM);
http.createServer((req, res) => { // 가짜 관리 서버(gs-light)
  let s = ''; req.on('data', d => s += d); req.on('end', () => {
    const b = JSON.parse(s || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' });
    if (b.action === 'eum_fbok') return res.end(JSON.stringify({ ok: true, pid: 'p123', fb: light.fb }));
    if (b.__eumAdm) return res.end(JSON.stringify(b.__eumAdm.token === 'bad'.repeat(5) ? { success: false } : { success: true, mode: light.mode }));
    res.end('{}');
  });
}).listen(PL);

const child = cp.spawn(process.execPath, [path.join(__dirname, process.env.SRV||'server.js')], { env: Object.assign({}, process.env, {
  PORT: String(P), FAKE_FS: '1', FAKE_GTOKEN: 'G', MON_URL: 'http://localhost:' + PM + '/v3/projects/netax-job/timeSeries',
  LIGHT_URL: 'http://localhost:' + PL + '/', FS_CACHE_MS: '0', FAKE_LOG: '1' }), stdio: ['ignore', 'pipe', 'inherit'] });
let out = ''; child.stdout.on('data', d => out += d);
process.on('exit', () => child.kill());

const get = (p) => fetch('http://localhost:' + P + p).then(r => r.json());
const tok = (b) => fetch('http://localhost:' + P + '/token', { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
const C = { kind: 'c', token: 'x'.repeat(50) }, T = { kind: 't', s: 'y'.repeat(20) };

(async () => {
  for (let i = 0; i < 50; i++) { try { await get('/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  // 1. 평소 — 열림, 출입증 나옴
  mon = { reads: 4900, readsOps: 0, writes: 300, deletes: 20, code: 200 };
  allQ = []; let u = await get('/fsuse');
  ok(u.ok === true && u.reads === 4900 && u.writes === 300 && u.deletes === 20, '평소 숫자 ' + JSON.stringify(u));
  ok(u.pct === 9.8 && u.off === false && u.changed === false, '평소 9.8%·열림 ' + u.pct);
  ok(u.use && typeof u.use.sec === 'number' && u.use.n >= 1, '쓴 시간 실림 ' + JSON.stringify(u.use));
  ok(/^\d{4}-\d\d-\d\d$/.test(u.day), '미국 서부 날짜 ' + u.day);
  // 질문 모양 — 오늘 0시(미국 서부)부터, 기록 이름 여섯을 한 번에
  const st = new Date(lastQ.searchParams.get('interval.startTime')), en = new Date(lastQ.searchParams.get('interval.endTime'));
  ok(en - st <= 25 * 3600000 && en - st >= 0, '하루 안쪽 구간');
  const la = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(st);
  ok(la === '00:00', '시작이 미국 서부 0시 ' + la);
  const f = lastQ.searchParams.get('filter');
  ok(u.cloud && u.cloud.run === 20000 && u.cloud.by.a === 18000, '이달 Cloud Run 요청 합 ' + JSON.stringify(u.cloud));
  ok(allQ.length === 6 && allQ.every(q => ((q.searchParams.get('filter') || '').match(/firestore\.googleapis\.com/g) || []).length === 1), '기록 이름 여섯을 하나씩 ' + allQ.length + ' ' + f);
  let c = await tok(C); ok(c.ok && c.fb === 1 && c.token === 'FAKE-CT-c-p123', '평소 고객 출입증 ' + JSON.stringify(c));
  let t = await tok(T); ok(t.ok && t.fb === 1 && t.token === 'FAKE-CT-nx-admin', '평소 세무사님 출입증');
  // 2. 새 이름 기록이 더 크면 그것 — 두 이름 중 큰 값
  mon.readsOps = 30000; u = await get('/fsuse'); ok(u.reads === 30000 && u.pct === 60, '두 이름 중 큰 값 ' + u.reads);
  // 3. 90% 넘음 — 닫힘, 스위치 문서에 off, 출입증 fb:0
  mon.readsOps = 45000; u = await get('/fsuse');
  ok(u.off === true && u.changed === true && u.pct === 90, '90%에서 닫힘 ' + JSON.stringify(u));
  ok(/FAKESET ctl\/fb \{"off":true/.test(out), '스위치 문서에 off 씀');
  c = await tok(C); ok(c.ok && c.fb === 0 && c.guard === 1 && !c.token, '닫힌 뒤 고객 출입증 없음 ' + JSON.stringify(c));
  t = await tok(T); ok(t.ok && t.fb === 0 && t.guard === 1 && !t.token, '닫힌 뒤 세무사님 출입증 없음');
  u = await get('/fsuse'); ok(u.off === true && u.changed === false, '닫힌 채 그대로(다시 쓰지 않음)');
  const sets = (out.match(/FAKESET ctl\/fb/g) || []).length;
  // 4. 쓰기만 넘어도 닫힘 — 지우기·쓰기도 셈
  mon.readsOps = 0; mon.reads = 100; mon.writes = 19000; u = await get('/fsuse'); ok(u.off === true && u.pct === 95, '쓰기 95%도 닫힘 ' + u.pct);
  // 5. 다음 날(숫자 줄어듦) — 다시 엶
  mon.writes = 10; mon.deletes = 0; u = await get('/fsuse');
  ok(u.off === false && u.changed === true, '숫자 줄면 다시 엶 ' + JSON.stringify(u));
  ok((out.match(/FAKESET ctl\/fb/g) || []).length === sets + 1 && /FAKESET ctl\/fb \{"off":false/.test(out), '스위치 문서 off:false 한 번');
  c = await tok(C); ok(c.fb === 1 && c.token, '다시 열린 뒤 고객 출입증');
  // 6. 사용량 기록을 볼 권한 없음 — 스위치는 그대로, 까닭을 알림
  mon.code = 403; u = await get('/fsuse'); ok(u.ok === false && /권한 없음/.test(u.error) && u.code === 403, '권한 없음 알림 ' + JSON.stringify(u));
  c = await tok(C); ok(c.fb === 1, '못 재도 열린 채(돈 안 나가는 쪽이 아니라 쓰던 쪽 그대로)');
  // 7. 관리 서버가 fb 0이면 지킴이와 무관하게 0
  mon.code = 200; light.fb = 0; c = await tok(C); ok(c.fb === 0 && !c.guard, '방이 실시간 길 아님');
  // 8. [2026-12-17] 회수한 글 실시간 사본 지우기 — 세무사님 표 확인 뒤 그 방 그 번호만
  out = '';
  let d = await tok({ kind: 'drop', s: 'y'.repeat(20), pid: 'r123abc', ids: ['mabcdefgh12', 'bad id', 'mzzzzzzzz9'] });
  await new Promise(r => setTimeout(r, 200));
  ok(d.ok && d.n === 2, '지우기 두 개(이상한 번호 뺌) ' + JSON.stringify(d));
  ok(/FAKEDEL rooms\/r123abc\/msgs\/mabcdefgh12/.test(out) && /FAKEDEL rooms\/r123abc\/msgs\/mzzzzzzzz9/.test(out) && !/bad id/.test(out), '그 방 그 번호 문서만 지움 ' + out.slice(0, 200));
  d = await tok({ kind: 'drop', s: 'bad'.repeat(5), pid: 'r123abc', ids: ['mabcdefgh12'] }); ok(d.ok === false, '세무사님 표가 아니면 거절');
  d = await tok({ kind: 'drop', s: 'y'.repeat(20), pid: '../x', ids: ['mabcdefgh12'] }); ok(d.ok === false, '방 번호가 이상하면 거절');
  d = await tok({ kind: 'drop', s: 'y'.repeat(20), pid: 'r123abc', ids: [] }); ok(d.ok === false, '지울 번호 없으면 거절');
  console.log(fail ? '실패 ' + fail + ' · 통과 ' + pass : '모두 통과 ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
