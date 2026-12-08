// [2026-12-08] 영수증 문자 목록(receiptSms_list_) 시험 — 진짜 서버 코드를 가짜 드라이브로 돌린다.
//  가짜 드라이브는 실제 드라이브처럼 「글자 검색(fullText)이 든 조건에 정렬(orderBy)을 걸면 거절」한다
//  (11-28~12-08 운영에서 난 오류 그대로). 돌리기: node tools/receipt-list-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gs-backend', 'ReceiptSms.js'), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log('✗ ' + name + (extra ? ' — ' + extra : '')); } }

function make(files, pageSizeCap) {
  const calls = [];
  const folder = { getId: function () { return 'ROOT'; }, getFolders: function () { let i = 0; const subs = ['SUB1']; return { hasNext: function () { return i < subs.length; }, next: function () { const id = subs[i++]; return { getId: function () { return id; }, getFolders: function () { return { hasNext: function () { return false; } }; } }; } }; } };
  const ctx = {
    console: console,
    Utilities: { formatDate: function (d) { return d.toISOString().slice(5, 16).replace('T', ' '); } },
    getConsultSharedFolder_: function () { return folder; },
    receipt_scanQuery_: function (extra, pdfOnly) { return (extra ? extra + ' and ' : '') + "((name contains '현금영수증' and mimeType = 'application/pdf') or (fullText contains '000-00-00000' and fullText contains '현금영수증' and mimeType = 'application/pdf')) and trashed = false"; },
    receiptSms_resView_: function () { return null; },
    RSMS_RES_PROP_: 'netax_receipt_sms_res',
    Drive: { Files: { list: function (arg) {
      calls.push(arg);
      if (/fullText/.test(arg.q) && arg.orderBy) throw new Error('다음 오류로 인해 drive.files.list API를 호출하지 못했습니다. Sorting is not supported for queries with fullText terms. Results are always in descending relevance order.');
      const size = Math.min(arg.pageSize || 100, pageSizeCap || 1000);
      const start = arg.pageToken ? Number(arg.pageToken) : 0;
      const out = { files: files.slice(start, start + size) };
      if (start + size < files.length) out.nextPageToken = String(start + size);
      return out;
    } } }
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { ctx: ctx, calls: calls };
}
function f(id, name, created, ap) { return { id: id, name: name, createdTime: created, modifiedTime: created, appProperties: ap || {} }; }

// ① 드라이브가 관련도 순(뒤죽박죽)으로 돌려줘도 최근 저장 순으로 나온다
(function () {
  const t = make([f('a', '가나다_현금영수증.pdf', '2026-11-05T01:49:58Z'), f('b', '현금영수증_라마바.pdf', '2026-12-08T04:51:55Z'), f('c', '사아자_현금영수증.pdf', '2026-12-04T04:06:51Z', { netax_receipt_sms: '2026-12-04 13:10', netax_receipt_logged: 'true' })]);
  let r, err = '';
  try { r = t.ctx.receiptSms_list_(); } catch (e) { err = e.message; }
  ok('목록이 거절 없이 읽힌다', !err && r && r.success === true, err);
  ok('정렬을 드라이브에 맡기지 않는다', t.calls.every(function (c) { return !c.orderBy; }));
  ok('최근 저장 순', r && r.files.map(function (x) { return x.id; }).join('') === 'bca', r && r.files.map(function (x) { return x.id; }).join(''));
  ok('보냄·수금 표시 그대로', r && r.files[1].보냄 === '2026-12-04 13:10' && r.files[1].수금 === '기록함');
  ok('고객명 읽기 그대로', r && r.files[1].고객명 === '사아자');
})();
// ② 여러 쪽 — 끝까지 받아 그 가운데 최근 50개, 겹친 줄은 한 번
(function () {
  const many = [];
  for (let i = 0; i < 130; i++) many.push(f('x' + i, '고객' + i + '_현금영수증.pdf', new Date(Date.UTC(2026, 0, 1) + ((i * 37) % 130) * 86400000).toISOString()));
  many.push(many[3]); // 쪽 경계에서 겹쳐 온 줄
  const t = make(many, 40);
  const r = t.ctx.receiptSms_list_();
  ok('여러 쪽을 끝까지 받는다', t.calls.length === 4, '부른 횟수 ' + t.calls.length);
  ok('50개까지만', r.files.length === 50);
  const want = many.slice(0, 130).slice().sort(function (a, b) { return b.createdTime.localeCompare(a.createdTime); }).slice(0, 50).map(function (x) { return x.id; }).join(',');
  ok('전체 가운데 최근 50개', r.files.map(function (x) { return x.id; }).join(',') === want);
  ok('겹친 줄 없음', new Set(r.files.map(function (x) { return x.id; })).size === r.files.length);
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
