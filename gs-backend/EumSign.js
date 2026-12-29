// [2026-12-01] 이음챗 서명 받기 — 수임계약서·위임장을 고객이 이음챗에서 손가락으로 서명
//  세무사님 원문: 「넥스시스템에 수임계약서와 위임장 서식을 구현했다. 이것을 서명을 해야 하는데, 싸인을 해서 보내주고 싸인한 것을 받는 것을 해결할 수 있는 방법이 있는지 검토해 주라」
//   → 검토 답(길 셋 — ① 종이+이음챗 촬영 ② 이음챗 손가락 서명 ③ 바깥 전자계약 서비스) → 「권장대로 만들어라」(② 만들고 ① 그대로 둠·수임계약서 전자서명 동의 조항·도장 그림 등록)
//  근거: 전자서명법 §3①(전자적 형태라는 이유만으로 서명·날인의 효력을 부인하지 않음)·②(당사자 약정으로 전자서명을 고르면 서명·날인의 효력).
//  흐름:
//   1) 세무사님 보고서 탭 「서명 받기」 — 화면이 문서를 쪽 그림(A4)으로 굳히고 서명 자리(mm)를 재서 보낸다(op signReq).
//      을(세무사님) 자리에는 설정의 도장 그림을 화면이 미리 찍는다. 원본 PDF·쪽 그림은 사건 「보고서/_서명기록」에, 고객 방에는 「서명할 문서」 글.
//   2) 고객 이음챗 — 이미 휴대폰 인증번호로 들어온 분만(eumAuth_). 생년월일이 고객관리에 있으면 6자리를 한 번 더(보낸 파일 열기와 같은 문).
//      쪽을 끝까지 보고 「내용 확인·전자서명 동의」 체크 → 서명 그림을 보냄(eum_sign_put) → 서버가 때·번호·기기·원본 고유값을 적어 돌려줌.
//   3) 고객 화면이 쪽 그림 + 서명 + 「서명 기록」 쪽으로 서명본 PDF를 만들어 보냄(eum_sign_done) → 사건 「보고서」에 「○○_서명본.pdf」.
//      도중에 끊겨도 서명은 서버에 남아 있어, 다음에 방을 열면 고객 화면이 「마무리」로 다시 만든다.
//  0원 — 바깥 서비스·AI를 부르지 않는다. 시스템은 세무서에 아무것도 보내지 않는다(위임장 제출은 세무사님).

var EUM_S_ = '이음챗_서명';
var EUM_SH_ = ['sid', 'pid', '사건ID', '문서', '종류', '상태', '만든때', '서명때', '끝때', '원본ID', '쪽ID', '자리', '서명ID', '서명본ID', '기록'];
var EUM_SIGN_DIR_ = '_서명기록';
var EUM_SEAL_PROP_ = 'EUM_SEAL_FID';
var EUM_SIGN_STATES_ = { req: '요청', signed: '서명함', done: '끝', cancel: '거둠' };
var EUM_SIGN_MAX_PAGES_ = 12, EUM_SIGN_MAX_PAGE_B64_ = 4 * 1024 * 1024, EUM_SIGN_MAX_SIG_B64_ = 600 * 1024, EUM_SIGN_MAX_PDF_B64_ = 14 * 1024 * 1024;

function eumSignHex_(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(function (b) { var h = (b & 255).toString(16); return h.length < 2 ? '0' + h : h; }).join(''); }
function eumSignStamp_(t) { return Utilities.formatDate(new Date(Number(t || eumNow_())), 'Asia/Seoul', 'yyyyMMdd-HHmm'); }
function eumSignWhen_(t) { return Utilities.formatDate(new Date(Number(t)), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }
// 문서 이름(수임계약서_세무조사·위임장 등)에서 고객에게 보일 이름
function eumSignLabel_(doc) { var d = String(doc || '').replace(/\.[a-z]+$/i, ''); var head = d.split('_')[0]; return head || d || '문서'; }
function eumSignRow_(sid) { var S = eumRows_(EUM_S_, EUM_SH_), row = null; S.rows.forEach(function (r) { if (r.sid === sid) row = r; }); return row ? { sh: S.sh, row: row } : null; }
// 방 하나의 서명 요청 상태 — 고객 화면·세무사님 화면이 「서명할 문서」 글을 그릴 때 쓴다
function eumSignStates_(pid) {
  var out = {};
  try { eumRows_(EUM_S_, EUM_SH_).rows.forEach(function (r) { if (r.pid === pid) out[r.sid] = { doc: eumSignLabel_(r.문서), state: String(r.상태 || ''), at: Number(r.만든때 || 0), signedAt: Number(r.서명때 || 0), doneAt: Number(r.끝때 || 0), file: String(r.서명본ID || ''), src: String(r.원본ID || ''), opened: Number(eumJson_(r.기록, {}).openedLast || 0), openedN: Number(eumJson_(r.기록, {}).openedN || 0), dobFail: Number(eumJson_(r.기록, {}).dobFailN || 0) }; }); } catch (e) {}
  return out;
}
function eumSignCase_(caseId) { var c = null; eumCases_().forEach(function (x) { if (String(x.id) === String(caseId)) c = x; }); return c; }
function eumSignFolders_(c) {
  var root = DriveApp.getFolderById(String(c.폴더ID)), rep = reportFolderOf_(root, true);
  return { rep: rep, log: getOrCreateSubfolder_(rep, EUM_SIGN_DIR_) };
}
function eumSignB64Ok_(s, max) { s = String(s || ''); return s && s.length <= max && /^[A-Za-z0-9+/=_-]+$/.test(s.slice(0, 200)) ? s : ''; }

// ── 세무사님 화면(로그인 표 지난 eum_admin) ─────────────────
// [2026-12-01] 갑(위임자) 칸 채울 값 — 세무사님 「계약서에 보니까 이름옆에 싸인란만 있는 것이 아니라 생년월일, 주소, 연락처 기재하는 곳도 있는데?」 / 「서명외에는 서식에 모두 기재해 놓아야 하는 거지?」 → 권장안 「권장대로 하자」:
//  고객관리에 있는 값은 「서명 받기」 때 화면이 계약서에 미리 채우고(이 함수), 그래도 빈 칸은 고객이 서명 화면에서 적는다(자리 kind 'text').
function eumAdmSignPrefill_(b) {
  // 사무실(세무대리인) 정보 — 위임장 세무대리인 칸·명단(설정 › 기본 › 세무대리인 정보, 빈 칸은 수임계약서 을 칸과 같은 사무실 정보)
  var ag = null; try { ag = typeof poaAgent_ === 'function' ? poaAgent_() : null; } catch (e) { ag = null; }
  var r0 = eumAdmSignPrefill0_(b); if (ag) r0.agent = ag;
  return r0;
}
function eumAdmSignPrefill0_(b) {
  var c = eumSignCase_(b.caseId); if (!c || !c.고객ID) return { success: true, none: true };
  try {
    var d = client_getSheets_().clients.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
    for (var i = 1; i < d.length; i++) {
      if (String(d[i][col.id] || '') !== String(c.고객ID)) continue;
      var rrn = ''; try { if (col.주민등록번호암호화 !== undefined && d[i][col.주민등록번호암호화]) rrn = eumDigits_(client_decryptRRN_(String(d[i][col.주민등록번호암호화]))); } catch (e) { rrn = ''; }
      var birth = '';
      if (rrn.length >= 7) { var g = Number(rrn.charAt(6)), cent = (g === 1 || g === 2 || g === 5 || g === 6) ? '19' : (g === 3 || g === 4 || g === 7 || g === 8) ? '20' : (g === 9 || g === 0) ? '18' : ''; if (cent) birth = cent + rrn.slice(0, 2) + '.' + rrn.slice(2, 4) + '.' + rrn.slice(4, 6); }
      var mob = client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_).filter(eumPhoneOk_)[0] || '';
      // 위임장(규정서식) 위임자 칸 — 사업자면 사업자등록번호, 개인이면 주민번호 앞 6자리와 뒤 첫 자리까지(Poa.js ㉢과 같은 가림)
      var rrnMask = rrn.length >= 7 ? rrn.slice(0, 6) + '-' + rrn.charAt(6) + '******' : '';
      var bizNo = col.사업자번호 !== undefined ? String(d[i][col.사업자번호] || '').trim() : '';
      return { success: true, name: String(d[i][col.성명] || '').trim(), birth: birth, addr: col.주소 !== undefined ? String(d[i][col.주소] || '').trim() : '', phone: mob ? eumPhoneFmt_(mob) : '', regNo: bizNo || rrnMask };
    }
  } catch (e) { return { success: false, error: '고객관리를 읽지 못했습니다.' }; }
  return { success: true, none: true };
}
// 서명 요청 — b: { pid, caseId, doc(저장 이름 바탕 예: 수임계약서_세무조사), kind(contract|poa|poa_revoke|sform), pdf(b64), pages[b64 jpeg],
//   spots[{p,x,y,w,h} mm, k:'sign'|'text'|'pick', label(적을·고를 칸 이름), opts(pick만 — 고를 것 t·누르는 칸·표시 네모 bx·by·bs)], text? }
function eumAdmSignReq_(b) {
  var pid = String(b.pid || ''), rr = eumRoom_(pid);
  if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var c = eumSignCase_(b.caseId);
  if (!c || !c.폴더ID) return { success: false, error: '사건(또는 사건 폴더)을 찾지 못했습니다.' };
  var doc = eumSafeName_(String(b.doc || '').replace(/\.(md|pdf)$/i, '')) || '문서';
  var pages = Array.isArray(b.pages) ? b.pages : [];
  if (!pages.length || pages.length > EUM_SIGN_MAX_PAGES_) return { success: false, error: '쪽 그림이 없거나 너무 많습니다.' };
  for (var i = 0; i < pages.length; i++) if (!eumSignB64Ok_(pages[i], EUM_SIGN_MAX_PAGE_B64_)) return { success: false, error: (i + 1) + '쪽 그림을 받지 못했습니다.' };
  var pdf = eumSignB64Ok_(b.pdf, EUM_SIGN_MAX_PDF_B64_); if (!pdf) return { success: false, error: '원본 PDF를 받지 못했습니다.' };
  var spots = (Array.isArray(b.spots) ? b.spots : []).map(function (s) { var o = { p: Math.floor(Number(s.p)), x: Number(s.x), y: Number(s.y), w: Number(s.w), h: Number(s.h), k: s.k === 'text' ? 'text' : s.k === 'pick' ? 'pick' : 'sign' }; if (o.k === 'text') o.label = String(s.label || '').replace(/\s+/g, ' ').trim().slice(0, 20) || '적을 칸';
    // [2026-12-02] 고를 자리({동의}) — 고를 것마다 누르는 칸·표시 찍을 네모. 고를 것은 2~4개
    if (o.k === 'pick') {
      o.label = String(s.label || '').replace(/\s+/g, ' ').trim().slice(0, 30) || '고를 칸';
      o.opts = (Array.isArray(s.opts) ? s.opts : []).slice(0, 4).map(function (q) { q = q || {}; return { t: String(q.t || '').replace(/\s+/g, ' ').trim().slice(0, 20), x: Number(q.x), y: Number(q.y), w: Number(q.w), h: Number(q.h), bx: Number(q.bx), by: Number(q.by), bs: Number(q.bs) }; })
        .filter(function (q) { return q.t && [q.x, q.y, q.w, q.h, q.bx, q.by, q.bs].every(function (v) { return isFinite(v); }); });
    }
    return o; })
    .filter(function (s) { return s.p >= 0 && s.p < pages.length && s.x >= 0 && s.y >= 0 && s.w > 3 && s.h > 3 && s.x + s.w <= 211 && s.y + s.h <= 298 && (s.k !== 'pick' || s.opts.length >= 2); });
  if (!spots.some(function (s) { return s.k === 'sign'; })) return { success: false, error: '고객이 서명할 자리를 찾지 못했습니다(서명란이 있는 문서인지 보세요).' };
  if (spots.filter(function (s) { return s.k === 'text'; }).length > 12) return { success: false, error: '고객이 적을 칸이 너무 많습니다 — 아는 값은 먼저 채워 주세요.' };
  if (spots.filter(function (s) { return s.k === 'pick'; }).length > 12) return { success: false, error: '고객이 고를 칸이 너무 많습니다.' };
  var kind = /^(contract|poa|poa_revoke|sform)$/.test(String(b.kind || '')) ? String(b.kind) : 'contract'; // [2026-12-02] sform = 관청 서식(서식표 — 불복·경정 청구서 위임장 칸, 상속 조회 위임장 등)
  // 같은 방·같은 문서에 아직 서명 안 한 요청이 있으면 그것은 거두고 새로(고친 판으로 다시 보낼 때)
  var F = eumSignFolders_(c), sid = eumId_('s'), now = eumNow_();
  var pdfBytes = Utilities.base64Decode(pdf);
  var orig = F.log.createFile(Utilities.newBlob(pdfBytes, 'application/pdf', doc + '_서명요청_' + eumSignStamp_(now) + '.pdf'));
  var pageIds = pages.map(function (p, i) { return F.log.createFile(Utilities.newBlob(Utilities.base64Decode(p), 'image/jpeg', doc + '_' + sid + '_쪽' + (i + 1) + '.jpg')).getId(); });
  var label = eumSignLabel_(doc);
  var dropped = withLockStrict_(10000, function () {
    var S = eumRows_(EUM_S_, EUM_SH_), n = 0;
    S.rows.forEach(function (r) { if (r.pid === pid && r.문서 === doc && r.상태 === EUM_SIGN_STATES_.req) { r.상태 = EUM_SIGN_STATES_.cancel; eumPut_(S.sh, EUM_SH_, r); n++; } });
    eumAdd_(S.sh, EUM_SH_, { sid: sid, pid: pid, 사건ID: String(c.id), 문서: doc, 종류: kind, 상태: EUM_SIGN_STATES_.req, 만든때: now, 서명때: '', 끝때: '', 원본ID: orig.getId(), 쪽ID: JSON.stringify(pageIds), 자리: JSON.stringify(spots), 서명ID: '', 서명본ID: '',
      기록: JSON.stringify({ hash: eumSignHex_(pdfBytes), pages: pages.length, by: String(b.by || '세무사님') }) });
    return n;
  });
  var text = String(b.text || '').trim().slice(0, 600) || ('「' + label + '」에 서명을 부탁드립니다. 아래 「서명하기」를 눌러 내용을 끝까지 확인하신 뒤 손가락으로 서명해 주세요.');
  var r = eumAdmReply_({ pid: pid, text: text, files: [], caseId: String(c.id), via: 'sign:' + sid });
  try { caseProcLog_(String(c.id), { by: '세무사님', what: '서명 요청', detail: label + ' — ' + String(rr.room.이름 || '') + ' 님 이음챗으로 서명 요청(' + pages.length + '쪽)' + (dropped ? ' · 앞서 보낸 서명 전 요청 ' + dropped + '건 거둠' : '') }); } catch (e) {}
  try { eumCount_('signReq'); } catch (e) {}
  return { success: true, sid: sid, name: String(rr.room.이름 || ''), doc: label, dropped: dropped, msgId: r && r.id };
}
// 사건(또는 방)의 서명 요청 목록 — 넥스 화면 보고서 탭·이음챗 화면
function eumAdmSignList_(b) {
  var pid = String(b.pid || ''), caseId = String(b.caseId || ''), names = {};
  try { eumRows_(EUM_R_, EUM_RH_).rows.forEach(function (r) { names[r.pid] = String(r.이름 || ''); }); } catch (e) {}
  var list = eumRows_(EUM_S_, EUM_SH_).rows.filter(function (r) { return (pid && r.pid === pid) || (caseId && String(r.사건ID) === caseId); }).map(function (r) {
    return { sid: r.sid, pid: r.pid, name: names[r.pid] || '', doc: eumSignLabel_(r.문서), file: String(r.문서 || ''), state: String(r.상태 || ''), at: Number(r.만든때 || 0), signedAt: Number(r.서명때 || 0), doneAt: Number(r.끝때 || 0), signedId: String(r.서명본ID || ''), origId: String(r.원본ID || '') };
  }).sort(function (x, y) { return y.at - x.at; });
  return { success: true, list: list };
}
// 서명 전 요청 거두기 — 고객 화면의 그 글은 「거둔 요청」으로 바뀐다
function eumAdmSignCancel_(b) {
  var sid = String(b.sid || '');
  var out = withLockStrict_(10000, function () {
    var x = eumSignRow_(sid); if (!x) return { success: false, error: '그 서명 요청을 찾지 못했습니다.' };
    if (x.row.상태 !== EUM_SIGN_STATES_.req) return { success: false, error: '이미 ' + x.row.상태 + ' — 거둘 수 없습니다.' };
    x.row.상태 = EUM_SIGN_STATES_.cancel; eumPut_(x.sh, EUM_SH_, x.row);
    return { success: true, pid: x.row.pid, doc: eumSignLabel_(x.row.문서) };
  });
  return out;
}
// [2026-12-09] 마주 앉아 받은 서명본 저장 — 세무사님 「만들기 과정을 다시한번 점검해 봐라. 어제 여의치 않아서 그냥 백지에 자필로 받았다」 → 계획서 라 「권커푸배」
//  보고서 탭 「✍ 여기서 서명 받기」: 고객이 세무사님 화면(태블릿·휴대폰·PC)에 바로 서명하고, 화면이 쪽 그림 + 서명 + 서명 기록 쪽으로 만든 서명본 PDF를 보낸다.
//  이음챗 방이 없어도 되고, 사건이 없어도 된다(단순 상담 고객 — 「1 상담사건/상담확인서」에 서명본과 원문 .md를 함께 둔다. 현금영수증을 「1 상담사건」에 두시는 것과 같은 자리).
//  b: { caseId?, doc(문서 이름 바탕), kind, pdf(b64 서명본), md?(원문 — 사건 없을 때만 같이 저장), name(서명한 분), hash(서명 전 쪽 그림 고유값), pages, ua }
var EUM_SIGN_HERE_DIR_ = '상담확인서';
function eumAdmSignHere_(b) {
  var pdf = eumSignB64Ok_(b.pdf, EUM_SIGN_MAX_PDF_B64_); if (!pdf) return { success: false, error: '서명본을 받지 못했습니다(너무 크거나 비어 있음).' };
  var bytes = Utilities.base64Decode(pdf);
  if (!(bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return { success: false, error: '서명본을 받지 못했습니다.' };
  var doc = eumSafeName_(String(b.doc || '').replace(/\.(md|pdf)$/i, '')) || '문서';
  var who = eumSafeName_(String(b.name || '').replace(/\s+/g, ' ').trim()).slice(0, 20); if (who === '파일') who = '';
  var c = null;
  if (b.caseId) { c = eumSignCase_(b.caseId); if (!c || !c.폴더ID) return { success: false, error: '사건(또는 사건 폴더)을 찾지 못했습니다.' }; }
  var now = eumNow_(), day = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyyMMdd');
  var folder = c ? eumSignFolders_(c).rep : getOrCreateSubfolder_(getConsultSharedFolder_(), EUM_SIGN_HERE_DIR_);
  // 이름: 문서_성명_날짜_서명본.pdf(세무사님 12-09 「그냥 상담확인서로 족하다」 — 서식 이름은 「상담확인서」 그대로). 같은 이름이 있으면 시각을 붙여 앞 서명본을 덮어쓰지 않는다
  var stem = doc + (who && doc.indexOf(who) === -1 ? '_' + who : '') + '_' + day;
  if (folder.getFilesByName(stem + '_서명본.pdf').hasNext()) stem += '-' + Utilities.formatDate(new Date(now), 'Asia/Seoul', 'HHmm');
  var file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', stem + '_서명본.pdf'));
  var mdId = '';
  if (!c && b.md) { try { var md = String(b.md); if (md.length <= 400000) mdId = folder.createFile(Utilities.newBlob(md, 'text/markdown', stem + '.md')).getId(); } catch (e) { mdId = ''; } }
  var kind = String(b.kind || '');
  if (c) {
    if (kind === 'poa' || kind === 'poa_revoke') { try { poaSigned_(String(c.id), kind === 'poa_revoke', file.getName()); } catch (e) {} }
    try { caseProcLog_(String(c.id), { by: '세무사님', what: '대면 서명', detail: eumSignLabel_(doc) + ' — ' + (who || '고객') + ' 님이 세무사님 화면에서 서명(' + eumSignWhen_(now) + ') · ' + file.getName() + ' — 사건 「보고서」 · 파일 ' + file.getId() }); } catch (e) {}
  }
  try { eumCount_('signHere'); } catch (e) {}
  return { success: true, name: file.getName(), fileId: file.getId(), mdId: mdId, where: c ? '이 사건 「보고서」' : '「' + WORK_CONSULT_SHARED_FOLDER_NAME_ + '/' + EUM_SIGN_HERE_DIR_ + '」', hash: eumSignHex_(bytes), when: eumSignWhen_(now) };
}
// 도장 그림 — 설정에서 드라이브 파일(주소나 번호)로 고름. 그림 자체는 공개 저장소에 두지 않는다(드라이브에서 그때그때 읽음)
//  기본 = 세무사님 인장(2026-12-01 세무사님 「나중에 확보한 것이 내 도장 맞다」 — 「이음세무 네텍스,도장.png」 오른쪽 「조종호인」을 가운데 맞춰 잘라 바탕을 투명하게 한 「도장_조종호(서명용).png」).
//  설정에서 지우면 「없음」(EUM_SEAL_NONE_) — 을 자리는 비워 두고 세무사님이 따로 날인.
var EUM_SEAL_DEFAULT_FID_ = '14Xfhr3-7rHbBiFqcbpMSVVHDQdO8fb3D', EUM_SEAL_NONE_ = '-';
function eumSealFid_() { var v = String(PropertiesService.getScriptProperties().getProperty(EUM_SEAL_PROP_) || ''); return v === EUM_SEAL_NONE_ ? '' : (v || EUM_SEAL_DEFAULT_FID_); }
function eumAdmSeal_() {
  var fid = eumSealFid_(); if (!fid) return { success: true, none: true };
  try {
    var f = DriveApp.getFileById(fid), blob = f.getBlob();
    if (!/^image\//.test(blob.getContentType())) return { success: false, error: '도장 파일이 그림이 아닙니다 — 설정에서 다시 고르세요.' };
    if (blob.getBytes().length > 2 * 1024 * 1024) return { success: false, error: '도장 그림이 너무 큽니다(2MB까지).' };
    return { success: true, fid: fid, name: f.getName(), mime: blob.getContentType(), b64: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) { return { success: false, error: '도장 파일을 열지 못했습니다 — 지워졌거나 권한이 없습니다.' }; }
}
function eumAdmSealSet_(b) {
  var p = PropertiesService.getScriptProperties();
  if (b.clear) { p.setProperty(EUM_SEAL_PROP_, EUM_SEAL_NONE_); return { success: true, none: true }; }
  if (b.reset) { p.deleteProperty(EUM_SEAL_PROP_); return eumAdmSeal_(); }
  var m = /[-\w]{25,}/.exec(String(b.fileId || '')); if (!m) return { success: false, error: '드라이브 파일 주소나 번호를 넣어 주세요.' };
  try {
    var f = DriveApp.getFileById(m[0]); if (!/^image\//.test(f.getMimeType())) return { success: false, error: '그림 파일(PNG·JPG)이 아닙니다.' };
    p.setProperty(EUM_SEAL_PROP_, m[0]);
    return eumAdmSeal_();
  } catch (e) { return { success: false, error: '그 파일을 열지 못했습니다(주소를 다시 확인해 주세요).' }; }
}

// ── 고객 화면(eumApi_) ─────────────────────────────────
// 생년월일 6자리 문 — 보낸 파일 열기(eumFile_)와 같은 규칙. 통과면 null
function eumDobGate_(au, rr, b) {
  var cl = eumClientById_(rr.room.고객ID), birth = '';
  try { if (cl && cl.rrn) birth = eumDigits_(client_decryptRRN_(cl.rrn)).slice(0, 6); } catch (e) { birth = ''; }
  if (birth.length !== 6 || (au.dobAt && eumNow_() - au.dobAt < 30 * 86400000)) return null;
  var dob = eumDigits_(b.dob);
  if (!dob) return { ok: false, needDob: true, message: '생년월일 6자리를 넣어 주세요.' };
  var cache = CacheService.getScriptCache();
  if (Number(cache.get('eum_df_' + au.pid) || 0) >= 5) return { ok: false, message: '여러 번 틀려 30분 동안 열 수 없습니다.' };
  if (dob !== birth) { eumBump_('eum_df_' + au.pid, 1800); return { ok: false, needDob: true, message: '생년월일이 맞지 않습니다.' }; }
  try { withLockStrict_(5000, function () { var D = eumRows_(EUM_D_, EUM_DH_); D.rows.forEach(function (r) { if (r.표 === au.hash) { r.생일확인때 = eumNow_(); eumPut_(D.sh, EUM_DH_, r); } }); }); cache.remove('eum_tk_' + au.hash); } catch (e) {}
  return null;
}
function eumSignAudit_(row) { var g = eumJson_(row.기록, {}); return { sid: row.sid, doc: eumSignLabel_(row.문서), hash: g.hash || '', at: Number(row.서명때 || 0), when: row.서명때 ? eumSignWhen_(row.서명때) : '', sentWhen: eumSignWhen_(row.만든때), name: g.name || '', phone: g.phone || '', dev: g.dev || '', pages: Number(g.pages || 0), fields: Array.isArray(g.fields) ? g.fields : [], picks: Array.isArray(g.picks) ? g.picks : [] }; }
// 서명할 문서 보기 — 쪽 그림·서명 자리(서명함이면 서명 그림·기록도 — 「마무리」 다시 만들기)
// 서명 요청 줄 기록에 고객 쪽 일을 남긴다 — opened(처음 연 때·마지막 연 때·연 횟수) / dobFail(생년월일 틀린 횟수·때). 못 적어도 서명은 막지 않는다
function eumSignNote_(sid, kind) {
  try {
    withLockStrict_(5000, function () {
      var x = eumSignRow_(sid); if (!x) return;
      var g = eumJson_(x.row.기록, {}), now = eumNow_();
      if (kind === 'opened') { if (!g.openedAt) g.openedAt = now; g.openedLast = now; g.openedN = Number(g.openedN || 0) + 1; }
      else if (kind === 'dobFail') { g.dobFailN = Number(g.dobFailN || 0) + 1; g.dobFailLast = now; }
      x.row.기록 = JSON.stringify(g); eumPut_(x.sh, EUM_SH_, x.row);
    });
  } catch (e) { try { console.error('서명 기록: ' + (e && e.message || e)); } catch (e2) {} }
}
function eumSignGet_(au, b) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var x = eumSignRow_(String(b.sid || ''));
  if (!x || x.row.pid !== au.pid) return { ok: false, message: '서명할 문서를 찾지 못했습니다.' };
  var st = String(x.row.상태 || '');
  if (st === EUM_SIGN_STATES_.cancel) return { ok: false, state: st, message: '세무사가 거둔 요청입니다. 새로 온 요청을 열어 주세요.' };
  if (st === EUM_SIGN_STATES_.done) return { ok: true, state: st, doc: eumSignLabel_(x.row.문서), audit: eumSignAudit_(x.row) };
  var gate = eumDobGate_(au, rr, b);
  if (gate) { if (gate.needDob && b.dob) eumSignNote_(x.row.sid, 'dobFail'); return gate; }
  if (st === EUM_SIGN_STATES_.req) eumSignNote_(x.row.sid, 'opened'); // [2026-12-01] 세무사님 「어떻게 보냈는지 전혀 알 수가 없다」 — 고객이 서명 화면을 연 때를 남김
  var pages =eumJson_(x.row.쪽ID, []).map(function (id) { return Utilities.base64Encode(DriveApp.getFileById(String(id)).getBlob().getBytes()); });
  var out = { ok: true, state: st, doc: eumSignLabel_(x.row.문서), pages: pages, spots: eumJson_(x.row.자리, []), w: 210, h: 297 };
  if (st === EUM_SIGN_STATES_.signed) { out.audit = eumSignAudit_(x.row); try { out.sig = Utilities.base64Encode(DriveApp.getFileById(String(x.row.서명ID)).getBlob().getBytes()); } catch (e) { out.sig = ''; } }
  return out;
}
// 서명 보내기 — b: { sid, sig(PNG b64), agree:true, ua }
function eumSignPut_(au, b) {
  if (b.agree !== true && b.agree !== 'true' && b.agree !== 1) return { ok: false, message: '내용 확인·전자서명 동의에 체크해 주세요.' };
  var sig = eumSignB64Ok_(b.sig, EUM_SIGN_MAX_SIG_B64_); if (!sig) return { ok: false, message: '서명 그림을 받지 못했습니다. 다시 써 주세요.' };
  var bytes = Utilities.base64Decode(sig);
  if (!(bytes.length > 8 && (bytes[0] & 255) === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47)) return { ok: false, message: '서명 그림을 받지 못했습니다. 다시 써 주세요.' };
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var x0 = eumSignRow_(String(b.sid || ''));
  if (!x0 || x0.row.pid !== au.pid) return { ok: false, message: '서명할 문서를 찾지 못했습니다.' };
  if (x0.row.상태 === EUM_SIGN_STATES_.signed || x0.row.상태 === EUM_SIGN_STATES_.done) return { ok: true, again: true, audit: eumSignAudit_(x0.row) }; // 두 번 눌러도 한 번만
  if (x0.row.상태 !== EUM_SIGN_STATES_.req) return { ok: false, message: '세무사가 거둔 요청입니다.' };
  // 고객이 적을 칸(자리 kind 'text') — 자리 차례대로 b.fields[자리 번호]. 하나라도 비면 받지 않는다(빈 칸이 서명본에 남지 않게)
  var spots0 = eumJson_(x0.row.자리, []), inFields = b.fields && typeof b.fields === 'object' ? b.fields : {}, fields = [];
  for (var si = 0; si < spots0.length; si++) {
    if (spots0[si].k !== 'text') continue;
    var fv = String(inFields[si] == null ? '' : inFields[si]).replace(/[\r\n\t]+/g, ' ').trim();
    if (!fv) return { ok: false, message: '「' + spots0[si].label + '」 칸을 적어 주세요.' };
    if (fv.length > 120) return { ok: false, message: '「' + spots0[si].label + '」 칸이 너무 깁니다(120자까지).' };
    fields.push({ i: si, label: String(spots0[si].label || ''), value: fv });
  }
  // [2026-12-02] 고를 자리(kind 'pick') — b.picks[자리 번호] = 고른 것 차례. 하나라도 안 고르면 받지 않는다
  var inPicks = b.picks && typeof b.picks === 'object' ? b.picks : {}, picks = [];
  for (var pi = 0; pi < spots0.length; pi++) {
    if (spots0[pi].k !== 'pick') continue;
    var po = spots0[pi].opts || [], pv = Math.floor(Number(inPicks[pi]));
    if (!(pv >= 0 && pv < po.length)) return { ok: false, message: '「' + spots0[pi].label + '」에서 하나를 골라 주세요.' };
    picks.push({ i: pi, o: pv, label: String(spots0[pi].label || ''), value: String(po[pv].t || '') });
  }
  if (eumBump_('eum_sg_' + au.pid, 600) > 10) return { ok: false, message: '잠시 뒤 다시 해 주세요.' };
  var c = eumSignCase_(x0.row.사건ID); if (!c || !c.폴더ID) return { ok: false, message: '지금은 받을 수 없습니다. 세무사에게 말씀해 주세요.' };
  var sigFile = eumSignFolders_(c).log.createFile(Utilities.newBlob(bytes, 'image/png', x0.row.문서 + '_' + x0.row.sid + '_서명.png'));
  var memo = eumRoomMemo_(rr.room);
  var res = withLockStrict_(10000, function () {
    var x = eumSignRow_(x0.row.sid);
    if (x.row.상태 !== EUM_SIGN_STATES_.req) return { audit: eumSignAudit_(x.row), again: true };
    var now = eumNow_(), g = eumJson_(x.row.기록, {});
    g.name = String(rr.room.이름 || ''); g.phone = eumPhoneMask_(eumRoomCur_(rr.room, memo)); g.dev = String(au.hash || '').slice(0, 12); g.ua = String(b.ua || '').slice(0, 120); g.sigHash = eumSignHex_(bytes); g.fields = fields; g.picks = picks;
    x.row.상태 = EUM_SIGN_STATES_.signed; x.row.서명때 = now; x.row.서명ID = sigFile.getId(); x.row.기록 = JSON.stringify(g);
    eumPut_(x.sh, EUM_SH_, x.row);
    // 고객 글 한 줄 — 세무사님 화면·봇에 「서명했습니다」
    var msg = { mid: eumId_('m'), pid: au.pid, 때: now, 누가: 'c', 글: '「' + eumSignLabel_(x.row.문서) + '」에 서명했습니다.', 파일: '[]', 사건ID: String(x.row.사건ID || ''), 봇글: '', 표시: 'signed:' + x.row.sid };
    eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, msg);
    var y = eumRoom_(au.pid), m = eumRoomMemo_(y.room); m.last = { w: 'c', t: msg.글 }; m.seen = now;
    y.room.메모 = JSON.stringify(m); y.room.마지막때 = now; y.room.세무사안읽음 = Number(y.room.세무사안읽음 || 0) + 1; eumPut_(y.sh, EUM_RH_, y.room);
    return { audit: eumSignAudit_(x.row), msg: msg, room: y.room };
  });
  if (res.msg) {
    try { eumTellText_(res.room, res.msg, [c]); } catch (e) {}
    try { caseProcLog_(String(c.id), { by: '고객', what: '서명함', detail: res.audit.doc + ' — ' + res.audit.name + ' 님 이음챗 서명(' + res.audit.when + ', ' + res.audit.phone + ')' }); } catch (e) {}
    try { eumCount_('sign'); } catch (e) {}
  } else { try { sigFile.setTrashed(true); } catch (e) {} }
  return { ok: true, again: !!res.again, audit: res.audit };
}
// 서명본 PDF 받기 — 고객 화면이 쪽 그림 + 서명 + 서명 기록 쪽으로 만든 것. 사건 「보고서」에 「○○_서명본.pdf」
function eumSignDone_(au, b) {
  var pdf = eumSignB64Ok_(b.pdf, EUM_SIGN_MAX_PDF_B64_); if (!pdf) return { ok: false, message: '서명본을 받지 못했습니다. 다시 해 주세요.' };
  var bytes = Utilities.base64Decode(pdf);
  if (!(bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return { ok: false, message: '서명본을 받지 못했습니다. 다시 해 주세요.' };
  var x0 = eumSignRow_(String(b.sid || ''));
  if (!x0 || x0.row.pid !== au.pid) return { ok: false, message: '서명할 문서를 찾지 못했습니다.' };
  if (x0.row.상태 === EUM_SIGN_STATES_.done) return { ok: true, again: true };
  if (x0.row.상태 !== EUM_SIGN_STATES_.signed) return { ok: false, message: '먼저 서명해 주세요.' };
  var c = eumSignCase_(x0.row.사건ID); if (!c || !c.폴더ID) return { ok: false, message: '지금은 받을 수 없습니다. 세무사에게 말씀해 주세요.' };
  var rep = eumSignFolders_(c).rep, base = x0.row.문서 + '_서명본';
  var name = rep.getFilesByName(base + '.pdf').hasNext() ? base + '_' + eumSignStamp_() + '.pdf' : base + '.pdf'; // 앞 서명본은 덮어쓰지 않는다
  var file = rep.createFile(Utilities.newBlob(bytes, 'application/pdf', name));
  var out = withLockStrict_(10000, function () {
    var x = eumSignRow_(x0.row.sid);
    if (x.row.상태 === EUM_SIGN_STATES_.done) return { again: true };
    var g = eumJson_(x.row.기록, {}); g.finalHash = eumSignHex_(bytes); g.finalName = name;
    x.row.상태 = EUM_SIGN_STATES_.done; x.row.끝때 = eumNow_(); x.row.서명본ID = file.getId(); x.row.기록 = JSON.stringify(g);
    eumPut_(x.sh, EUM_SH_, x.row);
    return { row: x.row };
  });
  if (out.again) { try { file.setTrashed(true); } catch (e) {} return { ok: true, again: true }; }
  var kind = String(out.row.종류 || '');
  if (kind === 'poa' || kind === 'poa_revoke') { try { poaSigned_(String(c.id), kind === 'poa_revoke', file.getName()); } catch (e) {} }
  try { caseProcLog_(String(c.id), { by: 'GAS', what: '서명본 저장', detail: name + ' — 사건 「보고서」 · 파일 ' + file.getId() }); } catch (e) {}
  try { if (typeof tg_ready_ === 'function' && tg_ready_()) { var rr = eumRoom_(au.pid); tg_send_('✍ ' + (rr ? rr.room.이름 : '') + ' 님 서명본 받음 — ' + name, { bot: 'eum', topic: 'work', buttons: [[tg_openBtn_(String(c.id), 'reports', '넥스에서 열기')]] }); } } catch (e) {}
  return { ok: true, name: name };
}
