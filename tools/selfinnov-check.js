// [2026-12-03 셀프혁신] 흉내 시험 — node tools/selfinnov-check.js
//  SelfInnov.js + SelfImprove.js를 그대로 싣고 시트·속성·드라이브·텔레그램을 흉내 낸다:
//  심장박동(빠진 밤 일·PC 밤 작업) → 장부 줄 · 말씀 대장 → 장부 줄 · 준비 → 단추(한 번만·세 건까지) → [반영]/[보류] 기록 → 반영 결과 알림 · 성적표·브리핑 줄 · 비용 셈 2배
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SRC = fs.readFileSync(path.join(root, 'gs-backend/SelfImprove.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'gs-backend/SelfInnov.js'), 'utf8');

function env() {
  const props = {}, tg = [], api = [], files = {}, cache = {}, upd = {};
  let grid = [], now = new Date('2026-12-04T05:10:00+09:00');
  const fmt = (d, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); const y = k.slice(0, 4), M = k.slice(5, 7), D = k.slice(8, 10), h = k.slice(11, 13), m = k.slice(14, 16);
    return f === 'yyyy-MM-dd' ? y + '-' + M + '-' + D : f === 'yyyyMMdd' ? y + M + D : f === 'MM-dd HH:mm' ? M + '-' + D + ' ' + h + ':' + m : y + '-' + M + '-' + D + ' ' + h + ':' + m; };
  const range = (r, c, nr, nc) => ({
    setValues: v => { for (let i = 0; i < nr; i++) { grid[r - 1 + i] = grid[r - 1 + i] || []; for (let j = 0; j < nc; j++) grid[r - 1 + i][c - 1 + j] = v[i][j]; } return range(r, c, nr, nc); },
    getDisplayValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(String(((grid[r - 1 + i] || [])[c - 1 + j]) ?? '')); o.push(row); } return o; },
    clearContent: () => {}, setNumberFormat: () => range(r, c, nr, nc), setFontWeight: () => range(r, c, nr, nc), setHorizontalAlignment: () => range(r, c, nr, nc), setBackground: () => range(r, c, nr, nc), setDataValidation: () => {}
  });
  const sheet = { _name: 'Sheet1', setName(n) { this._name = n; }, getLastRow: () => { let n = 0; grid.forEach((r, i) => { if (r && r.some(x => String(x ?? '') !== '')) n = i + 1; }); return n; }, getRange: range, setFrozenRows() {}, setColumnWidth() {} };
  const ss = { getId: () => 'SS1', getUrl: () => 'u', getSheetByName: n => (sheet._name === n ? sheet : null), getSheets: () => [sheet] };
  const fileObj = n => ({ setContent: t => { files[n] = t; upd[n] = new Date(now); }, getBlob: () => ({ getDataAsString: () => files[n] }), getLastUpdated: () => upd[n] || new Date(now) });
  const ctx = {
    JSON, Math, Number, String, Object, Array, RegExp, Date, console, isNaN,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    Utilities: { formatDate: (d, tz, f) => f === 'H' ? String(+fmt(d instanceof Date ? d : now, 'x').slice(11, 13)) : fmt(d instanceof Date ? d : now, f) },
    SpreadsheetApp: { create: () => ss, openById: id => { if (id !== 'SS1') throw new Error('없음'); return ss; }, newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } }) },
    DriveApp: { getFileById: () => ({ moveTo() {} }) },
    getChiefManagerFolder_: () => ({}),
    ai_convFolder_: () => ({ getFilesByName: n => ({ hasNext: () => n in files, next: () => fileObj(n) }), createFile: (n, t) => { files[n] = t; upd[n] = new Date(now); } }),
    commRoutineLog_: () => ({ last: { date: '2026-11-30' } }),
    withLock_: (ms, fn) => fn(), tg_ready_: () => true, tg_filter_: t => t,
    tg_send_: (t, o) => { tg.push({ t, o }); return { ok: true }; }, tg_api_: (m, b) => { api.push({ m, b }); return { ok: true }; },
    UW_RT_PREFIX_: 'UW_RT_'
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  // 시험 안의 「지금」 — Date를 흉내 내지 않고 sv_beats_에 now를 넘기는 대신, new Date()를 바꾼다
  ctx.Date = class extends Date { constructor(...a) { if (!a.length) super(now.getTime()); else super(...a); } static now() { return now.getTime(); } };
  vm.runInContext('Date = this.Date;', ctx);
  return { ctx, props, tg, api, files, cache, upd, at: d => { now = new Date(d); }, rows: () => ctx.si_read_(ctx.si_book_().sh) };
}
const R = () => ({ requestsOk: true, requests: [], requestsAwaitingConfirm: [], errors: [], selfCheck: { fails: [] }, paid: { repeats: [] }, headline: [] });
const beat = (e, ymd, label) => { e.props['UW_RT_' + ymd + '_' + label] = '[1,1000,1000]'; };
const putFile = (e, n, o) => { e.files[n] = JSON.stringify(o); e.upd[n] = new Date('2026-12-04T01:40:00+09:00'); };

// 1. 심장박동 — 오늘 2·3·4시·1분 틱, 어제 브리핑·5시가 다 있으면 빠짐 없음
{
  const e = env();
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱'].forEach(l => beat(e, '20261204', l));
  ['아침 브리핑', 'AI 명단 점검'].forEach(l => beat(e, '20261203', l));
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items: [] });
  const b = e.ctx.sv_beats_();
  ok(b.miss.length === 0, '다 돈 날 빠짐 0 — ' + JSON.stringify(b.miss));
  ok(b.pc && !b.pc.late, 'PC 밤 작업 3시간 전 = 돎');
}
// 2. 빠진 밤 일·PC 안 돎 → 장부 급함 1·세무사님 줄
{
  const e = env();
  ['밤 점검(2시)', '1분 틱'].forEach(l => beat(e, '20261204', l));
  const sum = e.ctx.si_sync_(R(), { today: '2026-12-04', noTg: true });
  const rows = e.rows();
  const hb = rows.filter(o => /^sv:hb:/.test(o.fp));
  ok(hb.some(o => o.fp === 'sv:hb:규칙·AI 점검' && +o.pri === 1), '빠진 3시 점검 → 급함 1 줄');
  ok(hb.some(o => o.fp === 'sv:hb:pc' && o.who === '세무사님'), 'PC 밤 작업 없음 → 세무사님 줄');
  ok(sum.innov && sum.innov.beatsMiss.length === 4, '성적표에 빠진 밤 일 4 — ' + JSON.stringify(sum.innov && sum.innov.beatsMiss));
  const line = e.ctx.sv_briefLine_();
  ok(/밤 일 빠짐/.test(line) && /PC 밤 작업 안 돎/.test(line), '브리핑 줄 — ' + line);
  ok(e.files['_셀프혁신_성적표.json'] && JSON.parse(e.files['_셀프혁신_성적표.json']).days.length === 1, '성적표 파일 하루 한 줄');
  // 다음 날 다 돌면 같은 줄은 새 줄 없이(14일 안 보이면 안 보임)
  e.at('2026-12-05T05:10:00+09:00');
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱'].forEach(l => beat(e, '20261205', l)); ['아침 브리핑', 'AI 명단 점검'].forEach(l => beat(e, '20261204', l));
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-05 01:40', items: [] }); e.upd['_셀프혁신_준비.json'] = new Date('2026-12-05T01:40:00+09:00');
  const sum2 = e.ctx.si_sync_(R(), { today: '2026-12-05', noTg: true });
  ok(sum2.innov.beatsMiss.length === 0 && !sum2.innov.pc.late, '다음 날 다 돎 — 성적표 빠짐 0');
  ok(JSON.parse(e.files['_셀프혁신_성적표.json']).days.length === 2, '성적표 이틀치');
}
// 3. 말씀 대장 — 최근 7일 3번 넘는 갈래만 장부 줄(6번 넘으면 급함 1)
{
  const e = env();
  putFile(e, '_말씀대장.json', { at: '2026-12-04 01:30', total: 5300, themes: [
    { name: '원인분석·전체를 보기', dir: 197, recent7: 30, prevWeekly: 10, shareRise: 3, first: '2026-08-14' }, { name: '소통', dir: 189, recent7: 18, prevWeekly: 10, shareRise: 1.8, first: '2026-08-13' }, { name: '속도', dir: 82, recent7: 9, prevWeekly: 8, shareRise: 1.1, first: '2026-08-14' }] });
  e.ctx.si_sync_(R(), { today: '2026-12-04', noTg: true });
  const w = e.rows().filter(o => /^sv:word:/.test(o.fp));
  ok(w.length === 2, '말씀 갈래 두 줄 — ' + w.length);
  ok(w.some(o => /원인분석/.test(o.text) && +o.pri === 1), '3배 갈래 급함 1'); ok(w.some(o => /소통/.test(o.text) && +o.pri === 2), '1.8배 갈래 보통');
  ok(!w.some(o => /속도/.test(o.text)), '평균 그대로 갈래는 줄 없음');
}
// 4. 준비 → 단추 한 번만·세 건까지 → [반영]/[보류] → 반영 결과 한 번
{
  const e = env();
  const items = [1, 2, 3, 4].map(i => ({ key: 'k2026120' + i, sid: 'S-000' + i, title: '고침 ' + i, why: '까닭', what: '바꾼 것', tests: '시험 통과' }));
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items });
  ok(/밤/.test((e.ctx.sv_tick_() || {}).skip || ''), '새벽 5시엔 안 보냄(아침 8시부터)');
  let r = e.ctx.sv_tick_(true);
  ok(r.sent === 3 && e.tg.length === 3, '세 건까지 보냄 — ' + JSON.stringify(r));
  ok(e.tg[0].o.buttons[0][0].data === 'sv|ok|k20261201' && e.tg[0].o.topic === 'sys', '단추 자료·시스템 주제');
  r = e.ctx.sv_tick_(); ok(r === null, '10분 안 다시 안 봄');
  r = e.ctx.sv_tick_(true); ok(r.sent === 1 && e.tg.length === 4, '나머지 한 건만 — 같은 것 두 번 안 보냄');
  const cq = { message: { message_id: 9, text: e.tg[0].t } };
  const b = e.ctx.sv_tgButton_(['sv', 'ok', 'k20261201'], cq, 'C');
  ok(b.ok && /반영/.test(b.text), '반영 단추');
  e.ctx.sv_tgButton_(['sv', 'no', 'k20261202'], cq, 'C');
  const d = JSON.parse(e.files['_셀프혁신_반영.json']).d;
  ok(d.k20261201.d === '반영' && d.k20261202.d === '보류', '반영 파일에 둘 — ' + JSON.stringify(d));
  ok(e.api.some(a => a.m === 'editMessageText' && /→ 반영/.test(a.b.text) && a.b.reply_markup.inline_keyboard.length === 0), '단추 걷고 → 반영 표시');
  ok(!e.ctx.sv_tgButton_(['sv', 'ok', 'k 이상한'], cq, 'C').ok, '이상한 열쇠 거절');
  // 반영 결과
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-05 01:40', items, applied: [{ key: 'k20261201', ok: true, title: '고침 1', note: '운영 @1520' }] });
  const n0 = e.tg.length; e.ctx.sv_tick_(true);
  ok(e.tg.length === n0 + 1 && /✅ 셀프혁신 반영/.test(e.tg[n0].t), '반영 결과 한 번 알림');
  e.ctx.sv_tick_(true); ok(e.tg.length === n0 + 1, '결과 두 번 안 알림');
  // 성적표 — 반영 기다림·오늘 밤 반영 셈
  const card = e.ctx.sv_card_({ open: 1, urgent: 0, again: 0, okMonth: 0 });
  ok(card.waiting === 2 && card.toApply === 0, '기다림 2(3·4번)·반영할 것 0(1번은 이미 올림) — ' + card.waiting + '/' + card.toApply);
  // [2026-12-17 봇 글 줄이기] 밤 작업 문제는 봇으로 안 보내고 아침 브리핑 셀프혁신 줄에
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-06 01:40', items: [], problem: '배포가 자동 점검에 막힘' });
  const n1 = e.tg.length; e.ctx.sv_tick_(true); e.ctx.sv_tick_(true);
  ok(e.tg.length === n1 && /밤 작업 문제 — 배포가 자동 점검에 막힘/.test(e.ctx.sv_briefLine_()), '문제는 봇으로 안 보내고 아침 브리핑 줄에 — ' + e.ctx.sv_briefLine_());
}
// 5. 비용 셈 — 1시간 캐시는 2배(Code.js 고친 줄 그대로 확인)
{
  const code = fs.readFileSync(path.join(root, 'gs-backend/Code.js'), 'utf8');
  const m = code.match(/const cw1h_ = [^\n]*\n\s*const cwMult_ = [^\n]*/);
  ok(!!m, 'Code.js 비용 셈 줄 있음');
  if (m) {
    const f = new Function('usage', 'cacheWriteTokens', m[0].replace(/const /g, 'var ') + '; return cwMult_;');
    ok(Math.abs(f({ cache_creation: { ephemeral_1h_input_tokens: 1000 } }, 1000) - 2) < 1e-9, '모두 1시간 = 2배');
    ok(Math.abs(f({}, 1000) - 1.25) < 1e-9, '갈래 없음 = 1.25배');
    ok(Math.abs(f({ cache_creation: { ephemeral_1h_input_tokens: 500, ephemeral_5m_input_tokens: 500 } }, 1000) - 1.625) < 1e-9, '반반 = 1.625배');
    ok(f({}, 0) === 1.25, '쓰기 0 = 나눗셈 없음');
  }
  ok(/cw: \(cacheWriteTokens \/ 1e6\) \* cfg\.input \* cwMult_/.test(code), '비용 기록 갈래(cw)도 같은 배수');
}
console.log((fail ? '✗' : '✓') + ' 셀프혁신 흉내 시험 ' + pass + ' 통과' + (fail ? ', ' + fail + ' 실패' : ''));
process.exit(fail ? 1 : 0);
