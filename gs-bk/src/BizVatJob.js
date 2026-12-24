// ============================================================
// [2026-12-03 기장·조정 B 부가가치세 ④] job 서버 쪽 — 계산 저장·다시 열기·위하고 숫자와 맞대기·넥스 도구
// ------------------------------------------------------------
// 계산 본체(엔진)는 job 서버에 두지 않는다(계획서 ㉭ — 크기·여는 시간 보호). 엔진은 gs-fin/BizVat.js 하나:
//  화면(manage/bizcalc.html)은 앱에 끼운 같은 엔진으로 바로 계산, 넥스 도구는 금융 서버(fin_biz_vat)로 부른다(FinProxy.js finProxyCall_).
//  여기는 결과를 진행판 줄(「계산 세액」 칸)과 거래처 기간 폴더(부가세계산_….json)에 남기고, 위하고 서류에서 읽은 세액과 맞댄다.
// 세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 ㉠~㉸) · 지침 부가_계산구조_기본흐름·부가_간이과세 · 조견표 2부-67
// ============================================================
var BKVAT_FILE_PREFIX_ = '부가세계산_';

function bkvat_fileName_(x, res) { return ((res && res.세목 === '종합소득세' ? '종소세계산_' : res && res.세목 === '법인세' ? '법인세계산_' : res && res.세목 === '원천세' ? '원천세계산_' : res && res.세목 === '연말정산' ? '연말정산계산_' : BKVAT_FILE_PREFIX_) + String(x.period || '') + '.json').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_'); }

// 계산 결과 저장 — body: { key: 진행판 줄 열쇠, input: 엔진 입력, result: 엔진 결과(요약·칸), by }
function bkvat_save_(body) {
  var key = bk_str_(body && body.key, 200), input = body && body.input, res = body && body.result;
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  if (!res || !res.요약) return { ok: false, error: '계산 결과가 없습니다' };
  var f = bkcal_folder_({ key: key }); if (!f || !f.ok) return f || { ok: false, error: '기간 폴더를 열지 못했습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var folder = DriveApp.getFolderById(f.folderId), name = bkvat_fileName_(x, res);
  var keep = { 판: res.판 || '', 갈래: res.갈래 || res.세목 || '', 저장: new Date().toISOString(), 저장한이: String(body.by || '세무사님'), 입력: input || {}, 요약: res.요약,
    칸: bkvat_nonZero_(res.칸), 가산세줄: res.가산세줄 || [], 알림: res.알림 || [], 경고: res.경고 || [] };
  if (res.환급) keep.환급 = res.환급; if (res.명세) keep.명세 = res.명세; // 원천세 — 환급세액 조정·사람별 명세(급여대장)
  if (res.직원) { // [2026-12-04 연말정산] 직원마다 요약·세액명세·칸(원천징수영수증 ㉑~⑧⓪)
    keep.직원 = res.직원.map(function (r) { return r && r.ok ? { 이름: r.이름, 방식: r.방식, 견줌: r.견줌 || null, 요약: r.요약, 세액명세: r.세액명세, 칸: bkvat_nonZero_(r.칸), 알림: r.알림 || [], 경고: r.경고 || [] } : { 이름: r && r.이름, error: r && r.error }; });
    keep.합계 = res.합계 || {};
  }
  if (res.보험 && res.보험.ok) keep.보험 = { 판: res.보험.판, 연도: res.보험.연도, 월: res.보험.월, 요약: res.보험.요약, 고지맞대기: res.보험.고지맞대기 || [], 직원: (res.보험.직원 || []).map(function (p) { return { 이름: p.이름, 보수: p.보수, 기준소득월액: p.기준소득월액, 보수월액: p.보수월액, 본인: p.본인, 사업주: p.사업주, 두루누리: p.두루누리 }; }) }; // [2026-12-04 4대보험] 원천세 계산과 같이 셈한 보험료(고지서 맞대기용)
  var txt = JSON.stringify(keep, null, 1), it = folder.getFilesByName(name), file;
  if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  var due = Math.round(Number(res.요약.낼세액) || 0);
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    y.calc = String(due); y.calcAt = bk_today_() + ' ' + (res.갈래 || res.세목 || '') + (keep.저장한이 === '넥스' ? ' 넥스' : '');
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag, y);
    y.updated = bk_today_(); y.by = keep.저장한이;
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok && out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} }
  if (out && out.ok) { out.fileUrl = file.getUrl(); out.fileName = name; }
  return out;
}
function bkvat_nonZero_(c) { var o = {}; Object.keys(c || {}).forEach(function (k) { var v = c[k] || {}; if (typeof v === 'number') { if (v !== 0) o[k] = v; return; } /* 종합소득세 엔진은 칸 = 숫자 */ if ((v.금액 != null && v.금액 !== 0) || (v.세액 != null && v.세액 !== 0)) o[k] = v; else if (v.코드 && Object.keys(v).some(function (q) { return typeof v[q] === 'number' && v[q] !== 0; })) o[k] = v; /* 원천세 엔진은 칸 = 코드 줄(인원·총지급·소득세…) */ }); return o; }
// 읽은 세액(위하고 납부서·접수증) ↔ 계산 세액 — 끝수 차이(10원 미만)는 같다고 본다
function bkvat_compare_(y) {
  if (y.calc === '' || y.calc == null || y.amt === '' || y.amt == null) return '';
  var c = Number(y.calc), a = Number(y.amt); if (!isFinite(c) || !isFinite(a)) return '';
  if (Math.abs(c - a) < 10) return '';
  return y.name + ' ' + y.period + ' ' + y.tax + ' — 넥스 계산 세액 ' + c.toLocaleString('ko-KR') + '원 ≠ ' + (y.amtBy ? '적은 세액 ' : '위하고 서류 세액 ') + a.toLocaleString('ko-KR') + '원(차이 ' + (a - c).toLocaleString('ko-KR') + '원). 세액계산의 칸과 위하고 신고서를 맞대 보세요' + (/원천세/.test(y.tax) ? ' — 원천세 납부서는 소득종류별(근로·퇴직·사업·기타 등)로 따로 나오니 빠진 납부서가 없는지도 보세요' : '');
}
function bkvat_mergeFlag_(check, flag, y) {
  var parts = String(check || '').split(' / ').filter(function (s) { return s && s.indexOf('넥스 계산 세액') === -1; });
  if (flag) parts.push(flag);
  var out = parts.join(' / ').slice(0, 1000);
  return y ? bkcal_amtCheck_(out, y) : out; // [2026-12-24] 적으신 세액 ↔ 서류 세액
}
// ============================================================
// [2026-12-09 위하고 4단계 부가세] 위하고 부가가치세신고서(SAVF0101)를 커넥터가 기간 골라 조회해 읽은 칸 → 진행판 줄 「세액(서류에서 읽음)」·넥스 계산 세액과 맞대기
//  읽기만(저장·마감·불러오기 단추는 안 누름). 신고서는 위하고 것 — 넥스는 결과를 받아 진행판·검토에 쓴다(계획서 4단계 「신고서 화면 작성·넥스 계산과 맞대기」의 맞대기 몫).
// ============================================================
// 진행판 기간 글 → 위하고 기간: 「2026-1기(1~6월)」·「2025-2기(7~12월)」·「2026-1기 예정(1~3월)」·「2025년(1~12월)」
function bkvat_whRange_(period) {
  var m = /^(\d{4})\D.*\((\d{1,2})~(\d{1,2})월\)/.exec(String(period || '')); if (!m) return null;
  var y = +m[1], a = +m[2], b = +m[3], last = new Date(y, b, 0).getDate();
  var p2 = function (n) { return ('0' + n).slice(-2); };
  return { from: y + '-' + p2(a) + '-01', to: y + '-' + p2(b) + '-' + p2(last) };
}
// 위하고 신고서 줄 → 넥스가 쓰는 몇 줄(매출세액·매입세액·납부세액·경감공제·예정고지·차가감 납부할 세액)
function bkvat_whLines_(rows) {
  rows = Array.isArray(rows) ? rows : []; var o = {};
  var by = function (re) { return rows.filter(function (r) { return re.test(String(r.label || '')); }); };
  var t9 = rows.filter(function (r) { return r.code === '㉮'; })[0], t18 = rows.filter(function (r) { return r.code === '㉯'; })[0], t30 = rows.filter(function (r) { return r.code === '㉰'; })[0];
  if (t9) { o.매출과세표준 = t9.amt; o.매출세액 = t9.tax; }
  if (t18) o.매입세액 = t18.tax;
  if (t30) o.납부세액 = t30.tax;
  var red = rows.filter(function (r) { return r.code === '㉱'; })[0]; if (red) o.경감공제 = red.tax;
  var pre = by(/^예정고지세액$/)[0]; if (pre) o.예정고지 = pre.tax;
  var fin = by(/차가감/)[0]; if (fin) o.차가감납부할세액 = fin.tax;
  return o;
}
// body: { key: 진행판 부가세 줄, wh: 커넥터 vat 결과 {period, closed, rows}, by }
function bkvat_fromWh_(body) {
  var key = bk_str_(body && body.key, 200), wh = (body && body.wh) || {};
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  var lines = bkvat_whLines_(wh.rows);
  if (lines.차가감납부할세액 == null && lines.납부세액 == null) return { ok: false, error: '위하고 신고서에서 납부할 세액 칸을 읽지 못했습니다' + (wh.period ? '(' + wh.period + ')' : '') };
  var final = lines.차가감납부할세액 != null ? lines.차가감납부할세액 : lines.납부세액;
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/부가가치세/.test(x.tax)) return { ok: false, error: '부가가치세 줄이 아닙니다(' + x.tax + ')' };
  var file = null;
  if (x.fid) { try {
    var folder = DriveApp.getFolderById(x.fid), name = '위하고_부가세신고서_' + String(x.period).replace(/[^\w가-힣~-]/g, '') + '.json';
    var txt = JSON.stringify({ 읽은때: new Date().toISOString(), 읽은이: String(body.by || '세무사님'), 위하고기간: wh.period || '', 마감: !!wh.closed, 요약: lines, 줄: (wh.rows || []).slice(0, 80) }, null, 1);
    var it = folder.getFilesByName(name); if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  } catch (e) {} }
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    bkcal_amtIn_(y, final); // 직접 적으신 세액은 그대로
    var note = '위하고 신고서' + (wh.closed ? '(마감)' : '(작성 중)') + ' ' + Number(final).toLocaleString('ko-KR') + '원';
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 신고서') !== 0; })).join(' / ').slice(0, 1000);
    if (wh.closed && BKCAL_STAGES_.indexOf(y.stage) < BKCAL_STAGES_.indexOf('신고') && BKCAL_DONE_.indexOf(y.stage) === -1) y.stage = '신고';
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag, y);
    y.updated = bk_today_(); y.by = String(body.by || '세무사님');
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok) { out.lines = lines; out.final = final; out.closed = !!wh.closed; out.period = wh.period || ''; if (file) out.fileUrl = file.getUrl();
    if (out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} } }
  return out;
}
// 화면 진행판 「위하고 신고서」 단추 — 화면이 커넥터로 읽은 결과를 넘김(넥스 안 거침)
function bkvat_whApi_(body) { return bkvat_fromWh_({ key: body && body.key, wh: body && body.wh, by: '세무사님' }); }
// ============================================================
// [2026-12-09 위하고 4단계 원천세] 위하고 원천징수이행상황신고서(SWTA0101) — 커넥터가 「신고리스트」에서 이 지급연월 신고서를 불러와 읽은 코드 줄(A01~A99)
//  → 진행판 원천세 줄 「세액(서류에서 읽음)」 = A99 「10.소득세 등(가산세 포함)」(납부할 소득세 — 지방소득세는 따로)·넥스 계산 세액과 맞대기. 읽기만(저장·마감 안 누름).
// ============================================================
// 진행판 기간 글 → 위하고 지급연월: 「2026-12월 지급분」→202612 · 「2026-하반기(7~12월) 지급분」→202612 · 「2026-상반기(1~6월) 지급분」→202606
function bkwht_whPay_(period) {
  var s = String(period || ''), m = /^(\d{4})-(\d{1,2})월 지급분/.exec(s); if (m) return m[1] + ('0' + m[2]).slice(-2);
  m = /^(\d{4})\D.*\(\d{1,2}~(\d{1,2})월\)/.exec(s); if (m) return m[1] + ('0' + m[2]).slice(-2);
  return '';
}
// body: { key: 진행판 원천세 줄, wh: 커넥터 wht 결과 {picked, closed, rows, list, none}, by }
function bkwht_fromWh_(body) {
  var key = bk_str_(body && body.key, 200), wh = (body && body.wh) || {};
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^원천세 신고/.test(x.tax)) return { ok: false, error: '원천세 신고 줄이 아닙니다(' + x.tax + ')' };
  var pay = bkwht_whPay_(x.period);
  if (wh.none || !wh.picked) return { ok: false, error: '위하고에 ' + (pay ? pay.slice(0, 4) + '년 ' + pay.slice(4) + '월' : '그') + ' 지급분 원천세 신고서가 저장되어 있지 않습니다(위하고 「신고리스트」' + ((wh.list || []).length ? ' — 있는 것: ' + wh.list.map(function (r) { return r.지급; }).join(', ') : ' 비어 있음') + ')', list: wh.list || [] };
  var rows = Array.isArray(wh.rows) ? wh.rows : [], a99 = rows.filter(function (r) { return r.code === 'A99'; })[0];
  if (!a99) return { ok: false, error: '위하고 신고서에서 총합계(A99) 줄을 읽지 못했습니다' };
  var final = Math.round(Number(a99.납부소득세) || 0);
  var lines = { 인원: a99.인원, 총지급액: a99.총지급액, 소득세: a99.소득세, 농특세: a99.농특세, 가산세: a99.가산세, 조정환급: a99.조정환급, 납부소득세: a99.납부소득세, 납부농특세: a99.납부농특세 };
  var file = null;
  if (x.fid) { try {
    var folder = DriveApp.getFolderById(x.fid), name = '위하고_원천세신고서_' + String(x.period).replace(/[^\w가-힣~-]/g, '') + '.json';
    var txt = JSON.stringify({ 읽은때: new Date().toISOString(), 읽은이: String(body.by || '세무사님'), 신고서: wh.picked, 마감: !!wh.closed, 요약: lines, 줄: rows.slice(0, 60) }, null, 1);
    var it = folder.getFilesByName(name); if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  } catch (e) {} }
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    bkcal_amtIn_(y, final); // 직접 적으신 세액은 그대로
    var note = '위하고 원천세 신고서' + (wh.closed ? '(마감)' : '(작성 중)') + ' ' + final.toLocaleString('ko-KR') + '원 · ' + (Number(a99.인원) || 0) + '명 ' + (Number(a99.총지급액) || 0).toLocaleString('ko-KR') + '원';
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 원천세 신고서') !== 0; })).join(' / ').slice(0, 1000);
    if (wh.closed && BKCAL_STAGES_.indexOf(y.stage) < BKCAL_STAGES_.indexOf('신고') && BKCAL_DONE_.indexOf(y.stage) === -1) y.stage = '신고';
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag, y);
    y.updated = bk_today_(); y.by = String(body.by || '세무사님');
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok) { out.lines = lines; out.final = final; out.closed = !!wh.closed; out.picked = wh.picked; out.rows = rows; if (file) out.fileUrl = file.getUrl();
    if (out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} } }
  return out;
}
function bkwht_whApi_(body) { return bkwht_fromWh_({ key: body && body.key, wh: body && body.wh, by: '세무사님' }); }
// ============================================================
// [2026-12-09 위하고 6단계 조정] 개인조정 종합소득세신고서(SRTP0102) 「종합소득세」 탭 소득세액의 계산 — 커넥터 inc가 읽은 줄(label, 종합소득세)
//  → 진행판 종합소득세 확정신고 줄 「세액(서류에서 읽음)」 = 「신고기한내납부할세액」(없으면 「납부(환급)할총세액」)·넥스 종소세 계산 세액과 맞대기. 읽기만(저장·마감 안 누름).
// ============================================================
function bkinc_whLines_(rows) {
  var o = {}, by = function (re) { return (rows || []).filter(function (r) { return re.test(String(r.group || '') + String(r.label || '')); })[0]; };
  [['종합소득금액', /^종합소득금액$/], ['소득공제', /^소득공제계$/], ['과세표준', /^과세표준$/], ['산출세액', /^산출세액$/], ['세액감면', /^세액감면$/], ['세액공제', /^세액공제$/],
   ['결정세액', /^결정세액/], ['가산세', /^가산세$/], ['기납부세액', /^기납부세액계$/], ['납부할총세액', /^납부\(환급\)할총세액$/], ['신고기한내납부할세액', /^신고기한내납부할세액/], ['분납할세액', /^분납할세액/]]
    .forEach(function (p) { var r = by(p[1]); if (r && r.종합소득세 != null) o[p[0]] = r.종합소득세; });
  return o;
}
// body: { key: 진행판 종합소득세 확정신고 줄, wh: 커넥터 inc 결과 {period, closed, rows}, by }
function bkinc_fromWh_(body) {
  var key = bk_str_(body && body.key, 200), wh = (body && body.wh) || {};
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^종합소득세 확정신고/.test(x.tax)) return { ok: false, error: '종합소득세 확정신고 줄이 아닙니다(' + x.tax + ')' };
  var lines = bkinc_whLines_(wh.rows);
  var final = lines.신고기한내납부할세액 != null ? lines.신고기한내납부할세액 : lines.납부할총세액;
  if (final == null) return { ok: false, error: '위하고 종합소득세신고서에서 납부할 세액 칸을 읽지 못했습니다' + (wh.period ? '(' + wh.period + ')' : '') };
  var yRow = (/^(\d{4})년 귀속/.exec(x.period) || [])[1], yWh = (/^(\d{4})\./.exec(String(wh.period || '')) || [])[1];
  if (yRow && yWh && yRow !== yWh) return { ok: false, error: '위하고 조정 창이 ' + yWh + '년(기수) — 이 줄은 ' + yRow + '년 귀속입니다. 위하고 조정 창의 기수를 ' + yRow + '년으로 바꾼 뒤 다시 누르세요' };
  var file = null;
  if (x.fid) { try {
    var folder = DriveApp.getFolderById(x.fid), name = '위하고_종합소득세신고서_' + String(x.period).replace(/[^\w가-힣~-]/g, '') + '.json';
    var txt = JSON.stringify({ 읽은때: new Date().toISOString(), 읽은이: String(body.by || '세무사님'), 위하고기간: wh.period || '', 마감: !!wh.closed, 요약: lines, 줄: (wh.rows || []).slice(0, 40) }, null, 1);
    var it = folder.getFilesByName(name); if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  } catch (e) {} }
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    bkcal_amtIn_(y, final); // 직접 적으신 세액은 그대로
    var note = '위하고 종합소득세신고서' + (wh.closed ? '(마감)' : '(작성 중)') + ' ' + Number(final).toLocaleString('ko-KR') + '원 · 과세표준 ' + Number(lines.과세표준 || 0).toLocaleString('ko-KR') + '원';
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 종합소득세신고서') !== 0; })).join(' / ').slice(0, 1000);
    if (wh.closed && BKCAL_STAGES_.indexOf(y.stage) < BKCAL_STAGES_.indexOf('신고') && BKCAL_DONE_.indexOf(y.stage) === -1) y.stage = '신고';
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag, y);
    y.updated = bk_today_(); y.by = String(body.by || '세무사님');
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok) { out.lines = lines; out.final = final; out.closed = !!wh.closed; out.period = wh.period || ''; if (file) out.fileUrl = file.getUrl();
    if (out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} } }
  return out;
}
// ============================================================
// [2026-12-09 위하고 6단계 조정] 법인조정 법인세과세표준 및 세액조정계산서(SCTP0102) — 커넥터 corp가 읽은 서식 번호 줄(no, name, 값)
//  → 진행판 법인세 신고 줄 「세액(서류에서 읽음)」 = ⑮⑤ 차감납부세액(없으면 ⑬④ 차가감납부할세액)·넥스 법인세 계산 맞대기. 읽기만(저장·마감 안 누름).
// ============================================================
function bkcorp_whLines_(rows) {
  var o = {}, by = function (no) { return (rows || []).filter(function (r) { return String(r.no) === no; })[0]; };
  [['결산서상당기순손익', '101'], ['익금산입', '102'], ['손금산입', '103'], ['각사업연도소득금액', '107'], ['이월결손금', '109'], ['과세표준', '113'], ['산출세액', '120'],
   ['공제감면', '121'], ['가산세', '124'], ['기납부세액', '132'], ['차가감납부할세액', '134'], ['분납할세액', '154'], ['차감납부세액', '155']]
    .forEach(function (p) { var r = by(p[1]); if (r && r.값 != null) o[p[0]] = r.값; });
  return o;
}
function bkcorp_fromWh_(body) {
  var key = bk_str_(body && body.key, 200), wh = (body && body.wh) || {};
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^법인세 신고/.test(x.tax)) return { ok: false, error: '법인세 신고 줄이 아닙니다(' + x.tax + ')' };
  var lines = bkcorp_whLines_(wh.rows);
  var final = lines.차감납부세액 != null ? lines.차감납부세액 : lines.차가감납부할세액;
  if (final == null) return { ok: false, error: '위하고 세액조정계산서에서 납부할 세액 칸을 읽지 못했습니다' + (wh.period ? '(' + wh.period + ')' : '') };
  var yRow = (String(x.period || '').match(/\d{4}/g) || []).pop(), yWh = (/~\s*(\d{4})\./.exec(String(wh.period || '')) || [])[1];
  if (yRow && yWh && yRow !== yWh) return { ok: false, error: '위하고 조정 창이 ' + wh.period + ' 사업연도(기수) — 이 줄은 ' + x.period + '입니다. 위하고 조정 창의 기수를 바꾼 뒤 다시 누르세요' };
  var file = null;
  if (x.fid) { try {
    var folder = DriveApp.getFolderById(x.fid), name = '위하고_법인세세액조정계산서_' + String(x.period).replace(/[^\w가-힣~.-]/g, '') + '.json';
    var txt = JSON.stringify({ 읽은때: new Date().toISOString(), 읽은이: String(body.by || '세무사님'), 위하고기간: wh.period || '', 마감: !!wh.closed, 요약: lines, 줄: (wh.rows || []).slice(0, 60) }, null, 1);
    var it = folder.getFilesByName(name); if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  } catch (e) {} }
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    bkcal_amtIn_(y, final); // 직접 적으신 세액은 그대로
    var note = '위하고 법인세 세액조정계산서' + (wh.closed ? '(마감)' : '(작성 중)') + ' ' + Number(final).toLocaleString('ko-KR') + '원 · 과세표준 ' + Number(lines.과세표준 || 0).toLocaleString('ko-KR') + '원';
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 법인세 세액조정계산서') !== 0; })).join(' / ').slice(0, 1000);
    if (wh.closed && BKCAL_STAGES_.indexOf(y.stage) < BKCAL_STAGES_.indexOf('신고') && BKCAL_DONE_.indexOf(y.stage) === -1) y.stage = '신고';
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag, y);
    y.updated = bk_today_(); y.by = String(body.by || '세무사님');
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok) { out.lines = lines; out.final = final; out.closed = !!wh.closed; out.period = wh.period || ''; if (file) out.fileUrl = file.getUrl();
    if (out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} } }
  return out;
}
function bkcorp_whApi_(body) { return bkcorp_fromWh_({ key: body && body.key, wh: body && body.wh, by: '세무사님' }); }
function bkinc_whApi_(body) { return bkinc_fromWh_({ key: body && body.key, wh: body && body.wh, by: '세무사님' }); }
// ============================================================
// [2026-12-09 위하고 7단계 신고] 신고 점검 — 넥스는 위하고 전자신고·제출·마감 단추를 누르지 않는다(늘 세무사님 승인·세무사님 손).
//  진행판 줄을 보고 신고 앞에 맞출 것 다섯을 짚고, 다 맞으면 「신고해도 됨」과 위하고 전자신고 화면 코드를 돌려준다. 읽기만 — 아무것도 바꾸지 않음.
// ============================================================
var BKFILE_READ_RE_ = /위하고 (신고서|원천세 신고서|종합소득세신고서|법인세 세액조정계산서)/, BKFILE_CLOSED_RE_ = /위하고 (신고서|원천세 신고서|종합소득세신고서|법인세 세액조정계산서)\(마감\)/; // 읽음 줄 글(bkvat·bkwht·bkinc·bkcorp _fromWh_의 note)
var BKFILE_SCREENS_ = [[/^부가가치세 (확정|예정)신고/, '회계', 'SAVQ0101', '부가가치세전자신고'], [/^원천세 신고/, '급여', 'SWER0101', '원천징수 전자신고'], [/^종합소득세 확정신고/, '조정', 'SRER0101', '종합소득세 전자신고'], [/^법인세 신고/, '조정', 'SCIH0101', '법인세 전자신고']];
function bkfile_check_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var sc = null; for (var i = 0; i < BKFILE_SCREENS_.length; i++) if (BKFILE_SCREENS_[i][0].test(x.tax)) { sc = BKFILE_SCREENS_[i]; break; }
  if (!sc) return { ok: false, error: '신고 점검은 부가가치세·원천세·종합소득세·법인세 신고 줄만 합니다(' + x.tax + ')' };
  var read = String(x.read || ''), amt = String(x.amt || '') === '' ? null : Number(String(x.amt).replace(/[^\d.-]/g, '')), today = bk_today_(), checks = [];
  var add = function (ok, t, warn) { checks.push({ ok: ok ? 1 : (warn ? 0 : -1), t: t }); };
  var rd = BKFILE_READ_RE_.test(read), cl = BKFILE_CLOSED_RE_.test(read);
  add(rd, rd ? '위하고 신고서를 읽었습니다' + (amt != null ? ' — 낼 세액 ' + amt.toLocaleString('ko-KR') + '원' : '') : '위하고 신고서를 아직 읽지 않았습니다 — 줄의 「위하고 신고서」를 먼저 누르세요');
  add(cl, cl ?'위하고에서 신고서가 마감되어 있습니다' : '위하고 신고서가 마감 전입니다 — 위하고에서 마감한 뒤 다시 읽으세요');
  var cmp = (typeof bkvat_compare_ === 'function') ? bkvat_compare_(x) : '';
  if (cmp) add(false, '넥스 계산과 다릅니다 — ' + cmp);
  else if (!String(x.calc || '')) add(false, '넥스 계산이 없어 맞대지 못했습니다(줄의 「계산」으로 저장하면 맞댑니다)', true);
  else add(true, '넥스 계산 세액과 위하고 신고서 세액이 맞습니다');
  var chk = String(x.check || '').trim();
  add(!chk, chk ? '진행판 검토 칸에 남은 것: ' + chk.slice(0, 300) : '진행판 검토 칸에 남은 것 없음');
  if (x.due) add(x.due >= today, x.due >= today ? '신고 기한 ' + x.due + '(남은 날 ' + Math.round((new Date(x.due) - new Date(today)) / 864e5) + '일)' : '신고 기한(' + x.due + ')이 지났습니다 — 위하고 전자신고 화면에서 「기한후신고」로 골라야 합니다');
  if (x.stage === '신고' || x.stage === '납부서 전달' || x.stage === '끝') add(false, '진행판 단계가 「' + x.stage + '」입니다 — 이미 신고했는지 위하고 전자신고 화면의 신고상태로 확인하세요', true);
  var ready = checks.every(function (c) { return c.ok !== -1; });
  return { ok: true, ready: ready, checks: checks, name: x.name, tax: x.tax, period: x.period, part: sc[1], code: sc[2], screen: sc[3],
    안내: ready ? '맞출 것이 다 맞았습니다. 「신고 준비」를 누르면 위하고 「' + sc[3] + '」 제작 창까지 열어 드립니다 — ' + (sc[2] === 'SAVQ0101' ? '변환파일 비밀번호·홈택스 자동 전자신고·인증서 암호' : sc[2] === 'SWER0101' ? '변환파일 비밀번호·파일 제작·홈택스 제출' : '전자신고암호·파일저장·홈택스 제출') + '는 세무사님이 직접 누르십니다(넥스는 제출을 누르지 않음).' : '빨간 줄을 먼저 맞추세요. 전자신고 제작·제출은 맞춘 뒤 세무사님이 위하고에서 직접 누르십니다.' };
}
// [2026-12-09 위하고 7단계 신고] 커넥터가 읽은 위하고 부가가치세전자신고 목록의 「신고상태」를 진행판 줄에 적는다.
//  신고 준비(제작 창 열기)는 커넥터 efile, 그 뒤 변환파일 비밀번호·홈택스 자동 전자신고·검증·제출·인증서 암호는 세무사님 손(세무사님 12-09
//  「신고할 수 있는 시스템은 갖추되, 개발단계에서 예제로 신고까지 들어가면 안된다」). 여기서는 읽은 상태를 남기고, 「제출확인」이면 단계 「신고」.
var BKFILE_STATES_ = ['제작오류', '제작완료', '검증오류', '검증완료', '제출오류', '제출확인', '제작안함', '신고완료', '미신고'];
// [2026-12-10 6번] 원천·종소·법인은 위하고 T 수임처관리 › 「신고현황표」의 신고일자·접수증으로 — 신고일자가 있으면 「신고완료」(단계 신고), 없으면 「미신고」
function bkfile_state_(body) {
  body = body || {}; var key = bk_str_(body.key, 200), st = String(body.state || '').trim(), by = String(body.by || '세무사님').slice(0, 20);
  if (BKFILE_STATES_.indexOf(st) < 0) return { ok: false, error: '신고상태 글자가 아닙니다(' + st.slice(0, 20) + ')' };
  return withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    var rep = st === '신고완료' || st === '미신고';
    if (rep ? !/^(원천세|종합소득세|법인세|부가가치세)/.test(y.tax) : !/부가가치세/.test(y.tax)) return { ok: false, error: '이 줄(' + y.tax + ')은 위하고 신고상태 읽기가 없습니다' };
    var det = rep ? [String(body.date || '').slice(0, 20) ? '신고일 ' + String(body.date).slice(0, 20) : '', String(body.receipt || '').trim() ? '접수증 있음' : ''].filter(Boolean).join(' · ') : '';
    var note = (rep ? '위하고 신고현황표 ' : '위하고 전자신고 ') + st + (det ? '(' + det + ')' : '') + ' ' + bk_today_().slice(5);
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 전자신고') !== 0 && s.indexOf('위하고 신고현황표') !== 0; })).join(' / ').slice(0, 1000);
    var staged = false;
    if ((st === '제출확인' || st === '신고완료') && BKCAL_DONE_.indexOf(y.stage) === -1 && BKCAL_STAGES_.indexOf(y.stage) < BKCAL_STAGES_.indexOf('신고')) { y.stage = '신고'; staged = true; }
    y.updated = bk_today_(); y.by = by;
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    try { if (typeof bkwt_log_ === 'function') bkwt_log_(b2, by, rep ? '신고현황표' : '전자신고 상태', y.name, rep ? '신고현황표 ' + y.tax.split(' ')[0] : '부가가치세전자신고', st + (det ? ' ' + det : '')); } catch (e) {}
    return { ok: true, row: y, state: st, staged: staged,
      message: st === '신고완료' ? '위하고 신고현황표에 신고일자가 있습니다 — 진행판 단계를 「신고」로 두었습니다' : st === '미신고' ? '위하고 신고현황표에 신고일자가 아직 없습니다(위하고 「납부서/접수증 수집하기」 전이면 비어 있음)' : st === '제출확인' ? '홈택스 제출확인 — 진행판 단계를 「신고」로 두었습니다(실제 접수는 홈택스 신고현황에서도 확인하세요)' : '신고상태 「' + st + '」를 진행판에 적었습니다' };
  });
}
// 다시 열기 — 기간 폴더의 저장 파일
function bkvat_load_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var base = { ok: true, row: { key: x.key, name: x.name, tax: x.tax, period: x.period, due: x.due, amt: x.amt, calc: x.calc || '' },
    client: { name: o.name || x.name, kind: o.kind || '', vatType: o.vatType || '', bno: o.bno || '', ceo: o.ceo || '', entity: o.entity || '', bizType: o.bizType || '', bizItem: o.bizItem || '', incomeFiling: o.incomeFiling || '', sme: o.sme || '', fiscalEnd: o.fiscalEnd || '' } };
  if (!x.fid) return base;
  try {
    var it = DriveApp.getFolderById(x.fid).getFilesByName(bkvat_fileName_(x, { 세목: /종합소득/.test(x.tax) ? '종합소득세' : /법인세 신고/.test(x.tax) ? '법인세' : /원천세/.test(x.tax) ? '원천세' : /지급명세서 제출|중도퇴사 연말정산/.test(x.tax) ? '연말정산' : '' }));
    if (it.hasNext()) { var f = it.next(); base.saved = JSON.parse(f.getBlob().getDataAsString()); base.fileUrl = f.getUrl(); }
  } catch (e) { base.loadError = String(e && e.message || e).slice(0, 120); }
  return base;
}

// ---- 넥스 ----
// job_lookup kind=bookkeep — 기장 거래처 대장·진행판 읽기(토큰 0)
function bkvat_nexLookup_(input) {
  input = input || {};
  var l = bk_list_({}), rows = (l && l.rows) || [], q = String(input.search || '').trim();
  if (q) rows = rows.filter(function (r) { return String(r.name || '').indexOf(q) !== -1 || String(r.bno || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '@') !== -1; });
  var cal = bkcal_list_({ openOnly: !input.all }), cr = (cal && cal.rows) || [];
  if (q) { var ids = rows.map(function (r) { return r.id; }); cr = cr.filter(function (x) { return ids.indexOf(x.bid) !== -1; }); }
  var fee = []; // [2026-12-04 기장 바] 올해 기장료 미수(고객관리 수금 기록과 맞댄 셈 — BookkeepMore.js)
  try { var fl = typeof bkfee_list_ === 'function' ? bkfee_list_({}) : null, ids2 = rows.map(function (r) { return r.id; }); fee = ((fl && fl.rows) || []).filter(function (f) { return f.unpaid > 0 && ids2.indexOf(f.id) !== -1; }).slice(0, 30).map(function (f) { return { 상호: f.name, 받을돈: f.owed, 받은돈: f.received, 미수: f.unpaid, CMS: f.cms }; }); } catch (e) { fee = [{ error: String(e && e.message || e).slice(0, 80) }]; }
  return { ok: true, 거래처수: rows.length, 기장료미수: fee, 거래처: rows.slice(0, 40).map(function (r) { return { id: r.id, 상호: r.name, 갈래: r.kind, 과세유형: r.vatType, 사업자번호: r.bno, 대표: r.ceo, 사업자종류: r.entity }; }),
    진행판: cr.slice(0, 60).map(function (x) { return { key: x.key, 상호: x.name, 신고: x.tax, 기간: x.period, 기한: x.due, 단계: x.stage, 읽은세액: x.amt, 계산세액: x.calc || '', 검토: x.check || '', 위하고순서: x.flowN ? (x.steps ? x.steps.split(',').length : 0) + '/' + x.flowN + (x.steps ? ' (' + x.steps + ')' : '') : '', 결산점검: x.close || '' }; }),
    안내: '부가세는 biz_vat_calc, 종합소득세는 biz_inc_calc, 법인세는 biz_corp_calc, 원천세는 biz_wht_calc, 근로소득 연말정산(원천징수영수증)은 biz_ye_calc, 4대보험 월 보험료는 biz_ins_calc, 종합부동산세는 biz_jong_calc, 세무조정 한도(기업업무추진비·기부금·업무용승용차)는 biz_adj_calc(엔진 계산, 토큰 0)로 — 머리로 셈하지 않는다(공통원칙 3). 진행판 key를 주면 결과를 그 줄 「계산 세액」과 기간 폴더에 남기고 위하고 서류 세액과 맞댄다.' };
}
// 넥스 도구 biz_vat_calc — 엔진 계산(금융 서버) + key가 있으면 저장·맞대기
// [2026-12-03 B 종소 ④] 넥스 biz_inc_calc — 금융 서버 종합소득세 엔진(BizInc.js), key가 있으면 같은 저장·맞대기 길
function bkinc_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_inc', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  if (r.세목 === '토지등 매매차익예정신고') return r; // [2026-12-17 양코 흡수] 매매업 예정신고(input.매매차익예정) — 결과 그대로, 저장 길 없음
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 공제줄: r.공제줄, 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '종합소득세', inp, r, '넥스'); // [2026-12-08]
  return out;
}
// [2026-12-04 B 법인세 ④] 넥스 biz_corp_calc — 금융 서버 법인세 엔진(BizCorp.js), key가 있으면 같은 저장·맞대기 길
function bkcorp_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_corp', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 가산세줄: r.가산세줄, 토지등줄: r.토지등줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '법인세', inp, r, '넥스'); // [2026-12-08]
  return out;
}
// [2026-12-04 원천세 ④] 넥스 biz_wht_calc — 금융 서버 원천세 엔진(BizWht.js — 원천징수이행상황신고서·근로 간이세액표), key가 있으면 같은 저장·맞대기 길
function bkwht_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; }
  var r = finProxyCall_('fin_biz_wht', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 환급: r.환급, 명세: r.명세, 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  return out;
}
// [2026-12-04 연말정산 ④] 넥스 biz_ye_calc — 금융 서버 연말정산 엔진(BizYe.js — 근로소득 원천징수영수증 ㉑~⑧⓪), key(진행판 「지급명세서 제출」 줄)가 있으면 같은 저장 길
// [2026-12-04 4대보험] 넥스 biz_ins_calc — 금융 서버 4대보험 엔진(BizIns.js), 읽기만(저장은 원천세 계산과 함께 — 화면)
function bkins_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_ins', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  return { ok: true, 세목: r.세목, 판: r.판, 연도: r.연도, 월: r.월, 요약: r.요약, 직원: r.직원, 경고: r.경고, 알림: r.알림 };
}
// [2026-12-04 ㉩] 넥스 biz_adj_calc — 금융 서버 세무조정 한도 엔진(BizAdj.js — 기업업무추진비 23호(갑)·기부금 21호·업무용승용차 29호), 읽기만
function bkadj_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_adj', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  return { ok: true, 세목: r.세목, 판: r.판, 요약: r.요약, 법인세에: r.법인세에, 기업업무추진비: r.기업업무추진비 && { 칸: r.기업업무추진비.칸, 월수: r.기업업무추진비.월수, 요약: r.기업업무추진비.요약 }, 기부금: r.기부금 && { 칸: r.기부금.칸, 이월명세: r.기부금.이월명세, 요약: r.기부금.요약 }, 승용차: r.승용차, 알림: r.알림, 경고: r.경고 };
}
// [2026-12-04 종부세 ④] 넥스 biz_jong_calc — 금융 서버 종부세 엔진(BizJong.js — 서식 31·35호), 읽기만(진행판 줄이 없어 저장 안 함)
function bkjong_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_jong', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 판: r.판, 연도: r.연도, 납세자: r.납세자, 일세대일주택: r.일세대일주택, 주택수: r.주택수, 구분: r.구분, 합계: r.합계, 경고: r.경고, 메모: r.메모, 근거: r.근거, 공동명의비교: r.공동명의비교, 납부유예: r.납부유예, 추징: r.추징, 연도별예상: r.연도별예상 }; // (2026.12.17) 공동명의·납부유예·추징 결과가 넥스에게 안 가던 것도 함께
  if (input.caseId) out.저장 = bkjong_caseSave_(String(input.caseId), String(input.name || '').trim(), inp, r, '넥스');
  return out;
}
// [2026-12-04] 종부 사건 — 계산을 그 사건의 계산 저장본(세액계산결과)에 「종합부동산세」 안 한 줄로(화면 bizcalc.html bzJCaseSave_와 같은 모양).
//  세무사님 「넣어라」 → 「권커푸배」(계획서 종부세_사건세목_계획서_20261204 ㉤). 잠금 안 덧붙이기(세액계산결과추가 — 잇단 저장이 앞 저장본을 덮지 않게)
function bkjong_caseSave_(caseId, name, inp, r, by) {
  var c = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null;
  if (!c) return { error: '사건을 찾지 못했습니다: ' + caseId };
  if (c.세목 !== 'jong') return { error: '세목이 「종부」인 사건에만 저장합니다(이 사건 세목: ' + (c.세목 || '없음') + ')' };
  var S = r.합계 || {}, all = Array.isArray(c.세액계산결과) ? c.세액계산결과 : [];
  var n = all.filter(function (e) { return e && e.세목 === '종합부동산세'; }).length + 1;
  name = (name || ('안 ' + n)).slice(0, 60);
  if (all.some(function (e) { return e && e.세목 === '종합부동산세' && e.안 && e.안.이름 === name; })) name += '(' + n + ')';
  var won = function (v) { return Number(v || 0).toLocaleString('ko-KR'); };
  var lines = [];
  Object.keys(r.구분 || {}).forEach(function (k) { var g = r.구분[k]; if (!g) return; lines.push(k + ' — 공시가격 ' + won(g.공시가격) + ' · 과세표준 ' + won(g.과세표준) + ' · 산출세액 ' + won(g.산출세액) + ' · 결정세액 ' + won(g.결정세액)); });
  lines.push('종부세 결정세액 ' + won(S.결정세액) + ' · 농어촌특별세 ' + won(S.농어촌특별세) + ' · 낼 세액 ' + won(S.합계납부));
  var entry = { id: 'jong_' + Date.now(), 세목: '종합부동산세', 구분: r.연도 + '년도 · ' + name, 계산일: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    최종세액: S.합계납부, 기준일스냅샷: r.연도 + '-06-01', 안: { 이름: name, 누가: by || '넥스' }, 요약: lines.join('\n').slice(0, 3000),
    종부입력: inp, 종부결과: { 판: r.판, 연도: r.연도, 일세대일주택: r.일세대일주택, 주택수: r.주택수, 합계: S, 구분: Object.keys(r.구분 || {}).reduce(function (o, k) { var g = r.구분[k]; if (!g) return o; o[k] = { 공시가격: g.공시가격, 과세표준: g.과세표준, 산출세액: g.산출세액, 결정세액: g.결정세액 }; return o; }, {}), 경고: r.경고 || [] } };
  var up = work_updateCase({ id: caseId, 세액계산결과추가: entry });
  if (!up || up.success === false) return { error: '저장 실패: ' + ((up && up.message) || '사건 행을 못 고침') };
  try { if (typeof caseProcLog_ === 'function') caseProcLog_(caseId, { by: by || '넥스', what: '세액계산 저장', key: entry.id, detail: '종합부동산세 ' + r.연도 + '년도 「' + name + '」 낼 세액 ' + won(S.합계납부) + '원' }); } catch (e) {}
  return { ok: true, id: entry.id, 안: name, 최종세액: S.합계납부 };
}
// [2026-12-08] 부가·종소·법인 사건 — 계산을 그 사건의 계산 저장본(세액계산결과)에 안 한 줄로(화면 bizcalc.html bzCaseSave_와 같은 모양).
//  세무사님 「서비스는 기존 서비스의 확대」 → 「권장대로 하고 커푸배하라」(계획서 세목서비스_기장대행_다시짜기_계획서_20261208 3절). 기장 진행판 줄 저장(bkvat_save_)과는 다른 자리
var BKBIZ_CASE_TAX_ = { 부가가치세: { vat: 1, business: 1 }, 종합소득세: { income: 1, business: 1 }, 법인세: { corp: 1, business: 1 } };
function bkbiz_periodLabel_(taxName, inp) {
  var P = (inp && inp.기간) || {};
  if (taxName === '부가가치세') return (P.연 || '') + '년' + (inp && inp.갈래 === '간이' ? '' : ' ' + (P.기 || 1) + '기') + ' ' + (P.구분 || '확정') + (inp && inp.갈래 === '간이' ? '(간이)' : '');
  if (taxName === '종합소득세') return (P.연 || '') + '년 귀속 ' + (P.구분 || '확정');
  return (P.개시일 || '') + '~' + (P.종료일 || '') + ' 사업연도';
}
function bkbiz_caseSave_(caseId, name, taxName, inp, r, by) {
  var c = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null;
  if (!c) return { error: '사건을 찾지 못했습니다: ' + caseId };
  if (!BKBIZ_CASE_TAX_[taxName]) return { error: '저장할 수 없는 세목: ' + taxName }; // 사건 세목과 달라도 저장(세목 비교 자문 — 공통원칙 「사건은 맥락이지 도구의 한계가 아니다」)
  var S = r.요약 || {}, all = Array.isArray(c.세액계산결과) ? c.세액계산결과 : [];
  var n = all.filter(function (e) { return e && e.세목 === taxName; }).length + 1;
  name = (name || ('안 ' + n)).slice(0, 60);
  if (all.some(function (e) { return e && e.세목 === taxName && e.안 && e.안.이름 === name; })) name += '(' + n + ')';
  var won = function (v) { return Number(v || 0).toLocaleString('ko-KR'); };
  var lines = Object.keys(S).filter(function (k) { return typeof S[k] === 'number' && S[k]; }).map(function (k) { return k + ': ' + won(S[k]); });
  var entry = { id: 'biz_' + Date.now(), 세목: taxName, 구분: bkbiz_periodLabel_(taxName, inp) + ' · ' + name, 계산일: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    최종세액: Math.round(Number(S.낼세액) || 0), 안: { 이름: name, 누가: by || '넥스' }, 요약: lines.join('\n').slice(0, 3000), 사업입력: inp, 사업결과: { 판: r.판, 갈래: r.갈래 || inp.갈래 || '', 요약: S, 경고: r.경고 || [] } };
  var up = work_updateCase({ id: caseId, 세액계산결과추가: entry });
  if (!up || up.success === false) return { error: '저장 실패: ' + ((up && up.message) || '사건 행을 못 고침') };
  try { if (typeof caseProcLog_ === 'function') caseProcLog_(caseId, { by: by || '넥스', what: '세액계산 저장', key: entry.id, detail: taxName + ' ' + entry.구분 + ' 낼 세액 ' + won(entry.최종세액) + '원' }); } catch (e) {}
  return { ok: true, id: entry.id, 안: name, 최종세액: entry.최종세액 };
}
function bkye_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; }
  var r = finProxyCall_('fin_biz_ye', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || (r && r.경고 && r.경고[0]) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 합계: r.합계, 알림: r.알림, 판: r.판,
    직원: (r.직원 || []).map(function (p) { return p.ok ? { 이름: p.이름, 방식: p.방식, 견줌: p.견줌 || null, 요약: p.요약, 세액명세: p.세액명세, 칸: bkvat_nonZero_(p.칸), 알림: p.알림, 경고: p.경고 } : { 이름: p.이름, error: p.error }; }) };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName } : { error: s && s.error };
  }
  return out;
}
function bkvat_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_vat', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 갈래: r.갈래, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '부가가치세', inp, r, '넥스'); // [2026-12-08]
  return out;
}

