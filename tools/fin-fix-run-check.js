// 금융거래 「고치기」 — 서버 한 바퀴 시험(가짜 드라이브·가짜 시트) [2026.12.25]
//  밤 셈이 다시 돌아도 고침이 남고, 시트에 쓰고 거둔 뒤에도 되돌리면 처음과 같고, 보시는 거래장이 저절로 바뀌지 않는지.
//  이름·계좌는 모두 지어낸 것이다. 돌리기: node tools/fin-fix-run-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) fail++; if (!c || process.argv.includes('-v')) console.log((c ? '✓ ' : '✗ ') + m); };
const G = path.join(__dirname, '..', 'gs-fin'), S = o => JSON.stringify(o);

// ── 가짜 시트
const chain = (o, name) => new Proxy(o, { get: (t, k, p) => k in t ? t[k] : typeof k === 'symbol' || k === 'then' ? undefined : (...a) => p });
let clock = Date.now() - 1e6;
class Sh {
  constructor(ss, name) { this.ss = ss; this.name = name; this.g = [['']]; }
  fit(r, c) { while (this.g.length < r) this.g.push([]); this.g.forEach(x => { while (x.length < c) x.push(''); }); }
  api() {
    const me = this; if (me.p) return me.p;
    const last = () => { let r = 0; me.g.forEach((x, i) => { if (x.some(v => v !== '' && v != null)) r = i + 1; }); return r; };
    const lastC = () => me.g.reduce((m, x) => { let c = 0; x.forEach((v, i) => { if (v !== '' && v != null) c = i + 1; }); return Math.max(m, c); }, 0);
    const range = (r, c, h, w) => {
      if (typeof r === 'string') { const m = /^([A-Z]+)(\d+)$/.exec(r); c = [...m[1]].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0); r = +m[2]; }
      h = h || 1; w = w || 1; let R;
      const get = () => { me.fit(r + h - 1, c + w - 1); return me.g.slice(r - 1, r - 1 + h).map(x => x.slice(c - 1, c - 1 + w)); };
      const set = V => { if (V.length !== h || V.some(x => x.length !== w)) throw new Error('칸 수가 다름 ' + me.name + ' ' + [r, c, h, w]); me.fit(r + h - 1, c + w - 1); V.forEach((x, i) => x.forEach((v, j) => { me.g[r - 1 + i][c - 1 + j] = v; })); return R; };
      R = chain({ getValues: get, getDisplayValues: () => get().map(x => x.map(String)), getValue: () => get()[0][0], setValues: set, setValue: v => set(Array.from({ length: h }, () => Array(w).fill(v))), clearContent: () => set(Array.from({ length: h }, () => Array(w).fill(''))),
        setFormula: () => R, setFormulas: () => R, getFormulas: () => get().map(x => x.map(() => '')), getNotes: () => get().map(x => x.map(() => '')), getFontColors: () => get().map(x => x.map(() => '#000000')), getBackgrounds: () => get().map(x => x.map(() => '#ffffff')),
        getA1Notation: () => { let a = '', k = c; while (k) { a = String.fromCharCode(65 + (k - 1) % 26) + a; k = Math.floor((k - 1) / 26); } return a + r; }, getRow: () => r, getColumn: () => c, getNumRows: () => h, getNumColumns: () => w, insertCheckboxes: () => R });
      return R;
    };
    return me.p = chain({ getName: () => me.name, getSheetId: () => 1, getLastRow: last, getLastColumn: lastC, getMaxRows: () => Math.max(1000, me.g.length), getMaxColumns: () => Math.max(26, me.g[0].length), getRange: range, getDataRange: () => range(1, 1, Math.max(1, last()), Math.max(1, lastC())),
      getIndex: () => me.ss.L.indexOf(me) + 1, clear: () => { me.g = [['']]; return me.p; }, getConditionalFormatRules: () => [], getColumnWidth: () => 100, getTabColor: () => null, getFilter: () => null,
      deleteColumn: c => { me.g.forEach(x => x.splice(c - 1, 1)); }, deleteColumns: (c, k) => { me.g.forEach(x => x.splice(c - 1, k || 1)); }, insertColumnsAfter: () => me.p });
  }
}
const mkSS = () => { const me = { L: [] }; me.p = chain({ getSheetByName: t => { const s = me.L.find(x => x.name === t); return s ? s.api() : null; }, getSheets: () => me.L.map(x => x.api()), insertSheet: (t, i) => { const s = new Sh(me, t); me.L.splice(i == null ? me.L.length : i, 0, s); return s.api(); }, deleteSheet: a => { me.L = me.L.filter(x => x.api() !== a); }, getId: () => 'SHEET1', getUrl: () => 'https://x/d/SHEET1/edit' }); return me; };
// ── 가짜 드라이브
const it = L => { let i = 0; return { hasNext: () => i < L.length, next: () => L[i++] }; };
const mkFolder = name => { const F = { files: {}, }; F.api = { getName: () => name, getId: () => 'F_' + name, getFilesByName: t => it(F.files[t] != null ? [file(F, t)] : []), createFile: (t, c) => { if (typeof t !== 'string') { c = t.s; t = t.name; } F.files[t] = c; return file(F, t); }, getFiles: () => it(Object.keys(F.files).map(t => file(F, t))), getFolders: () => it([]), getFoldersByName: () => it([]), createFolder: t => (F.sub = F.sub || mkFolder(t)).api }; return F; };
const file = (F, t) => ({ getName: () => t, getId: () => 'f_' + t, getBlob: () => ({ getDataAsString: () => F.files[t] }), setContent: c => { F.files[t] = c; }, setTrashed: () => { delete F.files[t]; }, getLastUpdated: () => new Date(clock), getMimeType: () => 'application/json', getUrl: () => '' });

const HDR = ['거래일자', '거래시간', '기관', '계좌', '입금', '출금', '잔액', '통화', '내용', '상대', '상대은행', '상대계좌', '거래구분', '거래점', '메모', '원본 칸', '읽은 방법', '검산', '원본 파일', '원본 줄', '같은 거래 다른 파일', '서식'];
const T = [['2025-01-05', 900000000, 0, '이월', ''], ['2025-02-03', 0, 100000000, '이체', '바사아'], ['2025-03-04', 0, 200000000, '', '바사아'], ['2025-04-05', 0, 50000000, '', '가라마'], ['2025-05-06', 0, 30000000, '', '수풀동종합금'],
  ['2025-05-20', 0, 20000000, '창구', '수풀동'], ['2025-06-07', 0, 40000000, '창구지급', '가나다'], ['2025-07-08', 0, 70000000, '현금', ''], ['2025-08-09', 0, 60000000, '', '자차카'], ['2025-08-19', 0, 11000000, '', '자차카']];
const lay = (ss, tx) => { let b = 0; const s = ss.L.find(x => x.name === '거래'); if (s) ss.p.deleteSheet(s.api()); const V = [HDR.concat('열쇠')].concat(tx.map(r => { b += r[1] - r[2]; return [r[0], '10:00', '어느은행', '111-11', r[1] || '', r[2] || '', b, '원', r[3], r[4], '', '', '', '', '', '', '', '✅', '가.xlsx', 1, '', '', ['111-11', r[0], '10:00', r[1] || '', r[2] || '', b].join('|')]; })); ss.p.insertSheet('거래', 0).getRange(1, 1, V.length, V[0].length).setValues(V); };

const setup = (book, folderName) => {
  const ss = mkSS(), F = mkFolder(folderName || '가라마(가나다)_상속_신고'), led = { files: book ? { 'C1.json': S({ rows: { 'i.deceasedName': { v: book, state: '확정' } } }) } : {} };
  lay(ss, T);
  const st = { s: { last: { url: 'https://docs.google.com/spreadsheets/d/SHEET1/edit', 확인: [] } } }, c = { id: 'C1', 고객명: '가라마', 사건명: '가라마 상속', 세목: '상속', 기준일: '2025-12-01', 폴더ID: 'X' };
  const box = { console: { log() {}, warn() {}, error: console.error }, Utilities: { formatDate: (d, z, f) => new Date(+d + 9 * 36e5).toISOString().slice(0, f && f.length > 10 ? 16 : 10).replace('T', ' '), sleep() {}, getUuid: () => 'u' }, Session: { getScriptTimeZone: () => 'Asia/Seoul' }, Logger: { log() {} },
    DriveApp: { getFileById: () => file({ files: {} }, 'x'), getFolderById: () => F.api }, SpreadsheetApp: chain({ openById: () => ss.p, flush() {}, newDataValidation: () => chain({}), newConditionalFormatRule: () => chain({}), BorderStyle: {}, WrapStrategy: {} }),
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, MimeType: {} };
  vm.createContext(box);
  fs.readdirSync(G).filter(f => /\.js$/.test(f)).forEach(f => vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), box, { filename: f }));
  const BM = mkFolder('업무관리자');
  Object.assign(box, { getBusinessManagerFolder_: () => BM.api, finCase_: () => c, finStateLoad_: () => st, finLnLoad_: () => ({ agg: null }), ledgerFolder_: () => mkLed(led), finDocsScan_: () => false, finTgContracts_: () => false, finRvExcelScan_: () => false, finRpSave_: () => null, finRvFamily_: () => false });
  const run = () => { clock += 60000; let r, k = 0; do { r = box.finRvRun_(c, F.api, st, { force: true, budgetMs: 9e6 }); } while (r && r.retry && ++k < 4); return r; };
  const J = t => JSON.parse(F.files[t] || 'null'), D = () => { const p = J('_금융거래_거래장.json'); return p; };
  return { ss, F, BM, box, run, J, D, c, view: (fix) => box.finFixRun_(D(), fix || J('_금융거래_고침.json')?.fix || []) };
};
const mkLed = led => mkFolderFrom(led).api; const mkFolderFrom = led => { const F = mkFolder('장부'); F.files = led.files; return F; };
const out = (X, nm) => (X.사람.find(x => x.이름 === nm) || { 나감: 0 }).나감;
const tab = (E, t) => { const s = E.ss.L.find(x => x.name === t); return s ? s.g : [[]]; };
const col = (E, h) => { const g = tab(E, '거래'), i = g[0].indexOf(h); return g.slice(1).filter(r => r[0]).map(r => r[i]); };
const U = E => { const u = E.J(E.box.FIN_RV_FILE_); return S({ rows: u.rows, base: u.base, bundles: u.bundles, rel: u.rel.filter(x => x.갈래 || x.관계 || (x.별칭 || []).length).map(x => [x.이름, x.갈래, x.관계, x.별칭]) }); };
const post = (E, o) => E.box.finFixAdd_({ caseId: 'C1', fix: o });

// ── 1. 한 바퀴: 셈 → 고침 → 밤 셈 두 번 → 되돌리기
const E = setup('가나다'); const r0 = E.run();
ok(r0 && r0.ok && r0.거래장 && r0.거래장.처음, '첫 셈이 끝나고 거래장이 놓인다 ' + S(r0 && (r0.거래장 || r0.skip || r0.error)));
const g0 = E.box.finLedgerGet_({ caseId: 'C1' }); ok(g0.ok && g0.D.R.length === T.length && !g0.물음.length && !g0.새, '창을 열면 모든 거래가 나오고, 서류가 맞으면 여쭙지 않는다 ' + S(g0.물음));
E.run(); const u0 = U(E), x0 = E.view(), t0 = S([col(E, '상대 ✎'), col(E, '성격 ✎'), col(E, '소명 ✎')]);
const k = x0.rows.filter(r => r.누구 === '자차카').map(r => r.k); ok(k.length === 2, '자차카 거래 두 줄');
const F1 = [{ id: 'a1', 종류: '지점', 글자: '수풀동' }, { id: 'a2', 종류: '일가', 이름: '바사아', 일가: '가라마' }, { id: 'a3', 종류: '사람', 이름: '타파하', 갈래: '상속인', 관계: '딸' }, { id: 'a4', 종류: '줄', keys: k, 누구: '타파하', 왜: '소명됨 — 공사대금' }, { id: 'a5', 종류: '이름모두', 글자: '바사아', 누구: '가라마' }];
F1.forEach(f => ok(post(E, f).ok, '고침을 받는다 — ' + f.종류));
ok(post(E, F1[0]).이미 && E.J('_금융거래_고침.json').fix.length === 5, '같은 요청이 두 번 와도 한 번만 적는다');
const x1 = S(E.view()), v1 = E.view(); ok(out(v1, '수풀동') === 0 && out(v1, '타파하') === 71000000 && out(v1, '바사아') === 0 && out(v1, '가라마') === 350000000, '고친 대로 금액이 나온다 ' + S(v1.사람.map(p => [p.이름, p.나감])));
for (let i = 1; i <= 3; i++) { const r = E.run(); ok(r.ok, '밤 셈 ' + i + '번째'); ok(S(E.view()) === x1, '밤 셈 ' + i + '번째 뒤에도 고친 금액이 그대로다'); ok(U(E) === u0, '밤 셈 ' + i + '번째 — 고침이 보관 자료에 굳지 않는다'); }
ok(/타파하/.test(S(col(E, '상대 ✎'))) && !/^\["수풀동/.test(S(tab(E, '분석대상자').map(r => r[0]))), '보기용 시트에도 고친 이름이 나온다');
ok(!E.F.files['_금융거래_거래장_새.json'], '달라진 것이 없으면 「새 거래」 알림이 없다');
F1.map(f => f.id).reverse().forEach(id => ok(E.box.finFixUndo_({ caseId: 'C1', id }).ok, '되돌리기 ' + id));
ok(S(E.view()) === S(x0), '모두 되돌리면 창이 처음과 같다');
E.run(); E.run(); ok(U(E) === u0 && S(E.view()) === S(x0), '되돌린 뒤 밤 셈을 돌려도 처음과 같다'); ok(S([col(E, '상대 ✎'), col(E, '성격 ✎'), col(E, '소명 ✎')]) === t0, '시트도 처음과 같다');

// ── 2. 통장이 더 들어오면 — 보시는 것은 그대로, 알림만
post(E, F1[0]); const seen = S(E.view()); lay(E.ss, T.concat([['2025-09-18', 0, 12000000, '', '하허호'], ['2025-09-19', 0, 5000000, '', '수풀동종합금']])); const r2 = E.run();
ok(r2.거래장 && r2.거래장.새 && r2.거래장.새줄 === 2, '새 거래 두 줄을 안다 ' + S(r2.거래장)); ok(S(E.view()) === seen, '보시던 거래장은 그대로다');
const g2 = E.box.finLedgerGet_({ caseId: 'C1' }); ok(g2.새 && /새 거래 2줄/.test(g2.새.글), '알림 글: ' + S(g2.새));
const g3 = E.box.finLedgerTake_({ caseId: 'C1' }); ok(g3.D.R.length === T.length + 2 && !g3.새 && out(E.view(), '수풀동') === 0, '누르시면 바뀌고 고침이 새 줄에도 닿는다');

// ── 3. 넥스가 같은 길로 — 답이 나오고, 맞는 거래가 없으면 적지 않는다
const nx = E.box.finFixAdd_({ caseId: 'C1', by: '넥스', 답: true, fix: { 종류: '사람왜', 이름: '자차카', 왜: '공사대금' } }); ok(nx.ok && nx.줄 === 2 && nx.금액.length && nx.fix.slice(-1)[0].by === '넥스', '넥스 고침에 바뀐 줄과 금액을 답한다: ' + nx.말);
const nl = E.J('_금융거래_고침.json').fix.length; ok(E.box.finFixAdd_({ caseId: 'C1', by: '넥스', 답: true, fix: { 종류: '사람왜', 이름: '없는이', 왜: '공사대금' } }).error && E.J('_금융거래_고침.json').fix.length === nl, '맞는 거래가 없으면 적지 않는다');

// ── 4. 피상속인 이름
{ const L = (a) => a.map((k) => ({ k })); const N = E.box.finLgNewN_;
  const 앞 = L(['통|2025-01-01|10:00|0|100|900', '통|2025-01-02|10:00|0|100|800', '통|2025-01-02|10:00|0|100|700#2']), 뒤 = L(['통|2025-01-01|10:00|0|100|900', '통|2025-01-01|11:00|0|50|850', '통|2025-01-02|10:00|0|100|750', '통|2025-01-02|10:00|0|100|650#2']);
  ok(N(앞, 뒤) === 1 && N(뒤, 앞) === 0, '가운데 한 줄이 끼어 잔액이 모두 바뀌어도 새 거래는 1줄'); ok(N(앞, 앞.concat(L(['통|2025-01-02|10:00|0|100|600#3']))) === 1, '같은 날 같은 금액이 하나 더 늘면 1줄'); }
const E4 = setup('재발급'); E4.run(); const q = E4.box.finLedgerGet_({ caseId: 'C1' }); ok(q.물음.length === 1 && q.물음[0].지금 === '가나다' && !q.물음[0].고를것.includes('재발급') && q.물음[0].글.includes('재발급'), '장부 이름이 이상하면 폴더 이름과 견주어 여쭙는다: ' + S(q.물음));
const E5 = setup('', '가라마_상속_신고'); E5.run(); ok(E5.box.finLedgerGet_({ caseId: 'C1' }).물음.length === 1, '이름을 어디서도 못 찾으면 여쭙는다');
post(E5, { id: 'b1', 종류: '본인', 이름: '가나다' }); ok(out(E5.view(), '가나다') === 0 && E5.view().기준.피상속인 === '가나다', '답하시면 본인 거래가 거래 상대에서 빠진다'); const w5 = S(E5.view()); E5.run(); E5.run(); ok(S(E5.view()) === w5, '밤 셈 뒤에도 다시 상대로 서지 않는다');

// ── 5. 금융 낱말 — 모든 사건에 쓰는 표
const E6 = setup('가나다'); E6.run(); const WF = '_금융_낱말규칙표.json', wv = () => { const p = E6.D(); p.words = E6.box.finWordsLoad_().words; return E6.box.finFixRun_(p, []); };
const w0 = S(wv()), word = { 갈래: '기관', 글자: '수풀동' };
const pv = E6.box.finWordsAdd_({ caseId: 'C1', word, preview: true }); ok(pv.ok && pv.바뀜.줄 === 2 && !E6.BM.files[WF], '미리 보기는 바뀔 줄만 알려 주고 적지 않는다 ' + S(pv.바뀜 && pv.바뀜.말));
const wa = E6.box.finWordsAdd_({ caseId: 'C1', word }); ok(wa.ok && wa.words.length === 1 && out(wv(), '수풀동') === 0, '더하면 표에 적히고 금액에 닿는다');
ok(!E6.box.finWordsAdd_({ caseId: 'C1', word }).ok, '같은 낱말은 두 번 적지 않는다');
const ur = E6.run(); ok(ur.ok && !/수풀동/.test(S(tab(E6, '분석대상자').map(r => r[0]))) && out(wv(), '수풀동') === 0, '밤 셈에도 표가 닿는다');
E6.box.finWordsAdd_({ word: { 갈래: '성격', 글자: '현금', 성격: '병원비', 방향: '나감' } }); const ch = E6.box.finWordsAdd_({ word: { 갈래: '성격', 글자: '현금', 성격: '장례비', 방향: '나감' } });
ok(ch.ok && ch.words.length === 2, '같은 낱말의 쓰임을 바꾸면 한 줄만 남는다 ' + S(ch.error || '')); ok(E6.box.finWordsUndo_({ id: ch.word.id }).words.some(w => w.성격 === '병원비'), '되돌리면 앞 쓰임이 돌아온다');
E6.box.finWordsLoad_().words.slice().forEach(w => E6.box.finWordsUndo_({ id: w.id })); ok(S(wv()) === w0, '모두 되돌리면 처음과 같다');
E6.BM.files[WF] = '{깨짐'; let bk = ''; try { E6.box.finWordsAdd_({ word }); } catch (e) { bk = e.message; } ok(/읽지 못/.test(bk) && E6.BM.files[WF] === '{깨짐', '표가 깨졌으면 덮어쓰지 않고 멈춘다');
// ── 6. 상속이 아닌 사건 — 합치기와 기초 셈은 되고, 상속에만 있는 것은 나오지 않는다 [2027-01-02]
{ const E = setup('', '가나다_양도_신고'); E.c.고객명 = '가나다'; E.c.세목 = 'transfer'; E.c.사건명 = '가나다_양도_신고'; E.c.기준일 = '2025-12-01';
  let rp = ''; E.box.finRpSave_ = (f, A, U, u) => { rp = E.box.finRpBlock_(A, U, u); return null; };
  const r = E.run(), q = r.요약 || {}; ok(r.ok && q.상속아님 === true && !q.상속개시일, '양도 사건도 셈이 끝난다 ' + S(r.error || r.skip || ''));
  ok(!q.추정상속.length && !q.사전증여.length, '추정상속·사전증여 셈이 없다'); ok(q.짚을곳.D > 0, '큰돈의 출처와 간 곳은 짚는다 ' + S(q.짚을곳));
  const tabs = E.ss.L.map(s => s.name); ok(!tabs.some(t => /추정상속|사전증여/.test(t)) && tabs.includes('증감분석') && tabs.includes('대상자별 거래'), '시트에 상속 탭이 없다 ' + tabs.join('·'));
  const bad = []; E.ss.L.filter(s => s.name !== '거래').forEach(s => { const keep = (s.g[0] || []).map(h => h === '열쇠' || /✎$/.test(h)); s.g.forEach(row => row.forEach((v, i) => { if (!keep[i] && /피상속인|상속개시|추정상속|사망|§1[35]/.test(String(v))) bad.push(s.name + ': ' + v); })); });
  ok(!bad.length, '시트에 상속 글이 없다 ' + bad.slice(0, 8).join(' / ')); ok(rp && !/피상속인|상속개시|추정상속|사망|§1[35]/.test(rp) && /기초 자료/.test(rp), '보고서에 상속 글이 없다 ' + (rp.match(/.*(피상속인|상속개시|추정상속|사망|§1[35]).*/g) || []).slice(0, 5).join(' / '));
  ok(!/상속|사망/.test(S([q.여쭐것, q.큰것]).replace(/상속인 아닌 가족/g, '')), '여쭐 것과 큰 것에 상속 글이 없다 ' + S([q.여쭐것, q.큰것]).slice(0, 500));
  const g = E.box.finLedgerGet_({ caseId: 'C1' }), v = E.view(); ok(g.ok && !g.물음.length && v.기준.상속아님 && v.기준.피상속인 === '가나다' && !v.s15.length, '거래장이 열리고 사망일을 묻지 않는다 ' + S(g.물음));
  ok(post(E, { id: 'z1', 종류: '이름모두', 글자: '바사아', 누구: '가라마' }).ok && out(E.view(), '바사아') === 0, '고치기도 된다'); const a = S(E.view()); E.run(); E.run(); ok(S(E.view()) === a, '다시 셈해도 그대로다');
  const H = (세목, 이름, 폴더, U) => E.box.finIsInherit_({ 세목, 사건명: 이름 }, 폴더, U); ok(H('inheritance', '', '') && H('objection', '가_상속_조사', '') && H('objection', '상속세 조사', '') && H('', '가라마 상속', '') && H('objection', '', '', { filed: {} }) && !H('transfer', '상속받은 땅 양도', '') && !H('objection', '자금출처 조사', '가나다_세무조사'), '상속 사건 가르기');
  const E7 = setup('', '마바사_자금출처_조사'); E7.c.고객명 = '마바사'; E7.c.세목 = 'objection'; E7.c.사건명 = '마바사_자금출처_조사'; E7.ss.L.forEach(s => s.g.forEach((w, i) => { const h = s.g[0].indexOf('예금주'); if (i && h >= 0) w[h] = '가나다'; })); ok(E7.run().ok, '자금출처 조사 사건도 돈다'); }
console.log(fail ? '실패 ' + fail + ' / ' + n : '모두 통과 ' + n); process.exitCode = fail ? 1 : 0;
