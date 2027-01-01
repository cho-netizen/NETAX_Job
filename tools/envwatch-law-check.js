#!/usr/bin/env node
// [2027-01-01] 야간 법령 감시 시험 — 가짜 법제처 응답으로 「시행 당일」·「80조문 넘는 개정」·「검색 여러 쪽」·「보관함 없음」·「대조 안 닫힘」을 본다. 사용: node tools/envwatch-law-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const el = (name, text, kids) => ({ getName: () => name, getText: () => text || '', getChildren: (n) => (kids || []).filter((k) => !n || k.getName() === n), getChild: (n) => (kids || []).find((k) => k.getName() === n) || null, getChildText: (n) => { const k = (kids || []).find((x) => x.getName() === n); return k ? k.getText() : null; } });
const law = (o) => el('law', '', [el('법령명한글', o.이름), el('법령일련번호', o.mst), el('시행일자', o.ef), el('공포일자', o.prom), el('공포번호', o.no), el('제개정구분명', '일부개정'), el('현행연혁코드', o.cur ? '현행' : o.hist ? '연혁' : '시행예정')]);
const art = (i, t, y) => el('조문단위', '', [el('조문여부', '조문'), el('조문번호', String(i)), el('조문제목', '제목' + i), el('조문내용', t), el('조문변경여부', y ? 'Y' : 'N')]);
function run(today, pages, arts, ledger, state, dbTags) {
  const trees = {}; let asked = 0;
  const ctx = { console, Date, Math, JSON, Object, String, Number, RegExp, Array, parseInt, isNaN, encodeURIComponent,
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'x' }) },
    Utilities: { formatDate: (d, z, f) => f === 'yyyyMMdd' ? today : '2027-01-01', computeDigest: (a, s) => crypto.createHash('md5').update(s).digest(), base64EncodeWebSafe: (b) => b.toString('base64url'), DigestAlgorithm: {}, Charset: {} },
    UrlFetchApp: { fetch: (u) => { let k = u; if (/lawSearch/.test(u)) { asked++; trees[k] = el('r', '', pages[Number(/page=(\d+)/.exec(u)[1]) - 1] || []); } else if (/lawService/.test(u)) trees[k] = el('r', '', [el('조문', '', arts[/MST=(\w+)/.exec(u)[1]] || [])]); else return { getResponseCode: () => 404, getContentText: () => '' }; return { getResponseCode: () => 200, getContentText: () => k }; } },
    XmlService: { parse: (t) => ({ getRootElement: () => trees[t] }) }, lawDbIdx_: () => ({ 법령: { 소득세법: { 판: dbTags || [] } } }), aiNoKey_: String };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gs-backend', 'EnvWatch.js'), 'utf8'), ctx);
  ctx.envDbJson_ = (d, n, df) => n === '감시목록_법령.json' ? { 항목: [{ 이름: '소득세법' }] } : n === '개정대조_장부.json' ? { 항목: ledger || [] } : df;
  const r = ctx.envWatchLaws_(state, Date.now() + 60000).items[0]; ctx.envWatchLast_ = () => ({ laws: { items: [r] } });
  return { r, head: ctx.envWatchForReport_().head, asked, ctx };
}
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' → ' + JSON.stringify(x))); };
const N = '소득세법', old = { 이름: N, mst: 'A', ef: '20260701', prom: '20260101', no: '21221', cur: 1 }, nw = { 이름: N, mst: 'B', ef: '20270101', prom: '20261222', no: '22151' };
const A = [], B = []; for (let i = 1; i <= 120; i++) { A.push(art(i, '글' + i)); B.push(art(i, '새글' + i, 1)); }
const st = {};
let t = run('20261223', [[law(nw), law(old)]], { A, B }, [], st);
ok('시행 전 — 예정 판으로 잡고 바뀔 조문 120개를 자르지 않음', t.r.시행예정[0] && t.r.시행예정[0].바뀔조문.length === 120, t.r.시행예정);
ok('시행 9일 전 — 대조 안 닫힘 알림', t.head.some((h) => /시행 9일 전/.test(h)), t.head);
t = run('20270101', [[law(nw), law(old)]], { A, B }, [], st);
ok('시행 당일(법제처는 아직 옛 판이 현행) — 새로 시행으로 잡음', t.r.새로시행 && t.r.현행.공포번호 === '22151' && t.r.바뀐조문.length === 120, t.r.현행);
ok('보관함에 없는 판을 알림', t.head.some((h) => /보관함에 없는 판 20270101_22151/.test(h)), t.head);
ok('오늘 시행 — 대조 기록 없음 알림', t.head.some((h) => /오늘 시행.*대조 기록 없음/.test(h)), t.head);
t = run('20270102', [[law(Object.assign({}, nw, { cur: 1 })), law(Object.assign({}, old, { cur: 0, hist: 1 }))]], { A, B }, [{ 법령: N, 판: '20270101_22151', 바뀐조문수: 120, 대조조문수: 13, 상태: '닫음' }], st, ['20270101_22151']);
ok('13개만 보고 「닫음」으로 적으면 닫히지 않음', t.r.대조남음.length === 1, t.r.대조남음);
ok('이튿날 같은 판을 다시 새 시행으로 세지 않음 · 보관함 있음', !t.r.새로시행 && !t.r.보관함없음.length, t.r);
t = run('20270102', [[law(Object.assign({}, nw, { cur: 1 }))]], { B }, [{ 법령: N, 판: '20270101_22151', 바뀐조문수: 120, 대조조문수: 120, 상태: '닫음' }], {}, ['20270101_22151']);
ok('모두 대조하고 닫으면 알림 없음', !t.r.대조남음.length, t.r.대조남음);
const fill = []; for (let i = 0; i < 100; i++) fill.push(law({ 이름: '다른법' + i, mst: 'x' + i, ef: '20270201', prom: '20261201', no: '1' }));
t = run('20261223', [fill, [law(nw), law(old)]], { A, B }, [], {});
ok('검색 둘째 쪽에 있는 법도 찾음', !t.r.오류 && t.asked === 2, t.r);
const mut = run('20270101', [[law(old)]], { A }, [], {});
ok('새 판이 없으면 옛 판을 현행으로 둠', mut.r.현행.공포번호 === '21221', mut.r);
{
  const s0 = { laws: { [N]: { mst: 'A', hashes: { 1: { h: 'x', t: '', y: 0 } } } }, lawsV: 2 };
  const c = run('20270101', [[law(nw), law(old)]], { A, B }, [], JSON.parse(JSON.stringify(s0))).ctx;
  const files = {}; c.deployJobTrigger_ = (f) => { files.예약 = f; }; c.deployJobClearTrigger_ = () => {}; c.buildImprovementReport_ = () => { files.보고 = 1; };
  c.envReadJson_ = (n, d) => files[n] ? JSON.parse(files[n]) : d; c.envWriteJson_ = (n, o) => { files[n] = JSON.stringify(o); };
  const s1 = JSON.parse(JSON.stringify(s0)), r1 = c.envWatchLaws_(s1, Date.now() - 1);
  ok('시간이 다 되면 이어볼 목록에 남고 본 판은 그대로', s1.lawMore[0] === N && s1.laws[N].mst === 'A' && /이어서/.test(r1.items[0].상태), s1.lawMore);
  c.envMoreSoon_(s1); ok('이어보기 예약이 걸림', files.예약 === 'runEnvWatchMore', files.예약);
  files[vm.runInContext('ENV_WATCH_STATE_NAME_', c)] = JSON.stringify(s1); files[vm.runInContext('ENV_WATCH_RESULT_NAME_', c)] = JSON.stringify({ laws: r1 });
  const m = c.runEnvWatchMoreBody_(), fin = JSON.parse(files[vm.runInContext('ENV_WATCH_RESULT_NAME_', c)]).laws.items[0];
  ok('이어보면 새 시행·바뀐 조문이 그날 결과에 들어가고 보고서를 다시 만듦', m.남음 === 0 && fin.새로시행 && fin.바뀐조문.length === 120 && files.보고, fin.상태);
}
console.log(bad ? '\n✗ ' + bad + '건 틀림' : '\n모두 맞음'); process.exit(bad ? 1 : 0);
