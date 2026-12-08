// [2026-11-25] 현금영수증 사진 문자 — 세무사님 "단순 상담고객에게 현금영수증을 보내주어야 하는데, 문자메시지로 보내주어야 한다 …
//  단순상담고객은 카카오채널로 보내줄 수가 없어서 일일이 화면을 캡쳐하여 그림파일로 저장한다음 카카오로 나에게 보내기 한 다음
//  스마트폰에서 다운로드한 다음에 문자메시지로 보내주고 있다. 이 것을 넥스시스템에서 직접 보내주는 것을 구현해 달라"
//  / "단순고객의 현금영수증은 고객사건폴더아래 <1 상담사건>폴더에 현금영수증 pdf파일을 저장하고 있다"
//  / "현금영수증을 발급하여 폴더에 저장하고 나서 문자메시지를 보내주어야 하는데, 수금관리에는 바로 보이지 않잖아?" → "그렇게 하자"
//  계획서 docs/_기록/현금영수증_사진문자_계획서_20261125.html(둘째 판, 세무사님 "권장대로 하자").
//
//  차례: ① 목록 — 「1 상담사건」(하위 폴더 포함)의 현금영수증 PDF를 최근 것부터(수금 기록 전이라도 폴더에 저장한 바로 그때 보인다)
//        ② 준비 — 고른 파일 하나를 판독(금액·날짜·발행처, 비용 0원)하고 받는 번호를 찾고 PDF를 화면에 넘김(화면이 첫 쪽을 JPG로 만든다)
//        ③ 보내기 — 솔라피 사진 문자(사진 올리기 storage/v1/files → messages/v4/send의 imageId). 성공하면 그 영수증을 수금에 바로 적고
//          (receipt_logGroup_ — 밤 2시·「확인」 훑기와 같은 판정·같은 「기록함」 표시라 두 번 세지 않는다) 상담 기록에 한 줄.
//  솔라피 사진 문자: 사진 200KB까지·JPG, 한 통 110원(2026-11-25 솔라피 요금표·공식 SDK 원본으로 확인).
//  예전(2026.09.18) "SOLAPI 문자는 텍스트만 지원"이라 적고 공유 링크로 대신한 것은 틀린 판단이었다(Code.js client_sendSms 주석).

var RSMS_SENT_PROP_ = 'netax_receipt_sms';      // 파일에 붙이는 「보냄」 표시(보낸 시각 yyyy-MM-dd HH:mm)
var RSMS_MAX_IMAGE_BYTES_ = 200 * 1024;          // 솔라피 사진 문자 한도
// [2026-11-28] 이름에 「현금영수증」이 없어도(「○○_양도비용_신고수수료」 등) 앞머리 「고객명_」을 고객명으로 — 영수증인지는 목록 조건(receipt_scanQuery_)·수금 기록 때 글자로 가린다
var RSMS_NAME_RE_ = /^(.+?)_/;

function receiptSms_doPost_(body) {
  switch (body.action) {
    case 'receipt_sms_list': return receiptSms_list_();
    case 'receipt_sms_prepare': return receiptSms_prepare_(body);
    case 'receipt_sms_send': return receiptSms_send_(body);
    case 'receipt_sms_status': return receiptSms_status_(body); // [2026-11-26] 도착 결과(ReceiptSmsTrack.js)
  }
  return { success: false, message: '알 수 없는 작업' };
}

// [2026-12-08] 세무사님 「고치고 커푸배」 — 영수증을 두는 자리를 「1 상담사건」에서 사건 폴더까지로 넓히고, 이름 차례를 둘 다 읽는다.
//  ① 사건이 등록된 고객의 영수증은 사건 폴더에 두시는데(「○○(○○)_양도_자문」 등) 목록이 「1 상담사건」만 찾아 안 나왔다.
//  ② 「현금영수증_고객명」 차례 이름은 고객명이 「현금영수증」으로 읽혔다(receipt_nameFromFile_).
//  자리 판정: 파일의 위 폴더를 다섯 단계까지 올라가며 「1 상담사건」(상담)이나 작업관리의 사건 폴더(사건)를 만나면 그 자리.
//  이름이 「_」로 시작하는 폴더(_원본사진·_나누기전·_이전판 등 시스템 보관 폴더) 안의 파일은 목록에 넣지 않는다.
function receiptSms_ctx_() {
  const root = getConsultSharedFolder_();
  const ctx = { rootId: root ? root.getId() : '', cases: {}, cache: {}, memo: receiptSms_memoLoad_(), memoDirty: false, asked: 0 };
  try {
    const data = work_getSheet_().getDataRange().getValues();
    const col = work_colMap_(data[0]);
    for (let i = 1; i < data.length; i++) {
      const fid = data[i][col.폴더ID];
      if (fid) ctx.cases[fid] = { folderId: String(fid), 고객명: String(data[i][col.고객명] || '').trim(), 고객ID: data[i][col.고객ID] || '', caseId: data[i][col.id] || '' };
    }
  } catch (e) { console.error('영수증 문자: 사건 목록 읽기 실패 ' + e.message); }
  return ctx;
}
// 폴더 하나의 자리 — { where: 'consult' } / { where: 'case', info } / null(둘 다 아님·보관 폴더 안)
// [2026-12-08] 세무사님 「17초는 너무 길다」 — 폴더 자리를 물을 때마다 드라이브에 폴더를 하나씩 물어 약 10초가 더 걸렸다.
//  한 번 알아낸 폴더 자리를 서버 기억(캐시)에 둔다: 사건·상담 안은 6시간, 「둘 다 아님」은 30분(그사이 사건으로 등록될 수 있어 짧게).
//  기억에는 폴더 번호만 둔다(C = 상담, 사건 폴더 번호, - = 둘 다 아님) — 고객 이름은 늘 작업관리에서 새로 읽는다.
function receiptSms_memoLoad_() {
  const out = {};
  // [2026-12-08] 사건·상담 안으로 판정된 폴더는 서버 속성에도 둔다(기한 없음) — 캐시는 6시간이면 지워져, 몇 시간 만에 여시면 다시 16초가 걸렸다(운영에서 잼).
  //  사건 폴더 안의 하위 폴더는 자리가 바뀌지 않고, 사건이 목록에서 빠지면 기억이 있어도 사건으로 치지 않는다(receiptSms_placeOfFolder_).
  try {
    if (typeof PropertiesService !== 'undefined') { const s = PropertiesService.getScriptProperties().getProperty('RSMS_PLACE_POS'); if (s) { const o = JSON.parse(s); Object.keys(o).forEach(function (id) { out[id] = o[id]; }); } }
  } catch (e) { /* 못 읽으면 캐시·드라이브로 */ }
  try {
    if (typeof CacheService === 'undefined') return out;
    const got = CacheService.getScriptCache().getAll(['rsms_place_pos', 'rsms_place_neg']);
    ['rsms_place_pos', 'rsms_place_neg'].forEach(function (k) { if (got[k]) { const o = JSON.parse(got[k]); Object.keys(o).forEach(function (id) { out[id] = o[id]; }); } });
  } catch (e) { /* 기억을 못 읽으면 드라이브에 다시 묻는다 */ }
  return out;
}
function receiptSms_memoSave_(ctx) {
  if (!ctx || !ctx.memoDirty) return;
  try {
    if (typeof CacheService === 'undefined') return;
    const pos = {}, neg = {};
    Object.keys(ctx.memo).slice(-1200).forEach(function (id) { if (ctx.memo[id] === '-') neg[id] = '-'; else pos[id] = ctx.memo[id]; });
    const c = CacheService.getScriptCache();
    c.put('rsms_place_pos', JSON.stringify(pos), 21600);
    c.put('rsms_place_neg', JSON.stringify(neg), 1800);
    ctx.memoDirty = false;
    if (ctx.memoPosNew && typeof PropertiesService !== 'undefined') {
      const keep = {}; let size = 2;
      Object.keys(pos).reverse().some(function (id) { const add = id.length + String(pos[id]).length + 6; if (size + add > 8000) return true; keep[id] = pos[id]; size += add; return false; });
      PropertiesService.getScriptProperties().setProperty('RSMS_PLACE_POS', JSON.stringify(keep));
      ctx.memoPosNew = false;
    }
  } catch (e) { /* 못 적어도 목록은 그대로 */ }
}
function receiptSms_placeOfFolder_(folderId, ctx, depth) {
  if (!folderId) return null;
  if (Object.prototype.hasOwnProperty.call(ctx.cache, folderId)) return ctx.cache[folderId];
  let out = null;
  if (ctx.rootId && folderId === ctx.rootId) out = { where: 'consult' };
  else if (ctx.cases[folderId]) out = { where: 'case', info: ctx.cases[folderId] };
  else if (ctx.memo && ctx.memo[folderId] === 'C') out = { where: 'consult' };
  else if (ctx.memo && ctx.memo[folderId] === '-') out = null;
  else if (ctx.memo && ctx.memo[folderId] && ctx.cases[ctx.memo[folderId]]) out = { where: 'case', info: ctx.cases[ctx.memo[folderId]] };
  else if ((depth || 0) < 5) {
    try {
      ctx.asked = (ctx.asked || 0) + 1;
      const fo = Drive.Files.get(folderId, { fields: 'id,name,parents' });
      if (fo && String(fo.name || '').charAt(0) !== '_' && fo.parents && fo.parents.length) out = receiptSms_placeOfFolder_(fo.parents[0], ctx, (depth || 0) + 1);
    } catch (e) { out = null; }
    if (ctx.memo) { ctx.memo[folderId] = out ? (out.where === 'consult' ? 'C' : out.info.folderId) : '-'; ctx.memoDirty = true; if (out) ctx.memoPosNew = true; }
  }
  ctx.cache[folderId] = out;
  return out;
}
function receiptSms_place_(file, ctx) {
  const ps = file.parents || [];
  for (let i = 0; i < ps.length; i++) { const p = receiptSms_placeOfFolder_(ps[i], ctx, 0); if (p) return p; }
  return null;
}
// 파일 이름에서 고객명 — 「현금영수증」이 든 이름은 두 차례 모두(receipt_nameFromFile_), 없는 이름은 앞머리 「고객명_」(11-28)
function receiptSms_nameOf_(fileName) {
  const n = String(fileName || '');
  if (/현금영수증/.test(n)) return receipt_nameFromFile_(n);
  const m = n.match(RSMS_NAME_RE_);
  return m ? m[1].trim() : '';
}

// 파일이 「1 상담사건」이나 사건 폴더 안에 있는지 — 그 밖의 파일은 보내지 않는다
function receiptSms_checkFile_(fileId, ctx) {
  const f = Drive.Files.get(fileId, { fields: 'id,name,mimeType,parents,modifiedTime,appProperties,trashed' });
  if (!f || f.trashed) throw new Error('파일을 찾을 수 없습니다(휴지통으로 갔을 수 있습니다).');
  const place = receiptSms_place_(f, ctx);
  if (!place) throw new Error('「1 상담사건」 폴더나 사건 폴더의 영수증만 보낼 수 있습니다.');
  f.place = place;
  receiptSms_memoSave_(ctx);
  return f;
}

function receiptSms_when_(iso) {
  try { return Utilities.formatDate(new Date(iso), 'Asia/Seoul', 'MM-dd HH:mm'); } catch (e) { return ''; }
}

// ① 목록 — 최근 저장한 것부터 50개(「1 상담사건」 + 사건 폴더)
function receiptSms_list_() {
  const tA = Date.now();
  const ctx = receiptSms_ctx_();
  if (!ctx.rootId) return { success: false, message: '「1 상담사건」 폴더를 찾지 못했습니다.' };
  // [2026-12-08] 최근 석 달 안에 저장한 것만 받는다(예전 것까지 다 받아 와 50개를 고르던 것) — 보낼 영수증은 방금 저장한 것이다.
  //  날짜 조건을 드라이브가 받지 않으면(글자 검색과 함께 못 쓰는 조건이 또 있을 수 있다) 날짜 없이 다시 묻는다 — 목록이 통째로 죽지 않게.
  const since = new Date(Date.now() - 92 * 86400000).toISOString().slice(0, 19);
  let q = receipt_scanQuery_("createdTime > '" + since + "'", true);
  const tB = Date.now();
  // [2026-12-08] 세무사님 화면 "목록을 읽지 못했습니다 … Sorting is not supported for queries with fullText terms" —
  //  11-28에 조건(receipt_scanQuery_)에 글자 검색(fullText)을 넣고 정렬(orderBy)을 그대로 둬 드라이브가 목록 요청을 통째로 거절했다.
  //  정렬은 드라이브에 맡기지 않는다 — 끝까지 받아(쪽마다 200개·10쪽까지) 여기서 저장 시각 순으로 세워 최근 50개.
  let all = [], pageToken = '';
  for (let p = 0; p < 10; p++) {
    const arg = { q: q, pageSize: 200, fields: 'nextPageToken,files(id,name,parents,createdTime,modifiedTime,appProperties)' };
    if (pageToken) arg.pageToken = pageToken;
    let res;
    try { res = Drive.Files.list(arg); }
    catch (e) {
      if (p > 0 || q.indexOf('createdTime') === -1) throw e;
      q = receipt_scanQuery_('', true); arg.q = q; res = Drive.Files.list(arg);
    }
    all = all.concat(res.files || []);
    pageToken = res.nextPageToken || '';
    if (!pageToken) break;
  }
  const seenIds = {};
  all = all.filter(function (f) { if (seenIds[f.id]) return false; seenIds[f.id] = true; return true; });
  all.sort(function (a, b) { return String(b.createdTime || b.modifiedTime || '').localeCompare(String(a.createdTime || a.modifiedTime || '')); });
  const files = [];
  const t0 = Date.now();
  const found = all.length;
  for (let i = 0; i < all.length && files.length < 50; i++) {
    if (Date.now() - t0 > 40000) break; // 폴더 자리를 묻는 데 너무 오래 걸리면 여기까지만(최근 것부터라 위쪽은 이미 담김)
    const f = all[i], ap = f.appProperties || {};
    const place = receiptSms_place_(f, ctx);
    if (!place) continue;
    const logged = ap.netax_receipt_logged;
    // 사건 폴더에는 남이 발행한 영수증(감정평가·법무사 수수료 등)도 있다 — 수금 훑기가 「이 사무소 발행 아님」·「현금영수증 아님」으로 가려 둔 것은 뺀다
    if (place.where === 'case' && logged && logged !== 'true') continue;
    files.push({
      id: f.id, name: f.name,
      고객명: place.where === 'case' ? place.info.고객명 : receiptSms_nameOf_(f.name),
      자리: place.where === 'case' ? '사건' : '상담',
      저장: receiptSms_when_(f.createdTime || f.modifiedTime),
      보냄: ap[RSMS_SENT_PROP_] || '',
      결과: ap[RSMS_SENT_PROP_] ? receiptSms_resView_(ap[RSMS_RES_PROP_]) : null, // [2026-11-26] 도착·실패·확인 중(예전에 보낸 것은 null)
      수금: logged === 'true' ? '기록함' : logged === 'not_receipt' ? '현금영수증 아님' : (logged ? '이 사무소 발행 아님' : '')
    });
  }
  receiptSms_memoSave_(ctx);
  // 걸린 시간(밀리초) — 준비(사건 목록 읽기)·드라이브 찾기·폴더 자리, 드라이브에 폴더를 물은 횟수
  return { success: true, files: files, ms: { 준비: tB - tA, 찾기: t0 - tB, 자리: Date.now() - t0, 받은수: found, 폴더물음: ctx.asked || 0, 날짜조건: q.indexOf('createdTime') !== -1 } };
}

// 받는 번호 후보 — 고객관리(같은 고객ID, 없으면 같은 성명) → 상담 예약 기록(같은 이름, 최근 것부터)
function receiptSms_findPhones_(name, clientId) {
  const out = [];
  const add = function (num, from) {
    const d = String(num || '').replace(/[^0-9]/g, '');
    if (!/^01[016789]\d{7,8}$/.test(d)) return;
    if (out.some(function (o) { return o.phone === d; })) return;
    out.push({ phone: d, from: from });
  };
  const nm = String(name || '').replace(/\s+/g, '');
  try {
    const sheets = client_getSheets_();
    const data = sheets.clients.getDataRange().getValues();
    const col = client_colMap_(data[0], CLIENT_HEADERS);
    for (let i = 1; i < data.length; i++) {
      const same = clientId ? String(data[i][col.id]) === String(clientId) : String(data[i][col.성명] || '').replace(/\s+/g, '') === nm;
      if (!same) continue;
      client_splitPhoneNumbers_(data[i][col.전화번호]).forEach(function (p) { add(p, '고객관리'); });
      if (col.추가연락처 !== undefined) client_parseExtraContacts_(data[i][col.추가연락처]).forEach(function (c) { add(c.전화번호, '고객관리 추가연락처' + (c.이름 ? '·' + c.이름 : '')); });
    }
  } catch (e) { console.error('영수증 문자: 고객 전화번호 읽기 실패 ' + e.message); }
  try {
    const bs = SpreadsheetApp.openById(BOOKING_SHEET_ID).getSheetByName('Applications');
    const bdata = bs ? bs.getDataRange().getValues() : [];
    for (let i = bdata.length - 1; i >= 1; i--) {
      if (String(bdata[i][1] || '').replace(/\s+/g, '') === nm) add(bdata[i][2], '상담 예약 기록');
    }
  } catch (e) { console.error('영수증 문자: 예약 기록 읽기 실패 ' + e.message); }
  return out;
}

// 고객 — 사건 폴더의 파일은 그 사건의 고객, 「1 상담사건」의 파일은 이름에서(같은 이름의 상담 사건이 있으면 그 사건).
//  이름에서도 못 읽으면 창에서 세무사님이 적으신 이름(typedName)을 쓴다 — 짐작하지 않는다.
function receiptSms_caseInfo_(file, ctx, typedName) {
  if (file.place && file.place.where === 'case') return { 고객명: file.place.info.고객명, 고객ID: file.place.info.고객ID, caseId: file.place.info.caseId };
  const info = findCaseForFile_(file.id) || findConsultNoCaseInfo_(file.id, file.name, ctx.rootId);
  if (info) return info;
  const typed = String(typedName || '').split('\n')[0].trim().slice(0, 30);
  return { 고객명: receiptSms_nameOf_(file.name) || typed, 고객ID: '', caseId: '', noCase: true };
}

// 영수증 판독(금액·날짜·발행처·서식) — 드라이브 글자인식은 한 번에 몇 초가 걸린다(임시 문서로 바꿔 읽고 지움).
//  [2026-12-08] 같은 파일(같은 수정 시각)은 6시간 동안 다시 읽지 않는다 — 미리보기에서 읽은 것을 보내기(수금 기록)가 그대로 쓴다.
function receiptSms_read_(f) {
  const key = 'rsms_ocr_' + f.id + '_' + String(f.modifiedTime || '').replace(/[^0-9]/g, '').slice(0, 14);
  try {
    if (typeof CacheService !== 'undefined') { const hit = CacheService.getScriptCache().get(key); if (hit) return JSON.parse(hit); }
  } catch (e) { /* 기억을 못 읽으면 새로 읽는다 */ }
  const ex = extractReceiptAmountViaOCR_(f.id) || {};
  try { if (typeof CacheService !== 'undefined') CacheService.getScriptCache().put(key, JSON.stringify(ex), 21600); } catch (e) {}
  return ex;
}
function receiptSms_readView_(f, ex) {
  return {
    금액: ex.confident ? ex.amount : '', 날짜: ex.date || '', 판독확실: !!ex.confident,
    발행처: ex.issuer === 'office' ? '이음 세무컨설팅' : ex.issuer === 'other' ? ('다른 사업자' + (ex.issuerName ? '(' + ex.issuerName + ')' : '')) : '못 읽음',
    이사무소: ex.issuer === 'office',
    서식: /현금영수증/.test(String(f.name)) || !!ex.isCashReceipt // [2026-11-28] 이름에 「현금영수증」이 없으면 글자가 영수증 서식일 때만 수금에 적는다
  };
}

// ② 준비 — 판독·번호·PDF
//  [2026-12-08] 세무사님 「고커푸배」(미리보기까지 18~22초) — 창이 둘로 나눠 같이 부른다:
//   part 'lite' = 고객·받는 번호·영수증 PDF(글자인식 없이 — 그림이 먼저 뜬다) / part 'read' = 판독만(끝나는 대로 판독 줄을 채운다).
//   part가 없으면 예전처럼 한 번에 다(예전 화면이 아직 떠 있는 창).
function receiptSms_prepare_(body) {
  const fileId = String(body.fileId || '').trim();
  const part = String(body.part || '');
  if (!fileId) return { success: false, message: '파일이 필요합니다.' };
  try {
    const t0 = Date.now();
    const ctx = receiptSms_ctx_();
    const f = receiptSms_checkFile_(fileId, ctx);
    const t1 = Date.now();
    if (part === 'read') {
      let exr = {};
      try { exr = receiptSms_read_(f) || {}; } catch (e) { exr = { error: e.message }; }
      const outR = receiptSms_readView_(f, exr);
      outR.success = true; outR.part = 'read'; outR.file = { id: f.id, name: f.name };
      outR.ms = { 자리: t1 - t0, 판독: Date.now() - t1 };
      return outR;
    }
    const ci = receiptSms_caseInfo_(f, ctx);
    const t2 = Date.now();
    let ex = null;
    if (part !== 'lite') { try { ex = receiptSms_read_(f) || {}; } catch (e) { ex = { error: e.message }; } }
    const t3 = Date.now();
    const bytes = DriveApp.getFileById(f.id).getBlob().getBytes();
    const t4 = Date.now();
    const phones = receiptSms_findPhones_(ci.고객명, ci.고객ID);
    const ap = f.appProperties || {};
    const out = ex ? receiptSms_readView_(f, ex) : { 금액: '', 날짜: '', 판독확실: false, 발행처: '', 이사무소: false, 서식: true, 판독대기: true };
    out.success = true;
    out.file = { id: f.id, name: f.name };
    out.고객명 = ci.고객명; out.고객ID = ci.고객ID || ''; out.caseId = ci.caseId || ''; out.자리 = f.place.where === 'case' ? '사건' : '상담';
    out.phones = phones;
    out.보냄 = ap[RSMS_SENT_PROP_] || '';
    out.수금 = ap.netax_receipt_logged === 'true' ? '기록함' : (ap.netax_receipt_logged ? '이 사무소 발행 아님' : '');
    out.pdfBase64 = Utilities.base64Encode(bytes);
    out.ms = { 자리: t1 - t0, 고객: t2 - t1, 판독: t3 - t2, 파일: t4 - t3, 번호: Date.now() - t4 };
    return out;
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function receiptSms_auth_(apiKey, apiSecret) {
  const date = new Date().toISOString();
  const salt = Utilities.getUuid();
  const sig = Utilities.computeHmacSha256Signature(date + salt, apiSecret).map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  return 'HMAC-SHA256 apiKey=' + apiKey + ', date=' + date + ', salt=' + salt + ', signature=' + sig;
}

// 솔라피 사진 문자 한 통 — 사진 올리기 → imageId를 붙여 보내기. 실패면 예외.
function receiptSms_sendMms_(to, text, jpgBase64) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty('SOLAPI_API_KEY'), apiSecret = props.getProperty('SOLAPI_API_SECRET'), from = props.getProperty('SOLAPI_SENDER_PHONE');
  if (!apiKey || !apiSecret || !from) throw new Error('문자 서비스 설정(솔라피 열쇠·발신번호)이 없습니다.');
  const up = UrlFetchApp.fetch('https://api.solapi.com/storage/v1/files', {
    method: 'post', contentType: 'application/json', headers: { Authorization: receiptSms_auth_(apiKey, apiSecret) },
    payload: JSON.stringify({ file: jpgBase64, type: 'MMS', name: 'receipt.jpg' }), muteHttpExceptions: true
  });
  if (up.getResponseCode() >= 300) throw new Error('사진 올리기 실패(' + up.getResponseCode() + '): ' + up.getContentText().slice(0, 300));
  const imageId = (JSON.parse(up.getContentText()) || {}).fileId;
  if (!imageId) throw new Error('사진 올리기 답에 번호가 없습니다: ' + up.getContentText().slice(0, 200));
  const res = UrlFetchApp.fetch('https://api.solapi.com/messages/v4/send', {
    method: 'post', contentType: 'application/json', headers: { Authorization: receiptSms_auth_(apiKey, apiSecret) },
    payload: JSON.stringify({ message: { to: to, from: String(from).replace(/-/g, ''), text: text, subject: '현금영수증', imageId: imageId } }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error('보내기 실패(' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 300));
  return receiptSms_parseIds_(res.getContentText()); // [2026-11-26] 메시지 번호(도착 확인에 씀 — 예전엔 답을 버렸다)
}

// 보낸 번호를 고객관리에 남긴다 — 이미 있으면 그대로, 전화번호 칸이 비었으면 거기, 다른 번호가 있으면 「추가연락처」에 더한다.
//  같은 이름 고객이 없으면 그 번호로 새로 등록. client_findOrCreateByName_를 바로 쓰면 다른 번호가 있는 같은 이름을
//  "다른 사람"으로 보고 고객을 하나 더 만들어 버려서(동명이인 규칙) 여기서 먼저 가린다. 같은 이름이 여럿이면 짐작하지 않는다.
//  돌려주는 값: 화면 알림에 붙일 한 줄('' = 이미 있음)
function receiptSms_fmtPhone_(d) { return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6); }
function receiptSms_savePhone_(name, clientId, phone) {
  const pretty = receiptSms_fmtPhone_(phone);
  const nm = String(name || '').replace(/\s+/g, '');
  const r = withLock_(8000, function () {
    const sheets = client_getSheets_();
    const data = sheets.clients.getDataRange().getValues();
    const col = client_colMap_(data[0], CLIENT_HEADERS);
    const rows = [];
    for (let i = 1; i < data.length; i++) {
      const same = clientId ? String(data[i][col.id]) === String(clientId) : String(data[i][col.성명] || '').replace(/\s+/g, '') === nm;
      if (same) rows.push(i);
    }
    const hasPhone = function (i) {
      const extra = col.추가연락처 !== undefined ? client_parseExtraContacts_(data[i][col.추가연락처]).map(function (c) { return String(c.전화번호).replace(/[^0-9]/g, ''); }) : [];
      return client_splitPhoneNumbers_(data[i][col.전화번호]).concat(extra).indexOf(phone) !== -1;
    };
    if (rows.some(hasPhone)) return { msg: '' };
    if (!rows.length) return { create: true };
    if (rows.length > 1) return { msg: '같은 이름 고객이 ' + rows.length + '명이라 번호를 고객관리에 남기지 않았습니다(고객관리에서 직접)' };
    const i = rows[0], rowIndex = i + 1;
    if (!String(data[i][col.전화번호] || '').trim()) {
      sheets.clients.getRange(rowIndex, col.전화번호 + 1).setNumberFormat('@').setValue(pretty);
      return { msg: '번호를 고객관리 전화번호 칸에 넣었습니다' };
    }
    if (col.추가연락처 === undefined) return { msg: '고객관리에 추가연락처 칸이 없어 번호를 남기지 못했습니다' };
    const extra = client_parseExtraContacts_(data[i][col.추가연락처]);
    extra.push({ 이름: '영수증 문자', 전화번호: pretty });
    sheets.clients.getRange(rowIndex, col.추가연락처 + 1).setNumberFormat('@').setValue(client_serializeExtraContacts_(extra));
    return { msg: '전화번호 칸에 다른 번호가 있어 고객관리 추가연락처에 더했습니다' };
  });
  if (r && r.create) { client_findOrCreateByName_(name, pretty); return '고객관리에 새 고객으로 번호와 함께 등록했습니다'; }
  return r ? r.msg : '';
}

// 시험 보내기 — 세무사님 "내 휴대폰으로 시험 한통 보내라"(11-25). 받는 번호는 서버가 정한다(세무사님 알림 번호 NX_REMINDER_PHONE,
//  없으면 예약 알림 번호) — 고객에게는 갈 수 없다. 글 앞에 [시험]을 붙이고, 수금·고객관리·상담 기록·보냄 표시는 하나도 남기지 않는다
//  (실제 고객 영수증으로 시험해도 그 고객 기록에 세무사님 번호가 들어가지 않게).
function receiptSms_sendTest_(body) {
  const to = String(PropertiesService.getScriptProperties().getProperty('NX_REMINDER_PHONE') || BOOKING_OWNER_PHONE || '').replace(/[^0-9]/g, '');
  const text = '[시험] ' + String(body.text || '').trim();
  const jpg = String(body.jpgBase64 || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!/^01[016789]\d{7,8}$/.test(to)) return { success: false, message: '세무사님 알림 번호가 없습니다.' };
  if (!jpg) return { success: false, message: '영수증 그림이 없습니다.' };
  if (Math.floor(jpg.length * 3 / 4) > RSMS_MAX_IMAGE_BYTES_) return { success: false, message: '영수증 그림이 200KB를 넘습니다.' };
  let tf;
  try { tf = receiptSms_checkFile_(String(body.fileId || ''), receiptSms_ctx_()); } catch (err) { return { success: false, message: err.message }; }
  let ids;
  try { ids = receiptSms_sendMms_(to, text.slice(0, 1000), jpg); }
  catch (err) { smsFailLog_('현금영수증 사진 문자(시험)', err.message); return { success: false, message: '문자를 보내지 못했습니다: ' + err.message }; }
  let track = null; // [2026-11-26] 시험도 도착 결과를 보낸 창에(파일·기록·알림은 안 남김)
  try { track = receiptSms_trackAdd_(ids, { name: tf.name, test: true }); } catch (e) { console.error('영수증 문자(시험): 따라가기 실패 ' + e.message); }
  return { success: true, test: true, to: to.slice(0, 3) + '-****-' + to.slice(-4), trackId: track ? track.id : '', 결과: track ? receiptSms_view_(track) : null };
}

// ③ 보내기 — 사진 문자 → (성공하면) 수금 기록·보냄 표시·상담 기록
function receiptSms_send_(body) {
  if (body.test) return receiptSms_sendTest_(body);
  const fileId = String(body.fileId || '').trim();
  const phone = String(body.phone || '').replace(/[^0-9]/g, '');
  const text = String(body.text || '').trim();
  const jpg = String(body.jpgBase64 || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!fileId) return { success: false, message: '파일이 필요합니다.' };
  if (!/^01[016789]\d{7,8}$/.test(phone)) return { success: false, message: '받는 번호가 휴대폰 번호 모양이 아닙니다.' };
  if (!text) return { success: false, message: '보낼 글이 비어 있습니다.' };
  if (!jpg) return { success: false, message: '영수증 그림이 없습니다.' };
  if (Math.floor(jpg.length * 3 / 4) > RSMS_MAX_IMAGE_BYTES_) return { success: false, message: '영수증 그림이 200KB를 넘습니다(솔라피 사진 문자 한도).' };

  let f, ctx;
  try { ctx = receiptSms_ctx_(); f = receiptSms_checkFile_(fileId, ctx); } catch (err) { return { success: false, message: err.message }; }
  const ci = receiptSms_caseInfo_(f, ctx, body.name);
  if (!ci.고객명) return { success: false, message: '파일 이름에서 고객 이름을 읽지 못했습니다 — 받는 분 이름을 적어 주세요.' };

  let sent;
  try {
    sent = receiptSms_sendMms_(phone, text.slice(0, 1000), jpg);
  } catch (err) {
    smsFailLog_('현금영수증 사진 문자', err.message);
    return { success: false, message: '문자를 보내지 못했습니다: ' + err.message };
  }

  const out = { success: true, 수금: '', 금액: '', notes: [] };
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  try {
    const props = {}; props[RSMS_SENT_PROP_] = now;
    Drive.Files.update({ appProperties: props }, f.id);
  } catch (e) { out.notes.push('보냄 표시를 붙이지 못함'); }
  // [2026-11-26] 도착 확인 — 1분 틱이 솔라피에 결과를 묻는다(ReceiptSmsTrack.js)
  try { const tr = receiptSms_trackAdd_(sent, { fileId: f.id, name: f.name, clientId: ci.고객ID || '', caseId: ci.caseId || '' }); out.trackId = tr.id; out.결과 = receiptSms_view_(tr); }
  catch (e) { out.notes.push('도착 확인을 걸지 못함: ' + e.message); }

  // 수금 — 이미 적은 영수증(밤 훑기·전에 보냄)이면 다시 적지 않는다. 같은 폴더의 같은 이름 그림도 한 묶음으로 표시.
  try {
    const fresh = Drive.Files.get(f.id, { fields: 'id,name,modifiedTime,appProperties' });
    const logged = (fresh.appProperties || {}).netax_receipt_logged;
    if (logged) {
      out.수금 = logged === 'true' ? 'already' : logged === 'not_receipt' ? 'not_receipt' : 'not_office';
    } else {
      const base = String(f.name).replace(/\.[^.]+$/, '');
      const sib = Drive.Files.list({ q: "'" + f.parents[0] + "' in parents and name contains '" + base.replace(/'/g, "\\'") + "' and trashed = false", fields: 'files(id,name,modifiedTime,appProperties)', pageSize: 20 });
      const group = [{ file: fresh, caseInfo: ci }];
      (sib.files || []).forEach(function (s) {
        if (s.id === f.id || (s.appProperties || {}).netax_receipt_logged) return;
        if (String(s.name).replace(/\.[^.]+$/, '') === base) group.push({ file: s, caseInfo: ci });
      });
      const ex = receiptSms_read_(f); // [2026-12-08] (보냄 표시를 붙이기 전의 수정 시각으로 찾는다) 미리보기에서 읽은 판독을 그대로(같은 파일을 두 번 글자인식하지 않는다)
      const r = { added: 0, needCheck: 0, noCase: 0, noCaseNames: [], notOffice: [] };
      out.수금 = receipt_logGroup_(group, ex, r);
      if (out.수금 === 'added') out.금액 = ex.confident ? ex.amount : '';
      if (out.수금 === 'added' && !ex.confident) out.notes.push('금액을 읽지 못해 수금관리에 「금액 확인 필요」로 적음');
    }
  } catch (err) {
    out.수금 = 'error';
    out.notes.push('수금 기록 실패: ' + err.message + ' — 밤 2시·「확인」 훑기 때 다시 적힙니다');
  }

  // 받는 번호를 고객관리에 — 세무사님 "보내주는 전화번호를 고객관리에 자동으로 반영되면 좋겠다"(11-25)
  if (ci.고객명) {
    try { const w = receiptSms_savePhone_(ci.고객명, ci.고객ID, phone); if (w) out.notes.push(w); } catch (e) { out.notes.push('번호를 고객관리에 남기지 못함: ' + e.message); }
  }
  // 상담 기록 한 줄
  try {
    client_addConsultLog({ 고객ID: ci.고객ID || '', 고객명: ci.고객명, 사건ID: ci.caseId || '', 유형: '문자 발송', 내용: '현금영수증 사진 문자(' + f.name + ') — ' + text.slice(0, 300) });
  } catch (e) { out.notes.push('상담 기록을 남기지 못함'); }
  return out;
}
