// ============================================================
// [2026.12.03] 기장 거래처 — 위하고에 넣을 엑셀 만들기(계획서 기장조정_위하고_계획서_20261203.html 6절 A 라)
// ------------------------------------------------------------
// 세무사님 12-03 「권장대로, 커푸배」 → 「계속」. 진행판 줄의 「위하고 엑셀」 단추가 그 기간 폴더 번호로 부른다(화면이 이 서버를 바로 부름 — job 서버를 거치면 바깥 호출 60초에 걸림).
//  · 통장: 기간 폴더의 은행 거래내역(엑셀·PDF·사진·압축)을 상속 합치기와 같은 읽기(finReadOne_)로 읽어 계좌마다 엑셀 하나.
//    위하고 T 「전표관리 › 자동전표처리 › 통장 › 기능모음 › 엑셀서식 불러오기」는 엑셀 머리글을 위하고 칸에 짝짓는 단계가 있어 칸 차례가 자유롭다
//    (wehagothelp.zendesk.com 「[통장] 엑셀 업로드 방법」 그림 — 위하고 칸 1.거래일자 2.적요 3.내용 4.입금액 5.출금액 6.잔액, 견본 엑셀 머리글 거래일시·적요·내용·입금액·출금액·잔액·취급점·비고).
//    그래서 위하고 칸 이름·차례 그대로 쓰고, 비고 칸에 성격 짐작(분개 참고)을 넣는다.
//  · 신용카드: 위하고 T 「신용카드 › 엑셀서식내려받기」 서식(같은 도움말 「[신용카드] 엑셀 업로드 방법」 그림 — 매입 서식 머리글
//    거래일자·거래처(가맹점명)·사업자번호·품명·유형·공급가액·세액·봉사료·합계·공제여부·거래구분, 붉은 글 = 거래일자·합계, 날짜 20190701 모양)에 맞춰 한 파일.
//    [2026-12-05] 그 도움말 글(articles/360000336922)은 2026-07-23에 고쳐졌는데도 같은 서식 그림·같은 차례(엑셀서식내려받기 → 기입 → 서식불러오기)를 그대로 싣고,
//    위하고 공지·업데이트 내역에 신용카드 엑셀 서식이 바뀌었다는 글이 없어 지금 서식으로 본다. 불러오기에서 칸이 안 맞는다고 나오면 위하고에서 서식을 내려받아 맞댄다
//    (위하고 새 공지는 밤 감시 envWatchWehago_가 알려 줌 — gs-backend/WehagoKb.js).
//    유형·공제여부는 비워 둔다(세무사님 판단 — 위하고에서 정함).
//  · 만든 파일 이름은 「위하고_」로 시작 — 다음에 다시 만들 때 앞 판을 휴지통으로 보내고(이 도구가 만든 파일만) 읽을 때는 건너뜀.
// 0원(GAS만). 고객 자료를 바깥 AI로 보내지 않는다.
// ============================================================
var FIN_BK_OUT_ = '위하고_';
var FIN_BK_BANK_HEAD_ = ['거래일자', '적요', '내용', '입금액', '출금액', '잔액', '취급점', '비고'];
// [2026-12-09] 위하고 신용카드 화면(SAAC0105) 「엑셀서식 내려받기」로 지금 서식을 직접 읽으니 13칸 — 합계 뒤에 차변계정코드·대변계정코드가 있다(예전 도움말 그림 11칸은 옛 서식). 두 칸은 비워 둔다(위하고 추천계정·넥스 「계정 넣을 안」이 채움)
var FIN_BK_CARD_HEAD_ = ['거래일자', '거래처(가맹점명)', '사업자번호', '품명', '유형', '공급가액', '세액', '봉사료', '합계', '차변계정코드', '대변계정코드', '공제여부', '거래구분'];

// ---------- 성격 짐작(통장 줄 — 위하고 분개 참고) ----------
// 상속 분석의 낱말(finRvNatureWord_) 앞에 사업 통장에서 자주 나오는 낱말을 먼저 본다
function finBkNature_(r) {
  var s = [r.적요, r.내용, r.취급점].join(' '), o = r.출금 > 0, i = r.입금 > 0;
  if (o && /급여|월급|상여|임금|알바|아르바이트/.test(s)) return '급여';
  if (o && /국민연금|건강보험|고용보험|산재|사회보험|4대보험|근로복지/.test(s)) return '4대보험';
  if (o && /부가세|부가가치세|원천세|종소세|종합소득세|법인세|지방소득세|국세|지방세|세무서|홈택스|위택스/.test(s)) return '세금';
  if (o && /임대료|월세|임차료|관리비/.test(s)) return '임차료·관리비';
  if (o && /카드/.test(s)) return '카드대금';
  if (i && /카드|BC|KB국민|신한|삼성|현대|롯데|하나|NH|우리카드|비씨/.test(s) && /입금|정산|매출/.test(s)) return '카드 매출 입금';
  if (i && /배민|배달의민족|요기요|쿠팡이츠|쿠팡|네이버|스마트스토어|11번가|지마켓|옥션|정산/.test(s)) return '플랫폼 정산 입금';
  if (/대출|이자|원리금|상환/.test(s)) return o ? '대출 상환·이자' : '대출받은 돈·이자';
  var w = '';
  try { if (typeof finRvNatureWord_ === 'function') w = finRvNatureWord_({ out: r.출금 || 0, in: r.입금 || 0 }, s); } catch (e) { w = ''; }
  return w;
}

// ---------- 통장: 읽은 덩어리 → 계좌마다 위하고 줄 ----------
function finBkAcctKey_(b) { return (b.기관 || '은행') + '|' + (b.끝4 || '----'); }
function finBkBank_(blocks) {
  var acc = {};
  blocks.forEach(function (b) {
    if (!b || !(b.rows || []).length) return;
    var k = finBkAcctKey_(b), a = acc[k] || (acc[k] = { 기관: b.기관 || '', 끝4: b.끝4 || '', 계좌: b.계좌 || '', 예금주: b.예금주 || '', rows: [], seen: {}, 파일: [] });
    if (b._file && a.파일.indexOf(b._file) === -1) a.파일.push(b._file);
    b.rows.forEach(function (r) {
      var id = [r.d, r.t, r.입금 || 0, r.출금 || 0, r.잔액 == null ? '' : r.잔액].join('|');
      if (a.seen[id]) return; a.seen[id] = 1;
      var std = r.std || {};
      var row = {
        d: r.d, t: r.t || '',
        적요: String(std.내용 || std.거래구분 || '').trim(),
        내용: [std.상대, std.상대은행 && std.상대계좌 ? std.상대은행 + ' ' + std.상대계좌 : (std.상대은행 || std.상대계좌 || ''), std.내용 && std.거래구분 ? std.거래구분 : ''].filter(function (x) { return x && String(x).trim(); }).join(' · '),
        입금: Number(r.입금) || 0, 출금: Number(r.출금) || 0, 잔액: r.잔액 == null || r.잔액 === '' ? '' : Number(r.잔액),
        취급점: String(std.거래점 || '').trim(), 메모: String(std.메모 || '').trim(), 검산: r.검산 !== false, 왜: r.왜 || ''
      };
      a.rows.push(row);
    });
  });
  return Object.keys(acc).map(function (k) {
    var a = acc[k];
    a.rows.sort(function (x, y) { return (x.d + x.t).localeCompare(y.d + y.t); });
    var bad = 0;
    a.out = a.rows.map(function (r) {
      var nat = finBkNature_(r), note = [nat ? '(짐작) ' + nat : '', r.메모, r.검산 ? '' : '⚠ ' + (r.왜 || '잔액 검산 안 맞음')].filter(String).join(' · ');
      if (!r.검산) bad++;
      return [r.d, r.적요, r.내용, r.입금 || '', r.출금 || '', r.잔액, r.취급점, note];
    });
    a.from = a.rows.length ? a.rows[0].d : ''; a.to = a.rows.length ? a.rows[a.rows.length - 1].d : ''; a.bad = bad;
    delete a.seen;
    return a;
  }).filter(function (a) { return a.rows.length; });
}

// ---------- 신용카드: 카드사 사용내역 엑셀 → 위하고 신용카드 매입 서식 ----------
function finBkKey_(h) { return String(h == null ? '' : h).replace(/\s+/g, '').replace(/\((원|₩|KRW)\)$/, ''); }
function finBkCardMap_(hdr) {
  var m = {}, k = hdr.map(finBkKey_);
  var find = function (re, not) { for (var i = 0; i < k.length; i++) if (k[i] && re.test(k[i]) && !(not && not.test(k[i]))) return i; return -1; };
  m.d = find(/^(이용일자?|이용일시|승인일자?|승인일시|거래일자?|거래일시|사용일자?|사용일시|매출일자?)$/);
  if (m.d < 0) m.d = find(/(이용|승인|거래|사용|매출)(일|날짜)/, /결제|청구|입금/);
  m.who = find(/^(가맹점명?|이용가맹점|가맹점이름|이용처|사용처|상호|가맹점명칭)$/);
  if (m.who < 0) m.who = find(/가맹점|이용처|사용처/, /번호|주소|업종|사업자|전화/);
  m.biz = find(/사업자(등록)?번호/);
  m.amt = find(/^(이용금액|승인금액|결제금액|사용금액|매출금액|거래금액|합계금액|합계|금액|이용액)$/);
  if (m.amt < 0) m.amt = find(/(이용|승인|사용|결제|거래)금액/, /원금|수수료|할부|포인트|해외/);
  m.sup = find(/^공급가액?$/); m.vat = find(/^(부가세|부가가치세|세액|VAT)$/i); m.svc = find(/^봉사료$/);
  m.kind = find(/^(승인구분|취소여부|거래구분|매출구분|상태|구분|이용구분|취소구분)$/);
  m.item = find(/^(품명|상품명|업종|가맹점업종)$/);
  m.card = find(/^(카드번호|이용카드|카드명|카드)$/);
  return m;
}
function finBkNum_(v) { var s = String(v == null ? '' : v).replace(/[,\s원₩]/g, ''); if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; }
function finBkYmd_(v) {
  var s = String(v == null ? '' : v).trim(), m = /(20\d{2})[.\-\/년\s]*(\d{1,2})[.\-\/월\s]*(\d{1,2})/.exec(s) || /^(20\d{2})(\d{2})(\d{2})/.exec(s.replace(/\D/g, ''));
  if (!m) return '';
  var mo = +m[2], da = +m[3]; if (mo < 1 || mo > 12 || da < 1 || da > 31) return '';
  return m[1] + ('0' + mo).slice(-2) + ('0' + da).slice(-2);
}
// 시트 하나에서 카드 줄을 찾는다(머리글은 위 20줄 안 — 날짜·가맹점·금액이 다 있는 줄)
function finBkCard_(rows) {
  rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return String(c == null ? '' : c).trim(); }); });
  var hi = -1, m = null;
  for (var i = 0; i < Math.min(rows.length, 20); i++) { var mm = finBkCardMap_(rows[i]); if (mm.d >= 0 && mm.who >= 0 && mm.amt >= 0) { hi = i; m = mm; break; } }
  if (hi < 0) return null;
  var out = [], skip = 0;
  for (var j = hi + 1; j < rows.length; j++) {
    var r = rows[j], d = finBkYmd_(r[m.d]), amt = finBkNum_(r[m.amt]), who = String(r[m.who] || '').trim();
    if (!d || amt === null || !who) { if (r.join('').trim()) skip++; continue; }
    if (/^(합계|소계|총계|계)$/.test(who.replace(/\s/g, ''))) continue;
    var kind = m.kind >= 0 ? String(r[m.kind] || '') : '', cancel = /취소|반품|환불/.test(kind) || amt < 0;
    var biz = m.biz >= 0 ? String(r[m.biz] || '').replace(/[^\d]/g, '') : '';
    if (biz.length === 10) biz = biz.slice(0, 3) + '-' + biz.slice(3, 5) + '-' + biz.slice(5); else biz = m.biz >= 0 ? String(r[m.biz] || '').trim() : '';
    var sup = m.sup >= 0 ? finBkNum_(r[m.sup]) : null, vat = m.vat >= 0 ? finBkNum_(r[m.vat]) : null, svc = m.svc >= 0 ? finBkNum_(r[m.svc]) : null;
    out.push([d, who, biz, m.item >= 0 ? String(r[m.item] || '') : '', '', sup == null ? '' : sup, vat == null ? '' : vat, svc == null ? '' : svc, amt, '', '', '', cancel ? '취소' : '승인']);
  }
  return { rows: out, skip: skip, 머리줄: hi + 1, 카드: m.card >= 0 };
}

// ---------- 엑셀 파일 만들기(구글 시트 → xlsx로 내보내 폴더에) ----------
function finBkWriteXlsx_(folder, name, head, rows, widths) {
  var old = folder.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var ss = SpreadsheetApp.create('_fin_bk_tmp_' + Date.now()), id = ss.getId();
  try {
    var sh = ss.getSheets()[0]; sh.setName('위하고');
    var all = [head].concat(rows);
    sh.getRange(1, 1, all.length, head.length).setNumberFormat('@').setValues(all.map(function (r) { return r.map(function (v) { return v === null || v === undefined ? '' : String(v); }); }));
    // 금액 칸은 숫자로(위하고가 글자 금액을 못 읽을 수 있음)
    head.forEach(function (h, c) {
      if (!/입금액|출금액|잔액|공급가액|세액|봉사료|합계/.test(h) || rows.length === 0) return;
      var vals = rows.map(function (r) { var n = finBkNum_(r[c]); return [n === null ? '' : n]; });
      sh.getRange(2, c + 1, rows.length, 1).setNumberFormat('#,##0').setValues(vals);
    });
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#e8eef7');
    (widths || []).forEach(function (w, c) { try { sh.setColumnWidth(c + 1, w); } catch (e) {} });
    sh.setFrozenRows(1);
    SpreadsheetApp.flush();
    var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('엑셀로 내보내기 실패(HTTP ' + res.getResponseCode() + ')');
    var f = folder.createFile(res.getBlob().setName(name));
    return { 파일: name, id: f.getId(), url: f.getUrl() };
  } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
}

// ---------- 입구 ----------
function finBkWehago_(b) {
  var folder;
  try { folder = DriveApp.getFolderById(String(b && b.folderId || '')); } catch (e) { return { error: '기간 폴더를 찾지 못했습니다.' }; }
  var label = String(b.label || folder.getName()).replace(/[\\/:*?"<>|]/g, '_').slice(0, 60), started = Date.now();
  var it = folder.getFiles(), files = [], blocks = [], card = [], cardFiles = [], notes = [];
  while (it.hasNext()) {
    var f = it.next(), name = f.getName(), mime = f.getMimeType();
    if (name.indexOf(FIN_BK_OUT_) === 0 || /^_/.test(name)) continue;
    if (mime === MimeType.GOOGLE_DOCS || mime === MimeType.FOLDER) continue;
    if (Date.now() - started > 240000) { files.push({ 이름: name, 상태: '못 읽음', 왜: '시간(4분) — 다시 누르면 이어서' }); continue; }
    var src = { id: f.getId(), name: name, mimeType: mime, modified: f.getLastUpdated().getTime() };
    var res = finReadOne_(src, '', 0), flat = [res];
    (res.inner || []).forEach(function (x) { flat.push(x); });
    var took = 0, cardTook = 0;
    flat.forEach(function (x) {
      (x.blocks || []).forEach(function (bl) { bl._file = name; blocks.push(bl); took += (bl.rows || []).length; });
    });
    // 은행 줄이 아니면 카드 사용내역인지 본다(엑셀만)
    if (!took && (FIN_SHEET_EXT_RE_.test(name) || mime === MimeType.GOOGLE_SHEETS)) {
      try {
        bankReadFile_(src.id).sheets.forEach(function (s) { var c = finBkCard_(s.rows); if (c && c.rows.length) { c.rows.forEach(function (r) { card.push(r); }); cardTook += c.rows.length; } });
      } catch (e) { notes.push(name + ': ' + String(e && e.message || e).slice(0, 80)); }
      if (cardTook) cardFiles.push(name);
    }
    files.push({ 이름: name, 상태: took ? '통장 ' + took + '줄' : cardTook ? '카드 ' + cardTook + '줄' : (res.status === 'locked' ? '암호' : '안 씀'), 왜: took || cardTook ? '' : (res.why || '') });
  }
  var acc = finBkBank_(blocks), made = [];
  acc.forEach(function (a) {
    var nm = FIN_BK_OUT_ + '통장_' + (a.기관 || '은행') + (a.끝4 ? '_' + a.끝4 : '') + '_' + label + '.xlsx';
    var w = finBkWriteXlsx_(folder, nm, FIN_BK_BANK_HEAD_, a.out, [90, 160, 220, 100, 100, 110, 90, 260]);
    made.push({ 갈래: '통장', 기관: a.기관, 끝4: a.끝4, 줄: a.out.length, 기간: a.from + '~' + a.to, 검산경고: a.bad, 파일: w.파일, url: w.url, 원본: a.파일 });
  });
  if (card.length) {
    card.sort(function (x, y) { return String(x[0]).localeCompare(String(y[0])); });
    var cw = finBkWriteXlsx_(folder, FIN_BK_OUT_ + '신용카드_매입_' + label + '.xlsx', FIN_BK_CARD_HEAD_, card, [80, 200, 110, 120, 50, 90, 80, 70, 90, 90, 90, 70, 70]);
    made.push({ 갈래: '신용카드 매입', 줄: card.length, 파일: cw.파일, url: cw.url, 원본: cardFiles });
  }
  return { ok: true, 만든: made, 파일: files, 알림: notes, 폴더: folder.getUrl() };
}
