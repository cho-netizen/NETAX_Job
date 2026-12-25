// [2026-12-24] 적으신 값을 덮지 않는지 — 기장 진행판 세액·건전세정·가족 지도·양도 세액계산 화면 (node tools/user-value-check.js, 가짜 자료·토큰 0)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(G, f), 'utf8');
let bad = 0, n = 0; const ok = (c, w, g) => { n++; if (!c) { bad++; console.log('✗', w, g === undefined ? '' : JSON.stringify(g)); } };
const J = (o) => JSON.parse(JSON.stringify(o));
// ① 기장 진행판 세액
{
  let row = { key: 'k', bid: 'B', tax: '원천세 신고·납부', period: '2026-05', stage: '', amt: '', calc: '', check: '', read: '' };
  const x = vm.createContext({ console, Logger: { log() {} } });
  vm.runInContext(rd('BookkeepCal.js'), x); vm.runInContext(rd('BizVatJob.js'), x);
  Object.assign(x, { bk_str_: (v, m) => String(v == null ? '' : v).slice(0, m), bk_book_: () => ({}), bkcal_tab_: () => ({}), bk_today_: () => '2026-12-24', bkcal_rows_: () => [Object.assign({ _row: 2 }, row)], bkcal_put_: (s, a, y) => { row = J(y); }, withLock_: (m, f) => f(), withLockStrict_: (m, f) => f() });
  const doc = (v) => { x.bkcal_amtIn_(row, v); row.check = x.bkcal_amtCheck_('', row); };
  doc(100000); ok(String(row.amt) === '100000' && !row.amtBy, '안 적은 칸은 서류 값으로', row);
  x.bkcal_set_({ key: 'k', amt: '120,000' }); ok(row.amt === '120000' && row.amtBy === '세무사님' && String(row.amtDoc) === '100000', '손으로 적음', row);
  doc(130000); doc(130000); ok(row.amt === '120000' && String(row.amtDoc) === '130000', '서류를 다시 읽어도 그대로', row);
  ok((row.check.match(/서류에는/g) || []).length === 1, '「서류에는」 한 번만', row.check);
  ok(x.bkcal_set_({ key: 'k', amt: '1', by: '넥스' }).ok === false && row.amt === '120000', '넥스가 못 덮음', row);
  ok(x.bkcal_set_({ key: 'k', amt: '십만' }).ok === false, '글자는 거절');
  x.bkcal_set_({ key: 'k', amt: '' }); ok(String(row.amt) === '130000' && !row.amtBy && !/서류에는/.test(row.check), '비우면 서류 값으로', row);
}
// ② 건전세정
{
  const files = {}; let seq = 0;
  const mk = (name, text) => { const id = 'f' + (++seq); files[id] = { id, name, text, getId: () => id, getName: () => name, getUrl: () => 'u', setContent(t) { files[id].text = t; }, getBlob: () => ({ getDataAsString: () => files[id].text }), getParents: () => { let d = 0; return { hasNext: () => !d, next: () => { d = 1; return fold; } }; } }; return files[id]; };
  const fold = { createFile: mk }, prev = { list: [], createFile: (nm, t) => { prev.list.push(t); return {}; } };
  const x = vm.createContext({ console, MimeType: { PLAIN_TEXT: 't' }, Utilities: { formatDate: () => '2026-12-24' }, DriveApp: { getFileById: (id) => { if (!files[id]) throw new Error('없음'); return files[id]; } }, sanitizeDriveId_: (s) => s, my_getOrCreateSubfolder_: () => prev });
  vm.runInContext(rd('TaxGap.js'), x); x.taxGapFolder_ = () => fold;
  const S = J(vm.runInContext('TAX_GAP_SECTIONS_', x)), get = (id) => x.taxGapParse_(files[id].text);
  const a = x.taxGapSave_({ 제목: '사례', 절: { [S[0]]: '세무사님 글' } }, '세무사님');
  let r = x.taxGapSave_({ id: a.id, 절: { [S[0]]: '넥스 글', [S[1]]: '넥스가 채움' } }, '넥스');
  ok(get(a.id).절[S[0]] === '세무사님 글' && get(a.id).절[S[1]] === '넥스가 채움', '적으신 절 그대로·빈 절은 채움', get(a.id).절);
  ok(r.제안 && r.제안[S[0]] === '넥스 글' && /그대로/.test(r.안내), '넥스에게 제안으로 돌려줌', r);
  ok(prev.list.length === 1 && /세무사님 글/.test(prev.list[0]), '고치기 전 판 남김', prev.list.length);
  x.taxGapSave_({ id: a.id, 절: { [S[1]]: '세무사님이 고침' } }, '세무사님');
  ok(get(a.id).절[S[0]] === '세무사님 글' && get(a.id).절[S[1]] === '세무사님이 고침' && get(a.id).제목 === '사례', '보낸 절만 바뀜', get(a.id));
  x.taxGapSave_({ id: a.id, 절: { [S[1]]: '넥스 다시' } }, '넥스'); ok(get(a.id).절[S[1]] === '세무사님이 고침', '고치신 뒤엔 넥스가 못 바꿈', get(a.id).절);
}
// ③ 가족 지도
{
  const x = vm.createContext({ console }); vm.runInContext(rd('HolidayDates.js'), x); vm.runInContext(rd('FamilyMap.js'), x);
  let F = { key: 'k', 사람: [], 이전: [], 계획: [], 법인: [], 지분: [], log: [] };
  x.caseProcNow_ = () => '2026-12-24 10:00'; x.caseProcToday_ = () => '2026-12-24'; x.famMutate_ = (k, fn) => { const r = fn(F); F = J(F); return r; };
  const c = { 고객명: '가나다' };
  let r = x.famPersonSet_(c, { person: { 이름: '김가상', 생년월일: '1960-01-01' } }, '세무사님'); ok(r.ok, '사람 더함', r);
  x.famPersonSet_(c, { person: { id: r.id, 생년월일: '1961-02-02', 관계: '본인' } }, '넥스');
  const p = () => F.사람.filter((o) => o.이름 === '김가상')[0];
  ok(p().생년월일 === '1960-01-01' && p().다름 && p().다름.생년월일.값 === '1961-02-02', '적으신 칸 그대로·넥스 값은 제안', p()); ok(p().관계 === '본인', '빈 칸은 채움', p());
  x.famPersonSet_(c, { person: { id: r.id, 생년월일: '1961-02-02' } }, '세무사님'); ok(p().생년월일 === '1961-02-02' && !(p().다름 || {}).생년월일, '받아들이면 바뀌고 제안 사라짐', p());
  x.famPersonSet_(c, { person: { id: r.id, 생년월일: '1999-09-09' } }, '넥스'); x.famPersonSet_(c, { person: { id: r.id, 생년월일: '1961-02-02' } }, '세무사님'); ok(p().생년월일 === '1961-02-02' && !(p().다름 || {}).생년월일, '그대로 두면 제안만 사라짐', p());
}
// ④ 양도 세액계산 화면
{
  const t = rd('manage/taxcalc.html'), cut = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('못 찾음 ' + a); return t.slice(i, j); };
  const box = { hidden: true, innerHTML: '' }, say = [];
  const x = vm.createContext({ console, window: {}, document: { getElementById: (id) => id === 'tcLedgerDiff' ? box : null }, escapeHtml: String, showToast: (m) => say.push(m), renderTransferPane() {}, transferSellers: [], transferContracts: [], transferAssets: [], acquisitionContracts: [] });
  const h0 = t.lastIndexOf('\nvar ', t.indexOf('function tcScenarioHuman_')), hs = t.slice(h0, t.indexOf('function tcScenarioDiff_'));
  vm.runInContext(hs, x); vm.runInContext(cut('function tcUserSavedTransfer_', 'function tcFillTransferPartiesIfEmpty_'), x);
  const saved = { transferAssets: [{ acquisitionPrice: 500 }], transferContracts: [{}], transferSellers: [{ name: '김가상' }], acquisitionContracts: [] };
  const c = { id: 'c1', 세액계산결과: [{ 도구키: 'tr', 저장값: saved }, { 안: { 이름: '안1' }, 저장값: { transferAssets: [{ acquisitionPrice: 1 }] } }] };
  x.tcCurrentCase = c; const held = x.tcUserSavedTransfer_(c); ok(held && held.transferAssets[0].acquisitionPrice === 500, '기본 저장본을 고름(경우 안은 빼고)', held);
  x.tcHoldSavedTransfer_(c, held, { transferAssets: [{ acquisitionPrice: 700, landArea: 33 }], transferContracts: [{}], transferSellers: [{ name: '김가상' }], acquisitionContracts: [] });
  ok(x.transferAssets[0].acquisitionPrice === 500 && x.transferAssets[0].landArea === 33, '고치신 칸 그대로·없던 칸은 장부에서', x.transferAssets);
  ok(!box.hidden && /장부에는/.test(box.innerHTML) && /칸 1개/.test(box.innerHTML), '다른 칸만 보임', box.innerHTML.slice(0, 200));
  box.onclick({ target: { closest: () => ({ getAttribute: () => '0' }) } }); ok(x.transferAssets[0].acquisitionPrice === 700 && box.hidden, '누르면 장부 값으로', x.transferAssets);
  c.세액계산결과[0].누가 = '넥스'; ok(x.tcUserSavedTransfer_(c) === null, '넥스가 저장한 계산은 장부 값이 먼저');
}
console.log(bad ? '✗ 실패 ' + bad + '/' + n : '✓ 적으신 값 지키기 ' + n + ' 통과'); process.exit(bad ? 1 : 0);
