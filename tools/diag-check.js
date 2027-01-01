#!/usr/bin/env node
// [2026-12-31 진단 장부] 흉내 시험 — node tools/diag-check.js
//  Diag.js를 그대로 싣고 시트·드라이브·속성·시계를 흉내 낸다: 정상·주의·고장·자료 없음·묵은 자료·깨진 자료·두 번 돌리기·시간 초과 뒤 이어 하기·끄기·표 없는 부름.
//  실제 결과 파일의 사본으로 한 번 돌려 보기(쓰지 않음): node tools/diag-check.js --real <결과 사본 폴더> --cards <재는 카드 json> --src <물음 json> [--now "yyyy-MM-dd HH:mm"]
//  물음 글과 실제 값은 이 파일에 넣지 않는다(공개 저장소).
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '../gs-backend/Diag.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const kst = (ms) => new Date(ms + 9 * 3600000).toISOString();
const fmt = (d, tz, f) => { const s = kst(d.getTime()); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : f === 'yyyyMMdd' ? s.slice(0, 10).replace(/-/g, '') : f === 'yyyy-MM' ? s.slice(0, 7) : f === 'H' ? String(+s.slice(11, 13)) : s.slice(0, 10) + ' ' + s.slice(11, 16); };

function env(now) {
  const E = { clock: Date.parse(now + ':00+09:00'), props: {}, files: {}, dirs: {}, reads: 0, slow: 0, sheets: {}, made: 0, verify: false, busy: false, cost: null, failWrite: 0 };
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(E.clock); } static now() { return E.clock; } }
  const mkSheet = (name) => {
    const g = []; let max = 1000;
    const R = (r, c, nr, nc) => {
      if (r < 1 || c < 1 || nr < 1 || r + nr - 1 > max) throw new Error('범위를 벗어남 ' + name + ' ' + r + '+' + nr);
      const me = {
        setValues: (v) => { if (E.failWrite && --E.failWrite === 0) throw new Error('시트 쓰기 실패'); if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error('칸 수가 다름'); v.forEach((row, i) => { g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((x, j) => { x = String(x); g[r - 1 + i][c - 1 + j] = x[0] === "'" ? x.slice(1) : /^[=+]/.test(x) ? '#ERROR!' : x; }); }); return me; },
        getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => String((g[r - 1 + i] || [])[c - 1 + j] ?? ''))),
        setNumberFormat: () => me, setFontWeight: () => me, setHorizontalAlignment: () => me, setBackground: () => me
      }; return me;
    };
    return { g, setName(n) { delete E.sheets[name]; name = n; E.sheets[n] = this; }, getLastRow: () => { let n = 0; g.forEach((r, i) => { if (r && r.some((x) => String(x ?? '') !== '')) n = i + 1; }); return n; }, getRange: R, getMaxRows: () => max, insertRowsAfter: (a, n) => { max += n; }, setFrozenRows() {}, setColumnWidth() {} };
  };
  const ss = { getId: () => 'SS1', getUrl: () => 'sheet://SS1', getSheetByName: (n) => E.sheets[n] || null, getSheets: () => Object.values(E.sheets), insertSheet: (n) => (E.sheets[n] = mkSheet(n)) };
  const folder = (key) => ({
    getFilesByName: (n) => { const f = (E.files[key] || {})[n]; let used = !f; return { hasNext: () => !used, next: () => { used = true; return { getLastUpdated: () => new Date(f.at), getBlob: () => ({ getDataAsString: () => { E.reads++; E.clock += E.slow; if (f.err) throw new Error('드라이브 읽기 실패'); return f.t; } }) }; } }; },
    getFoldersByName: (n) => { let used = !E.files[n]; return { hasNext: () => !used, next: () => { used = true; return folder(n); } }; }
  });
  E.put = (key, name, obj, at) => { (E.files[key] = E.files[key] || {})[name] = { t: typeof obj === 'string' ? obj : JSON.stringify(obj), at: at ? Date.parse(at + ':00+09:00') : E.clock }; };
  const ctx = {
    JSON, Math, Number, String, Object, Array, RegExp, isFinite, Error, Date: D, console: { error() {}, log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in E.props ? E.props[k] : null), setProperty: (k, v) => { E.props[k] = String(v); }, getProperties: () => Object.assign({}, E.props) }) },
    Utilities: { formatDate: fmt, newBlob: (t) => ({ getBytes: () => Buffer.from(String(t)) }) },
    SpreadsheetApp: { create: () => { E.made++; E.sheets.Sheet1 = mkSheet('Sheet1'); return ss; }, openById: (id) => { if (id !== 'SS1' || E.lost) throw new Error('시트를 열지 못함'); return ss; } },
    DriveApp: { getFileById: () => ({ moveTo() {} }) },
    getChiefManagerFolder_: () => folder('총괄'), ai_convFolder_: () => folder('대화'), sysAuditReportFolder_: () => folder('리포트'),
    nxTalk_verify_: (t, sa, aud) => { E.asked = [sa, aud]; return E.verify; }, runLease_: () => ({ ok: !E.busy, release() { E.released = (E.released || 0) + 1; } }),
    uwCostRows_: (ym) => (E.cost ? E.cost[ym] || [] : null), uwYmPrev_: (ym) => { const y = +ym.slice(0, 4), m = +ym.slice(5) - 1; return m ? y + '-' + ('0' + m).slice(-2) : (y - 1) + '-12'; }
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); E.ctx = ctx; E.files['총괄'] = {}; E.files['_종합진단'] = {};
  E.rows = (tab) => { const g = E.sheets[tab].g, h = g[0]; return g.slice(1).filter((r) => r && r.some((x) => x)).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] || '']))); };
  E.row = (id) => E.rows('물음').filter((o) => o.번호 === id)[0];
  return E;
}
module.exports = { env };
if (require.main !== module) return; // 다른 시험(diag-alert-check.js)이 흉내 자리만 가져다 씀

// ---------- 실제 사본으로 ----------
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
if (arg('real')) {
  const dir = arg('real'), E = env(arg('now') || kst(Date.now()).slice(0, 16).replace('T', ' '));
  fs.readdirSync(dir).filter((f) => /\.json$/.test(f)).forEach((f) => { const o = { t: fs.readFileSync(path.join(dir, f), 'utf8'), at: fs.statSync(path.join(dir, f)).mtimeMs }; const k = f === '점검결과_최신.json' ? '리포트' : '대화'; (E.files[k] = E.files[k] || {})[f] = o; });
  E.put('_종합진단', '물음원본.json', fs.readFileSync(arg('src'), 'utf8')); E.put('_종합진단', '재는카드_일일36.json', fs.readFileSync(arg('cards'), 'utf8'));
  E.verify = true;
  const r = E.ctx.dg_serve_({ action: 'diag_run', pick: 'all' }); console.log(JSON.stringify(r));
  E.rows('물음').filter((o) => o['지금 판정']).forEach((o) => console.log([o.번호, o.차례, o['지금 판정'], o.값, o.근거, o.까닭].join(' | ')));
  console.log('탭: ' + Object.keys(E.sheets).map((k) => k + ' ' + E.rows(k).length + '줄').join(' · '));
  process.exit(r.error ? 1 : 0);
}

// ---------- 흉내 시험 ----------
const NOW = '2026-12-31 14:00', T = '2026-12-31 04:10';
const card = (id, o) => Object.assign({ id: '진단-' + id, 묵음시간: 48, 값: null, 온전: true, 안본것: '안 본 것 가', 넘길곳: '시험팀' }, o);
const CARDS = [card('0165', { 값: { 확인시작시: 8 }, 온전: false }), card('0208', { 묵음시간: 120, 값: { 주의: 100, 고장: 1000 } }), card('0218', { 값: { 주의: 30, 고장: 14 } }), card('0219', { 값: { 주의: 300, 고장: 360 } }), card('0243'), card('0326', { 값: { 주의: 1, 고장: 3 } }), card('0339', { 값: { 시간: 24, 주의: 1, 고장: 3 } }),
  card('0370', { 값: { 주의: 1, 고장: 10 } }), card('0376', { 값: { 주의: 1, 고장: 5 } }), card('0377'), card('0378', { 값: { 확인시작시: 8 } }), card('0379', { 값: { 주의: 1, 고장: 10 } }), card('0381', { 값: { 주의: 1, 고장: 20 } }), card('0493', { 값: { 주의: 1, 고장: 99 } }), card('0512'), card('0541'), card('0623'), card('0629'), card('0630'), card('0631'), card('0636'),
  card('0638', { 값: { 시간: 24, 주의: 1, 고장: 10 } }), card('0670', { 값: { 고장: 3 } }), card('0998', { 못보는까닭: '읽을 곳 없음' })];
const items = (ids) => ids.map((k, i) => ({ id: '진단-' + k, no: '1-' + (i + 1), 분야: '분야', 묶음: '묶음', 물음: '시험 물음 ' + k, 보는법: '=보는 법', 단서: '', 판정방식: 'G', 원래주기: '일', 담당: '가팀', 점검: ['0208', '0379'].includes(k) ? '일일-매주' : '일일-날마다', 재는길: '기록' }));
function good(now) { // 모두 탈 없는 자료
  const E = env(now || NOW); E.verify = true;
  E.put('_종합진단', '물음원본.json', { items: items(CARDS.map((c) => c.id.slice(3))).concat([{ id: '진단-0900', no: '9-1', 분야: '분야', 묶음: '묶음', 물음: '적는 물음', 보는법: '', 판정방식: 'D', 원래주기: '월', 담당: '나팀', 점검: '종합', 재는길: '먼저 적기' }]) });
  E.put('_종합진단', '재는카드_일일36.json', { items: CARDS });
  E.free = { at: T, items: [{ id: 'solapi', daysLeft: 60, extra: { balance: 9000.5 } }, { id: 'gas_runtime', used: 200 }] };
  E.envw = { at: T, tech: { items: [{ 수준: '정상', 항목: '가 열람 점검 — 맞음' }, { 수준: '경고', 항목: '문자 잔액(가) 1원 — 충전' }] }, wehago: [] }; E.perf = { at: '2026-12-28 02:10', news: [] };
  E.imp = { generatedAt: '2026-12-31 13:00', requestsOk: true, requests: [], cxAi: { revertWarn: [] } };
  E.errs = [{ at: '2026-12-31 09:00:00', kind: 'perf', message: '느림' }];
  E.aud = { at: T, ai: { blocked: [], masked: 3 } }; E.card = { days: [{ at: '2026-12-31 13:00', beatsMiss: [], pc: { late: false } }] }; E.ready = { at: T, problem: '' };
  E.put('_종합진단', '바깥결과.json', { at: T, screens: { at: T, items: [{ n: 'a', r: '열림', c: 200, ms: 1 }] } });
  E.flush = () => { E.put('대화', '_성능찾기.json', E.perf); E.put('대화', '_무료몫결과.json', E.free); E.put('대화', '_환경감시결과.json', E.envw); E.put('대화', '_개선후보.json', E.imp); E.put('대화', '_오류기록.json', E.errs); E.put('대화', '_셀프혁신_성적표.json', E.card); E.put('대화', '_셀프혁신_준비.json', E.ready); E.put('리포트', '점검결과_최신.json', E.aud); };
  E.flush();
  Object.assign(E.props, { 'UW_RT_20261231_아침 브리핑': '[1,5000,5000]', 'UW_RT_20261231_1분 틱': '[9,9,9]', aw_nightly_last: JSON.stringify({ at: T, 기한: 5, 미수: 0, 멈춤: 0 }), aw_ledger_health: JSON.stringify({ at: T, 사건: 1, 빨강: 0, byId: { a: { 빨강: false } } }), TS_LATE: '{"20261220":{"n":4}}', KEY_BAD_SINCE: '{}',
    DEPLOY_CHECK_LAST: JSON.stringify({ at: '2026-12-31 13:00', items: [{ name: '변경 점검(가)', ok: true }, { name: '소통 이음매(가)', ok: true }] }) });
  E.cost = { '2026-12': [{ d: '2026-12-30', caseId: 'C1', caseName: '가나다 사건', won: 50 }] };
  E.run = (b) => { const r = E.ctx.dg_serve_(Object.assign({ action: 'diag_run', pick: 'all' }, b || {})); if (r.error) E.err = r.error; return r; };
  E.v = (id) => (E.row('진단-' + id) || {})['지금 판정'];
  return E;
}
const one = (id, fn) => { const E = good(); fn(E); E.flush(); const r = E.run(); return { v: E.v(id), o: E.row('진단-' + id), r, E }; };

// 1. 정상
let E = good(), r = E.run();
ok(r.ok && !r.more && r.done === 24 && r.total === 24, '한 번에 끝 ' + JSON.stringify(r));
CARDS.forEach((c) => { const k = c.id.slice(3), want = k === '0998' || k === '0165' ? '못 봄' : '정상'; ok(E.v(k) === want, k + ' 탈 없는 자료 → ' + want + ', 받은 ' + E.v(k) + ' ' + (E.row(c.id) || {}).까닭); });
ok(/일부만 봄/.test(E.row('진단-0165').까닭) && /안 본 것 가/.test(E.row('진단-0165').까닭) && E.row('진단-0165').근거, '일부만 보는 카드는 탈이 없어도 정상이 아님');
ok(E.row('진단-0998').까닭 === '읽을 곳 없음', '재는 법이 없으면 까닭을 적음');
ok(E.rows('물음').filter((o) => o['지금 판정'] === '정상').every((o) => o.근거), '정상마다 근거가 있음');
ok(E.row('진단-0900')['지금 판정'] === '' && E.rows('먼저 적을 것').length === 1, '종합 물음은 안 보고, 먼저 적을 것 탭에 한 줄');
ok(E.row('진단-0165')['보는 법'] === '=보는 법', '=로 시작하는 글이 셈식이 되지 않음');
ok(Object.keys(E.sheets).join() === '물음,판정 기록,회차,먼저 적을 것', '탭 네 개 ' + Object.keys(E.sheets));
ok(E.rows('회차').length === 1 && E.rows('회차')[0].상태 === '끝' && E.rows('회차')[0]['본 수'] === '24', '회차 한 줄 끝');
ok(E.asked[0] === 'nex-diag@netax-job.iam.gserviceaccount.com' && E.asked[1] === 'https://job.netax.kr/diag', '표 확인에 제 계정과 받는 이를 넘김');
ok(!/가나다/.test(JSON.stringify(E.rows('물음')) + JSON.stringify(E.rows('판정 기록'))), '사건 이름을 적지 않음');

// 2. 두 번 돌리기 — 겹치지 않고, 바뀐 것만 기록
const logs = E.rows('판정 기록').length, qn = E.rows('물음').length; ok(logs === 24, '처음은 모두 한 줄씩 ' + logs);
E.clock += 3600000; r = E.run();
ok(r.ok && r.changed === 0 && E.rows('판정 기록').length === logs && E.rows('물음').length === qn && E.made === 1, '다시 돌려도 기록·물음이 늘지 않음 ' + JSON.stringify(r));
ok(E.row('진단-0219')['마지막 본 때'] === '2026-12-31 15:00' && E.row('진단-0219')['바뀐 때'] === NOW, '마지막 본 때만 바뀜');
E.free.items[1].used = 400; E.flush(); r = E.run();
const L = E.rows('판정 기록'); ok(r.changed === 1 && L.length === logs + 1 && L[L.length - 1]['앞 판정'] === '정상' && L[L.length - 1].판정 === '고장' && L[L.length - 1]['넘길 곳'] === '시험팀', '바뀐 하나만 한 줄');

// 3. 주의·고장
[['0218', '주의', (e) => { e.free.items[0].daysLeft = 30; }], ['0218', '고장', (e) => { e.free.items[0].daysLeft = 14; }], ['0218', '정상', (e) => { e.free.items[0].daysLeft = 31; }], ['0219', '주의', (e) => { e.free.items[1].used = 300; }], ['0219', '주의', (e) => { e.free.items[1].used = 360; }], ['0219', '고장', (e) => { e.free.items[1].used = 360.1; }],
  ['0165', '고장', (e) => { delete e.props['UW_RT_20261231_아침 브리핑']; }], ['0208', '주의', (e) => { e.cost['2026-12'][0].won = 101; }], ['0208', '고장', (e) => { e.cost['2026-11'] = [{ d: '2026-11-30', caseId: 'C1', won: 1000 }]; }],
  ['0243', '고장', (e) => { e.ready.at = '2026-12-31 13:30'; e.ready.problem = '배포 로그인 만료 상태'; }], ['0243', '주의', (e) => { e.ready.problem = '배포 로그인 만료 상태'; }], ['0243', '고장', (e) => { e.envw.tech.items.push({ 수준: '경고', 항목: '나 토큰 만료 — https://a.b/?key=abc' }); }],
  ['0326', '주의', (e) => { e.imp.cxAi.revertWarn = [{}]; }], ['0339', '주의', (e) => { e.errs.push({ at: '2026-12-31 10:00:00', kind: 'tool', message: '내놓았다는 파일이 드라이브에 없습니다 가나다' }); }], ['0339', '정상', (e) => { e.errs.push({ at: '2026-12-31 10:00:00', kind: 'tool', message: '결과를 적지 않았습니다' }); }], ['0370', '주의', (e) => { e.props.aw_nightly_last = JSON.stringify({ at: T, 기한: 5, 미수: 2, 멈춤: 0 }); }],
  ['0376', '고장', (e) => { e.props.aw_ledger_health = JSON.stringify({ at: T, 빨강: 5 }); }], ['0377', '주의', (e) => { e.props.aw_nightly_last = JSON.stringify({ at: T, 기한: 0, 미수: 0, 멈춤: 0 }); }], ['0378', '고장', (e) => { delete e.props['UW_RT_20261231_아침 브리핑']; }], ['0379', '고장', (e) => { e.props.aw_nightly_last = JSON.stringify({ at: T, 기한: 1, 미수: 0, 멈춤: 10 }); }],
  ['0381', '주의', (e) => { e.props.TS_LATE = '{"20261230":{"n":2,"c":["가나다"]}}'; }], ['0493', '주의', (e) => { e.aud.ai.blocked = ['가']; }], ['0512', '고장', (e) => { e.props.DEPLOY_CHECK_LAST = JSON.stringify({ at: '2026-12-31 13:00', items: [{ name: '변경 점검(가)', ok: false }] }); }], ['0541', '주의', (e) => { e.perf.news = [{ 제목: '개인정보 유출 안내' }]; }],
  ['0623', '고장', (e) => { e.card.days[0].beatsMiss = ['밤 점검(2시)']; }], ['0623', '주의', (e) => { e.card.days[0].pc.late = true; }], ['0629', '고장', (e) => { e.props.DEPLOY_CHECK_LAST = JSON.stringify({ at: '2026-12-31 13:00', items: [{ name: '소통 이음매(가)', ok: false, pending: true }] }); }],
  ['0630', '고장', (e) => { e.envw.tech.items.push({ 수준: '경고', 항목: '나 응답 이상 — x' }); }], ['0630', '주의', (e) => { e.envw.tech.items.push({ 수준: '주의', 항목: '나 열쇠 없음 — x' }); }], ['0631', '고장', (e) => { e.envw.tech.items[0].수준 = '경고'; }], ['0636', '고장', (e) => { e.props.KEY_BAD_SINCE = '{"A_KEY":"2026-12-30"}'; }],
  ['0638', '주의', (e) => { e.errs.push({ at: '2026-12-31 10:00:00', kind: 'js', message: 'x' }); }], ['0670', '고장', (e) => { e.imp.requests = [{ id: 'R1', at: '2026-12-28 13:00', status: '접수', urgent: true, text: '가나다' }]; }], ['0670', '주의', (e) => { e.imp.requests = [{ id: 'R1', at: '2026-12-30 13:00', status: '접수', urgent: true }]; }]
].forEach(([id, want, fn]) => { const x = one(id, fn); ok(x.v === want && x.o.근거, id + ' → ' + want + ', 받은 ' + x.v + ' ' + JSON.stringify(x.o || x.r)); ok(!/가나다|https?:|abc/.test(JSON.stringify(x.E.rows('물음')) + JSON.stringify(x.E.rows('판정 기록'))), id + ' 이름·주소·열쇠가 장부에 남지 않음'); });

{ const e = good(); e.perf.at = '2026-12-20 02:10'; e.flush(); e.run(); const o = e.row('진단-0541'); ok(o['지금 판정'] === '못 봄' && /묵음/.test(o.까닭), '성능 찾기가 아흐레 넘게 안 돌면 0541 못 봄'); }
// 4. 자료 없음·묵음·깨짐·오류·앞날 → 못 봄(정상도 고장도 아님)
const FILES = { '_무료몫결과.json': ['0218', '0219'], '_환경감시결과.json': ['0243', '0541', '0630', '0631', '0636'], '_개선후보.json': ['0326', '0670'], '_오류기록.json': ['0339', '0638'], '_셀프혁신_성적표.json': ['0623'], '_성능찾기.json': ['0541'], '점검결과_최신.json': ['0493'] };
Object.keys(FILES).forEach((f) => { const k = f === '점검결과_최신.json' ? '리포트' : '대화';
  [['없음', (e) => { delete e.files[k][f]; }, /없음/], ['깨짐', (e) => { e.files[k][f].t = '{"items":['; }, /깨짐/], ['빈 글', (e) => { e.files[k][f].t = ''; }, /깨짐/], ['빈 묶음', (e) => { e.files[k][f].t = '{}'; }, /없음|못 읽은|모름/], ['읽기 오류', (e) => { e.files[k][f].err = true; }, /읽기 오류/]].forEach(([nm, fn, why]) => {
    const e = good(); fn(e); e.run(); FILES[f].forEach((id) => { const o = e.row('진단-' + id); ok(o['지금 판정'] === '못 봄' && why.test(o.까닭), f + ' ' + nm + ' ' + id + ' → 못 봄, 받은 ' + o['지금 판정'] + ' ' + o.까닭); });
  }); });
{ const old = '2026-12-20 04:10', e = good(); e.free.at = e.envw.at = e.imp.generatedAt = e.aud.at = e.card.days[0].at = old; e.errs[0].at = old; e.free.items[1].used = 900; e.imp.requests = [{ id: 'R1', at: old, status: '접수', urgent: true }]; e.flush();
  ['aw_nightly_last', 'aw_ledger_health', 'DEPLOY_CHECK_LAST'].forEach((k) => { const j = JSON.parse(e.props[k]); j.at = old; e.props[k] = JSON.stringify(j); }); e.cost = { '2026-12': [{ d: '2026-12-20', caseId: 'C1', won: 5000 }] }; e.run();
  ['0208', '0218', '0219', '0243', '0326', '0339', '0370', '0376', '0377', '0378', '0379', '0493', '0512', '0541', '0623', '0629', '0630', '0631', '0636', '0638', '0670'].forEach((id) => { const o = e.row('진단-' + id); ok(o['지금 판정'] === '못 봄' && /묵음/.test(o.까닭), '묵은 자료 ' + id + ' → 못 봄, 받은 ' + o['지금 판정'] + ' ' + o.까닭); }); }
{ const e = good(); ['aw_nightly_last', 'aw_ledger_health', 'TS_LATE', 'KEY_BAD_SINCE'].forEach((k) => delete e.props[k]); Object.keys(e.props).filter((k) => /^UW_RT/.test(k)).forEach((k) => delete e.props[k]); e.cost = null; e.run(); ['0165', '0208', '0370', '0376', '0377', '0378', '0379', '0381', '0636'].forEach((id) => ok(e.v(id) === '못 봄' && !/일부만/.test(e.row('진단-' + id).까닭), '속성 없음 ' + id + ' → 못 봄, 받은 ' + e.v(id) + ' ' + e.row('진단-' + id).까닭)); }
{ const e = good(); ['aw_nightly_last', 'aw_ledger_health', 'TS_LATE', 'KEY_BAD_SINCE'].forEach((k) => { e.props[k] = '{깨'; }); e.run(); ['0370', '0376', '0377', '0379', '0381', '0636'].forEach((id) => ok(e.v(id) === '못 봄' && /깨짐/.test(e.row('진단-' + id).까닭), '깨진 속성 ' + id + ' ' + e.row('진단-' + id).까닭)); }
ok(one('0379', (e) => { e.props.aw_nightly_last = JSON.stringify({ at: T, 멈춤오류: 'x', 기한: 1, 미수: 0 }); }).v === '못 봄', '밤 셈이 오류로 끝났으면 못 봄');
ok(one('0219', (e) => { e.free.items[1].used = null; }).v === '못 봄' && one('0219', (e) => { e.free.items[1].used = ''; }).v === '못 봄' && one('0218', (e) => { e.free.items.shift(); }).v === '못 봄', '값이 비었거나 줄이 없으면 못 봄(0으로 세지 않음)');
ok(/앞날/.test(one('0219', (e) => { e.free.at = '2027-01-03 04:00'; }).o.까닭), '잰 때가 앞날이면 못 봄');
ok(/채워지지/.test(one('0629', (e) => { e.props.DEPLOY_CHECK_LAST = JSON.stringify({ at: '2026-12-31 13:00', items: [{ name: '소통 이음매(가)', ok: true, pending: true }] }); }).o.까닭), '덜 채워진 이음매는 못 봄');
ok(one('0670', (e) => { e.imp.requestsOk = false; }).v === '못 봄', '요청을 못 읽은 보고서는 못 봄');
{ const e = good(), j = e.ctx.dg_judge_; e.ctx.DG_M_['진단-0999'] = () => ({ v: '정상', 값: '1', 근거: ' ', at: 1 }); ok(j('진단-0999', { 온전: true }, {}).판정 === '못 봄', '근거가 비면 정상이 아님'); e.ctx.DG_M_['진단-0999'] = () => ({ v: '좋음', 근거: 'x' }); ok(j('진단-0999', { 온전: true }, {}).판정 === '못 봄', '모르는 판정은 못 봄'); ok(j('진단-0219', null, {}).판정 === '못 봄', '카드가 없으면 못 봄'); }
{ const e = good(), k = JSON.parse(e.files['_종합진단']['재는카드_일일36.json'].t); k.items[3].값 = {}; k.items[2].묵음시간 = null; e.put('_종합진단', '재는카드_일일36.json', k); e.run(); ok(e.v('0219') === '못 봄' && e.v('0218') === '못 봄', '카드에 기준이나 묵음 시간이 비면 못 봄'); }

// 5. 시간 초과 뒤 이어 하기
{ const e = good(); e.slow = 45000; let n = 0, rs = []; do { rs.push(e.run()); n++; } while (rs[rs.length - 1].more && n < 20);
  ok(n > 1 && rs[n - 1].done === 24 && !e.err, '여러 번에 나누어 끝남 ' + n + '번 ' + (e.err || '')); ok(e.rows('회차').length === 1 && e.rows('판정 기록').length === 24 && e.rows('물음').filter((o) => o['지금 판정']).length === 24, '한 회차로 이어지고 기록이 겹치지 않음'); ok(rs.every((x) => !x.ms || x.ms < 330000), '한 번에 5분 30초를 넘지 않음 ' + rs.map((x) => x.ms)); }
{ const e = good(); e.run(); e.free.items[1].used = 999; e.imp.requests = [{ id: 'R1', at: '2026-12-01 00:00', status: '접수', urgent: true }]; e.flush(); const n0 = e.rows('판정 기록').length; e.failWrite = 12; const r1 = e.run(); ok(/시트 쓰기 실패/.test(r1.error || ''), '적다가 끊기면 오류를 드러냄 ' + JSON.stringify(r1)); const r2 = e.run(); ok(r2.ok && !r2.more && e.rows('판정 기록').length === n0 + 2, '끊긴 뒤 다시 해도 기록이 겹치지 않음 ' + (e.rows('판정 기록').length - n0)); ok(e.v('0219') === '고장' && e.v('0670') === '고장', '끊긴 뒤 판정이 채워짐'); }
{ const e = good(); e.slow = 45000; e.run(); e.slow = 0; e.clock += 21 * 3600000; e.run(); const rd = e.rows('회차'); ok(rd.length === 2 && rd[0].상태 === '멈춤' && rd[1].상태 === '끝', '하루 가까이 멈춘 회차는 닫고 새로 ' + JSON.stringify(rd.map((x) => x.상태))); }

// 어느 자리에서 끊겨도(쓰기 하나하나) 다시 하면 기록이 한 줄씩이고 판정이 채워진다
for (let at = 1; at <= 45; at++) { const e = good(); e.run(); e.free.items[1].used = 999; e.imp.requests = [{ id: 'R1', at: '2026-12-01 00:00', status: '접수', urgent: true }]; e.flush(); const n0 = e.rows('판정 기록').length; e.failWrite = at; let x, n = 0; do { x = e.run(); } while ((x.error || x.more) && ++n < 5); e.failWrite = 0; ok(x.ok && e.rows('판정 기록').length === n0 + 2 && e.v('0219') === '고장' && e.v('0670') === '고장', '쓰기 ' + at + '째에서 끊긴 뒤: 기록 ' + (e.rows('판정 기록').length - n0) + '줄 ' + e.v('0219') + ' ' + e.v('0670')); }
ok(one('0631', (e) => { e.envw.tech.items.push({ 수준: '주의', 항목: '가 열쇠 없음 — 견본 열쇠로 봄, 열람 점검 아님' }); }).v === '정상', '설명 글의 낱말로 엉뚱한 줄을 고르지 않음');

// 6. 끄기·표·겹침
{ const e = good(); e.verify = false; const x = e.run(); ok(x.error === '인증 실패' && e.made === 0 && !e.reads, '표 없는 부름은 거절하고 아무것도 읽지 않음'); e.verify = true; e.props.DIAG_OFF = '1'; const y = e.run(); ok(y.stop && e.made === 0 && !e.reads, '끄면 돌지 않음'); e.props.DIAG_OFF = ''; e.busy = true; ok(e.run().error === '다른 진단이 도는 중' && e.made === 0, '도는 중이면 물러남'); e.busy = false; ok(e.run().ok && e.released === 1, '다시 켜면 돌고 겹침 표시를 풂'); ok(e.ctx.dg_serve_({ action: 'diag_x' }).error === '모르는 부름' && /고르기/.test(e.run({ pick: 'x' }).error), '모르는 부름·고르기 거절'); ok(e.ctx.dg_serve_({ action: 'diag_status' }).n.안봄 === 1, '상태 보기'); }

// 7. 장부 지키기
{ const e = good(); e.run(); const g = e.sheets['물음'].g, r0 = g.findIndex((x) => x && x[0] === '진단-0219'); g[r0][9] = '다른팀'; g[r0][11] = '아니오'; g.splice(1, 0, g.pop()); // 세무사님이 고치고 줄을 옮기심
  const src = JSON.parse(e.files['_종합진단']['물음원본.json'].t); src.items[0].물음 = '바뀐 물음'; src.items.push(Object.assign({}, src.items[1], { id: '진단-0901' })); e.clock += 60000; e.put('_종합진단', '물음원본.json', src); const x = e.run();
  ok(x.sync && x.sync.더함 === 1 && x.sync.고침 === 1 && x.total === 24, '원본이 바뀌면 바뀐 줄만 ' + JSON.stringify(x)); ok(e.row('진단-0219').담당 === '다른팀' && e.row('진단-0219')['마지막 본 때'] === NOW && e.row('진단-0165').물음 === '바뀐 물음', '세무사님이 고치신 칸을 두고, 켬을 끈 물음은 안 봄');
  const before = JSON.stringify(e.rows('물음')); e.clock += 60000; e.put('_종합진단', '물음원본.json', '{"items":[]}'); ok(/줄이 없음/.test(e.run().error) && JSON.stringify(e.rows('물음')) === before, '원본이 비면 장부를 건드리지 않음');
  e.put('_종합진단', '물음원본.json', src); e.sheets['물음'].g[0][3] = '옮긴 칸'; ok(/머리줄이 다름/.test(e.run().error), '머리줄이 다르면 적지 않음'); }
{ const e = good(); e.run(); e.lost = true; ok(/열지 못함/.test(e.run().error) && e.made === 1, '장부를 못 열면 새로 만들지 않고 오류'); }
{ const e = good(); delete e.files['_종합진단']; ok(/폴더가 없음/.test(e.run().error) && e.made === 0, '자료 폴더가 없으면 장부를 만들지 않음'); }
{ const e = good(), many = Array.from({ length: 1300 }, (_, i) => ({ id: '진단-' + (2000 + i), no: 'x', 물음: 'm' + i, 점검: '종합', 재는길: 'AI' })); e.put('_종합진단', '물음원본.json', { items: many.concat(items(['0219'])) }); const x = e.run(); ok(x.ok && e.rows('물음').length === 1301 && e.v('0219') === '정상', '천 줄이 넘어도 적음 ' + JSON.stringify(x)); }

// 8. 매주 볼 것
{ const e = good(); e.run({ pick: 'auto' }); e.clock += 86400000; const x = e.run({ pick: 'auto' }); ok(x.total === 22, '이튿날은 매주 볼 둘을 뺌 ' + x.total); e.clock += 6 * 86400000; ok(e.run({ pick: 'auto' }).total === 24, '이레 뒤에는 넣음'); ok(e.run({ pick: 'week' }).total === 2 && e.run({ pick: 'day' }).total === 22, '골라 돌리기'); }

console.log('진단 장부 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
