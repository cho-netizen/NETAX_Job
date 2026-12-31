// 대시보드 「일정」 — 날짜가 바뀐 뒤 처음 열어도 받아 둔 지난 값을 먼저 그리는지 (2027-01-01 셀프혁신). 실행: node tools/dash-cal-stale-check.js
//  dashboard.html·script.html의 실제 코드를 떼어 가짜 화면·가짜 서버로 돌린다. 서버 호출·AI 없음.
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/dashboard.html'), 'utf8').replace(/\r/g, ''), S = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/script.html'), 'utf8').replace(/\r/g, '');
let ok = 0, bad = 0;
const eq = (n, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) { ok++; console.log('✓ ' + n); } else { bad++; console.log('✗ ' + n + ' 받음 ' + x + ' 기대 ' + y); } };
const cut = (src, head, end) => { const i = src.indexOf(head); if (i < 0) return ''; const j = src.indexOf(end, i); return src.slice(i, j + end.length); };
const parts = [
  cut(S, '  window.nxStaleMark_ = ', '\n  };'), cut(S, '  window.nxStaleClear_ = ', '};\n'), cut(S, '  function nxSameAsDrawn_(', '\n  }'),
  cut(S, '  var nxWriteSeq_ = 0, nxSwrSeq_', '\n'), cut(S, '  function nxSwrKey_(', '\n'), cut(S, '  function nxSwrCanStale_(', '\n  }'), cut(S, '  function nxSwrFetch_(', '\n  }'), cut(S, '  window.nxCacheFirstOnce_ = ', '\n  };'),
  cut(D, '  function dashYmd_(', '\n'), cut(D, '  function dashCalRangeDates_(', '\n  }'), cut(D, '  function dashCalOldFirst_(', '\n  }'), cut(D, '  function loadDashCalendar_(', '\n  }'),
  'var dashCalItems_ = []; function dashCalDraw_(items){ document.getElementById("dashCalendar").innerHTML = items.length ? items.map(function(x){ return x.제목; }).join(",") : "없음"; }',
];
function world(o) {
  let NOW = new Date(o.now).getTime(); const Real = Date, store = {}, calls = [];
  const box = { cls: new Set(), bar: null, _h: '불러오는 중…', get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; this.bar = null; }, classList: { add: c => box.cls.add(c), remove: c => box.cls.delete(c) }, insertBefore: b => { box.bar = b; }, querySelector: () => box.bar && { remove: () => { box.bar = null; } }, firstChild: null };
  const ctx = { console, Promise, JSON, Object, String, Array, Math, parseInt, esc: x => String(x),
    Date: class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } },
    sessionStorage: { getItem: () => o.login === false ? null : 'tok' },
    document: { getElementById: id => id === 'dashCalRangeAfter' ? { value: String(o.after || 7) } : box, createElement: () => ({}) },
    nxLocalCache_: { get: k => store[k] ? JSON.parse(JSON.stringify(store[k])) : null, set: (k, r) => { store[k] = { t: NOW, r }; } },
    nxKeepTyping_: f => f(), callGas: (a, p) => new Promise((res, rej) => calls.push({ a, p, res, rej })) };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(parts.join('\n'), ctx);
  return { ctx, box, store, calls, key: (s, e) => 'gas_get_calendar_events_' + JSON.stringify({ startDate: s, endDate: e }), H: 3600e3, now: () => NOW };
}
const ev = (제목, 시작, 종료) => ({ id: 제목, 제목, 시작, 종료 }), tick = () => new Promise(r => setImmediate(r));
(async () => {
  const LIST = [ev('어제', '2026-12-31 10:00', '2026-12-31 11:00'), ev('어제종일', '2026-12-31 00:00', '2027-01-01 00:00'), ev('걸친것', '2026-12-31 00:00', '2027-01-03 00:00'), ev('오늘', '2027-01-01 09:00', '2027-01-01 10:00'), ev('모레', '2027-01-03 09:00', '2027-01-03 10:00')];
  let w = world({ now: '2027-01-01T00:35:00' });
  w.store[w.key('2026-12-31', '2027-01-07')] = { t: w.now() - 2 * w.H, r: { 일정: LIST } };
  w.ctx.loadDashCalendar_();
  eq('해가 바뀐 첫 열기 — 서버 답 전에 오늘부터의 일정이 보임', w.box.innerHTML, '걸친것,오늘,모레');
  eq('지난 값 띠', [w.box.cls.has('nx-stale'), !!w.box.bar && /2시간 전에 받은 값/.test(w.box.bar.textContent)], [true, true]);
  eq('서버는 한 번만, 오늘 기간으로', w.calls.map(c => [c.a, c.p]), [['get_calendar_events', { startDate: '2027-01-01', endDate: '2027-01-08' }]]);
  w.calls[0].res({ 일정: [ev('새것', '2027-01-01 09:00', '2027-01-01 10:00')] }); await tick(); await tick();
  eq('새 값이 오면 바뀌고 띠가 걷힘', [w.box.innerHTML, w.box.cls.has('nx-stale'), w.box.bar], ['새것', false, null]);

  w = world({ now: '2027-01-01T09:00:00' }); w.store[w.key('2026-12-31', '2027-01-07')] = { t: w.now() - 20 * w.H, r: { 일정: LIST } };
  w.ctx.loadDashCalendar_(); w.calls[0].rej(new Error('끊김')); await tick(); await tick();
  eq('서버 오류면 오류를 보이고 띠가 걷힘', [/오류: 끊김/.test(w.box.innerHTML), w.box.cls.has('nx-stale')], [true, false]);

  w = world({ now: '2027-01-01T09:00:00' }); w.store[w.key('2026-12-31', '2027-01-07')] = { t: w.now() - 20 * w.H, r: { 일정: LIST.slice(0, 2) } };
  w.ctx.loadDashCalendar_(); eq('남은 일정이 없으면 「없음」으로 잘못 보이지 않고 기다림', w.box.innerHTML, '불러오는 중…');
  w = world({ now: '2027-01-01T09:00:00' }); w.store[w.key('2026-12-31', '2027-01-14')] = { t: w.now(), r: { 일정: LIST } };
  w.ctx.loadDashCalendar_(); eq('범위가 다른 지난 값은 안 씀', w.box.innerHTML, '불러오는 중…');
  w = world({ now: '2027-01-01T09:00:00', login: false }); w.store[w.key('2026-12-31', '2027-01-07')] = { t: w.now(), r: { 일정: LIST } };
  w.ctx.loadDashCalendar_(); eq('로그인 전에는 아무것도 안 보임', w.box.innerHTML, '불러오는 중…');
  w = world({ now: '2027-01-05T09:00:00' }); w.store[w.key('2026-12-31', '2027-01-07')] = { t: w.now(), r: { 일정: LIST } };
  w.ctx.loadDashCalendar_(); eq('닷새 지난 값은 안 씀', w.box.innerHTML, '불러오는 중…');
  console.log(bad ? '✗ 실패 ' + bad + ' · 통과 ' + ok : '✓ 대시보드 일정 지난 값 먼저: ' + ok + ' 통과 · 0 실패'); process.exit(bad ? 1 : 0);
})();
