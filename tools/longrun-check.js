#!/usr/bin/env node
// [2027-01-02 성능정비 08] 오래 쓰기 검문 — 올리기 전 점검(change-check.js)이 저절로 돌린다. 같은 고장이 다시 들어오면 올리지 못한다.
//  ① 작업일지·증빙목록·법령예규판례 칸을 나눠 담기 없이 바로 쓰는 줄 ② 긴 글 나눠 담기·읽기(진짜 코드 + 5만 자에서 막히는 가짜 시트)
//  ③ 켜질 때 먼저 도는 함수가 만든 감시 장치를 아래 줄이 null로 덮는 것 ④ 미수 셈이 화면과 서버에서 다른 것 ⑤ 공휴일 표가 모자란 것·네 셈이 다른 것
//  ⑥ 후보 값의 명령 글자 ⑦ 날이 바뀐 뒤 기한 글 ⑧ 지우기 → 보관함 → 되살리기 ⑨ 시트 사본·묵은 사본 치우기 ⑩ 화면 헛돌기 지킴이
//  돌리기: node tools/longrun-check.js  (실패하면 종료코드 1)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n');
const bad = []; let n = 0; const ok = (c, m) => { n++; if (!c) bad.push(m); };
const code = rd('Code.js'), goog = rd('GoogleLink.js');
const cut = (src, name) => { const m = new RegExp('^( *)function ' + name.replace(/\$/g, '\\$') + '\\(', 'm').exec(src); if (!m) throw new Error('함수를 못 찾음: ' + name); const e = new RegExp('^' + m[1] + '\\}', 'm'); const one = src.slice(m.index, src.indexOf('\n', m.index)); if (/\}\s*(\/\/.*)?$/.test(one)) return one; const r = src.slice(m.index); return r.slice(0, e.exec(r).index + m[1].length + 1); };

// ① 바로 쓰는 줄
const KEYS = '(작업일지|증빙목록|법령예규판례)';
fs.readdirSync(G).filter((f) => /\.js$/.test(f)).forEach((f) => rd(f).split('\n').forEach((l, i) => {
  if (/^\s*\/\//.test(l)) return;
  if (new RegExp('row\\[col\\.' + KEYS + '\\]\\s*=(?!=)').test(l) && !/=\s*(st|stLg)\.text;|newRow\[/.test(l)) bad.push(f + ':' + (i + 1) + ' 긴 글 칸을 work_cellStore_ 없이 바로 씀');
  if (new RegExp('JSON\\.parse\\([^)]*col\\.' + KEYS).test(l)) bad.push(f + ':' + (i + 1) + ' 긴 글 칸을 work_cellRead_ 없이 바로 읽음');
  if (new RegExp('col\\.' + KEYS + ' \\+ 1\\)\\.setValue\\(').test(l) && !/setValue\(st\.text\)/.test(l)) bad.push(f + ':' + (i + 1) + ' 긴 글 칸을 work_cellStore_ 없이 바로 적음');
}));

// 가짜 시트 — 한 칸 5만 자를 넘으면 구글처럼 막는다
const LIMIT = 50000;
function Sheet(name, rows) {
  const s = { name, d: rows || [], max: 1000 }; const chk = (v) => { if (typeof v === 'string' && v.length > LIMIT) throw new Error('입력한 내용이 셀 하나에 최대 50000자를 초과합니다.'); return v; };
  const put = (r, c, v) => { if (r > s.max) throw new Error('범위 밖 줄'); while (s.d.length < r) s.d.push([]); while (s.d[r - 1].length < c) s.d[r - 1].push(''); s.d[r - 1][c - 1] = chk(v); };
  return Object.assign(s, {
    getName: () => name, getSheetId: () => name, getLastRow: () => s.d.length, getLastColumn: () => (s.d[0] || []).length, getMaxRows: () => s.max, insertRowsAfter: (a, k) => { s.max += k; },
    getMaxColumns: () => 60, insertColumnsAfter() {},
    appendRow: (r) => { const at = s.d.length + 1; r.forEach((v, i) => put(at, i + 1, v instanceof Date ? new Date(v.getTime() - 8 * 3600000) : v)); } /* 구글처럼 날짜가 밀린다 */, deleteRow: (r) => { s.d.splice(r - 1, 1); },
    getDataRange: () => s.getRange(1, 1, s.d.length, (s.d[0] || []).length),
    getRange: (r, c, h, w) => ({ setNumberFormat() { return this; }, copyTo(t) { this.getValues().forEach((x, i) => x.forEach((v, j) => t.put(i, j, v))); }, put: (i, j, v) => put(r + i, c + j, v), getValues: () => Array.from({ length: h || 1 }, (_, i) => Array.from({ length: w || 1 }, (_, j) => { const v = (s.d[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })), getValue: () => s.d[r - 1][c - 1], setValue: (v) => put(r, c, v), setValues: (a) => a.forEach((x, i) => x.forEach((v, j) => put(r + i, c + j, v))) })
  });
}
function Book() { const t = {}; return { t, getSheetByName: (x) => t[x] || null, insertSheet: (x) => (t[x] = Sheet(x)), getSheets: () => Object.values(t) }; }
const books = { W: Book(), C: Book() }, props = {}, notices = [], jobs = [];
const LOGH = ['id', '고객ID', '내용', '금액', '사건ID'];
const C = { console: { log() {}, error() {}, warn() {} }, Date, JSON, Math, WORK_SHEET_ID: 'W', CLIENT_SHEET_ID: 'C', BOOKING_SHEET_ID: 'B', DESK_SHEET_ID: 'D', MY_SHEET_ID: 'M',
  SpreadsheetApp: { openById: (id) => { if (!books[id]) throw new Error('없는 시트 ' + id); return books[id]; }, flush() {} }, CP_SHEET_MEMO_ON_: false, WORK_DATA_MEMO_: null,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { if (v.length > 9000) throw new Error('속성 한도'); props[k] = v; } }) },
  Utilities: { formatDate: (d, z, f) => { const s = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd HH:mm' ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); } },
  withLock_: (ms, fn) => fn(), awNoticeAdd_: (k, t, c, key) => { notices.push([t, key]); return true; }, bgEnqueue_: (k, a) => { jobs.push([k, a]); return true; }, client_getSheets_: () => ({ clients: books.C.t.고객, log: books.C.t.자문 }),
  work_calcHydrate_: (id, l) => l, work_resolveTaxpayer_: (a, b) => b, sheetDateStr_: (v) => String(v || ''), work_deadlineNote_: () => '', booking_clearCaseLink_() {}, my_setExpiryByReportId_() {} };
vm.createContext(C);
const block = code.slice(code.indexOf('var WORK_LONG_AT_'), code.indexOf('function work_readRow_('));
const heads = /const WORK_HEADERS = \[[\s\S]*?\];/.exec(code)[0].replace('const', 'var');
vm.runInContext([heads, block].concat(['work_readRow_', 'work_colMap_', 'work_values_', 'work_valuesDirty_', 'work_findCaseRow_', 'work_deleteCase', 'booking_isHoliday_', 'work_holidayLastYear_', 'work_rollDeadline_', 'work_ymd_'].map((f) => cut(code, f)), [/const WORK_FIXED_HOLIDAYS_ = .*/.exec(code)[0], rd('HolidayDates.js'), rd('LongRun.js'), rd('BookkeepCal.js'), cut(goog, 'glApply_'), cut(rd('AutoWatch.js'), 'awDue_')]).join('\n'), C);
const H = vm.runInContext('WORK_HEADERS', C), W = books.W.t;
W.사건 = Sheet('사건', [H.slice()]); C.work_getSheet_ = () => W.사건;
books.C.t.고객 = Sheet('고객', [['id', '성명']]); books.C.t.자문 = Sheet('자문', [LOGH]);
const addCase = (id, o) => W.사건.appendRow(H.map((h) => (h === 'id' ? id : (o || {})[h] !== undefined ? o[h] : '')));
addCase('c1', { 사건명: '가상 하나', 작업일지: '[]' }); addCase('c2', { 사건명: '가상 둘', 작업일지: '[{"id":"a","text":"그대로"}]' });
const col = C.work_colMap_(H), rowOf = (id) => C.work_findCaseRow_(W.사건, col, id).row, read = (id) => C.work_readRow_(col, rowOf(id));

// ② 일지를 1,500줄까지 — 줄마다 저장하고 다시 읽는다
let log = [], err = '';
for (let i = 0; i < 1500 && !err; i++) {
  log.push({ id: 'l' + i, date: '2027-01-02', text: '가상 일지 ' + i + ' ' + '가나다라마바사'.repeat(i % 20), dueDate: '' });
  if (i % 25 && i < 1495) continue;
  const st = C.work_cellStore_('c1', '작업일지', log, rowOf('c1')[col.작업일지]); if (st.error) { err = st.error; break; }
  W.사건.getRange(2, col.작업일지 + 1).setValue(st.text); C.WORK_LONG_MEMO_ = null;
  if (JSON.stringify(read('c1').작업일지) !== JSON.stringify(log)) err = i + '줄째에서 읽은 글이 다름';
}
ok(!err && JSON.stringify(log).length > 120000, '긴 일지 담기: ' + err);
ok(new Set(W.긴글보관.d.slice(1).map((r) => r[2])).size <= 2, '묵은 판이 쌓임');
ok(read('c2').작업일지.length === 1 && rowOf('c2')[col.작업일지].indexOf('_긴글') === -1, '짧은 일지는 그대로 칸에');
// 못 읽은 채로 들어온 목록(표시 줄)에 한 줄 더해 저장해도 옛 글이 남는다
{ const mark = JSON.parse(rowOf('c1')[col.작업일지]); const st = C.work_cellStore_('c1', '작업일지', mark.concat([{ id: 'new', text: '더함' }]), rowOf('c1')[col.작업일지]); W.사건.getRange(2, col.작업일지 + 1).setValue(st.text); const g = read('c1').작업일지; ok(g.length === 1501 && g[0].id === 'l0' && g[1500].id === 'new', '표시 줄이 든 목록을 저장하면 옛 글이 사라짐'); log = g; }
// 보관 탭이 깨지면 — 읽기는 표시 줄, 저장은 거절
{ const keep = W.긴글보관.d.slice(); W.긴글보관.d.splice(1); C.WORK_LONG_MEMO_ = null; ok(read('c1').작업일지.length === 1, '깨진 긴 글을 빈 목록으로 읽음'); ok(!!C.work_cellStore_('c1', '작업일지', read('c1').작업일지.concat([{ id: 'x' }]), rowOf('c1')[col.작업일지]).error, '깨진 긴 글 위에 덮어씀'); ok(C.lrCheck_().문제.some((p) => p.무엇 === '긴 글'), '밤 점검이 깨진 긴 글을 못 찾음'); W.긴글보관.d = keep; C.WORK_LONG_MEMO_ = null; }
// 다시 짧아지면 칸으로 돌아온다 / 아침 정리(glApply_)도 같은 길
ok(C.work_cellStore_('c1', '작업일지', [{ id: 'z' }], rowOf('c1')[col.작업일지]).text === '[{"id":"z"}]', '짧아진 일지가 칸으로 안 돌아옴');
Object.assign(C, { work_calSig_: () => '', work_loadTree_: () => [], work_saveTree_: (sh, r) => sh.getRange(r, 1, 1, H.length).getValues()[0], work_calLater_() {}, work_walkTree_() {}, glLogKey_: (e) => e.id, caseProcToday_: () => '2027-01-02' });
C.glApply_('c1', { logs: ['아침 정리'] }); ok(read('c1').작업일지.length === 1502, '아침 정리가 긴 일지를 잃음');

// ③ 감시 장치를 null로 덮는 줄
{ const s = rd('manage/script.html'); ok(!/var _tbMutationObserver_ = null;/.test(s) && /var _tbMutationObserver_ = _tbMutationObserver_ \|\| null;/.test(s), 'script.html — 단추 줄 감시 장치를 null로 덮음(새로 고침 뒤 끝없이 돎)');
  (s.match(/^ {2}(?:var|let) (_\w*Observer\w*) = null;/gm) || []).forEach((l) => bad.push('script.html — 감시 장치 변수를 null로 시작: ' + l.trim() + ' → 「이름 || null」로')); }

// 화면 묶음
const el = () => ({ style: {}, classList: { toggle() {} }, attrs: {}, getAttribute(k) { return this.attrs[k]; } });
let now = Date.now(), ticks = []; const nodes = [], sent = [];
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
class MO { constructor(f) { this.f = f; } observe() {} disconnect() {} }
const S = { Date: FD, console, Error, JSON, Math, Map, sessionStorage: { getItem: () => 'x' }, callGas: (a, b) => { sent.push([a, b]); return Promise.resolve({}); }, setInterval: (f) => ticks.push(f), MutationObserver: MO, addEventListener() {}, document: { hidden: false, addEventListener() {}, querySelectorAll: () => nodes, getElementById: () => null } };
S.window = S; vm.createContext(S);
vm.runInContext(/<script>([\s\S]*)<\/script>/.exec(rd('manage/longrun.html'))[1], S);

// ④ 미수
{ const cs = [{ id: 'a', 상태: '진행', 사건개요: { 청구액: '2,200,000' } }, { id: 'b', 상태: '완료', 사건개요: '{"청구액":"500000"}' }, { id: 'x', 상태: '취소', 사건개요: { 청구액: '900000' } }];
  const lg = [{ 금액: 1000000, 내용: '계약금' }, { 금액: 330000, 내용: '기장료 1월분' }, { 금액: 700000, 사건ID: 'b', 내용: '완납' }, { 금액: 200000, 사건ID: 'a' }];
  const p = S.nxDue_(cs, lg), q = C.awDue_(cs, lg);
  ok(p.미수 === 2000000 && p.안이음 === 1000000 && p.기장료 === 330000, '화면 미수 셈: ' + JSON.stringify(p)); ok(['청구', '받음', '미수'].every((k) => p[k] === q[k]) && JSON.stringify(p.사건) === JSON.stringify(q.사건), '미수 셈이 화면과 서버에서 다름');
  ok(/nxDue_\(cases, payments\)/.test(rd('manage/clientmanage.html')) && /awDue_\(/.test(cut(rd('AutoWatch.js'), 'awUnpaidCheck_')), '미수 셈을 한 곳으로 안 부름'); }

// ⑤ 공휴일
{ const Y = new Date().getFullYear(), dates = vm.runInContext('NX_HOLIDAY_DATES_', C), last = Number(dates[dates.length - 1].slice(0, 4));
  ok(last >= Y + 1, '공휴일 표가 ' + last + '년에서 끝남 — node tools/holiday-extend.js --to=' + (Y + 3));
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'reftables', '1부-02.json'), 'utf8')), hx = require('./holiday-extend.js');
  for (let y = 2026; y <= last; y++) { const d = hx.diff(t, y); if (d.셈만.length) bad.push(y + '년 공휴일 표에 빠진 날: ' + d.셈만.join(', ')); }
  ok(C.booking_isHoliday_('2028-01-27') && C.booking_isHoliday_((last + 1) + '-07-17') && !C.booking_isHoliday_('2028-01-31'), '예약이 공휴일을 모름');
  const jm = { NX_HOLIDAY_DATES_: dates, jmYmd_: (x) => x }, js = rd('JudgeMore.js'); vm.createContext(jm); vm.runInContext([/var AP_FIXED_ = .*/.exec(js)[0], cut(js, 'apDay_'), cut(js, 'famAddD_'), cut(js, 'apShift_')].join('\n'), jm);
  const diff = []; for (let d = new Date(Date.UTC(2026, 0, 1)); d.getUTCFullYear() <= last + 2; d = new Date(d.getTime() + 86400000)) { const s = d.toISOString().slice(0, 10), a = C.work_rollDeadline_(s), b = C.bkcal_roll_(s).ymd, c = jm.apShift_(s, []); if (a !== b || b !== c) diff.push(s + ':' + [a, b, c].join('/')); }
  ok(!diff.length, '기한을 미루는 세 셈이 다름: ' + diff.slice(0, 3).join(' '));
  ok(C.lrHolidayIssues_('2030-02-01', dates, []).length === (last < 2031 ? 1 : 0) && C.lrHolidayIssues_('2027-07-02', dates, [2028]).length === 1 && !C.lrHolidayIssues_('2027-01-03', dates, [2028]).length, '밤 점검의 공휴일 알림 때가 틀림'); }

// ⑥ 후보 값
{ const src = rd('manage/casedesk.html'), o = { list: (x) => x || [], esc: (s) => String(s).replace(/</g, '&lt;'), D: () => ({}) }; vm.createContext(o); vm.runInContext(cut(src, 'opts_'), o); ok(!/<img/.test(JSON.stringify(o.opts_({ k: 'row', path: 'a.b', cands: [{ v: '<img src=x>', src: '<img>' }, { v: 1, 값: '<img>' }] }).map((x) => x[1]))), '사건 화면 후보 값의 명령 글자가 그대로 실행됨'); }
// ⑦ 기한 글
{ const e = el(), f = el(); now = new Date('2027-01-14T23:50:00').getTime(); e.attrs = { 'data-nx-due': '2027-01-15', 'data-nx-fmt': 'progress' }; f.attrs = { 'data-nx-due': '2027-01-15', 'data-nx-fmt': 'bar' }; nodes.push(e, f); S.nxDueRefresh_(); const a = e.textContent; now += 20 * 60000; S.nxDueRefresh_(); ok(a === '(D-1)' && e.textContent === '(오늘 마감)' && f.textContent === '오늘', '날이 바뀐 뒤 기한 글: ' + a + ' → ' + e.textContent);
  ['script.html', 'casehandling.html'].forEach((x) => { if (/'D-' \+ dd|\(D-' \+ n/.test(rd('manage/' + x))) bad.push(x + ' — 기한 D-를 nxDueHtml_ 없이 적음(자정 뒤 그대로 남음)'); }); }

// ⑧ 지우기 → 보관함 → 되살리기(긴 일지·수금 포함)
{ const L = books.C.t.자문; L.appendRow(['g1', 'k', '착수금', 100, 'c1']); L.appendRow(['g2', 'k', '다른 것', 50, 'c2']);
  W.사건.getRange(2, col.수정일 + 1).setValue(new Date('2027-01-02T10:57:49Z')); const before = JSON.stringify(read('c1')); const d = C.work_deleteCase({ id: 'c1' });
  ok(d.success && !C.work_findCaseRow_(W.사건, col, 'c1') && L.d[1][4] === '' && C.lrBinIds_().join() === 'c1', '지우기·보관함');
  const r = C.lrRestoreCase_({ id: 'c1' }); ok(r.success && JSON.stringify(read('c1')) === before && L.d[1][4] === 'c1' && L.d[1][2] === '착수금' && L.d[2][4] === 'c2', '되살린 사건이 지우기 전과 다름'); ok(!C.lrRestoreCase_({ id: 'c1' }).success && !C.lrBinIds_().length, '두 번 되살아남'); ok(C.lrBinPrune_() === 1 && read('c1').작업일지.length > 1000, '시험 사건 치우기가 살아 있는 사건의 긴 글까지 지움');
  const ins = books.W.insertSheet, tab = W.지운사건; delete W.지운사건; books.W.insertSheet = () => { throw new Error('고장'); }; ok(!C.work_deleteCase({ id: 'c2' }).success && !!C.work_findCaseRow_(W.사건, col, 'c2'), '보관함에 못 적었는데 지움'); books.W.insertSheet = ins; W.지운사건 = tab;
  ok(/lrBinIds_\(\)/.test(cut(rd('AutoWatch.js'), 'awQuestionsNightly_')), '지운 사건의 장부 파일을 밤 정리가 버림');
  const raw = code.split('\n').map((l, i) => [l, i]).filter(([l]) => /\bsheet\.deleteRow\(/.test(l)); raw.forEach(([l, i]) => { if (!/lrBinPut_\(/.test(code.split('\n').slice(Math.max(0, i - 6), i).join('\n')) && /(found|fromFound)\.rowIndex/.test(l)) bad.push('Code.js:' + (i + 1) + ' 사건 줄을 보관함 없이 지움'); }); }

// ⑨ 사본
{ const files = []; let broken = false; const mk = (name, id) => { const f = { name, id, off: false, getName: () => f.name, getId: () => f.id, setTrashed: () => { f.off = true; } }; files.push(f); return f; };
  const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; }, live = () => files.filter((f) => !f.off);
  const folder = { getFilesByName: (x) => iter(live().filter((f) => f.name === x)), getFiles: () => iter(live()) };
  props.BK_SHEET_ID = 'K'; ['B', 'D', 'M', 'K'].forEach((k) => { books[k] = Book(); books[k].t.한장 = Sheet('한장', [['a'], [1]]); });
  Object.assign(C, { getChiefManagerFolder_: () => ({}), getOrCreateSubfolder_: () => folder, DriveApp: { getFilesByName: () => iter([]), getFileById: (id) => ({ makeCopy: (name) => { const cid = 'copy' + files.length; books[cid] = Book(); Object.entries(books[id].t).forEach(([k, s]) => { if (!(broken && k === '사건')) books[cid].t[k] = Sheet(k, s.d.map((r) => r.slice())); }); return mk(name, cid); } }) } });
  mk('[사본] 사건 2026-01-15', 'o1'); mk('[사본] 사건 2026-12-01', 'o2'); mk('세무사님 문서 2020-01-15', 'o3');
  const r = C.lrBackupRun_(); ok(r.됨.length === 6 && !r.안됨.length && files[0].off && !files[1].off && !files[2].off, '시트 사본: ' + JSON.stringify(r)); const m = files.length; C.lrBackupRun_(); ok(files.length === m, '같은 날 사본이 둘');
  files.forEach((f) => { f.off = true; }); broken = true; notices.length = 0; const q = C.lrBackupRun_(); ok(q.안됨.length === 1 && notices.length === 1 && files.filter((f) => /사건/.test(f.name)).every((f) => f.off), '모자란 사본을 성공으로 침'); broken = false;
  C.WORK_LONG_MEMO_ = null; W.사건.getRange(3, col.개요 + 1).setValue('가'.repeat(45000)); C.fsafePublic_ = () => ({ 전체: 5, 처음: false, 새것: [] }); const k = C.lrCheck_(); ok(k.문제.some((p) => p.무엇 === '칸 한도') && !/못 함/.test(JSON.stringify(k.문제)), '밤 점검: ' + JSON.stringify(k.문제).slice(0, 300)); }

// ⑩ 헛돌기 지킴이
{ const g = S.nxLoopGuard_, ob = new S.MutationObserver(() => {}); ok(ob instanceof MO && g.seen.length === 1, '지킴이가 감시 장치를 바꿔치기함'); const spin = (k) => { for (let i = 0; i < k; i++) ob.f([], ob); };
  now += 60000; const calm = []; for (let i = 0; i < 4; i++) { spin(20); calm.push(...g.check(10000)); } ok(!calm.length, '조용한 화면을 헛돈다고 함'); const hot = []; for (let i = 0; i < 6; i++) { spin(300); hot.push(...g.check(10000)); } ok(hot.length === 1 && hot[0].번 === 30, '헛돌기를 못 찾거나 되풀이해 알림: ' + JSON.stringify(hot)); }

['longrun_night'].forEach((k) => { ok(rd('BgQueue.js').indexOf(k + ': function') !== -1 && code.indexOf("bgEnqueue_('" + k + "'") !== -1, '밤 점검이 안 이어짐'); });
if (bad.length) { console.log('✗ 오래 쓰기 검문 ' + bad.length + '가지\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('✓ 오래 쓰기 검문 ' + n + '가지 통과');
