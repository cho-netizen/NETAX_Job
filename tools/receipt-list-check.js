// [2026-12-08] 영수증 문자 목록·자리·고객 이름 시험 — 진짜 서버 코드(ReceiptSms.js + Code.js의 이름 읽기 함수)를 가짜 드라이브로 돌린다.
//  가짜 드라이브는 실제 드라이브처럼 「글자 검색(fullText)이 든 조건에 정렬(orderBy)을 걸면 거절」한다(11-28~12-08 운영에서 난 오류 그대로).
//  돌리기: node tools/receipt-list-check.js   (이름은 모두 지어낸 것)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', 'gs-backend');
const src = fs.readFileSync(path.join(root, 'ReceiptSms.js'), 'utf8');
const code = fs.readFileSync(path.join(root, 'Code.js'), 'utf8');
function cut(name) { const i = code.indexOf('function ' + name + '('); if (i < 0) throw new Error(name + ' 없음'); const j = code.indexOf('\n}', i); return code.slice(i, j + 2); }
const nameSrc = cut('receipt_nameFromFile_') + '\n' + cut('findConsultCaseByFileName_') + '\n' + cut('findConsultNoCaseInfo_');
let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log('✗ ' + name + (extra ? ' — ' + extra : '')); } }

// 폴더 나무: ROOT(1 상담사건) ─ SUB(이음챗) / CASE1(사건 폴더, 고객 가나다) ─ C1SUB(제출자료) ─ C1HID(_원본사진) / OTHER(사건 아님) / CASE2(다른 사건)
const FOLDERS = { ROOT: { name: '1 상담사건', parents: ['TOP'] }, SUB: { name: '이음챗', parents: ['ROOT'] }, CASE1: { name: '가나다(가나다)_양도_자문', parents: ['TOP'] }, C1SUB: { name: '제출자료', parents: ['CASE1'] }, C1HID: { name: '_원본사진', parents: ['CASE1'] }, OTHER: { name: '총괄관리자', parents: ['TOP'] }, CASE2: { name: '라마바_증여_신고', parents: ['TOP'] }, TOP: { name: '고객사건', parents: [] } };
function make(files, pageSizeCap, opt) {
  opt = opt || {};
  const store = opt.store || {};
  const calls = [], gets = [], ocr = [];
  const byId = {}; files.forEach(function (f) { byId[f.id] = f; });
  const ctx = {
    console: { error: function () {}, log: console.log },
    Utilities: { base64Encode: function (b) { return 'B64' + b.length; }, formatDate: function (d) { return d.toISOString().slice(5, 16).replace('T', ' '); } },
    getConsultSharedFolder_: function () { return { getId: function () { return 'ROOT'; } }; },
    work_getSheet_: function () { return { getDataRange: function () { return { getValues: function () { return [['id', '고객명', '고객ID', '폴더ID', '의뢰일', '생성일', '업무유형'], ['W1', '가나다', 'C1', 'CASE1', '', '', '자문'], ['W2', '라마바', 'C2', 'CASE2', '', '', '신고']]; } }; } }; },
    work_colMap_: function (h) { const m = {}; h.forEach(function (k, i) { m[k] = i; }); return m; },
    receipt_scanQuery_: function (extra, pdfOnly) { return (extra ? extra + ' and ' : '') + "((name contains '현금영수증' and mimeType = 'application/pdf') or (fullText contains '000-00-00000' and fullText contains '현금영수증' and mimeType = 'application/pdf')) and trashed = false"; },
    receiptSms_resView_: function () { return null; },
    RSMS_RES_PROP_: 'netax_receipt_sms_res',
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return (opt.props || {})[k] || null; }, setProperty: function (k, v) { if (opt.props) opt.props[k] = v; } }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return store[k] || null; }, getAll: function (ks) { const o = {}; ks.forEach(function (k) { if (store[k]) o[k] = store[k]; }); return o; }, put: function (k, v) { store[k] = v; } }; } },
    findCaseForFile_: function () { return null; },
    extractReceiptAmountViaOCR_: function (id) { ocr.push(id); if (opt.ocrFail) throw new Error('글자인식 실패'); return { amount: 800000, date: '2026-12-08', confident: true, issuer: 'office', issuerName: '', isCashReceipt: true }; },
    DriveApp: { getFileById: function (id) { const f = byId[id]; const up = function (pid) { return { getId: function () { return pid; }, getParents: function () { const ps = (FOLDERS[pid] || {}).parents || []; let i = 0; return { hasNext: function () { return i < ps.length; }, next: function () { return up(ps[i++]); } }; } }; }; return { getBlob: function () { return { getBytes: function () { return [1, 2, 3]; } }; }, getName: function () { return f.name; }, getParents: function () { let i = 0; return { hasNext: function () { return i < f.parents.length; }, next: function () { return up(f.parents[i++]); } }; } }; } },
    Drive: { Files: {
      list: function (arg) {
        calls.push(arg);
        if (opt.rejectDate && /createdTime/.test(arg.q)) throw new Error('Invalid Value');
        if (/fullText/.test(arg.q) && arg.orderBy) throw new Error('다음 오류로 인해 drive.files.list API를 호출하지 못했습니다. Sorting is not supported for queries with fullText terms. Results are always in descending relevance order.');
        const size = Math.min(arg.pageSize || 100, pageSizeCap || 1000);
        const start = arg.pageToken ? Number(arg.pageToken) : 0;
        const out = { files: files.slice(start, start + size) };
        if (start + size < files.length) out.nextPageToken = String(start + size);
        return out;
      },
      get: function (id) { gets.push(id); if (byId[id]) return byId[id]; const fo = FOLDERS[id]; if (!fo) throw new Error('없음'); return { id: id, name: fo.name, parents: fo.parents }; }
    } }
  };
  vm.createContext(ctx);
  vm.runInContext(nameSrc + '\n' + src, ctx);
  return { ctx: ctx, calls: calls, gets: gets, ocr: ocr };
}
function f(id, name, created, parent, ap) { return { id: id, name: name, createdTime: created, modifiedTime: created, parents: [parent || 'ROOT'], appProperties: ap || {} }; }

// ⓪ 이름 읽기 — 두 차례 모두, 사람 이름이 아니면 짐작하지 않음
(function () {
  const n = make([]).ctx.receipt_nameFromFile_;
  ok('고객명_현금영수증', n('가나다_현금영수증.pdf') === '가나다');
  ok('고객명_현금영수증_2', n('가나다_현금영수증_2.pdf') === '가나다');
  ok('현금영수증_고객명', n('현금영수증_가나.pdf') === '가나', n('현금영수증_가나.pdf'));
  ok('현금영수증_고객명_날짜', n('현금영수증_가나다_20261208.pdf') === '가나다');
  ok('현금영수증_날짜는 이름 없음', n('현금영수증_20261208.pdf') === '');
  ok('현금영수증_날짜_고객명', n('현금영수증_20261208_가나다.pdf') === '가나다');
  ok('현금영수증만', n('현금영수증.pdf') === '');
  ok('현금영수증_신고수수료는 이름 아님', n('현금영수증_신고수수료.pdf') === '');
  ok('사건 이름꼴(괄호) 그대로', n('가나다(라마바)_현금영수증.pdf') === '가나다(라마바)');
})();
// ① 드라이브가 뒤죽박죽 돌려줘도 최근 저장 순, 정렬은 드라이브에 안 맡김, 자리·고객명
(function () {
  const t = make([
    f('a', '사아자_현금영수증.pdf', '2026-11-05T01:49:58Z'),
    f('b', '현금영수증_가나.pdf', '2026-12-08T04:51:55Z'),
    f('c', '차카타_현금영수증.pdf', '2026-12-04T04:06:51Z', 'SUB', { netax_receipt_sms: '2026-12-04 13:10', netax_receipt_logged: 'true' }),
    f('d', '현금영수증_파하.pdf', '2026-12-08T04:42:33Z', 'CASE1'),
    f('e', '현금영수증_20261208.pdf', '2026-12-08T05:08:06Z', 'C1SUB'),
    f('h', '현금영수증_파하.png.pdf', '2026-12-08T05:00:00Z', 'C1HID'),
    f('o', '현금영수증_틀.pdf', '2026-12-08T06:00:00Z', 'OTHER'),
    f('x', '감정평가_현금영수증.pdf', '2026-12-07T06:00:00Z', 'CASE2', { netax_receipt_logged: 'other' })
  ]);
  let r, err = '';
  try { r = t.ctx.receiptSms_list_(); } catch (e) { err = e.message; }
  ok('목록이 거절 없이 읽힌다', !err && r && r.success === true, err);
  ok('정렬을 드라이브에 맡기지 않는다', t.calls.every(function (c) { return !c.orderBy; }));
  const ids = r ? r.files.map(function (x) { return x.id; }).join('') : '';
  ok('최근 저장 순 + 사건 폴더 포함 + 보관 폴더·사건 아닌 폴더·남의 영수증 뺌', ids === 'ebdca', ids);
  const by = {}; (r ? r.files : []).forEach(function (x) { by[x.id] = x; });
  ok('사건 폴더 파일은 사건 고객명(이름에 고객이 없어도)', by.e && by.e.고객명 === '가나다' && by.e.자리 === '사건');
  ok('사건 폴더 파일은 파일 이름보다 사건 고객이 먼저', by.d && by.d.고객명 === '가나다');
  ok('상담 폴더 「현금영수증_고객명」', by.b && by.b.고객명 === '가나' && by.b.자리 === '상담', by.b && by.b.고객명);
  ok('상담 하위 폴더·보냄·수금 표시 그대로', by.c && by.c.고객명 === '차카타' && by.c.보냄 === '2026-12-04 13:10' && by.c.수금 === '기록함');
  // 준비·보내기 쪽 자리 확인과 고객 찾기
  const C = t.ctx, cx = C.receiptSms_ctx_();
  let e1 = ''; try { C.receiptSms_checkFile_('o', cx); } catch (e) { e1 = e.message; }
  ok('사건·상담 밖 파일은 거절', /사건 폴더/.test(e1), e1);
  let e2 = ''; try { C.receiptSms_checkFile_('h', cx); } catch (e) { e2 = e.message; }
  ok('보관 폴더(_원본사진) 파일은 거절', !!e2);
  const fe = C.receiptSms_checkFile_('e', cx), ce = C.receiptSms_caseInfo_(fe, cx);
  ok('사건 폴더 파일 → 그 사건·고객', ce.고객명 === '가나다' && ce.고객ID === 'C1' && ce.caseId === 'W1');
  const fb = C.receiptSms_checkFile_('b', cx), cb = C.receiptSms_caseInfo_(fb, cx);
  ok('상담 폴더 「현금영수증_고객명」 → 고객명(사건 없이)', cb.고객명 === '가나' && !cb.caseId, JSON.stringify(cb));
})();
// ①-2 상담 폴더의 「현금영수증_날짜」 — 이름을 못 읽으면 비우고, 적어 주신 이름을 쓴다
(function () {
  const t = make([f('n', '현금영수증_20261208.pdf', '2026-12-08T05:08:06Z', 'ROOT')]);
  const C = t.ctx, cx = C.receiptSms_ctx_();
  ok('목록에 고객명 빈칸', C.receiptSms_list_().files[0].고객명 === '');
  const fn = C.receiptSms_checkFile_('n', cx);
  ok('이름 못 읽으면 빈칸(짐작 안 함)', C.receiptSms_caseInfo_(fn, cx).고객명 === '');
  ok('적어 주신 이름을 씀', C.receiptSms_caseInfo_(fn, cx, ' 가나다 ').고객명 === '가나다');
})();
// ② 여러 쪽 — 끝까지 받아 그 가운데 최근 50개, 겹친 줄은 한 번, 폴더 자리는 한 번만 물음
(function () {
  const many = [];
  for (let i = 0; i < 130; i++) many.push(f('x' + i, '고객' + String.fromCharCode(0xAC00 + i) + '_현금영수증.pdf', new Date(Date.UTC(2026, 0, 1) + ((i * 37) % 130) * 86400000).toISOString(), 'SUB'));
  many.push(many[3]);
  const t = make(many, 40);
  const r = t.ctx.receiptSms_list_();
  ok('여러 쪽을 끝까지 받는다', t.calls.length === 4, '부른 횟수 ' + t.calls.length);
  ok('50개까지만', r.files.length === 50);
  const want = many.slice(0, 130).slice().sort(function (a, b) { return b.createdTime.localeCompare(a.createdTime); }).slice(0, 50).map(function (x) { return x.id; }).join(',');
  ok('전체 가운데 최근 50개', r.files.map(function (x) { return x.id; }).join(',') === want);
  ok('겹친 줄 없음', new Set(r.files.map(function (x) { return x.id; })).size === r.files.length);
  ok('같은 폴더 자리는 한 번만 묻는다', t.gets.length === 1, '물은 횟수 ' + t.gets.length);
})();
// ②-2 폴더 자리 기억 — 두 번째부터는 드라이브에 폴더를 다시 묻지 않는다, 기억엔 이름이 없다, 석 달 조건
(function () {
  const store = {};
  const fl = [f('d', '현금영수증_파하.pdf', '2026-12-08T04:42:33Z', 'C1SUB'), f('b', '현금영수증_가나.pdf', '2026-12-08T04:51:55Z', 'SUB'), f('o', '현금영수증_틀.pdf', '2026-12-08T06:00:00Z', 'OTHER')];
  const t1 = make(fl, 0, { store: store }), r1 = t1.ctx.receiptSms_list_();
  ok('처음엔 폴더를 묻는다', t1.gets.length >= 3 && r1.ms.폴더물음 === t1.gets.length, '물음 ' + t1.gets.length);
  ok('드라이브에 최근 석 달 조건으로 묻는다', /createdTime > '20/.test(t1.calls[0].q) && r1.ms.날짜조건 === true);
  const t2 = make(fl, 0, { store: store }), r2 = t2.ctx.receiptSms_list_();
  ok('두 번째는 폴더를 다시 묻지 않는다', t2.gets.length === 0 && r2.ms.폴더물음 === 0, '물음 ' + t2.gets.length);
  ok('기억으로 답해도 결과가 같다', JSON.stringify(r1.files) === JSON.stringify(r2.files) && r2.files.length === 2);
  ok('기억에는 폴더 번호만(고객 이름 없음)', !/가나다|라마바/.test(JSON.stringify(store)), JSON.stringify(store));
  ok('「둘 다 아님」은 따로(짧게) 기억', /OTHER/.test(store.rsms_place_neg || '') && !/OTHER/.test(store.rsms_place_pos || ''));
  // 캐시가 지워져도(6시간 뒤) 서버 속성의 기억으로 사건·상담 폴더는 다시 묻지 않는다
  const props = {};
  make(fl, 0, { store: {}, props: props }).ctx.receiptSms_list_();
  const t5 = make(fl, 0, { store: {}, props: props }), r5 = t5.ctx.receiptSms_list_();
  ok('캐시가 비어도 사건·상담 폴더는 다시 묻지 않는다(둘 다 아닌 폴더만 물음)', t5.gets.join(',') === 'OTHER,TOP' && r5.files.length === 2, t5.gets.join(','));
  ok('서버 속성 기억은 9KB 안·이름 없음', (props.RSMS_PLACE_POS || '').length > 2 && (props.RSMS_PLACE_POS || '').length < 9000 && !/가나다|OTHER/.test(props.RSMS_PLACE_POS));
  // 사건 목록에서 빠진 폴더는 기억이 있어도 사건으로 치지 않는다
  const t3 = make(fl, 0, { store: store });
  t3.ctx.work_getSheet_ = function () { return { getDataRange: function () { return { getValues: function () { return [['id', '고객명', '고객ID', '폴더ID']]; } }; } }; };
  ok('사건이 없어지면 기억만으로 사건 취급하지 않는다', t3.ctx.receiptSms_list_().files.every(function (x) { return x.자리 !== '사건'; }));
  // 날짜 조건을 드라이브가 거절하면 날짜 없이 다시 묻는다
  const t4 = make(fl, 0, { rejectDate: true }); let r4, e4 = '';
  try { r4 = t4.ctx.receiptSms_list_(); } catch (e) { e4 = e.message; }
  ok('날짜 조건이 거절돼도 목록은 뜬다', !e4 && r4.files.length === 2 && r4.ms.날짜조건 === false, e4);
})();
// ②-3 미리보기 준비를 둘로 — lite(글자인식 없이 그림·고객·번호) / read(판독만) / 예전 한 번에, 판독은 한 번만
(function () {
  const store = {};
  const fl = [f('d', '현금영수증_파하.pdf', '2026-12-08T04:42:33Z', 'C1SUB')];
  const t = make(fl, 0, { store: store }), C = t.ctx;
  const lite = C.receiptSms_prepare_({ fileId: 'd', part: 'lite' });
  ok('lite는 글자인식을 하지 않는다', lite.success === true && t.ocr.length === 0 && lite.판독대기 === true);
  ok('lite에 그림·고객·자리·번호 칸', lite.pdfBase64 === 'B643' && lite.고객명 === '가나다' && lite.자리 === '사건' && Array.isArray(lite.phones) && lite.caseId === 'W1');
  const rd = C.receiptSms_prepare_({ fileId: 'd', part: 'read' });
  ok('read는 판독만(그림 없음)', rd.success === true && rd.part === 'read' && rd.금액 === 800000 && rd.발행처 === '이음 세무컨설팅' && rd.이사무소 === true && rd.서식 === true && !rd.pdfBase64 && t.ocr.length === 1);
  const full = C.receiptSms_prepare_({ fileId: 'd' });
  ok('예전처럼 한 번에 부르면 다 준다', full.금액 === 800000 && full.pdfBase64 === 'B643' && !full.판독대기 && full.고객명 === '가나다');
  ok('같은 파일은 글자인식을 한 번만(기억)', t.ocr.length === 1, '글자인식 ' + t.ocr.length + '번');
  ok('보내기도 같은 판독을 쓴다', C.receiptSms_read_(C.receiptSms_checkFile_('d', C.receiptSms_ctx_())).amount === 800000 && t.ocr.length === 1);
  ok('걸린 시간을 싣는다', lite.ms && rd.ms && typeof rd.ms.판독 === 'number');
  const t2 = make(fl, 0, { ocrFail: true }), r2 = t2.ctx.receiptSms_prepare_({ fileId: 'd', part: 'read' });
  ok('글자인식이 실패해도 답은 온다(못 읽음)', r2.success === true && r2.금액 === '' && r2.발행처 === '못 읽음');
  ok('실패한 판독은 기억하지 않는다', (function () { t2.ctx.receiptSms_prepare_({ fileId: 'd', part: 'read' }); return t2.ocr.length === 2; })());
  ok('없는 파일은 알림', C.receiptSms_prepare_({ fileId: 'zz', part: 'lite' }).success === false);
})();
// ③ 빈 폴더·폴더 없음
(function () {
  const t = make([]);
  const r = t.ctx.receiptSms_list_();
  ok('영수증이 없으면 빈 목록', r.success === true && r.files.length === 0);
  t.ctx.getConsultSharedFolder_ = function () { return null; };
  ok('폴더를 못 찾으면 알림', t.ctx.receiptSms_list_().success === false);
})();

console.log((fail ? '실패 ' + fail + ' · ' : '') + '통과 ' + pass);
process.exit(fail ? 1 : 0);
