// [2026-12-03 셀프혁신] 흉내 시험 — node tools/selfinnov-check.js
//  SelfInnov.js + SelfImprove.js를 그대로 싣고 시트·속성·드라이브·텔레그램을 흉내 낸다:
//  심장박동(빠진 밤 일·PC 밤 작업) → 장부 줄 · 말씀 대장 → 장부 줄 · 준비 → 단추(한 번만·세 건까지) → [반영]/[보류] 기록 → 반영 결과 알림 · 성적표·브리핑 줄 · 비용 셈 2배
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SRC = fs.readFileSync(path.join(root, 'gs-backend/SelfImprove.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'gs-backend/SelfInnov.js'), 'utf8');

function env() {
  const props = {}, tg = [], api = [], files = {}, cache = {}, upd = {}, fu = [];
  let grid = [], now = new Date('2026-12-04T05:10:00+09:00');
  const fmt = (d, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); const y = k.slice(0, 4), M = k.slice(5, 7), D = k.slice(8, 10), h = k.slice(11, 13), m = k.slice(14, 16);
    return f === 'HH:mm' ? h + ':' + m : f === 'yyyy-MM-dd' ? y + '-' + M + '-' + D : f === 'yyyyMMdd' ? y + M + D : f === 'MM-dd HH:mm' ? M + '-' + D + ' ' + h + ':' + m : y + '-' + M + '-' + D + ' ' + h + ':' + m; };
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
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), tg_ready_: () => true, tg_filter_: t => t,
    followupChange_: (b, k) => { fu.push({ b, k }); return { ok: true }; },
    tg_send_: (t, o) => { tg.push({ t, o }); return { ok: true }; }, tg_api_: (m, b) => { api.push({ m, b }); return { ok: true }; },
    UW_RT_PREFIX_: 'UW_RT_'
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  // 시험 안의 「지금」 — Date를 흉내 내지 않고 sv_beats_에 now를 넘기는 대신, new Date()를 바꾼다
  ctx.Date = class extends Date { constructor(...a) { if (!a.length) super(now.getTime()); else super(...a); } static now() { return now.getTime(); } };
  vm.runInContext('Date = this.Date;', ctx);
  return { ctx, props, tg, api, files, cache, upd, fu, cards: () => tg.filter(x => x.o && x.o.buttons && /^sv\|/.test(x.o.buttons[0][0].data)), at: d => { now = new Date(d); }, rows: () => ctx.si_read_(ctx.si_book_().sh) };
}
const R = o => Object.assign({ requestsOk: true, requests: [], requestsAwaitingConfirm: [], errors: [], selfCheck: { fails: [] }, paid: { repeats: [] }, headline: [] }, o || {});
const beat = (e, ymd, label) => { e.props['UW_RT_' + ymd + '_' + label] = '[1,1000,1000]'; };
const putFile = (e, n, o) => { e.files[n] = JSON.stringify(o); e.upd[n] = new Date('2026-12-04T01:40:00+09:00'); };

// 1. 심장박동 — 오늘 2·3·4시·1분 틱, 어제 브리핑·5시가 다 있으면 빠짐 없음
{
  const e = env();
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱'].forEach(l => beat(e, '20261204', l));
  ['아침 브리핑', 'AI 명단 점검'].forEach(l => beat(e, '20261203', l));
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items: [] });
  e.at('2026-12-04T08:10:00+09:00');
  const b = e.ctx.sv_beats_();
  ok(b.miss.length === 0, '다 돈 날 빠짐 0 — ' + JSON.stringify(b.miss));
  ok(b.pc && !b.pc.late, 'PC 밤 작업 7시간 전 = 돎');
}
// 1-2. [2027-01-02] 성능 찾기 — 여드레 넘게 결과가 없으면 브리핑과 장부에, 쉬게 하신 동안은 조용히
{
  const e = env(), P = at => putFile(e, '_성능찾기.json', { at, broken: at ? ['긱뉴스'] : [], problem: at ? '' : '원문 읽기를 못 끝냄' }); e.at('2026-12-14T08:10:00+09:00');
  ok(e.ctx.sv_perf_().late && /성능 찾기 멈춤 — 끝까지 돈 적 없음/.test(e.ctx.sv_briefLine_()), '성능 찾기 — 파일이 없으면 멈춤');
  P(''); ok(/못 끝냄/.test(e.ctx.sv_perf_().note) && e.ctx.sv_perf_().late, '끝까지 못 간 것도 멈춤이고 까닭이 보임');
  P('2026-12-05 02:00'); ok(e.ctx.sv_perf_().late && e.ctx.sv_cands_().some(o => o.fp === 'sv:hb:perf'), '아흐레째 → 장부 줄');
  P('2026-12-07 02:00'); ok(!e.ctx.sv_perf_().late && !e.ctx.sv_cands_().some(o => o.fp === 'sv:hb:perf') && /못 읽은 곳 긱뉴스/.test(e.ctx.sv_briefLine_()), '이레 전이면 정상, 못 읽은 곳은 알림');
  P(''); e.props.IMPROVE_CYCLE = JSON.stringify({ mode: 'off', days: [], at: '2026-12-01' }); ok(!e.ctx.sv_perf_().late, '밤 작업을 쉬게 하신 동안은 알리지 않음');
}
// 2. 빠진 밤 일·PC 안 돎 → 장부 급함 1·세무사님 줄
{
  const e = env();
  ['밤 점검(2시)', '1분 틱'].forEach(l => beat(e, '20261204', l));
  e.at('2026-12-04T08:10:00+09:00');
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
  e.at('2026-12-05T08:10:00+09:00');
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
// 4. 준비 → 하루 한 통 묶음(2026-12-23) → [반영]/[보류] → 반영 결과 한 번
{
  const e = env();
  const items = [1, 2, 3, 4].map(i => ({ key: 'k2026120' + i, sid: 'S-000' + i, title: '고침 ' + i, why: '까닭', what: '바꾼 것', tests: '시험 통과' }));
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items });
  ok(/밤/.test((e.ctx.sv_tick_() || {}).skip || ''), '새벽 5시엔 안 보냄(아침 8시부터)');
  let r = e.ctx.sv_tick_(true);
  ok(r.sent === 1 && e.cards().length === 1 && /답 기다리는 고칠 것 4건/.test(e.tg[0].t) && e.tg[0].o.buttons.length === 5 && !/까닭/.test(e.tg[0].t), '넷을 한 통에 한 줄씩 — ' + e.tg[0].t);
  ok(e.tg[0].o.buttons[0][0].data === 'sv|ok|k20261201' && e.tg[0].o.topic === 'sys', '단추 자료·시스템 주제');
  r = e.ctx.sv_tick_(); ok(r === null, '10분 안 다시 안 봄');
  r = e.ctx.sv_tick_(true); ok(r.sent === 0 && e.cards().length === 1, '같은 날 두 번 안 보냄');
  const cq = { message: { message_id: 9, text: e.tg[0].t, reply_markup: { inline_keyboard: e.tg[0].o.buttons.map(row => row.map(x => ({ text: x.text, callback_data: x.data }))) } } };
  { const nd = e.tg.length, dt = e.ctx.sv_tgButton_(['sv', 'dt', 'all'], cq, 'C'); ok(dt.ok && e.tg.length === nd + 1 && /까닭: 까닭/.test(e.tg[nd].t) && /고친 것: 바꾼 것/.test(e.tg[nd].t), '[자세히]면 까닭·고친 것·시험'); }
  const b = e.ctx.sv_tgButton_(['sv', 'ok', 'k20261201'], cq, 'C');
  ok(b.ok && /반영/.test(b.text), '반영 단추');
  e.ctx.sv_tgButton_(['sv', 'no', 'k20261202'], cq, 'C');
  const d = JSON.parse(e.files['_셀프혁신_반영.json']).d;
  ok(d.k20261201.d === '반영' && d.k20261202.d === '보류', '반영 파일에 둘 — ' + JSON.stringify(d));
  ok(e.api.some(a => a.m === 'editMessageText' && /1\. 고침 1 .*→ 반영/.test(a.b.text) && a.b.reply_markup.inline_keyboard.length === 4), '그 줄에 → 반영, 그 단추만 걷음(다른 것은 남음)');
  ok(!e.ctx.sv_tgButton_(['sv', 'ok', 'k 이상한'], cq, 'C').ok, '이상한 열쇠 거절');
  // 반영 결과
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-05 01:40', items, applied: [{ key: 'k20261201', ok: true, title: '고침 1', note: '운영 @1520' }] });
  const n0 = e.tg.length; e.ctx.sv_tick_(true);
  ok(e.tg.length === n0 + 1 && /✅ 셀프혁신 반영/.test(e.tg[n0].t), '반영 결과 한 번 알림');
  e.ctx.sv_tick_(true); ok(e.tg.length === n0 + 1, '결과 두 번 안 알림');
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-05 01:40', items, applied: [{ key: 'k20261201', ok: true, title: '고침 1' }, { key: 'h1', ok: true, title: '손', note: 'PC 세션이 손으로 반영' }, { key: 'z1', ok: true, title: '저절로 하나', auto: true }, { key: 'z2', ok: true, title: '저절로 둘', auto: true }] });
  e.ctx.sv_tick_(true); ok(e.tg.length === n0 + 2 && /반영 2건/.test(e.tg[n0 + 1].t) && !/손/.test(e.tg[n0 + 1].t), '반영 여럿은 한 통에, PC에서 직접 시키신 것은 안 알림 — ' + (e.tg[n0 + 1] || {}).t);
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-05 01:40', items, applied: [{ key: 'k20261201', ok: true, title: '고침 1', note: '운영 @1520' }] });
  // 성적표 — 반영 기다림·오늘 밤 반영 셈
  const card = e.ctx.sv_card_({ open: 1, urgent: 0, again: 0, okMonth: 0 });
  ok(card.waiting === 2 && card.toApply === 0, '기다림 2(3·4번)·반영할 것 0(1번은 이미 올림) — ' + card.waiting + '/' + card.toApply);
  { // [2027-01-02] 낮에 못 올린 것 → 한 번 알림, 밤 작업이 올리면 그것도 한 번 알림
    const raw = e.files['_셀프혁신_준비.json'], j = JSON.parse(raw), n0 = e.tg.length, put = a => putFile(e, '_셀프혁신_준비.json', Object.assign({}, j, { applied: (j.applied || []).concat([a]) }));
    put({ key: 'hx', ok: false, title: '낮 고침', note: '시험 실패', hand: true }); e.ctx.sv_tick_(true); e.ctx.sv_tick_(true);
    const a1 = e.tg.slice(n0).filter(x => /못 함[\s\S]*낮 고침 — 시험 실패/.test(x.t)).length;
    put({ key: 'hx', ok: true, title: '낮 고침', hand: true }); e.ctx.sv_tick_(true); e.ctx.sv_tick_(true);
    ok(a1 === 1 && e.tg.slice(n0).filter(x => /✅[\s\S]*낮 고침/.test(x.t)).length === 1, '낮에 못 올린 것도, 그 뒤 올린 것도 한 번씩 알림');
    e.files['_셀프혁신_준비.json'] = raw; e.tg.length = n0;
  }
  // [2026-12-17 봇 글 줄이기] 밤 작업 문제는 봇으로 안 보내고 아침 브리핑 셀프혁신 줄에
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-06 01:40', items: [], problem: '배포가 자동 점검에 막힘' });
  const n1 = e.tg.length; e.ctx.sv_tick_(true); e.ctx.sv_tick_(true);
  ok(e.tg.length === n1 && /밤 작업 문제 — 배포가 자동 점검에 막힘/.test(e.ctx.sv_briefLine_()), '문제는 봇으로 안 보내고 아침 브리핑 줄에 — ' + e.ctx.sv_briefLine_());
}
// 6. [2026-12-22 고리 고침] 헛경보·고리 한 바퀴 점검·다시 여쭘·답하실 것·저절로 반영·장부 잇기
{
  // 6-1 헛경보: 2시 밤 점검 안(02:20)에서 셀 때 — 오늘 2·3·4시 일은 아직, 어제 것이 있으면 빠짐 없음
  const e = env();
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱', '아침 브리핑', 'AI 명단 점검'].forEach(l => beat(e, '20261203', l)); beat(e, '20261204', '1분 틱');
  putFile(e, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items: [] });
  e.at('2026-12-04T02:20:00+09:00');
  ok(e.ctx.sv_beats_().miss.length === 0, '02:20 셈 — 오늘 2·3·4시 일을 「안 돎」으로 안 셈 ' + JSON.stringify(e.ctx.sv_beats_().miss));
  e.at('2026-12-04T05:52:00+09:00');
  ok(e.ctx.sv_beats_().miss.length === 0, '05:52 셈(4시 밤 감시 안) — 헛경보 없음');
  e.at('2026-12-04T08:10:00+09:00');
  ok(e.ctx.sv_beats_().miss.join() === '밤 점검(2시),규칙·AI 점검,밤 감시(4시)', '08:10에도 오늘 기록 없으면 진짜 빠짐 — ' + e.ctx.sv_beats_().miss.join());
  // 6-2 이미 올라간 헛경보 줄 한 번 닫기
  const e2 = env();
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱', '아침 브리핑', 'AI 명단 점검'].forEach(l => beat(e2, '20261203', l)); beat(e2, '20261204', '1분 틱');
  putFile(e2, '_셀프혁신_준비.json', { at: '2026-12-04 01:40', items: [] });
  e2.at('2026-12-02T08:10:00+09:00'); e2.props.SELFIMP_HB_FIX = '1';
  e2.ctx.si_sync_(R(), { today: '2026-12-02', noTg: true }); // 12-02 2·3·4시 기록이 없던 날 — 줄이 생김
  const hb0 = e2.rows().filter(o => /^sv:hb:(밤|규칙)/.test(o.fp));
  ok(hb0.length === 3 && hb0.every(o => o.status === '새로'), '옛 셈으로 생긴 헛경보 줄 셋 ' + hb0.length);
  delete e2.props.SELFIMP_HB_FIX; e2.at('2026-12-04T02:20:00+09:00');
  e2.ctx.si_sync_(R(), { today: '2026-12-04', noTg: true });
  const hb1 = e2.rows().filter(o => /^sv:hb:(밤|규칙)/.test(o.fp));
  ok(hb1.every(o => o.status === '닫음' && /헛경보/.test(o.why)), '고친 뒤 한 번 닫음 — ' + hb1.map(o => o.status + ':' + o.why).join(' / '));
  // 6-3 고리 다섯 단계 · 다시 여쭘(3일) · 답하실 것(7일) · 저절로 반영은 안 물음
  const e3 = env();
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱'].forEach(l => { beat(e3, '20261210', l); beat(e3, '20261213', l); beat(e3, '20261217', l); });
  ['아침 브리핑', 'AI 명단 점검'].forEach(l => { beat(e3, '20261209', l); beat(e3, '20261212', l); beat(e3, '20261216', l); });
  const items = [{ key: 'kA', sid: 'S-0001', title: '고침 A', files: ['gs-backend/CaseLedger.js'] }, { key: 'kB', sid: '', title: '화면 글자', auto: true, files: ['gs-backend/manage/dashboard.html', 'app/index.html'] },
    { key: 'kC', title: '자동이라 적었지만 서버 파일', auto: true, files: ['gs-backend/Code.js'] }];
  e3.at('2026-12-10T09:00:00+09:00'); putFile(e3, '_셀프혁신_준비.json', { at: '2026-12-10 01:40', items }); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-10T01:40:00+09:00');
  e3.ctx.sv_tick_(true);
  ok(e3.cards().length === 1 && /고칠 것 2건/.test(e3.cards()[0].t) && !e3.cards().some(c => /화면 글자/.test(c.t)), '저절로 반영(화면 글자)은 묻지 않음, 서버 파일 섞인 auto는 물음 — ' + e3.cards().length);
  let lp = e3.ctx.sv_loop_(); ok(lp.stages.length === 5 && lp.stalled.length === 0, '첫날 고리 멈춤 없음 — ' + JSON.stringify(lp.stalled));
  e3.at('2026-12-13T09:00:00+09:00'); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-13T01:40:00+09:00');
  e3.ctx.sv_tick_(true);
  ok(e3.cards().length === 2 && /3일째/.test(e3.cards()[1].t), '3일 답 없으면 묶음 한 통으로 다시 — ' + (e3.cards()[1] || {}).t);
  e3.ctx.sv_tick_(true); ok(e3.cards().length === 2, '다시 여쭘도 하루 한 통');
  { // [2027-01-02] 시키신 고침은 그날 묶음이 이미 나갔어도 바로 · 한 번만 · 밤 작업이 멈춘 것을 가리지 않음
    const raw = e3.files['_셀프혁신_준비.json'], up = e3.upd['_셀프혁신_준비.json'], j = JSON.parse(raw), t0 = e3.tg.length;
    putFile(e3, '_셀프혁신_준비.json', Object.assign({}, j, { at: '2026-12-11 01:40', items: j.items.concat([{ key: 'hand1', title: '시키신 것', now: true, files: ['gs-backend/Code.js'] }]) })); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-13T08:50:00+09:00');
    e3.ctx.sv_tick_(true); const m = e3.tg[t0];
    ok(e3.tg.length === t0 + 1 && /^🛠 시키신 고침이 준비됐습니다 — 1건/.test(m.t) && /시키신 것/.test(m.t) && !/고침 A/.test(m.t), '시키신 고침은 하루 한 통을 기다리지 않고 바로 — ' + (m || {}).t);
    e3.ctx.sv_tick_(true); ok(e3.tg.length === t0 + 1, '바로 여쭘도 한 번만');
    ok(e3.ctx.sv_beats_().pc.late, '낮에 줄을 더해도 밤 작업이 멈춘 것은 드러남');
    e3.tg.length = t0; e3.files['_셀프혁신_준비.json'] = raw; e3.upd['_셀프혁신_준비.json'] = up;
  }
  e3.at('2026-12-14T09:00:00+09:00'); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-14T01:40:00+09:00');
  ['밤 점검(2시)', '규칙·AI 점검', '밤 감시(4시)', '1분 틱', '아침 브리핑', 'AI 명단 점검'].forEach(l => { beat(e3, '20261213', l); beat(e3, '20261214', l); }); e3.ctx.sv_tick_(true); ok(e3.cards().length === 2, '다음 날은 조용(3일 지나야 다시)');
  e3.at('2026-12-17T09:00:00+09:00'); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-17T01:40:00+09:00');
  e3.ctx.sv_tick_(true);
  ok(e3.fu.length === 2 && e3.fu.every(f => f.b.section === '결정할 것' && f.k === 'add') && /S-0001/.test(e3.fu[0].b.text), '7일이면 「답하실 것」 두 건 — ' + e3.fu.length);
  e3.at('2026-12-18T09:00:00+09:00'); e3.ctx.sv_tick_(true); ok(e3.fu.length === 2, '「답하실 것」도 한 번만');
  lp = e3.ctx.sv_loop_(); ok(lp.stalled.some(s => s.k === 'approve'), '8일 답 없음 → 승인 단계 멈춤');
  ok(e3.tg.some(x => /^🛠 셀프혁신 — .*\(멈춘 곳: /.test(x.t)), '고리 멈춤은 묶음 첫 줄');
  const nStop = e3.tg.length; e3.ctx.sv_tick_(true); ok(e3.tg.length === nStop, '멈춤 알림은 하루 한 통');
  ok(/⛔ 고리 멈춤 — .*승인/.test(e3.ctx.sv_briefLine_()), '아침 브리핑 맨 앞 — ' + e3.ctx.sv_briefLine_());
  // 고칠 준비 멈춤: 준비 파일 3일 안 바뀜
  e3.at('2026-12-21T09:00:00+09:00');
  lp = e3.ctx.sv_loop_(); ok(lp.stalled.some(s => s.k === 'prep' && /사용 한도/.test(s.note)), '준비 파일 3일 → 고칠 준비 멈춤(까닭 글)');
  const cands = e3.ctx.sv_cands_(); ok(cands.some(c => c.fp === 'sv:hb:pc' && +c.pri === 1) && cands.some(c => c.fp === 'sv:loop:approve' && +c.pri === 1), '멈춘 단계 → 장부 급함 1 줄');
  // 6-4 반영 → 장부 번호로 반영됨 · 반영 단계 멈춤
  e3.ctx.si_sync_(R(), { today: '2026-12-21', noTg: true });
  const tgt = e3.rows()[0]; ok(!!tgt, '장부 줄 있음');
  e3.ctx.sv_decide_('kA', '반영');
  e3.at('2026-12-24T09:00:00+09:00');
  lp = e3.ctx.sv_loop_(); ok(lp.stalled.some(s => s.k === 'apply'), '[반영] 뒤 2일 넘게 안 올라감 → 반영 단계 멈춤');
  items[0].sid = tgt.id;
  putFile(e3, '_셀프혁신_준비.json', { at: '2026-12-24 01:40', items, applied: [{ key: 'kA', ok: true, title: '고침 A', sha: 'abc1234def', at: '2026-12-24 01:50' }] }); e3.upd['_셀프혁신_준비.json'] = new Date('2026-12-24T01:40:00+09:00');
  e3.ctx.sv_tick_(true);
  const after = e3.rows().filter(o => o.id === tgt.id)[0];
  ok(after.status === '반영됨' && after.commit === 'abc1234' && after.shipped === '2026-12-24', '준비 파일 sid로 장부 반영됨 — ' + after.status + '/' + after.commit);
  lp = e3.ctx.sv_loop_(); ok(!lp.stalled.some(s => s.k === 'apply'), '올라간 뒤 반영 단계 정상');
  ok(!e3.ctx.sv_autoOk_({ auto: true, files: ['gs-backend/SelfInnov.js'] }) && e3.ctx.sv_autoOk_({ auto: true, files: ['tools/a-check.js'] }) && !e3.ctx.sv_autoOk_({ files: ['tools/a-check.js'] }), '저절로 반영 갈래 판정');
}
// 7. [2026-12-24 RSI 고침] 12-23 실제 모양 — PC는 돌았고, 올린 다섯은 모두 세무사님이 시켜 손으로 올린 것, 장부엔 일감이 있음 → 「고칠 준비」가 고장으로 나와야 한다(고치기 전 판은 다섯 단계 모두 정상이었음)
{
  const e4 = env(); e4.at('2026-12-23T09:00:00+09:00');
  ['20261222', '20261223'].forEach(d => e4.ctx.SV_BEATS_.forEach(b => beat(e4, d, b.label)));
  e4.ctx.si_sync_(R({ errors: [{ kind: 'js', where: 'dashboard', message: '표가 없음', count: 4 }] }), { today: '2026-12-23', noTg: true });
  const hand = ['a', 'b', 'c', 'd', 'e'].map(k => ({ key: 'h' + k, ok: true, by: 'pc', sha: 'abc1234', title: '손 고침 ' + k, at: '2026-12-22 18:44' }));
  const put = (o, at) => { putFile(e4, '_셀프혁신_준비.json', o); e4.upd['_셀프혁신_준비.json'] = new Date(at || '2026-12-23T01:50:00+09:00'); };
  put({ at: '2026-12-23 01:49', items: [], applied: hand });
  const st = k => e4.ctx.sv_loop_().stages.filter(s => s.k === k)[0];
  const work = (e4.ctx.si_summary_().work || []).length;
  ok(work > 0, '일감 있음 ' + work);
  ok(!st('prep').ok && /0건/.test(st('prep').note), '일감이 있는데 준비 0건 → 고장 — ' + st('prep').note);
  ok(st('apply').n === 0 && st('apply').idle && st('effect').n === 0 && st('effect').idle, '손으로 올린 것은 고리가 지나간 수에 안 셈 · 「지나간 것 없음」');
  ok(/저절로 끝난 고침 이번 달 0건/.test(e4.ctx.sv_briefLine_()), '아침 브리핑에 0건도 0건이라고');
  // 저절로 갈래 하나가 지나가면 풀림
  put({ at: '2026-12-23 01:49', items: [], applied: hand.concat([{ key: 'auto1', ok: true, auto: true, sha: 'def5678', title: '점검 셈', at: '2026-12-23 01:45' }]) });
  ok(st('prep').ok && st('prep').n === 1 && st('apply').n === 1, '저절로 올린 하나 → 준비·반영 1건');
  // 일부러 멈춤 — 저절로 올릴 것이 이틀 넘게 안 올라감
  put({ at: '2026-12-23 01:49', items: [{ key: 'z1', title: '점검 셈', auto: true, files: ['gs-backend/CommSeams.js', 'app/index.html', 'app/lazy/night.0123456789abcdef.txt', 'gs-backend/lazy-stubs/LazyStubs.js'], at: '2026-12-19 01:49' }], applied: hand });
  ok(!st('apply').ok && /저절로 올릴 것 1건/.test(st('apply').note), '저절로 올릴 것이 밀리면 반영 단계 고장 — ' + st('apply').note);
  ok(!e4.ctx.sv_autoOk_({ auto: true, files: ['app/index.html'] }) && !e4.ctx.sv_autoOk_({ auto: true, files: ['gs-backend/CommSeams.js', 'gs-backend/Code.js'] }), '조립 파일만·셈 코드가 섞이면 저절로 반영 안 됨');
  // 밤 점검이 도중에 끊긴 것
  { const p = e4.props, keep = JSON.stringify(p), lab = '밤 점검(2시)';
    Object.keys(p).filter(k => /20261223/.test(k) && k.indexOf(lab) !== -1).forEach(k => delete p[k]);
    Object.keys(p).forEach(k => { if (typeof p[k] === 'string' && /^\{/.test(p[k]) && p[k].indexOf(lab) !== -1 && /20261223/.test(k)) { const o = JSON.parse(p[k]); Object.keys(o).forEach(x => { if (x === lab) delete o[x]; else if (o[x] && typeof o[x] === 'object') delete o[x][lab]; }); p[k] = JSON.stringify(o); } });
    const b0 = e4.ctx.sv_beats_(); p['SV_START_' + lab] = '20261223'; const b1 = e4.ctx.sv_beats_();
    ok(b0.miss.includes(lab) && !b0.cut.length && b1.cut.includes(lab) && /끝까지 못 감/.test(st('beat').note), '끊긴 밤 점검은 「시작했으나 끝까지 못 감」으로 — ' + st('beat').note);
    const o = JSON.parse(keep); Object.keys(p).forEach(k => delete p[k]); Object.assign(p, o); }
  // 밤 작업이 넘긴 줄 — 한 번만
  const sid = e4.ctx.si_summary_().work[0].id;
  put({ at: '2026-12-23 01:55', items: [], applied: hand, ledger: [{ sid, do: '바깥', why: '바깥 서버 탓이라 우리 코드로 못 고침' }] }, '2026-12-23T01:56:00+09:00');
  e4.ctx.sv_tick_(true);
  ok(e4.rows().filter(o => o.id === sid)[0].who === '바깥', '준비 파일 ledger → 장부 몫 넘어감');
  // 고리로 올린 줄이 효과까지 재어지면 한 바퀴로 셈
  const o2 = e4.rows().filter(o => /^(err|gap|self|corr)/.test(o.fp))[0];
  e4.ctx.si_markIds_([o2.id], 'fff1234', true); ok(/^고리/.test(e4.rows().filter(o => o.id === o2.id)[0].why), '고리로 올림 표시');
  e4.at('2027-01-01T09:00:00+09:00'); e4.ctx.si_sync_(R({ errors: [] }), { today: '2027-01-01', noTg: true });
  const S4 = e4.ctx.si_summary_(); ok(S4.loopMonth === 1 && S4.loopLast[0] === o2.id, '이레 뒤 다시 재어 한 바퀴 1건 — ' + JSON.stringify(S4.loopLast));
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
