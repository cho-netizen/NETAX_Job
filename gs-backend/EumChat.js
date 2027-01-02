// ============================================================
// [2026-11-30 이음챗] 고객 대화방 — 세무사님 「카카오채널을 완전히 없애서 넥스시스템자체로 해결하는 방안」 → 「권장대로 만들고 커푸배하라」
//  계획서: 총괄관리자/_기록/카카오채널_대체_계획서_20261130.html
//  뼈대(세무사님 말씀 그대로)
//   · 이중구조 — 「파일만 확보하고 대화는 나에게 맡기는」: 파일은 넥스가 조용히 사건에 넣고, 대화는 세무사님이 하신다.
//     고객의 말에 기계가 답하지 않는다. 저절로 나가는 것은 「받은 파일 확인 글」 하나뿐(충분히 기다렸다가 모두 합쳐 한 번).
//   · 1인 1방 — 한 사람에게 방 하나, 한 방에는 그분과 세무사님 둘뿐.
//   · 홈페이지는 아무나, 대화방은 자격(휴대폰 번호 확인 한 번)을 갖춘 분만. 문자로 주소를 보내 누르게 하지 않는다.
//   · 대화는 사람에, 서류와 기록은 사건에 — 글·파일마다 사건 꼬리표(고객 눈에는 안 보임).
//  저장: 고객 창구 시트(MY_SHEET_ID)에 탭 셋 — 「이음챗_방」·「이음챗_글」·「이음챗_기기」. 숫자 6자리는 캐시(5분).
//  입구: 고객 화면(홈페이지 /chat/)은 공개 화면 열쇠로 eum_* (PUBLIC_ACTIONS_), 세무사님 화면은 로그인 표로 eum_admin.
// ============================================================
var EUM_R_ = '이음챗_방', EUM_M_ = '이음챗_글', EUM_D_ = '이음챗_기기';
var EUM_RH_ = ['pid', '이름', '휴대폰', '고객ID', '만든때', '마지막때', '고객안읽음', '세무사안읽음', '상태', '메모'];
var EUM_MH_ = ['mid', 'pid', '때', '누가', '글', '파일', '사건ID', '봇글', '표시'];
// [2026-12-03] 읽음 = 고객 화면이 알려 온 「여기까지 봤음」 기록(JSON [[본 마지막 세무사 글의 때, 알려 온 때], …] 최근 100개) — eumSeenMark_
var EUM_DH_ = ['표', 'pid', '만든때', '만료때', '기기', '생일확인때', '본때', '읽음'];
var EUM_CFG_PROP_ = 'EUM_CFG', EUM_QUICK_PROP_ = 'EUM_QUICK';
var EUM_HOLD_FOLDER_ = '이음챗 받은 자리', EUM_LOOSE_FOLDER_ = '이음챗';
var EUM_MAX_TEXT_ = 2000, EUM_MAX_B64_ = 14 * 1024 * 1024; // 글 2,000자 · 파일 한 개 약 10MB
var EUM_OK_EXT_ = /\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?|pdf|hwpx?|docx?|xlsx?|pptx?|txt|csv|zip|webm|m4a|mp3|ogg|wav|aac)$/i; // [2026-12-23] 녹음(자문 의뢰 「말로 남기기」)

function eumCfg_() {
  var o = {}; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty(EUM_CFG_PROP_) || '{}') || {}; } catch (e) { o = {}; }
  return { ackMin: Number(o.ackMin) > 0 ? Number(o.ackMin) : 10, ackMax: Number(o.ackMax) > 0 ? Number(o.ackMax) : 60, smsWait: Number(o.smsWait) > 0 ? Number(o.smsWait) : 3, tellWait: 45 };
}
function eumNow_() { return Date.now(); }
function eumRand_() { return Math.random().toString(36).slice(2, 8); }
function eumId_(p) { return p + eumNow_().toString(36) + eumRand_().slice(0, 4); }
function eumDigits_(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function eumPhoneOk_(d) { return /^01[016789]\d{7,8}$/.test(d); }
function eumPhoneFmt_(d) { d = eumDigits_(d); return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d; }
function eumPhoneMask_(d) { d = eumDigits_(d); return d.length >= 8 ? d.slice(0, 3) + '-····-' + d.slice(-4) : d; }
function eumHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)).slice(0, 43); }
function eumJson_(s, d) { try { var o = JSON.parse(String(s || '')); return o == null ? d : o; } catch (e) { return d; } }
function eumHm_(t) { return Utilities.formatDate(new Date(Number(t)), 'Asia/Seoul', 'MM-dd HH:mm'); }

// ── 시트 ──────────────────────────────────────────────
var EUM_SS_MEMO_ = null;
function eumSS_() { if (!EUM_SS_MEMO_) EUM_SS_MEMO_ = SpreadsheetApp.openById(MY_SHEET_ID); return EUM_SS_MEMO_; }
function eumSheet_(name, head) {
  var ss = eumSS_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); }
  return sh;
}
// 줄을 이름표 달린 것으로 읽는다(_r = 시트 줄 번호)
function eumRows_(name, head) {
  var sh = eumSheet_(name, head), n = sh.getLastRow();
  if (n < 2) return { sh: sh, rows: [] };
  var v = sh.getRange(2, 1, n - 1, head.length).getValues(), rows = [];
  for (var i = 0; i < v.length; i++) { if (!v[i][0]) continue; var o = { _r: i + 2 }; for (var k = 0; k < head.length; k++) o[head[k]] = v[i][k]; rows.push(o); }
  return { sh: sh, rows: rows };
}
function eumRowArr_(head, o) { return head.map(function (h) { var x = o[h]; return x == null ? '' : (typeof x === 'object' ? JSON.stringify(x) : x); }); }
function eumPut_(sh, head, o) { sh.getRange(o._r, 1, 1, head.length).setValues([eumRowArr_(head, o)]); }
function eumAdd_(sh, head, o) { sh.appendRow(eumRowArr_(head, o)); }
function eumRoomMemo_(room) { var m = eumJson_(room.메모, {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; }
// [2026-11-30 옛 번호 구멍 막기 — 세무사님 "구멍을 막아라"] 방의 번호 목록 / 지금 쓰는 번호 / 이름 견주기
//   메모에 두는 것: cur = 마지막으로 본인 확인한(또는 세무사님이 더하신) 번호 — 알림 문자·화면 표시는 이 번호로 /
//   off = 세무사님이 떼신 번호(고객관리에 남아 있어도 이 방에 다시 붙이지 않는다) / aka = 같은 분으로 받아들인 다른 이름 / fk = 받은 파일 폴더 이름 끝 4자리(번호를 떼도 폴더가 갈리지 않게)
function eumRoomPhones_(room) { var seen = {}, out = []; String(room.휴대폰 || '').split(',').forEach(function (s) { var d = eumDigits_(s); if (d && !seen[d]) { seen[d] = 1; out.push(d); } }); return out; }
function eumRoomCur_(room, memo) { var ps = eumRoomPhones_(room), m = memo || eumRoomMemo_(room); return m.cur && ps.indexOf(String(m.cur)) !== -1 ? String(m.cur) : (ps.length ? ps[ps.length - 1] : ''); }
function eumNameKey_(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
function eumRoomNamed_(room, key, memo) { if (!key) return false; var m = memo || eumRoomMemo_(room); return [room.이름, m.typed].concat(Array.isArray(m.aka) ? m.aka : []).some(function (n) { return eumNameKey_(n) === key; }); }
function eumFolderKey_(room) { var m = eumRoomMemo_(room); return String(m.fk || (eumRoomPhones_(room)[0] || '').slice(-4)); }

// ── 고객관리·사건과 잇기 ─────────────────────────────────
// 번호가 고객관리의 「전화번호」 칸에 있는 고객(한 분일 때만 — 같은 번호가 두 분이면 저절로 잇지 않는다)
// nameKey를 주면 이름까지 같은 고객만(들어오는 길 — 번호만으로는 잇지 않는다)
function eumClientByPhone_(digits, nameKey) {
  try {
    var cs = client_getSheets_().clients, d = cs.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS), hit = [];
    for (var i = 1; i < d.length; i++) {
      var id = String(d[i][col.id] || ''); if (!id) continue;
      var nums = client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_);
      if (nums.indexOf(digits) !== -1) hit.push({ id: id, name: String(d[i][col.성명] || '').trim(), rrn: col.주민등록번호암호화 !== undefined ? String(d[i][col.주민등록번호암호화] || '') : '' });
    }
    if (nameKey) hit = hit.filter(function (h) { return eumNameKey_(h.name) === nameKey; });
    return hit.length === 1 ? hit[0] : null;
  } catch (e) { return null; }
}
// [2026-12-02] 이름이 같고 고객관리 휴대폰 칸이 빈 고객(최대 5) — 「방 열기」에서 번호로 못 찾았을 때 「그분으로 이을까요」 후보
function eumNoPhoneSameName_(nameKey) {
  if (!nameKey) return [];
  try {
    var cs = client_getSheets_().clients, d = cs.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS), out = [];
    for (var i = 1; i < d.length && out.length < 5; i++) {
      var id = String(d[i][col.id] || ''); if (!id) continue;
      if (eumNameKey_(String(d[i][col.성명] || '')) !== nameKey) continue;
      if (client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_).filter(eumPhoneOk_).length) continue; // 휴대폰이 있는 같은 이름은 다른 분일 수 있다 — 묻지 않는다
      out.push({ id: id, name: String(d[i][col.성명] || '').trim() });
    }
    return out;
  } catch (e) { return []; }
}
function eumClientById_(id) {
  if (!id) return null;
  try {
    var cs = client_getSheets_().clients, d = cs.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
    for (var i = 1; i < d.length; i++) if (String(d[i][col.id] || '') === String(id)) return { id: String(id), name: String(d[i][col.성명] || '').trim(), rrn: col.주민등록번호암호화 !== undefined ? String(d[i][col.주민등록번호암호화] || '') : '', _row: i + 1, _col: col, _sh: cs, phone: String(d[i][col.전화번호] || '') };
  } catch (e) {}
  return null;
}
function eumCases_() {
  try { var r = work_getCases({}); var o = r && r.getContent ? JSON.parse(r.getContent()) : r; return (o && o.cases) || []; } catch (e) { return []; }
}
function eumCaseOpen_(c) { var s = String(c.상태 || ''); return !caseClosed_(c) && !/보류/.test(s) && !/^(가상|모의|시험)/.test(String(c.사건명 || c.고객명 || '')); }
// 이 고객이 「맡기신 쪽」인 사건(주 고객·공동 의뢰인·상속인) / 그 밖의 당사자로 올라 있는 사건(거래 상대방일 수 있음 — 저절로 잇지 않는다)
function eumCasesOf_(clientId, all) {
  var out = { own: [], other: [] }; if (!clientId) return out;
  (all || eumCases_()).forEach(function (c) {
    if (!eumCaseOpen_(c)) return;
    var ov = c.사건개요 && typeof c.사건개요 === 'object' ? c.사건개요 : {};
    var own = String(c.고객ID || '') === String(clientId);
    ['고객추가ID목록', '상속인추가ID목록'].forEach(function (k) { if (Array.isArray(ov[k]) && ov[k].map(String).indexOf(String(clientId)) !== -1) own = true; });
    if (String(ov.상속인ID || '') === String(clientId)) own = true;
    if (own) { out.own.push(c); return; }
    var hit = false;
    Object.keys(ov).forEach(function (k) {
      if (!/Id$|ID$|Ids$|ID목록$/.test(k)) return;
      var v = ov[k]; if (Array.isArray(v) ? v.map(String).indexOf(String(clientId)) !== -1 : String(v || '') === String(clientId)) hit = true;
    });
    if (hit) out.other.push(c);
  });
  return out;
}
function eumCaseLabel_(c) { return String(c.사건명 || c.고객명 || ''); }
function eumCaseBrief_(c) { return { id: String(c.id), name: eumCaseLabel_(c) }; }

// ── 휴대폰 확인(자격) ────────────────────────────────────
// 구글 캐시는 최대 6시간(21600초)까지만 기억한다 — 더 길게 적어도 6시간. 그래서 「하루」 횟수는 아래 eumDayBump_로 센다.
function eumBump_(key, sec) { var c = CacheService.getScriptCache(), n = Number(c.get(key) || 0) + 1; c.put(key, String(n), Math.min(Number(sec) || 600, 21600)); return n; }
// [2026-12-01] 하루 횟수 — 스크립트 속성에 한국 날짜와 함께 둔다(날이 바뀌면 처음부터). 캐시에 86400초로 넣던 것은 실제로는 6시간마다
//   다시 세어질 수 있었다(검토 중 찾음 · 세무사님 「모두 고치고 커푸배하라」). 묶음(on 번호 / od 기기 / oa 전체 / ul 방 올리기)마다 속성 하나.
function eumDayBump_(group, key) {
  var day = Utilities.formatDate(new Date(eumNow_()), 'Asia/Seoul', 'yyyyMMdd'), n = 0;
  withLockStrict_(5000, function () {
    var p = PropertiesService.getScriptProperties(), pk = 'EUM_DAY_' + group, o = eumJson_(p.getProperty(pk), {});
    if (o.day !== day) o = { day: day, n: {} };
    o.n = o.n || {}; n = o.n[key] = Number(o.n[key] || 0) + 1;
    p.setProperty(pk, JSON.stringify(o));
  });
  return n;
}
function eumOtpRequest_(b) {
  var d = eumDigits_(b.phone), name = String(b.name || '').trim().slice(0, 20);
  if (name.length < 2) return { ok: false, message: '이름을 적어 주세요.' };
  if (!eumPhoneOk_(d)) return { ok: false, message: '휴대폰 번호를 다시 확인해 주세요.' };
  // 남의 번호로 문자를 마구 보내게 하는 장난 막기 — 번호마다·기기마다·전체 하루 횟수
  if (eumDayBump_('on', d) > 5) return { ok: false, message: '오늘은 이 번호로 인증번호를 더 보낼 수 없습니다. 내일 다시 해 주세요.' };
  if (b.did && eumDayBump_('od', eumHash_(b.did).slice(0, 20)) > 10) return { ok: false, message: '오늘은 더 보낼 수 없습니다. 내일 다시 해 주세요.' };
  if (eumDayBump_('oa', 'all') > 300) { try { tg_sys_('이음챗 — 오늘 인증번호 요청이 300번을 넘어 막았습니다(장난 의심).'); } catch (e) {} return { ok: false, message: '지금은 인증번호를 보낼 수 없습니다. 잠시 뒤 다시 해 주세요.' }; }
  var code = String(Math.floor(100000 + Math.random() * 900000));
  CacheService.getScriptCache().put('eum_otp_' + d, JSON.stringify({ code: code, name: name, tries: 0 }), 300);
  var r = booking_sendSMS(d, '[이음세무컨설팅] 인증번호 ' + code + ' (5분 안에 입력해 주세요)'); // [2026-11-30] 「확인 숫자」→「인증번호」 — 누구나 아는 말로(세무사님 "<확인 숫자 받기>는 무엇인가?")
  if (!r || r.success === false) return { ok: false, message: '문자를 보내지 못했습니다. 잠시 뒤 다시 해 주세요.' };
  try { eumCount_('otp'); } catch (e) {}
  return { ok: true };
}
function eumOtpVerify_(b) {
  var d = eumDigits_(b.phone), code = eumDigits_(b.code), cache = CacheService.getScriptCache();
  var o = eumJson_(cache.get('eum_otp_' + d), null);
  if (!o) return { ok: false, message: '인증번호의 시간이 지났습니다. 다시 받아 주세요.' };
  if (o.code !== code) {
    o.tries = Number(o.tries || 0) + 1;
    if (o.tries >= 5) { cache.remove('eum_otp_' + d); return { ok: false, message: '여러 번 틀려 인증번호를 지웠습니다. 다시 받아 주세요.' }; }
    cache.put('eum_otp_' + d, JSON.stringify(o), 300);
    return { ok: false, message: '인증번호가 맞지 않습니다.' };
  }
  cache.remove('eum_otp_' + d);
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var res = withLockStrict_(10000, function () {
    var room = eumRoomFor_(d, o.name);
    var now = eumNow_();
    eumAdd_(eumSheet_(EUM_D_, EUM_DH_), EUM_DH_, { 표: eumHash_(token), pid: room.pid, 만든때: now, 만료때: now + 365 * 86400000, 기기: String(b.ua || '').slice(0, 80), 생일확인때: '', 본때: now });
    return room;
  });
  return { ok: true, token: token, name: String(res.이름 || o.name) };
}
// 번호 + 이름 → 방(없으면 만든다). 잠금 안에서 부른다.
// [2026-11-30 옛 번호 구멍 막기 — 세무사님 "구멍을 막아라"] 번호만 맞으면 그 방이 열리던 것을, 이름까지 맞아야 열리게 했다.
//   휴대폰 번호는 주인이 바뀐다(해지한 번호를 통신사가 다른 사람에게 줌). 옛 번호를 받은 남이 인증번호를 받아도 그 고객의 지난 대화를 볼 수 없어야 한다.
//   이름이 다르면 빈 「새 문의」 방을 연다(휴대폰 하나를 같이 쓰는 가족도 이름으로 갈려 1인 1방).
//   같은 분이 이름을 달리 적어 방이 갈린 것이면 세무사님이 넥스 화면에서 합치신다(eumAdmMerge_·eumAdmLink_).
function eumRoomFor_(digits, typedName) {
  var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(), room = null, key = eumNameKey_(typedName);
  var use = function (r, changed) { var m = eumRoomMemo_(r), pre = !!m.pre; if (pre) delete m.pre; if (changed || pre || String(m.cur || '') !== digits) { m.cur = digits; r.메모 = JSON.stringify(m); eumPut_(R.sh, EUM_RH_, r); } return r; }; // 방금 확인한 번호가 「지금 쓰는 번호」 · [2026-12-01] 세무사님이 먼저 연 방(pre)에 처음 들어오면 그 표시를 지운다 — 그 뒤 알림 문자는 보통 문자로
  R.rows.forEach(function (r) { if (!room && eumRoomPhones_(r).indexOf(digits) !== -1 && eumRoomNamed_(r, key)) room = r; });
  if (room) return use(room, false);
  var cl = eumClientByPhone_(digits, key); // 고객관리에 이 번호가 본인 번호로 적혀 있고 이름도 같은 고객
  if (cl) R.rows.forEach(function (r) { if (!room && String(r.고객ID || '') === cl.id) room = r; });
  if (room) {
    if ((eumRoomMemo_(room).off || []).indexOf(digits) === -1) { room.휴대폰 = eumRoomPhones_(room).concat([digits]).map(eumPhoneFmt_).join(','); return use(room, true); } // 같은 고객의 다른 번호(고객관리에 본인 번호로 적혀 있음)
    cl = null; room = null; // 세무사님이 그 방에서 떼신 번호 — 다시 붙이지 않고 새 문의로 받는다
  }
  room = { pid: eumId_('r'), 이름: cl ? cl.name : typedName, 휴대폰: eumPhoneFmt_(digits), 고객ID: cl ? cl.id : '', 만든때: now, 마지막때: now, 고객안읽음: 0, 세무사안읽음: 0, 상태: cl ? '고객' : '새 문의', 메모: JSON.stringify(cl ? { cur: digits } : { typed: typedName, cur: digits }) };
  eumAdd_(R.sh, EUM_RH_, room);
  return room;
}
// [2026-11-30 세무사님 "마지막챗으로 부터 상당한 기간이 지난 경우에도 본인확인을 다시해야 하는 것 아닌가?"]
//   기억해 둔 확인(기기표)은 그 기기로 이음챗을 마지막으로 연 때부터 EUM_IDLE_DAYS_일까지만 쓴다 — 오래 안 열었으면 본인 확인(이름·번호·인증번호)을 다시.
//   그사이 번호나 기기의 주인이 바뀌었을 수 있어서다. 쓰는 동안에는 「본때」가 새로워져 끊기지 않는다(만든 뒤 1년 한도는 그대로).
var EUM_IDLE_DAYS_ = 30; // [2026-12-01 세무사님 "90일은 너무 길다. 30일로 하자"]
// 기기표 → 방 번호(캐시 5분)
function eumAuth_(token) {
  if (!token || typeof token !== 'string' || token.length < 40 || token.length > 100) return null;
  var h = eumHash_(token), cache = CacheService.getScriptCache(), hit = cache.get('eum_tk_' + h);
  if (hit) { var p = hit.split('|'); return { pid: p[0], dobAt: Number(p[1] || 0), hash: h }; }
  var D = eumRows_(EUM_D_, EUM_DH_), now = eumNow_(), dev = null;
  D.rows.forEach(function (r) { if (!dev && r.표 === h && Number(r.만료때 || 0) > now && Number(r.본때 || r.만든때 || 0) > now - EUM_IDLE_DAYS_ * 86400000) dev = r; });
  if (!dev) return null;
  cache.put('eum_tk_' + h, dev.pid + '|' + Number(dev.생일확인때 || 0), 300);
  return { pid: String(dev.pid), dobAt: Number(dev.생일확인때 || 0), hash: h };
}
function eumRoom_(pid) { var R = eumRows_(EUM_R_, EUM_RH_), room = null; R.rows.forEach(function (r) { if (r.pid === pid) room = r; }); return room ? { sh: R.sh, room: room } : null; }

// ── 고객 화면이 부르는 입구 ───────────────────────────────
function eumApi_(body) {
  try {
    var a = String(body.action || '');
    if (a === 'eum_otp') return eumOtpRequest_(body);
    if (a === 'eum_verify') return eumOtpVerify_(body);
    if (a === 'eum_deposit') return eumDeposit_(body); // [2026-12-23 차례 3] 휴대폰 은행 알림(EumDesk.js) — 기기표 대신 제 열쇠로 검사, 열쇠를 안 만드셨으면 늘 거절
    var au = eumAuth_(body.token);
    if (!au) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
    if (a === 'eum_read') return eumRead_(au, body);
    if (a === 'eum_seen') return eumSeenMark_(au, body); // [2026-12-03] 고객 화면이 「여기까지 봤음」(보통은 작은 서버가 받음)
    if (a === 'eum_fbok') return eumFbCheck_(au); // [2026-12-01 파이어베이스] 출입증 서버가 부름(보통은 작은 서버가 답함)
    if (a === 'eum_send') return eumSend_(au, body);
    if (a === 'eum_after') { var nf = 0; try { nf = eumFastFinish_(au.pid); } catch (e) { try { console.error('이음챗 빠른 길 마무리: ' + (e && e.message || e)); } catch (e2) {} } return { ok: true, n: nf }; } // [2026-12-01] 빠른 길(gs-light)로 보낸 글의 마무리
    if (a === 'eum_upload') return eumUpload_(au, body);
    if (a === 'eum_file') return eumFile_(au, body);
    // [2026-12-01] 서명 받기(EumSign.js) — 서명할 문서 보기·서명 보내기·서명본 보내기
    if (a === 'eum_sign_get') return eumSignGet_(au, body);
    if (a === 'eum_sign_put') return eumSignPut_(au, body);
    if (a === 'eum_sign_done') return eumSignDone_(au, body);
    // [2026-12-23 차례 2] netax.kr 창구 「자문 의뢰」(EumAsk.js)
    if (a === 'eum_ask_info') return eumAskInfo_(au);
    if (a === 'eum_ask') return eumAsk_(au, body);
    if (a === 'eum_page') return eumPage_(au, body); // [2026-12-23 차례 5] 「보기만」 보고서의 쪽 그림(EumReport.js)
    if (a === 'eum_docs') return eumDocsPub_(au); // [2026-12-23 차례 4] 받을 서류·내가 보낸 서류(EumDocs.js — 보통은 작은 서버가 답함)
    if (a === 'eum_visit_pick') return eumVisitPick_(au, body); // [2026-12-23 차례 3] 방문 시간 고르기(EumDesk.js)
    return { ok: false, message: '알 수 없는 요청입니다.' };
  } catch (e) {
    try { console.error('이음챗: ' + (e && e.message || e)); } catch (e2) {}
    return { ok: false, message: '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.' };
  }
}
function eumFileKind_(f) { var n = String(f.name || ''), m = String(f.mime || ''); return /^image\//.test(m) || /\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?)$/i.test(n) ? 'img' : (/pdf/.test(m) || /\.pdf$/i.test(n)) ? 'pdf' : 'file'; }
// 고객에게 보이는 글 모양 — 사건 꼬리표·드라이브 번호 같은 안쪽 것은 싣지 않는다
function eumPub_(m) {
  var files = eumJson_(m.파일, []), give = m.누가 === 't', sg = /^sign:(\S+)/.exec(String(m.표시 || ''));
  var o = { id: m.mid, at: Number(m.때), who: m.누가 === 'c' ? 'me' : m.누가 === 's' ? 'sys' : 'tax', text: String(m.글 || ''),
    files: files.map(function (f, i) { return eumPubRep_(f, { name: String(f.name || ''), kind: eumFileKind_(f), get: give ? i : -1, item: f.item ? String(f.item) : undefined }); }) };
  if (sg && give) o.sign = sg[1]; // [2026-12-01] 「서명할 문서」 글 — 상태는 읽기 답의 signs로
  var vz = /^visit:(\S+)/.exec(String(m.표시 || '')); if (vz && give) o.visit = vz[1]; // [2026-12-23 차례 3] 방문 시간 제안 — 상태는 읽기 답의 visit로
  return o;
}
function eumRead_(au, b) {
  var M = eumRows_(EUM_M_, EUM_MH_), after = Number(b.after || 0), rr = eumRoom_(au.pid);
  if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var list = M.rows.filter(function (m) { return m.pid === au.pid && Number(m.때) > after; }).sort(function (x, y) { return Number(x.때) - Number(y.때); }).slice(-300).map(eumPub_);
  eumSeenTouch_(au);
  if (Number(b.app) === 1) eumAppSeen_(au.pid);
  var signs = list.some(function (m) { return m.sign; }) || Number(b.signs) === 1 ? eumSignStates_(au.pid) : undefined; // [2026-12-01] 서명 요청 상태(앞서 받은 글의 상태가 바뀐 것도 화면이 알게 — 화면이 서명 글을 들고 있으면 signs:1)
  var gone = eumGoneOf_(eumRoomMemo_(rr.room)).map(function (g) { return String(g.id); }); // [2026-12-17] 회수한 글 — 이미 그려진 말풍선을 화면이 흔적 없이 걷는다
  var rm0 = eumRoomMemo_(rr.room);
  return { ok: true, name: String(rr.room.이름 || ''), list: list, now: eumNow_(), signs: signs, gone: gone.length ? gone : undefined,
    visit: rm0.visit ? eumVisitPub_(rm0.visit) : undefined, askState: rm0.ask ? String(rm0.ask.state || '') : undefined, blocked: rm0.block ? 1 : undefined }; // [2026-12-23 차례 3]
}
// [2026-12-01] 바탕화면 이음챗(앱)으로 들어온 고객 수 — 쓰임 표 「앱」 칸(계획서 이음챗_앱설치_계획서_20261201 ㉣).
//   그달 처음 앱으로 연 방만 센다. 읽기는 몇 초마다 오므로 방마다 6시간에 한 번만 속성을 본다.
function eumAppSeen_(pid) {
  try {
    var c = CacheService.getScriptCache(), ck = 'eum_app_' + pid; if (c.get(ck)) return; c.put(ck, '1', 21600);
    var ym = Utilities.formatDate(new Date(eumNow_()), 'Asia/Seoul', 'yyyyMM');
    withLockStrict_(5000, function () {
      var p = PropertiesService.getScriptProperties(), pk = 'EUM_APP_' + ym, o = eumJson_(p.getProperty(pk), {});
      o.p = o.p || []; if (o.p.indexOf(pid) !== -1) return; o.p.push(pid); p.setProperty(pk, JSON.stringify(o));
    });
  } catch (e) {}
}
// 고객이 본 때 — 그 기기 줄의 「본때」 한 칸만 고친다(1분에 한 번). 방 줄을 통째로 다시 쓰지 않아 다른 저장과 부딪히지 않는다.
//  알림 문자를 「이미 보셨으면 안 보냄」으로 가르는 데 쓴다.
function eumSeenTouch_(au) {
  try {
    var cache = CacheService.getScriptCache(), k = 'eum_seen_' + au.hash.slice(0, 24);
    if (cache.get(k)) return; cache.put(k, '1', 60);
    var sh = eumSheet_(EUM_D_, EUM_DH_), n = sh.getLastRow(); if (n < 2) return;
    var col = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < col.length; i++) if (col[i][0] === au.hash) { sh.getRange(i + 2, EUM_DH_.indexOf('본때') + 1).setValue(eumNow_()); return; }
  } catch (e) {}
}
function eumSeenOf_(pid, memo, D) {
  var t = Number(memo && memo.seen || 0);
  try { (D || eumRows_(EUM_D_, EUM_DH_).rows).forEach(function (d) { if (d.pid === pid && Number(d.본때 || 0) > t) t = Number(d.본때); }); } catch (e) {}
  return t;
}
// ── [2026-12-03] 고객이 읽었나 — 세무사님 「넥스시스템의 이음챗에서 고객이 읽었는지 확인하는 기능이 있나?」 → 「권장대로 만들로 커푸배하라」 ──
//  고객 화면은 세무사님 글을 「화면이 보이는 동안」 그렸을 때만 그 글의 때를 알려 온다(eum_seen). 휴대폰이 꺼져 있거나 다른 앱이 앞이면 알리지 않는다.
//  알려 온 것은 그 기기 줄 「읽음」 칸에 [본 마지막 세무사 글의 때, 알려 온 때]로 쌓는다(한 칸만 고침 — 방 줄을 다시 쓰지 않아 다른 저장과 부딪히지 않음,
//  작은 서버는 잠금이 따로라 잠그지 않는다 — 「본때」와 같은 방식). 세무사님 화면은 글마다 「읽음 14:32」/「안 읽음」, 목록에 「고객 안 읽음 n」.
//  고객 화면에는 세무사님이 읽었는지 보이지 않는다(정하신 것 ㉠).
//  이 기능 전에 보낸 글은 「알려 온 것」이 없어 예전 「고객이 마지막으로 본 때」(본때)로만 가른다 — 읽음(때 모름)/안 읽음.
var EUM_READ_FROM_ = Date.UTC(2026, 11, 3, 3, 0, 0); // 2026-12-03 12:00(한국) — 이 뒤의 글은 고객 화면이 알려 온 것으로만 「읽음」
function eumSeenMark_(au, b) {
  var to = Math.floor(Number(b && b.seen || 0)), now = eumNow_();
  if (!(to > 0)) return { ok: true };
  if (to > now) to = now;
  var c = CacheService.getScriptCache(), k = 'eum_rd_' + au.hash.slice(0, 24);
  if (Number(c.get(k) || 0) >= to) return { ok: true, same: 1 };
  var done = false;
  try {
    var sh = eumSheet_(EUM_D_, EUM_DH_), n = sh.getLastRow(), col = EUM_DH_.indexOf('읽음') + 1;
    if (n >= 2) {
      var keys = sh.getRange(2, 1, n - 1, 1).getValues();
      for (var i = 0; i < keys.length; i++) {
        if (keys[i][0] !== au.hash) continue;
        var cell = sh.getRange(i + 2, col), arr = eumJson_(cell.getValue(), []); if (!Array.isArray(arr)) arr = [];
        var last = arr.length && Array.isArray(arr[arr.length - 1]) ? Number(arr[arr.length - 1][0]) || 0 : 0;
        if (to > last) { arr.push([to, now]); if (arr.length > 100) arr = arr.slice(-100); cell.setValue(JSON.stringify(arr)); }
        done = true; break;
      }
      if (done && !String(sh.getRange(1, col).getValue() || '')) sh.getRange(1, col).setValue('읽음'); // 이 칸이 생기기 전에 만든 시트의 머리줄
    }
  } catch (e) { try { console.error('이음챗 읽음: ' + (e && e.message || e)); } catch (e2) {} }
  if (done) { c.put(k, String(to), 21600); try { c.put('eum_v_all', String(now), 21600); } catch (e) {} } // 세무사님 이음챗 화면을 곧바로 깨운다(고객 화면은 깨우지 않음)
  return { ok: true };
}
// 방의 읽음 기록 — 그 방 모든 기기의 [본 글 때, 알려 온 때]와, 옛 글을 가를 「본때」
function eumReadsOf_(pid, D, memo) {
  var pairs = [];
  D.forEach(function (d) {
    if (d.pid !== pid) return;
    var a = eumJson_(d.읽음, []); if (!Array.isArray(a)) return;
    a.forEach(function (p) { if (Array.isArray(p) && Number(p[0]) > 0) pairs.push([Number(p[0]), Number(p[1]) || Number(p[0])]); });
  });
  return { pairs: pairs, old: eumSeenOf_(pid, memo, D) };
}
// 세무사님 글(때 t)을 고객이 읽었나 — 0 = 안 읽음, 1 = 읽음(때 모름 — 이 기능 전 글), 그 밖 = 읽은 때
function eumReadAt_(t, R) {
  if (t < EUM_READ_FROM_ && R.old >= t) return 1; // 이 기능 전 글을 예전 기록으로 이미 본 것 — 뒤에 알려 온 때를 읽은 때로 잘못 붙이지 않게
  var best = 0;
  R.pairs.forEach(function (p) { if (p[0] >= t && (!best || p[1] < best)) best = p[1]; });
  return best ? Math.max(best, t) : 0;
}
function eumSend_(au, b) {
  var text = String(b.text || '').replace(/\r/g, '').trim().slice(0, EUM_MAX_TEXT_);
  if (!text) return { ok: false, message: '적을 말이 없습니다.' };
  if (eumBump_('eum_rl_' + au.pid, 60) > 20) return { ok: false, message: '잠시 뒤 다시 보내 주세요.' };
  var r0 = eumRoom_(au.pid); if (!r0) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  if (!(eumMidOk_(b.mid) && eumMidSeen_(b.mid))) { var gt = eumGate_(r0.room); if (gt) return gt; } // [2026-12-23 차례 3] 차단·하루 50개(EumDesk.js)
  var own = eumCasesOf_(r0.room.고객ID).own; // 사건 목록 읽기는 잠금 밖에서
  var out = withLockStrict_(10000, function () {
    var x = eumRoom_(au.pid); if (!x) throw new Error('방 없음');
    var now = eumNow_();
    if (eumMidOk_(b.mid) && eumMidSeen_(b.mid)) return { msg: { mid: b.mid, 때: now }, room: x.room, own: own, dup: 1 }; // [2026-12-01] 같은 글 번호로 두 번 오면 한 번만
    var msg = { mid: eumMidOk_(b.mid) ? b.mid : eumId_('m'), pid: au.pid, 때: now, 누가: 'c', 글: text, 파일: '[]', 사건ID: own.length === 1 ? String(own[0].id) : '', 봇글: '', 표시: own.length > 1 ? 'amb' : '' }; // [2026-12-02] amb = 받을 때 사건이 둘 이상(저절로 잇기에서 뺌 — 세무사님이 고르심)
    eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, msg);
    var m = eumRoomMemo_(x.room); m.last = { w: 'c', t: text.slice(0, 60) }; m.seen = now;
    if (!m.wait) { m.wait = now; delete m.waitTold; } // [2026-12-01 다3] 세무사님 답을 기다리는 첫 글 시각(답하시면 걷힘)
    x.room.메모 = JSON.stringify(m); x.room.마지막때 = now; x.room.세무사안읽음 = Number(x.room.세무사안읽음 || 0) + 1;
    eumPut_(x.sh, EUM_RH_, x.room);
    return { msg: msg, room: x.room, own: own };
  });
  if (out.dup) return { ok: true, id: out.msg.mid, at: out.msg.때, dup: 1 };
  try { eumCount_('in'); } catch (e) {}
  // [2026-11-30] 파일을 보낸 바로 뒤의 말이 봇에 먼저 뜨던 것(파일 알림은 틱이 묶어서 늦게 보냄) — 아직 알리지 않은 파일 묶음이 있으면 그것부터 알리고 말을 알린다
  try { if ((eumRoomMemo_(out.room).tell || []).length) eumTickTell_(au.pid); } catch (e) { try { console.error('이음챗 파일 알림 먼저: ' + (e && e.message || e)); } catch (e2) {} }
  try { eumTellText_(out.room, out.msg, out.own); } catch (e) { try { console.error('이음챗 봇 알림: ' + (e && e.message || e)); } catch (e2) {} }
  eumLimitTell_(au.pid);
  return { ok: true, id: out.msg.mid, at: out.msg.때 };
}
// ── [2026-12-01 파이어베이스 실시간] ─────────────────────────
//  세무사님 「이 본 세션에서는 일단 권장대로 구현하고 커푸배하라」(계획서 이음챗_파이어베이스_실시간_계획서_20261201 — ㉠ 다 ㉡ ① ㉢ 방마다 200개 ㉣ 시험부터).
//  화면이 구글 파이어베이스(Firestore)에 글을 바로 쓰고 서로 듣는다(0.3~0.5초). 시트가 장부인 것은 그대로 — 화면은 같은 글 번호(mid)로
//  지금처럼 서버에도 보낸다(아래 mid 받기·두 번 온 것 거르기). 출입증(파이어베이스 로그인 표)은 작은 클라우드 서버(cloudrun-eum,
//  netax-eum-token)가 작은 관리 서버(gs-light)의 eum_fbok·fbok에 물어보고 내준다 — 열쇠 파일 없이 구글이 서명.
//  EUM_FB_MODE_: 'test' = 세무사님 휴대폰 번호가 붙은 방만 · 'all' = 모든 방 · '' = 끔(화면은 지금 길 그대로).
var EUM_FB_MODE_ = 'all'; // [2026-12-01] 세무사님 「모든 고객방으로 넓히고 커푸배하라」 — 세무사님 번호 방 시험 뒤 모든 방
function eumMidOk_(m) { return typeof m === 'string' && /^m[a-z0-9]{8,20}$/.test(m); }
// 같은 글 번호가 이미 시트에 있나 — 맨 끝 60줄만 본다(다시 보내기·작은 서버→job 서버 넘김은 몇 초 안에 온다)
function eumMidSeen_(mid) {
  var sh = eumSheet_(EUM_M_, EUM_MH_), n = sh.getLastRow(); if (n < 2) return false;
  var k = Math.min(60, n - 1), v = sh.getRange(n - k + 1, 1, k, 1).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === mid) return true;
  return false;
}
function eumFbOk_(room) {
  if (room && eumRoomMemo_(room).block) return false; // [2026-12-23 차례 3] 차단한 방은 실시간 길을 열지 않는다(서버 길에서 거절)
  if (EUM_FB_MODE_ === 'all') return true;
  if (EUM_FB_MODE_ !== 'test' || !room) return false;
  try { return eumRoomPhones_(room).indexOf(eumDigits_(BOOKING_OWNER_PHONE)) !== -1; } catch (e) { return false; } // 표시 하나 때문에 방 읽기가 멈추지 않게
}
// 고객 기기표 → 이 방이 실시간 길을 쓰나(출입증 서버가 부름)
function eumFbCheck_(au) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false };
  return { ok: true, pid: au.pid, fb: eumFbOk_(rr.room) ? 1 : 0 };
}
// [2026-12-01] 고객 화면 빠른 길 — 세무사님 「이음챗은 즉시 반영되어야지 지금처럼 진행중 상태가 오래 지속되면 사용할 수가 없다」 /
//   「고객화면에서 느리면 절대로 용납할 수 없는 거다」. job 서버(9.36MB)는 부를 때마다 5~10초(운영 실측) — 고객의 읽기·보내기는
//   작은 관리 서버(gs-light, 1.6~2초)가 답한다(gs-light/Light.js light_eum_). 관리 서버는 글 한 줄만 붙이고(appendRow — 잠금 없이도 안전한
//   붙이기) 「표시 fast」를 남긴다. 방 줄(마지막 글·안읽음·답 기다림)·사건 꼬리표·봇 알림은 job 서버가 이어서 한다:
//   고객 화면이 보낸 직후 기다리지 않고 eum_after를 한 번 부르고(→ eumFastFinish_), 놓치면 1분 틱이 마저 한다.
function eumFastSend_(au, b) {
  var text = String(b.text || '').replace(/\r/g, '').trim().slice(0, EUM_MAX_TEXT_);
  if (!text) return { ok: false, message: '적을 말이 없습니다.' };
  if (eumBump_('eum_rl_' + au.pid, 60) > 20) return { ok: false, message: '잠시 뒤 다시 보내 주세요.' };
  var mid = eumMidOk_(b.mid) ? b.mid : eumId_('m'); // [2026-12-01 파이어베이스] 화면이 정한 글 번호 — 실시간 저장소의 글과 시트 줄이 같은 번호
  if (eumMidOk_(b.mid) && eumMidSeen_(mid)) return { ok: true, id: mid, at: eumNow_(), dup: 1 }; // 다시 보내기로 두 번 온 것
  var rg = eumRoom_(au.pid), gt = rg && eumGate_(rg.room); if (gt) return gt; // [2026-12-23 차례 3] 차단·하루 50개
  var now = eumNow_(), msg = { mid: mid, pid: au.pid, 때: now, 누가: 'c', 글: text, 파일: '[]', 사건ID: '', 봇글: '', 표시: 'fast' };
  eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, msg);
  eumVerBump_(au.pid); // [2026-12-01 최고 속도] 이 방을 기다리는 화면(세무사님 이음챗)을 곧바로 깨운다
  return { ok: true, id: msg.mid, at: now, after: 1 };
}
// job 서버 쪽 마무리 — 「표시 fast」 글을 eumSend_가 하던 대로(사건 꼬리표·방 줄·쓰임·봇 알림). 같은 글을 두 번 하지 않게 잠금 안에서 표시를 지운다.
function eumFastFinish_(pid) {
  var pending = eumRows_(EUM_M_, EUM_MH_).rows.filter(function (m) { return m.표시 === 'fast' && m.누가 === 'c' && (!pid || m.pid === pid); });
  if (!pending.length) return 0;
  var all = eumCases_(), byPid = {};
  pending.forEach(function (m) { (byPid[m.pid] = byPid[m.pid] || []).push(m.mid); });
  var done = 0;
  Object.keys(byPid).forEach(function (p) {
    var r0 = eumRoom_(p); if (!r0) return;
    var own = eumCasesOf_(r0.room.고객ID, all).own;
    var out = withLockStrict_(10000, function () {
      var M = eumRows_(EUM_M_, EUM_MH_), mine = M.rows.filter(function (m) { return m.pid === p && m.표시 === 'fast' && m.누가 === 'c' && byPid[p].indexOf(m.mid) !== -1; });
      if (!mine.length) return null;
      var x = eumRoom_(p); if (!x) return null;
      mine.sort(function (a, c) { return Number(a.때) - Number(c.때); });
      mine.forEach(function (m) { m.표시 = own.length > 1 && !String(m.사건ID || '') ? 'amb' : ''; if (own.length === 1 && !String(m.사건ID || '')) m.사건ID = String(own[0].id); eumPut_(M.sh, EUM_MH_, m); });
      var last = mine[mine.length - 1], mm = eumRoomMemo_(x.room);
      mm.last = { w: 'c', t: String(last.글 || '').slice(0, 60) }; mm.seen = Math.max(Number(mm.seen || 0), Number(last.때));
      if (!mm.wait) { mm.wait = Number(mine[0].때); delete mm.waitTold; }
      x.room.메모 = JSON.stringify(mm); x.room.마지막때 = Math.max(Number(x.room.마지막때 || 0), Number(last.때)); x.room.세무사안읽음 = Number(x.room.세무사안읽음 || 0) + mine.length;
      eumPut_(x.sh, EUM_RH_, x.room);
      // [2026-12-17] 잠금을 풀기 전에 시트에 확정 — 안 하면 곧바로 뒤따른 다른 실행(고객 화면 eum_after·1분 틱)이 옛 「fast」 표시를 읽고
      //  같은 글을 한 번 더 알렸다(17일 봇 대화방에 같은 고객 글 두 번 9쌍 — 텔레그램_봇글_전수검토_20261217.html)
      try { SpreadsheetApp.flush(); } catch (e) {}
      return { room: x.room, msgs: mine };
    });
    if (!out) return;
    done += out.msgs.length;
    try { eumCount_('in', out.msgs.length); } catch (e) {}
    try { if ((eumRoomMemo_(out.room).tell || []).length) eumTickTell_(p); } catch (e) {}
    out.msgs.forEach(function (m) { try { eumTellText_(out.room, m, own); } catch (e) { try { console.error('이음챗 봇 알림(빠른 길): ' + (e && e.message || e)); } catch (e2) {} } });
    eumLimitTell_(p);
  });
  return done;
}
// ── [2026-12-01 최고 속도] 새 글 기다려 받기 · 세무사님 글 빠른 길 ─────────────────────────────
//  세무사님 「카카오채널을 대체하려면 고객이 카카오채널과 같은 속도감을 느껴야 하는데 버벅거리고 작동이 멈춘 것으로 오해하는 일이
//  생기면 절대 안된다 … 최고의 속도를 발휘할 수 있는 방안을 마련하라」.
//  예전: 화면이 몇 초마다 「새 글 있나?」를 물었다(고객 2.5~8초, 세무사님 20초 + 한 번에 2~10초) — 상대 글이 뜨기까지 길게는 20초 넘게.
//  이제: 작은 서버(gs-light)가 화면의 물음을 받아 새 글이 올 때까지 최대 20초 잡고 있다가, 오는 순간 돌려준다(기다려 받기).
//   · 작은 서버가 붙인 글(고객 글·세무사님 글)은 캐시 번호(eum_v_방·eum_v_all)를 바꿔 0.25초 안에 깨운다.
//   · job 서버가 붙인 글(파일·서명·확인 글·봇 답장)은 글 시트 끝 30줄을 2초마다 봐서 깨운다.
//  화면은 답을 받자마자 다시 기다린다 — 상대 글이 뜨는 데는 대개 작은 서버를 여닫는 시간(1~2초)만 든다.
var EUM_WAIT_MS_ = 20000;
function eumVerBump_(pid) { try { var o = { eum_v_all: String(eumNow_()) }; if (pid) o['eum_v_' + pid] = o.eum_v_all; CacheService.getScriptCache().putAll(o, 21600); } catch (e) {} }
// 글 시트 끝 30줄에서 때 > after인 글(pid가 있으면 그 방만)의 가장 늦은 때 — 없으면 0
function eumTail_(after, pid) {
  var sh = eumSheet_(EUM_M_, EUM_MH_), n = sh.getLastRow(); if (n < 2) return 0;
  var k = Math.min(30, n - 1), v = sh.getRange(n - k + 1, 1, k, 3).getValues(), hit = 0;
  for (var i = 0; i < v.length; i++) { var t = Number(v[i][2]) || 0; if (v[i][0] && t > after && (!pid || String(v[i][1]) === pid) && t > hit) hit = t; }
  return hit;
}
function eumWaitLoop_(key, v0, after, pid, ms) {
  var c = CacheService.getScriptCache(), until = eumNow_() + Math.min(Math.max(Number(ms) || EUM_WAIT_MS_, 1000), 25000), lastTail = 0, why = '';
  while (true) {
    if ((c.get(key) || '') !== String(v0 || '')) { why = 'v'; break; }
    if (eumNow_() - lastTail >= 2000) { lastTail = eumNow_(); if (eumTail_(after, pid)) { why = 'tail'; break; } }
    if (eumNow_() >= until) break;
    Utilities.sleep(250);
  }
  var vEnd = c.get(key) || ''; if (!why && vEnd !== String(v0 || '')) why = 'v'; // 마지막 순간에 바뀐 것도 놓치지 않게
  return { why: why, v: vEnd };
}
// 고객 화면 — 새 글이 오면(또는 20초가 지나면) 읽기 답(eumRead_)을 그대로 돌려준다
function eumWait_(au, b) {
  var t0 = eumNow_(), w = eumWaitLoop_('eum_v_' + au.pid, b.v, Number(b.after || 0), au.pid, b.ms);
  var r = eumRead_(au, b); if (r && typeof r === 'object') { r.v = w.v; r.waited = eumNow_() - t0; }
  return r;
}
// 세무사님 이음챗 화면 — 어느 방이든 새 글이 오면 changed:1(화면이 목록·열린 방을 작은 서버로 다시 읽음). mark = 지금까지 붙은 가장 늦은 글 때(다음 기다림의 기준)
function eumAdmWait_(b) {
  var after = Number(b.after || 0), w = eumWaitLoop_('eum_v_all', b.v, after, '', b.ms), last = eumTail_(0, '');
  return { success: true, changed: (w.why || last > after) ? 1 : 0, v: w.v, mark: Math.max(after, last) };
}
// 세무사님 글 빠른 길(작은 서버) — 글 한 줄만 붙이고(appendRow) 「표시 fastT」를 남긴다. 방 줄(마지막 글·알림 문자 때·안읽음·답 기다림 걷기)은
//  화면이 곧바로 job 서버 replyAfter로(→ eumFastFinishT_), 놓치면 1분 틱이 마저 한다. 파일 보내기는 지금처럼 job 서버(eumAdmReply_).
function eumAdmFastReply_(b) {
  var pid = String(b.pid || ''), text = String(b.text || '').replace(/\r/g, '').trim().slice(0, 4000);
  if (!text) return { success: false, error: '보낼 말이 없습니다.' };
  var rr = eumRoom_(pid); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var mid = eumMidOk_(b.mid) ? b.mid : eumId_('m'); // [2026-12-01 파이어베이스] 화면이 정한 글 번호
  if (eumMidOk_(b.mid) && eumMidSeen_(mid)) return { success: true, id: mid, at: eumNow_(), name: String(rr.room.이름 || ''), dup: 1 };
  var now = eumNow_(), msg = { mid: mid, pid: pid, 때: now, 누가: 't', 글: text, 파일: '[]', 사건ID: String(b.caseId || ''), 봇글: '', 표시: 'fastT' };
  eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, msg);
  eumVerBump_(pid); // 이 방을 기다리는 고객 화면을 곧바로 깨운다
  return { success: true, id: msg.mid, at: now, name: String(rr.room.이름 || ''), after: 1 };
}
// job 서버 쪽 마무리 — eumAdmReply_가 하던 방 줄 고침을 「표시 fastT」 글마다(같은 글을 두 번 하지 않게 잠금 안에서 표시를 지운다)
function eumFastFinishT_(pid) {
  var pending = eumRows_(EUM_M_, EUM_MH_).rows.filter(function (m) { return m.표시 === 'fastT' && m.누가 === 't' && (!pid || m.pid === pid); });
  if (!pending.length) return 0;
  var cfg = eumCfg_(), byPid = {}, done = 0;
  pending.forEach(function (m) { (byPid[m.pid] = byPid[m.pid] || []).push(m.mid); });
  Object.keys(byPid).forEach(function (p) {
    var n = withLockStrict_(10000, function () {
      var M = eumRows_(EUM_M_, EUM_MH_), mine = M.rows.filter(function (m) { return m.pid === p && m.표시 === 'fastT' && m.누가 === 't' && byPid[p].indexOf(m.mid) !== -1; });
      if (!mine.length) return 0;
      var x = eumRoom_(p); if (!x) return 0;
      mine.sort(function (a, c) { return Number(a.때) - Number(c.때); });
      mine.forEach(function (m) { m.표시 = ''; eumPut_(M.sh, EUM_MH_, m); });
      var last = mine[mine.length - 1], mm = eumRoomMemo_(x.room), lt = Number(last.때);
      mm.last = { w: 't', t: String(last.글 || '').slice(0, 60) };
      if (!mm.smsDue) mm.smsDue = Number(mine[0].때) + cfg.smsWait * 60000;
      mm.smsText = String(last.글 || ''); mm.smsAt = lt;
      mm.ack = []; mm.ackFirst = 0; mm.ackLast = 0;
      delete mm.wait; delete mm.waitTold;
      x.room.메모 = JSON.stringify(mm); x.room.마지막때 = Math.max(Number(x.room.마지막때 || 0), lt); x.room.고객안읽음 = Number(x.room.고객안읽음 || 0) + mine.length; x.room.세무사안읽음 = 0;
      eumPut_(x.sh, EUM_RH_, x.room);
      return mine.length;
    });
    if (n) { done += n; try { eumCount_('out', n); } catch (e) {} }
  });
  return done;
}
// 작은 서버가 받는 세무사님 이음챗 입구(gs-light/Light.js light_eumAdm_) — 읽기 둘·기다려 받기·글 빠른 길만. 그 밖은 화면이 job 서버로
function eumAdmLight_(b) {
  var op = String(b.op || '');
  if (op === 'rooms') return eumAdmRooms_();
  if (op === 'room') return eumAdmRoomCore_(b);
  if (op === 'wait') return eumAdmWait_(b);
  if (op === 'reply') return eumAdmFastReply_(b);
  if (op === 'fbok') return { success: true, mode: EUM_FB_MODE_ }; // [2026-12-01 파이어베이스] 출입증 서버가 세무사님 로그인 표를 확인할 때(로그인 표는 light_eumAdm_가 이미 봄)
  return { success: false, fallback: true, error: '작은 서버가 받지 않는 요청' };
}
// 봇으로 세무사님께 — 고객의 말은 곧바로(파일은 틱이 묶어서)
function eumRoomTag_(room, own) { return own && own.length === 1 ? eumCaseLabel_(own[0]) : own && own.length > 1 ? '사건 ' + own.length + '건' : (room.고객ID ? '진행 사건 없음' : '새 문의 ' + eumPhoneMask_(eumRoomCur_(room))); }
function eumOpenBtn_(room, own) { return tg_openBtn_(own && own.length === 1 ? String(own[0].id) : '', 'eumchat:' + room.pid, '넥스에서 열기'); }
// [2026-12-17] 고객 쪽 봇 알림 한 길 — 세무사님 「고객글과 넥스글을 직관적으로 구분」 → 「권장대로 하자」(텔레그램_봇글_전수검토_20261217.html)
//  ① 이음챗 봇 대화방으로(이음챗 봇이 아직 없으면 넥스 봇으로 — tg_send_ bot 'eum')
//  ② 같은 방에서 2분 안에 이어 온 글·서류는 앞 알림 글에 덧붙여 고친다(고친 글은 휴대폰을 다시 울리지 않음 — 17일 고객 글 143통 중 42통이 2분 안 이어 온 것)
//  ③ 같은 글이 2분 안에 또 오면 덧붙이지 않는다(17일 9쌍 — 몇 초 안에 똑같은 글 두 번)
//  돌려주는 key = 봇글 칸에 적는 값(이음챗 봇 글은 'e:번호' — 「답장」을 받을 때 어느 봇 글인지 가림). merge:false면 새 글로(「어느 사건?」 단추가 붙는 것 등)
var EUM_TG_MERGE_MS_ = 120000;
function eumTgSend_(room, own, head, body, opt) {
  opt = opt || {};
  if (typeof tg_ready_ !== 'function' || !tg_ready_()) return { ok: false };
  var c = CacheService.getScriptCache(), ck = 'eumtg_' + room.pid, last = null, now = eumNow_();
  try { last = JSON.parse(c.get(ck) || 'null'); } catch (e) { last = null; }
  var open = [[eumOpenBtn_(room, own)]];
  if (opt.merge !== false && last && last.mid && now - Number(last.at || 0) <= EUM_TG_MERGE_MS_) {
    var tail = opt.tail || body; // 덧붙일 때의 모양(서류는 앞에 📎)
    if ((last.bodies || []).indexOf(tail) !== -1) return { ok: true, key: last.key, dup: true }; // ③ 같은 글
    var bodies = (last.bodies || []).concat([tail]), text = last.head + '\n' + bodies.join('\n');
    if (text.length < 3500) {
      var er = tg_edit_(last.b, last.mid, text, open);
      if (er && er.ok) { last.bodies = bodies; last.at = now; c.put(ck, JSON.stringify(last), 180); return { ok: true, key: last.key, merged: true }; }
    }
  }
  var r = tg_send_(head + '\n' + body, { bot: 'eum', topic: 'work', buttons: opt.buttons || open });
  if (!r || !r.ok) return { ok: false };
  var key = (r.bot === 'eum' ? 'e:' : '') + String(r.mid || '');
  if (opt.merge !== false) c.put(ck, JSON.stringify({ b: r.bot, mid: r.mid, key: key, at: now, head: head, bodies: [body] }), 180); else c.remove(ck);
  return { ok: true, key: key };
}
function eumTellText_(room, msg, own) {
  var head = '💬 ' + room.이름 + ' (' + eumRoomTag_(room, own) + ')';
  var ok = false, tmid = '';
  if (typeof tg_ready_ === 'function' && tg_ready_()) {
    var hint = ''; // [2026-12-03 기장 차] 「○○ 제출용」 같은 말이면 증명 묶음표 이름을 세무사님 알림에만 한 줄(고객에게 나가는 말 없음)
    try { var bn = typeof bkcert_guess_ === 'function' ? bkcert_guess_(msg.글) : ''; if (bn) hint = '\n📒 증명 요청 같습니다 — 진행판 「일 더하기 › 민원증명」 묶음 「' + bn + '」'; } catch (e) { hint = ''; }
    var r = eumTgSend_(room, own, head, String(msg.글 || '') + hint, {});
    ok = !!(r && r.ok); tmid = ok ? String(r.key || '') : '';
  }
  if (ok && tmid) eumSetTg_([msg.mid], tmid);
  if (!ok) { // 봇이 안 되면 급한 알림 한 통로로(10분에 한 번)
    var c = CacheService.getScriptCache(), k = 'eum_fb_' + room.pid;
    if (!c.get(k)) { c.put(k, '1', 600); try { notifyOwner_('urgent', '이음챗 — ' + room.이름 + ' 님 글 도착', own && own.length === 1 ? String(own[0].id) : ''); } catch (e) {} }
  }
}
function eumSetTg_(mids, tmid) {
  try { withLockStrict_(5000, function () { var M = eumRows_(EUM_M_, EUM_MH_); M.rows.forEach(function (m) { if (mids.indexOf(m.mid) !== -1) { m.봇글 = String(tmid); eumPut_(M.sh, EUM_MH_, m); } }); }); } catch (e) {}
}

// ── 파일 받기 ───────────────────────────────────────────
function eumSafeName_(n) { n = String(n || '파일').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim(); return n.length > 100 ? n.slice(0, 60) + '…' + n.slice(-30) : n; }
function eumLooseFolder_(room, hold) {
  var root = getConsultSharedFolder_();
  var base = getOrCreateSubfolder_(root, hold ? EUM_HOLD_FOLDER_ : EUM_LOOSE_FOLDER_);
  return getOrCreateSubfolder_(base, eumSafeName_(String(room.이름 || '이름없음')) + '_' + eumFolderKey_(room));
}
function eumCaseUploadFolder_(c) { return my_getOrCreateSubfolder_(DriveApp.getFolderById(String(c.폴더ID)), MY_SUBFOLDER_UPLOAD); }
// 사건 폴더에 들어간 고객 파일 — 제출 기록표 한 줄 + 미리 읽기 줄(알림은 봇이 따로 하므로 여기서 안 보냄)
function eumMissedNote_(k) { return k ? ' · 옮기지 못한 파일 ' + k + '개는 받은 자리(「1 상담사건/이음챗」)에 그대로 있음' : ''; }
function eumFiledToCase_(c, fileId, fileName) {
  try { var sh = SpreadsheetApp.openById(MY_SHEET_ID).getSheetByName(MY_SHEET_SUB_LOG); if (sh && c.my_report_id) sh.appendRow([String(c.my_report_id), fileName, '(이음챗 제출)', new Date()]); } catch (e) { console.error('이음챗 제출 기록 못 적음: ' + ((e && e.message) || e)); }
  try { if (typeof awPortalUploaded_ === 'function') awPortalUploaded_(c, fileId); } catch (e) {}
}
// [2027-01-02] 파일 수 한도 — 한 분 하루 50개, 사무소 전체 하루 600개. 세무사님 「파일 150개도 너무 많다. 하루 50개로 제한할까?」
//  닿은 뒤에는 기억해 둔 표시만 보고 곧바로 거절한다(시트·잠금 안 씀). 처음 닿을 때 한 번 봇으로 알린다. limit이 오면 고객 화면은 남은 파일을 멈춘다
var EUM_UP_DAY_ = 50, EUM_UP_DAY_ALL_ = 600;
function eumUpFull_(pid) {
  var c = CacheService.getScriptCache(), day = eumDayKey_(eumNow_()), mine = 'eum_uf_' + pid + day, all = 'eum_uf_all' + day;
  var no = { ok: false, limit: 1, message: '하루에 보낼 수 있는 파일 50개를 넘었습니다. 종이 서류 여러 장은 「촬영 제출」로 찍으시면 한 파일로 묶입니다. 나머지는 내일 보내 주시거나 사무실로 전화 주십시오.' };
  if (c.get(mine) || c.get(all)) return no;
  var a = eumDayBump_('ul', pid) > EUM_UP_DAY_, b = !a && eumDayBump_('ua', 'all') > EUM_UP_DAY_ALL_;
  if (!a && !b) return null;
  c.put(a ? mine : all, '1', 21600);
  try { var rr = a ? eumRoom_(pid) : null; tg_sys_('이음챗 — ' + (a ? '「' + (rr ? rr.room.이름 : '') + '」 님이 오늘 파일 ' + EUM_UP_DAY_ + '개를 넘겨' : '오늘 받은 파일이 모두 ' + EUM_UP_DAY_ALL_ + '개를 넘어') + ' 더 받지 않습니다(내일 풀림).'); } catch (e) { console.error('파일 한도 알림: ' + (e && e.message || e)); }
  return no;
}
function eumUpload_(au, b) {
  var name = eumSafeName_(b.name), b64 = String(b.b64 || '');
  if (!b64) return { ok: false, message: '파일이 비어 있습니다.' };
  if (b64.length > EUM_MAX_B64_) return { ok: false, message: '파일이 너무 큽니다(한 개 10MB까지).' };
  if (!EUM_OK_EXT_.test(name)) return { ok: false, message: '이 종류의 파일은 받을 수 없습니다.' };
  var full = eumUpFull_(au.pid); if (full) return full;
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  if (eumAskBlocked_(rr.room)) return { ok: false, blocked: 1, message: EUM_ASK_BLOCK_MSG_ };
  // [2027-01-02 성능정비 09] 받은 파일 검사(FileSafe.js) — 실행 파일·이름과 내용이 다른 파일은 드라이브에 넣지 않는다
  var raw = Utilities.base64Decode(b64), safe = fsafeLook_(name, raw);
  if (safe.kind === 'run' || safe.kind === 'zip') return { ok: false, message: safe.why + '은 받을 수 없습니다. 서류만 골라 다시 보내 주세요.' };
  if (safe.kind === 'diff') return { ok: false, message: '파일 이름과 내용이 서로 다릅니다. 원래 파일을 다시 보내 주세요.' };
  var own = eumCasesOf_(rr.room.고객ID).own, hold = own.length > 1;
  var askUp = Number(b.ask) === 1; // [2026-12-23 차례 2] 자문 의뢰와 함께 보낸 자료 — 사건에 잇지 않고 받은 자리에 둔다(입금 전엔 넥스가 읽지 않음)
  if (askUp) { own = []; hold = true; }
  // [2026-12-23 차례 4] 「받을 서류」 항목으로 냄 — 사건이 여럿이어도 항목이 사건을 정한다. 그 사이 항목을 지우셨으면 보통 파일로 받는다
  var it = !askUp && b.item ? eumDocsFind_(rr.room, String(b.item)) : null; if (it) { own = [it.c]; hold = false; }
  // [2026-12-03] 진행 사건이 없는 기장 거래처 고객이면 거래처 폴더(정기-기장대행)의 자료 받을 기간 폴더로 — 진행판에 받은 자료로 적음(BookkeepCal.js)
  var bkT = null; if (!askUp && !own.length && typeof bkcal_eumTarget_ === 'function') { try { bkT = bkcal_eumTarget_(rr.room.고객ID); } catch (e) { bkT = null; } }
  if (!askUp && !own.length && !bkT && typeof bke_eumTarget_ === 'function') { try { bkT = bke_eumTarget_(rr.room, name); } catch (e) { bkT = null; } } // [2026-12-08] 방의 주인이 기장 거래처 「관계자」면 그 거래처 기간 폴더로
  var folder = own.length === 1 && own[0].폴더ID ? eumCaseUploadFolder_(own[0]) : (bkT ? bkT.folder : eumLooseFolder_(rr.room, hold));
  var blob = Utilities.newBlob(raw, String(b.mime || 'application/octet-stream'), name);
  var file = folder.createFile(blob), fid = file.getId();
  var inCase = own.length === 1 && own[0].폴더ID;
  if (inCase) eumFiledToCase_(own[0], fid, name);
  if (bkT && typeof bkcal_eumMark_ === 'function') bkcal_eumMark_(bkT.key, name);
  if (bkT && typeof bke_fileIn_ === 'function') { try { bke_fileIn_(bkT, fid, name); } catch (e) {} } // [2026-12-08] 들어온 파일 저절로 처리 줄(종류 가르기·위하고 엑셀은 1분 틱이)
  if (!askUp && typeof bk_regQueue_ === 'function') { try { bk_regQueue_(rr.room.고객ID, fid, name); } catch (e) {} } // [2026-12-04 가] 기장 대장에 있는 고객이면 1분 틱이 사업자등록증·법인 등기부를 읽어 대장 빈칸을 잠정으로(Bookkeep.js)
  var batch = String(b.batch || '').slice(0, 24);
  var out = withLockStrict_(15000, function () {
    var x = eumRoom_(au.pid); if (!x) throw new Error('방 없음');
    var M = eumRows_(EUM_M_, EUM_MH_), now = eumNow_(), msg = null;
    // 한 번에 고른 묶음은 한 말풍선으로
    if (batch) M.rows.forEach(function (m) { if (m.pid === au.pid && m.누가 === 'c' && String(m.표시 || '').indexOf('b:' + batch) === 0) msg = m; });
    var f = { fid: fid, name: name, mime: String(b.mime || ''), size: Math.round(b64.length * 0.75), hold: hold ? 1 : 0 };
    if (safe.kind) f.warn = safe.why;
    if (bkT) f.bk = String(bkT.label || '').slice(0, 80);
    if (it) f.item = String(it.e.label || '').slice(0, 80);
    if (msg) { var arr = eumJson_(msg.파일, []); arr.push(f); msg.파일 = JSON.stringify(arr); eumPut_(M.sh, EUM_MH_, msg); }
    else { msg = { mid: eumId_('m'), pid: au.pid, 때: now, 누가: 'c', 글: '', 파일: JSON.stringify([f]), 사건ID: inCase ? String(own[0].id) : '', 봇글: '', 표시: 'b:' + (batch || eumRand_()) }; eumAdd_(M.sh, EUM_MH_, msg); }
    var m = eumRoomMemo_(x.room);
    m.tell = (m.tell || []); if (m.tell.indexOf(msg.mid) === -1) m.tell.push(msg.mid); m.tellLast = now;
    m.ack = (m.ack || []); if (m.ack.indexOf(msg.mid) === -1) m.ack.push(msg.mid); if (!m.ackFirst) m.ackFirst = now; m.ackLast = now;
    if (!inCase) { m.rn = (m.rn || []); if (m.rn.indexOf(msg.mid) === -1) m.rn.push(msg.mid); } // 사건 폴더 밖에 받은 파일 — 틱이 내용을 읽어 이름을 고친다(eumLooseTick_)
    m.last = { w: 'c', t: '📎 ' + name }; m.seen = now;
    x.room.메모 = JSON.stringify(m); x.room.마지막때 = now; x.room.세무사안읽음 = Number(x.room.세무사안읽음 || 0) + (msg.때 === now ? 1 : 0);
    eumPut_(x.sh, EUM_RH_, x.room);
    return msg;
  });
  try { eumCount_('file'); } catch (e) {}
  if (it) { try { eumDocsSent_(it.c.id, it.e.id, au.pid, batch, out.mid); } catch (e) { try { console.error('받을 서류 표시: ' + (e && e.message || e)); } catch (e2) {} } }
  return { ok: true, id: out.mid, at: Number(out.때), item: it ? 1 : undefined };
}
// 세무사님이 보낸 파일을 고객이 열 때 — 고객관리에 생년월일이 있으면 6자리를 한 번 확인(그 기기에서 30일)
function eumFile_(au, b) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var M = eumRows_(EUM_M_, EUM_MH_), msg = null; M.rows.forEach(function (m) { if (m.mid === String(b.id) && m.pid === au.pid && (m.누가 === 't' || m.누가 === 'c')) msg = m; }); // [2026-12-23 차례 4] 「내가 보낸 서류」 — 자기가 낸 파일도 연다
  if (!msg) return { ok: false, message: '파일을 찾지 못했습니다.' };
  var f = eumJson_(msg.파일, [])[Number(b.idx || 0)]; if (f && f.view) return { ok: false, view: true, message: '보기만 하실 수 있는 보고서입니다. 화면을 새로 열어 다시 눌러 주세요.' }; // [2026-12-23 차례 5] 원본은 안 나간다(쪽 그림은 eum_page)
  if (!f || !f.fid) return { ok: false, message: '파일을 찾지 못했습니다.' };
  var gate = eumDobGate_(au, rr, b); if (gate) return gate; // [2026-12-01] 생년월일 문은 서명할 문서 보기와 같이 씀(EumSign.js)
  var file = DriveApp.getFileById(String(f.fid)), blob = file.getBlob();
  if (blob.getBytes().length > 10 * 1024 * 1024) return { ok: false, message: '파일이 커서 여기서 열 수 없습니다. 세무사에게 말씀해 주세요.' };
  eumOpenNote_(au, msg, Number(b.idx || 0), f, '파일'); // [2026-12-23 차례 5] 열람 기록
  return { ok: true, name: String(f.name || file.getName()), mime: blob.getContentType(), b64: Utilities.base64Encode(blob.getBytes()) };
}

// ── 세무사님 화면이 부르는 입구(로그인 표는 부른 쪽에서 이미 확인됨) ─────────
function eumAdmin_(body) {
  try {
    var op = String(body.op || '');
    if (op === 'rooms') return eumAdmRooms_();
    if (op === 'room') return eumAdmRoom_(body);
    if (op === 'reply') return eumAdmReply_(body);
    // [2026-12-01 최고 속도] 작은 서버(gs-light)가 붙인 세무사님 글의 마무리 · 안읽음 걷기 · 상담 폴더 번호(작은 서버는 드라이브를 못 씀)
    if (op === 'replyAfter') return { success: true, n: eumFastFinishT_(String(body.pid || '')) };
    if (op === 'seen') return eumAdmSeen_(body);
    if (op === 'consultFolder') { try { return { success: true, id: getConsultSharedFolder_().getId() }; } catch (e) { return { success: true, id: '' }; } }
    if (op === 'sendFile') return eumAdmSendFile_(body);
    if (op === 'sendUpload') return eumAdmSendUpload_(body);
    if (op === 'tag') return eumAdmTag_(body);
    if (op === 'link') return eumAdmLink_(body);
    if (op === 'cut') return eumAdmCut_(body);
    if (op === 'drop') return eumAdmDrop_(body); // [2026-12-16] 방 지우기
    if (op === 'recall') return eumAdmRecall_(body); // [2026-12-17] 잘못 보낸 글 회수·고객 글 숨기기
    if (op === 'unhide') return eumAdmUnhide_(body);
    if (op === 'dropPhone') return eumAdmDropPhone_(body);
    if (op === 'addPhone') return eumAdmAddPhone_(body);
    if (op === 'merge') return eumAdmMerge_(body);
    if (op === 'quick') return eumAdmQuick_(body);
    if (op === 'stats') return eumStats_();
    if (op === 'forCase') return eumAdmForCase_(body);
    if (op === 'open') return eumAdmOpen_(body);
    if (op === 'findClient') return eumAdmFindClient_(body);
    if (op === 'invite') return eumAdmInvite_(body);
    if (op === 'adopt') return eumAdmAdopt_(body);
    if (op === 'caseCheck') return eumAdmCaseCheck_(body);
    // [2026-12-01] 세무사님 손 줄이기(EumWork.js) — 서류 요청 글·답 안 해도 됨·넥스 상담 요약을 의뢰서에
    //  [2026-12-02] 처리일지는 저절로(eumLogTick_) — 「처리일지에 남기기」 단추·toLog는 걷음
    if (op === 'docReq') return eumAdmDocReq_(body);
    if (op === 'noReply') return eumAdmNoReply_(body);
    if (op === 'summary') return eumAdmSummary_(body);
    // [2026-12-01] 서명 받기(EumSign.js) — 보고서 탭 「서명 받기」·이음챗 화면 상태·설정 도장 그림
    if (op === 'signReq') return eumAdmSignReq_(body);
    if (op === 'signPrefill') return eumAdmSignPrefill_(body);
    if (op === 'signList') return eumAdmSignList_(body);
    if (op === 'signCancel') return eumAdmSignCancel_(body);
    if (op === 'signHere') return eumAdmSignHere_(body); // [2026-12-09] 마주 앉아 이 화면에서 받은 서명본 저장
    if (op === 'seal') return eumAdmSeal_();
    if (op === 'sealSet') return eumAdmSealSet_(body);
    if (op === 'docShown') return eumDocsShown_(body); // [2026-12-23 차례 4] 서류 요청 글이 나간 항목을 고객 「받을 서류」에(EumDocs.js)
    // [2026-12-23 차례 5] 📤 발행·보기만(EumReport.js)
    if (op === 'reportPages') return eumAdmReportPages_(body);
    if (op === 'reportSend') return eumAdmReportSend_(body);
    if (op === 'viewExtend') return eumAdmViewSet_(body, false);
    if (op === 'viewClose') return eumAdmViewSet_(body, true);
    if (/^desk/.test(op)) return eumDeskOp_(op, body); // [2026-12-23 차례 3] 창구 의뢰 처리(EumDesk.js)
    return { success: false, error: '알 수 없는 요청입니다.' };
  } catch (e) { return { success: false, error: String(e && e.message || e) }; }
}
function eumAdmRooms_() {
  var R = eumRows_(EUM_R_, EUM_RH_), all = eumCases_();
  // [2026-12-01 최고 속도] 작은 서버가 막 붙인 글(표시 fast·fastT — 방 줄 마무리는 job 서버가 뒤에서)도 목록에 곧바로 — 마지막 글·안읽음·때
  var fresh = {}, taxAt = {}; try { eumRows_(EUM_M_, EUM_MH_).rows.forEach(function (g) {
    if ((g.표시 === 'fast' && g.누가 === 'c') || (g.표시 === 'fastT' && g.누가 === 't')) (fresh[g.pid] = fresh[g.pid] || []).push(g);
    if (g.누가 === 't') (taxAt[g.pid] = taxAt[g.pid] || []).push(Number(g.때)); // [2026-12-03] 고객이 아직 안 읽은 세무사님 글 수
  }); } catch (e) {}
  var D = []; try { D = eumRows_(EUM_D_, EUM_DH_).rows; } catch (e) {}
  var BKL_ = null; try { if (typeof bke_roomLabels_ === 'function') BKL_ = bke_roomLabels_(); } catch (e) { BKL_ = null; } // [2026-12-08] 기장 거래처 관계자 꼬리표 「상호 · 직책」
  var list = R.rows.map(function (r) {
    var m = eumRoomMemo_(r), cs = eumCasesOf_(r.고객ID, all), RD = eumReadsOf_(r.pid, D, m);
    var bkL_ = ''; try { if (typeof bke_roomLabel_ === 'function') bkL_ = bke_roomLabel_(r, BKL_); } catch (e) {}
    var o = { pid: r.pid, name: String(r.이름 || ''), phone: eumPhoneMask_(eumRoomCur_(r, m)), clientId: String(r.고객ID || ''), isNew: !r.고객ID, at: Number(r.마지막때 || 0), unread: Number(r.세무사안읽음 || 0),
      custUnread: (taxAt[r.pid] || []).filter(function (t) { return !eumReadAt_(t, RD); }).length,
      last: m.last || null, fb: eumFbOk_(r) ? 1 : 0, cases: cs.own.map(eumCaseBrief_), hold: (m.tell || []).length ? 1 : 0, pre: m.pre ? 1 : 0, wait: m.wait ? Number(m.wait) : 0 };
    if (bkL_) o.bk = bkL_;
    var dt_ = eumDeskTag_(m); if (dt_) o.desk = dt_;
    (fresh[r.pid] || []).sort(function (a, b) { return Number(a.때) - Number(b.때); }).forEach(function (g) {
      var t = Number(g.때); if (t > o.at) o.at = t; o.last = { w: g.누가, t: String(g.글 || '').slice(0, 60) };
      if (g.누가 === 'c') { o.unread++; if (!o.wait) o.wait = t; } else { o.unread = 0; o.wait = 0; }
    });
    return o;
  }).sort(function (a, b) { return b.at - a.at; });
  return { success: true, rooms: list };
}
// 세무사님 화면에는 내용을 읽어 고친 이름(f.nm)으로 — 고객 화면(eumPub_)은 고객이 보낸 이름 그대로
function eumAdmMsg_(m) { return { id: m.mid, at: Number(m.때), who: m.누가, text: String(m.글 || ''), files: eumJson_(m.파일, []).map(function (f) { if (f && f.nm) { f.was = String(f.name || ''); f.name = String(f.nm); } return eumAdmRep_(f); }), caseId: String(m.사건ID || ''), mark: String(m.표시 || '').replace(/\|hid/g, ''), hid: eumHid_(m) ? 1 : undefined }; }
function eumAdmRoom_(b) {
  var r = eumAdmRoomCore_(b); if (!r || !r.success) return r;
  if (r.unreadWas > 0 && !b.noSeen) eumAdmSeen_(b); // [2026-12-22 왼쪽 위아래 ㉣] 이음챗이 늘 아래 칸에 떠 있으므로 화면이 「세무사님이 보고 계시지 않음」(창이 뒤·2분 넘게 손을 안 댐)이라 하면 안 읽음을 걷지 않는다
  r.consultFolderId = (function () { try { return getConsultSharedFolder_().getId(); } catch (e) { return ''; } })();
  return r;
}
// 세무사님이 방을 보셨음 — 안읽음 걷기(작은 서버는 잠금이 따로라 방 줄을 쓰지 않는다 — 화면이 뒤에서 job 서버의 이것을 부른다)
function eumAdmSeen_(b) {
  var pid = String(b.pid || '');
  try { withLockStrict_(5000, function () { var x = eumRoom_(pid); if (x && Number(x.room.세무사안읽음 || 0) > 0) { x.room.세무사안읽음 = 0; eumPut_(x.sh, EUM_RH_, x.room); } }); } catch (e) {}
  return { success: true };
}
// [2026-12-01 최고 속도] 방 하나 읽기 — 쓰기·드라이브 없이(작은 서버도 같은 함수로 같은 답). unreadWas = 읽기 전 안읽음 수
function eumAdmRoomCore_(b) {
  var pid = String(b.pid || ''), rr = eumRoom_(pid); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var M = eumRows_(EUM_M_, EUM_MH_), all = eumCases_(), cs = eumCasesOf_(rr.room.고객ID, all);
  var hidN = 0, list = M.rows.filter(function (m) { if (m.pid !== pid) return false; if (eumHid_(m)) { hidN++; if (!b.hid) return false; } return true; }).sort(function (x, y) { return Number(x.때) - Number(y.때); }).map(eumAdmMsg_); // [2026-12-17] 숨긴 고객 글은 b.hid일 때만
  var names = {}; all.forEach(function (c) { names[String(c.id)] = eumCaseLabel_(c); });
  var m = eumRoomMemo_(rr.room), cur = eumRoomCur_(rr.room, m);
  // [2026-12-03] 세무사님 글마다 고객이 읽었나(read: 0 안 읽음 · 1 읽음(때 모름) · 읽은 때)
  var D = []; try { D = eumRows_(EUM_D_, EUM_DH_).rows; } catch (e) {}
  var RD = eumReadsOf_(pid, D, m), custUnread = 0;
  list.forEach(function (x) { if (x.who === 't') { x.read = eumReadAt_(x.at, RD); if (!x.read) custUnread++; } });
  // [2026-11-30 옛 번호 구멍 막기] phone = 지금 쓰는 번호 하나, phones = 이 방에 붙은 번호 모두(떼기·더하기 창) /
  //   dup = 새 문의 방과 같은 번호를 쓰는 다른 방·고객관리의 고객(이름을 달리 적어 방이 갈린 같은 분인지 세무사님이 보고 합치시게)
  var dup = null;
  if (!rr.room.고객ID && cur) {
    var others = eumRows_(EUM_R_, EUM_RH_).rows.filter(function (r) { return r.pid !== pid; });
    var dr = others.filter(function (r) { return eumRoomPhones_(r).indexOf(cur) !== -1; }).map(function (r) { return { pid: r.pid, name: String(r.이름 || ''), isNew: !r.고객ID }; });
    var was = others.filter(function (r) { return (eumRoomMemo_(r).off || []).map(String).indexOf(cur) !== -1; }).map(function (r) { return String(r.이름 || ''); }); // 세무사님이 이 번호를 떼어 두신 방 — 번호를 새로 받은 남일 수 있음을 알린다
    var dc = eumClientByPhone_(cur);
    if (dr.length || was.length || dc) dup = { rooms: dr, was: was, client: dc ? { id: dc.id, name: dc.name } : null };
  }
  // [2026-12-16 세무사님 「○○○ 님 채팅을 사건에 연결할 수가 없구나」 → 「고치고 커푸배」] 새 문의 방이면 고객관리의 같은 이름(이름 한 몫 포함) 분과
  //   그분의 진행 사건을 방 읽을 때 같이 돌려준다 — 화면이 방 위 안내 줄에 「이 사건으로 잇기」를 곧바로 단다(예전엔 「사건 만들기」 창 안에서 20~30초 뒤에야 보였음)
  var cands = [];
  if (!rr.room.고객ID) { cands = eumNameCands_(rr.room, all, 4) || []; if (dup && dup.client) cands = cands.filter(function (c) { return c.clientId !== dup.client.id || c.cases.length; }); }
  return { success: true, room: { pid: pid, fb: eumFbOk_(rr.room) ? 1 : 0, name: String(rr.room.이름 || ''), phone: eumPhoneFmt_(cur), phones: eumRoomPhones_(rr.room).map(function (d) { return { n: eumPhoneFmt_(d), cur: d === cur }; }), clientId: String(rr.room.고객ID || ''), isNew: !rr.room.고객ID, typed: m.typed || '', seen: RD.pairs.reduce(function (z, q) { return Math.max(z, q[1]); }, RD.old), seenOld: RD.old, custUnread: custUnread, dup: dup, cands: cands, pre: m.pre ? 1 : 0, invAt: Number(m.invAt || 0), invDue: m.inv && m.smsDue ? Number(m.smsDue) : 0, wait: m.wait ? Number(m.wait) : 0, group: eumRoomGroup_(cs.own) },
    cases: cs.own.map(eumCaseBrief_), others: cs.other.map(eumCaseBrief_), caseNames: names, list: list, signs: eumSignStates_(pid),
    caseFolders: (function () { var o = {}; cs.own.forEach(function (c) { if (c.폴더ID) o[String(c.id)] = String(c.폴더ID); }); return o; })(),
    unreadWas: Number(rr.room.세무사안읽음 || 0), hidN: hidN, desk: eumDeskOf_(rr.room, m), docs: eumDocsLeft_(cs.own, pid) };
}
// 사건 화면의 「고객 대화」 칸 — 그 사건에 이어진 분들의 방
function eumAdmForCase_(b) {
  var caseId = String(b.caseId || ''), all = eumCases_(), c = null; all.forEach(function (x) { if (String(x.id) === caseId) c = x; });
  if (!c) return { success: true, rooms: [] };
  var ov = c.사건개요 && typeof c.사건개요 === 'object' ? c.사건개요 : {}, ids = {};
  if (c.고객ID) ids[String(c.고객ID)] = '의뢰인';
  (ov.고객추가ID목록 || []).forEach(function (i) { ids[String(i)] = ids[String(i)] || '공동 의뢰인'; });
  if (ov.상속인ID) ids[String(ov.상속인ID)] = ids[String(ov.상속인ID)] || '상속인';
  (ov.상속인추가ID목록 || []).forEach(function (i) { ids[String(i)] = ids[String(i)] || '상속인'; });
  var R = eumRows_(EUM_R_, EUM_RH_);
  var rooms = R.rows.filter(function (r) { return r.고객ID && ids[String(r.고객ID)]; }).map(function (r) { var m = eumRoomMemo_(r); return { pid: r.pid, name: String(r.이름 || ''), role: ids[String(r.고객ID)], at: Number(r.마지막때 || 0), unread: Number(r.세무사안읽음 || 0), last: m.last || null, pre: m.pre ? 1 : 0 }; });
  // [2026-12-01 세무사님 「내가 직접 고객방을 만들 수 있는 계획서를 만들어라」 → 「권장대로 만들고」] 아직 방이 없는 분도 이름·역할로 돌려준다 — 화면이 「방 열기」 단추를 단다
  var has = {}; R.rows.forEach(function (x) { if (x.고객ID && ids[String(x.고객ID)]) has[String(x.고객ID)] = 1; });
  var info = eumClientInfo_(Object.keys(ids).filter(function (id) { return !has[id]; }));
  var absent = Object.keys(ids).filter(function (id) { return !has[id] && info[id]; }).map(function (id) { return { clientId: id, name: info[id].name, role: ids[id], hasPhone: !!info[id].mobile }; });
  return { success: true, rooms: rooms.sort(function (a, b) { return b.at - a.at; }), absent: absent };
}
// 고객관리에서 여러 분의 이름·휴대폰(첫 휴대폰 번호)을 한 번에 — 시트를 한 번만 읽는다
function eumClientInfo_(ids) {
  var out = {}; if (!ids || !ids.length) return out; var want = {}; ids.forEach(function (i) { want[String(i)] = 1; });
  try {
    var d = client_getSheets_().clients.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
    for (var i = 1; i < d.length; i++) { var id = String(d[i][col.id] || ''); if (!want[id]) continue;
      out[id] = { name: String(d[i][col.성명] || '').trim(), mobile: client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_).filter(eumPhoneOk_)[0] || '' }; }
  } catch (e) {}
  return out;
}
// ── 세무사님이 고객 방을 먼저 연다 ─────────────────────────
// [2026-12-01 세무사님 「그럼 이음챗은 고객만 개설할 수 있나? 내가 직접 고객방을 개설할 수 있나?」 → 「내가 직접 고객방을 만들 수 있는 계획서를 만들어라」 → 「권장대로 만들고 커푸배하라」]
//   계획서 총괄관리자/_기록/이음챗_세무사님이방열기_계획서_20261201.html. 고객이 들어오는 길(eumRoomFor_)은 그대로 — 고객이 나중에 같은 이름·번호로 본인 확인을 하면 이 방으로 들어온다.
//   1인 1방: 그 고객(고객관리 번호)의 방이나 같은 번호·같은 이름의 방이 있으면 그 방을 돌려준다(새로 만들지 않음).
//   떼어 두신 번호로는 열지 않는다(옛 번호 구멍 막기). 같은 번호·다른 이름의 방이 있으면 따로 열고 알린다(가족이 휴대폰 하나를 같이 씀).
//   [2026-12-01 바로잡음] 세무사님 「방 열면 안내문자를 자동으로 보내도록 하자」 / 「의뢰인이 방을 열면 먼저 말을 할 것이니까 관계없데, 직권으로 방을 열면 자동으로 안내문자를 보내서 들어오도록 해야지」
//   — 처음 계획서 ㉢(방 열기만으로는 문자 없음)은 직권으로 여는 목적(고객이 들어오게)을 빠뜨린 것. 직권으로 연 방은 열자마자 안내 문자 한 통(밤 9시~아침 8시면 아침에).
//   이미 있던 방이라도 고객이 아직 안 들어왔고 안내 문자를 보낸 적이 없으면 그때 보낸다(바로잡기 전에 연 방). 고객이 연 방은 손대지 않는다.
function eumAdmOpen_(b) {
  var cl = b.clientId ? eumClientById_(String(b.clientId)) : null;
  if (b.clientId && !cl) return { success: false, error: '고객관리에서 그분을 찾지 못했습니다.' };
  var name = cl ? cl.name : String(b.name || '').trim().slice(0, 20);
  var d = eumDigits_(b.phone || '');
  if (!d && cl) d = client_splitPhoneNumbers_(cl.phone).map(eumDigits_).filter(eumPhoneOk_)[0] || '';
  if (eumNameKey_(name).length < 2) return { success: false, error: '이름을 적어 주세요.' };
  if (!d && cl) return { success: true, needPhone: true, name: name, message: name + ' 님은 고객관리에 휴대폰 번호가 없습니다. 번호를 적어 방을 여세요.' }; // 잘못이 아니라 「번호를 더 적어야 함」 — 화면이 이름을 채운 「방 열기」 창으로 넘긴다(오류로 돌려주면 화면 공용 부르기가 오류 알림만 띄우고 끝남)
  if (!eumPhoneOk_(d)) return { success: false, error: '휴대폰 번호를 다시 확인해 주세요(010으로 시작하는 휴대폰 번호).' };
  var key = eumNameKey_(name), ask = null, linkPid = '';
  // [2026-12-02 세무사님 「그 빈틈도 고치고 커푸배하라」] 고객관리에 휴대폰 번호가 없는 고객은 이름·번호를 적어 방을 열면 새 문의 방이 되어
  //  사건에 이어지지 않았다(실사건 — 방 고객 칸 빈 채). 같은 이름이면서 번호 칸이 빈 고객관리 고객이 있으면 열기 전에 「그분으로 이을까요」를
  //  여쭙고(askLink), 고르시면 clientId로 다시 부른다 — 그때 번호를 고객관리에도 적는다. 이미 열린 새 문의 방도 같은 길로 그분에게 잇는다.
  var res = withLockStrict_(10000, function () {
    var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(), hit = null;
    if (cl) R.rows.forEach(function (r) { if (!hit && String(r.고객ID || '') === cl.id) hit = r; });
    if (!hit) R.rows.forEach(function (r) { if (!hit && eumRoomPhones_(r).indexOf(d) !== -1 && eumRoomNamed_(r, key)) hit = r; });
    if (hit && !String(hit.고객ID || '')) {
      if (cl) { linkPid = hit.pid; return { pend: 1 }; }   // 고르신 고객으로 그 새 문의 방을 잇는다(잠금 밖에서 eumAdmLink_)
      if (!b.noLink) { ask = eumNoPhoneSameName_(key); if (ask.length) return { pend: 1 }; }
    }
    if (hit) return eumOpenHit_(hit);
    var off = R.rows.filter(function (r) { return (eumRoomMemo_(r).off || []).map(String).indexOf(d) !== -1; });
    if (off.length) return { success: false, error: '그 번호는 「' + String(off[0].이름 || '') + '」 님 대화방에서 떼어 두신 번호입니다. 다른 번호로 여세요.' };
    var same = R.rows.filter(function (r) { return eumRoomPhones_(r).indexOf(d) !== -1; }).map(function (r) { return String(r.이름 || ''); });
    if (!cl) cl = eumClientByPhone_(d, key); // 고객관리에 이 번호·이 이름의 고객이 있으면 그분으로 잇는다
    if (cl) R.rows.forEach(function (r) { if (!hit && String(r.고객ID || '') === cl.id) hit = r; });
    if (hit) return eumOpenHit_(hit);
    if (!cl && !b.noLink) { ask = eumNoPhoneSameName_(key); if (ask.length) return { pend: 1 }; }
    var room = { pid: eumId_('r'), 이름: cl ? cl.name : name, 휴대폰: eumPhoneFmt_(d), 고객ID: cl ? cl.id : '', 만든때: now, 마지막때: now, 고객안읽음: 0, 세무사안읽음: 0, 상태: cl ? '고객' : '새 문의', 메모: JSON.stringify({ cur: d, pre: 1, byT: now }) };
    eumAdd_(R.sh, EUM_RH_, room);
    // 고객관리에 번호가 없던 분이면 이 번호를 고객관리에도 적는다(다음부터 이름·번호로 바로 찾힘)
    if (cl && cl._sh && !client_splitPhoneNumbers_(cl.phone).map(eumDigits_).filter(eumPhoneOk_).length) { try { cl._sh.getRange(cl._row, cl._col.전화번호 + 1).setNumberFormat('@').setValue((cl.phone ? cl.phone + ', ' : '') + eumPhoneFmt_(d)); } catch (e) { console.error('고객관리 전화번호 못 적음: ' + ((e && e.message) || e)); } }
    try { eumCount_('open'); } catch (e) {}
    return { success: true, pid: room.pid, name: room.이름, existed: false, isNew: !room.고객ID, samePhone: same, _inv: true };
  });
  if (ask && ask.length) {
    var all = eumCases_();
    return { success: true, askLink: ask.map(function (a) { return { id: a.id, name: a.name, cases: eumCasesOf_(a.id, all).own.map(eumCaseLabel_).slice(0, 3) }; }), name: name, phone: eumPhoneFmt_(d) };
  }
  if (linkPid) {
    var lk = eumAdmLink_({ pid: linkPid, mode: 'same', clientId: cl.id }); // 고객관리 번호 채우기·그분 방이 따로 있으면 합치기·받아 둔 글과 파일을 사건으로 — 「그분으로 잇기」와 같은 길
    if (!lk || !lk.success) return lk || { success: false, error: '그분으로 잇지 못했습니다.' };
    var xr = eumRoom_(lk.pid); res = xr ? eumOpenHit_(xr.room) : { success: true, pid: lk.pid, name: cl.name, existed: true };
    res.linked = 1; if (lk.moved) res.moved = lk.moved; if (lk.merged) res.merged = 1;
  }
  if (res && res.success && res.pid) {
    if (res._inv) { var iv = eumInvite_(res.pid); res.invite = iv.inv; res.invAt = iv.at || 0; }
    delete res._inv;
  }
  return res;
}
// 있던 방을 돌려줄 때 — 고객이 아직 안 들어왔고 안내 문자를 보낸 적도 걸어 둔 적도 없으면 보낸다(바로잡기 전에 연 방)
function eumOpenHit_(hit) {
  var m = eumRoomMemo_(hit);
  return { success: true, pid: hit.pid, name: String(hit.이름 || ''), existed: true, pre: m.pre ? 1 : 0, invAt: Number(m.invAt || 0), _inv: !!m.pre && !m.invAt && !m.inv };
}
// 안내 문자 — 고객이 아직 안 들어온 방(pre)에만. 문자 길(smsDue)에 「안내」 표시를 걸고 곧바로 보내 본다.
//   밤 9시~아침 8시면 걸어만 두고 1분 틱이 아침에 보낸다. 그사이 고객이 들어오면 안 나간다(본 것으로 셈).
//   돌려줌: inv = 'sent' 보냄 · 'later' 아침에 · 'fail' 못 보냄(방 머리 「안내 문자」로 다시) · 'in' 이미 들어옴
function eumInvite_(pid) {
  var now = eumNow_(), pre = false;
  withLockStrict_(5000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var m = eumRoomMemo_(x.room); pre = !!m.pre; if (!pre) return;
    m.inv = 1; m.smsDue = now; m.smsAt = now;
    x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room);
  });
  if (!pre) return { inv: 'in' };
  var hour = Number(Utilities.formatDate(new Date(now), 'Asia/Seoul', 'H'));
  if (hour >= 21 || hour < 8) return { inv: 'later' };
  if (eumTickSms_(pid)) { var y = eumRoom_(pid); return { inv: 'sent', at: y ? Number(eumRoomMemo_(y.room).invAt || 0) : now }; }
  return { inv: 'fail' };
}
// 이음챗에서 만든(이은) 사건으로 이 방의 사건 없는 글을 옮긴다(2026-12-01 세무사님 「이음챗에서 바로 고객사건을 만들수 있도록 하자」)
//   고객이 보낸 파일은 「1 상담사건/이음챗」·「이음챗 받은 자리」에서 그 사건 「제출자료」로 옮기고, 글에는 그 사건 꼬리표.
//   [2026-12-02 세무사님 「사건에 잇기 전에 들어온 파일은 사건에 이을때 그 사건으로 이관되어야 한다」 → 「권장대로」(㉠ 잇는 것을 승인으로 봄)]
//   「옮길까요?」 묻기는 걷었다 — 화면이 사건을 만들거나 잇는 즉시 부르고, 다른 길로 이었어도 5분마다 eumCaseSync_가 맞춘다.
//   세무사님이 고르신 사건이므로 받을 때 사건이 여럿이던 글(amb·받은 자리 hold)도 함께 옮긴다.
function eumAdmAdopt_(b) {
  var pid = String(b.pid || ''), caseId = String(b.caseId || '');
  var rr = eumRoom_(pid); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var all = eumCases_(), c = null; all.forEach(function (x) { if (String(x.id) === caseId) c = x; });
  if (!c) return { success: false, error: '그 사건을 찾지 못했습니다.' };
  if (!c.폴더ID) return { success: false, error: '사건 폴더를 아직 만드는 중입니다. 잠시 뒤 다시 누르세요.' };
  if (!rr.room.고객ID || !eumCasesOf_(rr.room.고객ID, all).own.some(function (x) { return String(x.id) === caseId; })) return { success: false, error: '이 방 고객의 사건이 아닙니다(공동 의뢰인 사건 포함).' };
  var loose = eumRows_(EUM_M_, EUM_MH_).rows.filter(function (m) { return m.pid === pid && m.누가 !== 's' && !String(m.사건ID || '') && !/^fast/.test(String(m.표시 || '')); });
  var x = loose.length ? eumAdoptMsgs_(c, loose, '이음챗에서 사건에 이음') : { moved: 0, tagged: 0, names: [] };
  return { success: true, moved: x.moved, missed: x.missed || 0, tagged: x.tagged, names: x.names };
}
// 글 여럿을 한 사건으로 — 고객 파일은 그 사건 「제출자료」로 옮기고(이미 그 폴더에 있는 것은 그대로), 글에 사건 꼬리표. 드라이브 옮기기는 잠금 밖, 시트 쓰기는 한 번의 잠금 안.
//   못 옮긴 파일이 있는 글은 사건 표시를 비워 두어 다음 5분 점검이 다시 옮긴다 — 다섯 번 안 되면(지워진 파일 등) 그만두고 처리일지에 남긴다.
var EUM_ADOPT_TRY_ = 5;
function eumAdoptMsgs_(c, msgs, why) {
  var cid = String(c.id), dest = null, movedIds = {}, failed = {}, names = [], missed = 0, gaveUp = 0, tagged = 0;
  msgs.forEach(function (msg) {
    if (msg.누가 !== 'c') return;
    eumJson_(msg.파일, []).forEach(function (f) {
      if (f.movedAt && (String(msg.사건ID || '') === cid || String(f.movedTo || '') === cid)) return;
      try { if (!dest) dest = eumCaseUploadFolder_(c); var file = DriveApp.getFileById(String(f.fid)); file.moveTo(dest); movedIds[String(f.fid)] = 1; names.push(String(f.nm || f.name || file.getName())); eumFiledToCase_(c, f.fid, f.name); } catch (e) { if (!movedIds[String(f.fid)]) { failed[String(f.fid)] = 1; missed++; } console.error('이음챗 파일 사건으로 못 옮김(' + f.fid + '): ' + ((e && e.message) || e)); }
    });
  });
  var ids = msgs.map(function (m) { return m.mid; }), now = eumNow_();
  withLockStrict_(15000, function () {
    var M = eumRows_(EUM_M_, EUM_MH_);
    M.rows.forEach(function (m) {
      if (ids.indexOf(m.mid) === -1 || String(m.사건ID || '')) return; // 그사이 다른 길로 사건이 정해졌으면 그대로
      var files = eumJson_(m.파일, []), again = false;
      files.forEach(function (f) {
        var fid = String(f.fid);
        if (movedIds[fid]) { f.hold = 0; f.movedAt = now; f.movedTo = cid; delete f.miss; }
        else if (failed[fid]) { f.miss = Number(f.miss || 0) + 1; if (f.miss < EUM_ADOPT_TRY_) again = true; else gaveUp++; }
      });
      m.파일 = JSON.stringify(files); if (!again) { m.사건ID = cid; tagged++; } eumPut_(M.sh, EUM_MH_, m);
    });
  });
  if (names.length || gaveUp) { try { workAppendLog_({ caseId: cid, text: '[이음챗] 고객 서류 받음 — 파일 ' + names.length + '개(사건에 잇기 전에 받은 것, ' + (why || '사건에 이음') + '): ' + names.slice(0, 5).join(', ') + (names.length > 5 ? ' 외 ' + (names.length - 5) + '개' : '') + eumMissedNote_(gaveUp) }); } catch (e) {} }
  return { moved: names.length, missed: missed, tagged: tagged, names: names };
}
// [2026-12-02 세무사님 「사건에 잇기 전에 들어온 파일은 사건에 이을때 그 사건으로 이관되어야 한다」]
//  방에는 고객만 붙고 사건은 그때그때 센다 — 잇는 길이 여럿(이음챗 사건 만들기·이 사건으로 잇기·그분으로 잇기·작업관리에서 그 고객 사건을 새로·공동 의뢰인으로 더함)이라,
//  어느 길로 이었든 여기 한 곳에서 맞춘다: 그 고객의 진행 중 사건이 하나면 사건 표시 없는 글(받을 때 사건이 없던 것)을 그 사건으로 — 고객 파일은 「제출자료」로.
//  사건이 둘 이상이면 고르지 않는다. 받을 때 사건이 여럿이던 글(표시 amb)·받은 자리 파일(hold)도 저절로 잇지 않는다 — 「어느 사건?」으로 세무사님이 고르신다.
function eumCaseSync_(all, M, onlyPid) {
  all = all || eumCases_(); M = M || eumRows_(EUM_M_, EUM_MH_);
  var out = { rooms: 0, msgs: 0, moved: 0 };
  eumRows_(EUM_R_, EUM_RH_).rows.forEach(function (r) {
    if ((onlyPid && r.pid !== onlyPid) || !r.고객ID) return;
    var own = eumCasesOf_(r.고객ID, all).own; if (own.length !== 1 || !own[0].폴더ID) return;
    var loose = M.rows.filter(function (m) { return m.pid === r.pid && m.누가 !== 's' && !String(m.사건ID || '') && !/^(amb|fast|ask)/.test(String(m.표시 || '')) && !eumJson_(m.파일, []).some(function (f) { return f.hold; }); });
    if (!loose.length) return;
    var x = eumAdoptMsgs_(own[0], loose, '사건에 이음'); out.rooms++; out.msgs += x.tagged; out.moved += x.moved;
  });
  return out;
}
// 5분마다(1분 틱 안) — 사건 잇기 맞추기 → 처리일지에 대화 남기기(EumWork.js). 사건 목록·글 표는 한 번씩만 읽는다.
var EUM_CASE_TICK_PROP_ = 'EUM_CASE_TICK_AT', EUM_CASE_TICK_MS_ = 5 * 60000;
function eumCaseTick_(force) {
  var P = PropertiesService.getScriptProperties(), now = eumNow_();
  if (!force && now - Number(P.getProperty(EUM_CASE_TICK_PROP_) || 0) < EUM_CASE_TICK_MS_) return null;
  P.setProperty(EUM_CASE_TICK_PROP_, String(now));
  var all = eumCases_(), out = { sync: eumCaseSync_(all) };
  if (typeof eumLogTick_ === 'function') out.log = eumLogTick_(all);
  try { out.auto = eumNameAutoLink_(all); } catch (e) { try { console.error('이음챗 번호·이름 같은 방 저절로 잇기(틱): ' + (e && e.message || e)); } catch (e2) {} }
  try { out.ask = eumNameAskTick_(all); } catch (e) { try { console.error('이음챗 같은 이름 잇기 여쭘(틱): ' + (e && e.message || e)); } catch (e2) {} }
  return out;
}
// [2026-12-17 세무사님 「왜 ○○○ 사건이 이음챗과 넥스창이 자동연결되지 않나?」 → 권장 (나) 「권커푸배」]
//   고객이 스스로 들어온 방은 고객관리에 그 휴대폰 번호가 적혀 있어야 저절로 이어진다 — 번호 칸이 비어 있으면 늘 「새 문의」 방이 되고,
//   방에 이어진 사건이 없으니 넥스 창·이음챗이 서로 따라가지 못했다(12-16 고침은 「사건 만들기」 창 안에만 「이 사건으로 잇기」를 보였음).
//   그래서 그런 방이 생기면 같은 이름(같은 번호·사건 이름 속 이름 포함, eumNameCands_) 고객과 그분 진행 사건을 텔레그램으로 알려 드리고,
//   세무사님이 단추를 누르셔야 잇는다(저절로 잇지 않음 — 동명이인). 한 방에 한 번만 여쭘. 「잇지 않음」을 누르시면 다시 묻지 않는다.
//   세무사님이 직접 여신 방(byT)은 방을 열 때 이미 고르셨으므로 묻지 않는다. 후보가 없던 방은 6시간 뒤 다시 본다(그사이 사건이 생길 수 있음).
var EUM_NL_RECHECK_MS_ = 6 * 3600000, EUM_NL_ACTIVE_MS_ = 30 * 86400000;
function eumNameAskOpts_(room, all) {
  var cands = eumNameCands_(room, all, 4) || [], opts = [];
  cands.forEach(function (c) {
    if (c.cases.length) c.cases.slice(0, 3).forEach(function (k) { opts.push({ c: String(c.clientId || ''), k: String(k.id), n: String(k.name || ''), p: c.part ? 1 : 0, who: String(c.name || ''), why: String(c.why || '') }); });
    else if (!c.part && c.clientId) opts.push({ c: String(c.clientId), k: '', n: '', p: 0, who: String(c.name || ''), why: String(c.why || '') });
  });
  return opts.slice(0, 5);
}
// [2026-12-22] 세무사님 「사건과 이음챗중 하나만 있을때, 없는 사건이나 없는 이음쳇을 자동이나 쉽게 채우는 방안은?」 → 「권커푸배」(㉠ 번호까지 같으면 저절로)
//   고객관리 한 분과 휴대폰 번호·이름이 둘 다 같은 「새 문의」 방은 묻지 않고 그분으로 잇는다(동명이인 걱정 없음 — 이름만 같으면 지금처럼 텔레그램 단추로 여쭘).
//   그분 진행 사건이 하나면 받아 둔 글·파일도 그 사건으로. 「잇지 않음」 하신 방·여러 분 줄은 건드리지 않는다. 이은 뒤 봇으로 한 줄 알림(봇이 있으면).
function eumNameAutoLink_(all) {
  var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(), done = [];
  R.rows.forEach(function (r) {
    if (r.고객ID || done.length >= 5) return;
    var m = eumRoomMemo_(r); if (m.nlNo) return;
    if (now - Number(r.마지막때 || r.만든때 || 0) > EUM_NL_ACTIVE_MS_) return;
    var cands = eumNameCands_(r, all, 4) || [], hit = cands.filter(function (c) { return c.both && !c.part && c.clientId; });
    if (hit.length !== 1) return;
    var c = hit[0], res = eumAdmLink_({ pid: r.pid, mode: 'same', clientId: c.clientId });
    if (!res || !res.success) return;
    var moved = Number(res.moved || 0) || 0, kName = '';
    if (c.cases.length === 1) { kName = c.cases[0].name; try { var ad = eumAdmAdopt_({ pid: res.pid || r.pid, caseId: c.cases[0].id }); if (ad && ad.success) moved += Number(ad.moved || 0) || 0; } catch (e) {} }
    done.push({ pid: res.pid || r.pid, name: c.name, k: kName, moved: moved });
    try { if (typeof tg_ready_ === 'function' && tg_ready_()) eumTgSend_(r, [], '🔗 ' + c.name + ' 님 방을 저절로 이었습니다', '휴대폰 번호와 이름이 고객관리 「' + c.name + '」 님과 같아 그분 방으로 이었습니다' + (kName ? ' — 「' + kName + '」 사건' : '') + (moved ? ', 받아 둔 파일 ' + moved + '개를 그 사건으로 옮김' : '') + '.', { merge: false }); } catch (e) {}
  });
  return { n: done.length, list: done };
}
function eumNameAskTick_(all) {
  if (typeof tg_ready_ !== 'function' || !tg_ready_()) return { n: 0, tg: false };
  var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(), sent = 0, seen = 0;
  R.rows.forEach(function (r) {
    if (r.고객ID || sent >= 3) return;
    var m = eumRoomMemo_(r);
    if (m.byT || m.nlNo || (m.nlAsk && (m.nlAsk.opts || []).length)) return;
    if (m.nlAsk && now - Number(m.nlAsk.at || 0) < EUM_NL_RECHECK_MS_) return;
    if (now - Number(r.마지막때 || r.만든때 || 0) > EUM_NL_ACTIVE_MS_) return; // 한 달 넘게 조용한 옛 방은 건드리지 않는다
    seen++;
    var opts = eumNameAskOpts_(r, all || eumCases_());
    if (opts.length) {
      var res = eumNameAskSend_(r, opts); if (!res || !res.ok) return; // 못 보냈으면 표시하지 않고 다음 틱에 다시
      sent++;
    }
    withLockStrict_(8000, function () { var y = eumRoom_(r.pid); if (!y || y.room.고객ID) return; var mm = eumRoomMemo_(y.room); mm.nlAsk = { at: now, opts: opts }; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); });
  });
  return { n: sent, seen: seen };
}
function eumNameAskSend_(room, opts) {
  var head = '🔗 ' + room.이름 + ' (새 문의 ' + eumPhoneMask_(eumRoomCur_(room)) + ')';
  var who = opts[0].who, why = opts[0].why;
  var body = '고객관리에 이 번호가 없어 아직 고객·사건과 이어지지 않은 방입니다 — 그래서 넥스 창과 이음챗이 서로 따라가지 않습니다.\n' +
    '고객관리 「' + who + '」 님(' + why + ')과 같은 분이면 아래에서 누르세요. 이으면 이 번호가 고객관리에 적히고, 받아 둔 글·파일이 그 사건으로 옮겨집니다.';
  var buttons = opts.map(function (o, i) { return [{ text: (o.n ? '「' + o.n + '」로 잇기' : o.who + ' 님으로 잇기').slice(0, 40), data: 'el|' + room.pid + '|' + i }]; });
  buttons.push([{ text: '다른 분 — 잇지 않음', data: 'el|' + room.pid + '|x' }]);
  buttons.push([eumOpenBtn_(room, [])]);
  return eumTgSend_(room, [], head, body, { merge: false, buttons: buttons });
}
// 텔레그램 단추 — 넥스 봇·이음챗 봇 받는 길이 부른다(Telegram.js 'el'). 화면 「이 사건으로 잇기」와 같은 서버 길(eumAdmLink_ → eumAdmAdopt_)
function eumTgNameLink_(pid, idx) {
  var x = eumRoom_(String(pid || '')); if (!x) return { ok: false, text: '그 대화방을 찾지 못했습니다' };
  if (idx === 'x') {
    withLockStrict_(8000, function () { var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room); mm.nlNo = 1; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); });
    return { ok: true, text: '잇지 않고 새 문의로 둡니다 — 다시 묻지 않습니다' };
  }
  if (x.room.고객ID) return { ok: false, text: '이 방은 이미 고객과 이어져 있습니다' };
  var o = ((eumRoomMemo_(x.room).nlAsk || {}).opts || [])[Number(idx)];
  if (!o) return { ok: false, text: '지난 단추입니다 — 넥스 이음챗 화면에서 이어 주세요' };
  var r = o.p ? eumAdmLink_({ pid: pid, mode: 'new', name: x.room.이름, caseId: o.k }) : eumAdmLink_({ pid: pid, mode: 'same', clientId: o.c });
  if (!r || !r.success) return { ok: false, text: (r && r.error) || '잇지 못했습니다' };
  var moved = Number(r.moved || 0) || 0;
  if (o.k) { try { var ad = eumAdmAdopt_({ pid: r.pid || pid, caseId: o.k }); if (ad && ad.success) moved += Number(ad.moved || 0) || 0; } catch (e) {} }
  return { ok: true, text: (o.n ? '「' + o.n + '」 사건으로 이었습니다' : o.who + ' 님으로 이었습니다') + (moved ? ' — 파일 ' + moved + '개 옮김' : '') };
}
// 「사건 만들기」 창을 열 때 — 이미 있는 사건을 먼저 보여 드린다(세무사님 「이미 사건이 만들어져 있는 것을 깜빡하고 클릭하면 어찌되느냐고?」 — 겹친 사건 막기)
//   own: 이 방 고객의 진행 중 사건 / cand: 새 문의 방이면 고객관리에서 같은 이름이나 같은 번호인 분과 그분의 진행 중 사건
function eumAdmCaseCheck_(b) {
  var rr = eumRoom_(String(b.pid || '')); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var all = eumCases_(), brief = function (c) { return { id: String(c.id), name: eumCaseLabel_(c) }; };
  if (rr.room.고객ID) return { success: true, own: eumCasesOf_(rr.room.고객ID, all).own.map(brief), cand: [] };
  var cand = eumNameCands_(rr.room, all);
  if (cand === null) return { success: false, error: '고객관리를 읽지 못했습니다.' };
  return { success: true, own: [], cand: cand };
}
// [2026-12-16 세무사님 「○○○ 님 채팅을 사건에 연결할 수가 없구나」 → 「고치고 커푸배」] 새 문의 방의 고객관리 후보 — 같은 번호·같은 이름·이름 한 몫
//   (고객관리 성명이 「홍길동,김영희」처럼 여러 분을 한 줄에 적은 경우 그 가운데 한 분). 방 읽기(방 위 안내 줄)와 「사건 만들기」 창이 같이 쓴다.
//   part = 1 이면 여러 분 줄의 한 분 — 그 줄 고객 「본인」으로 잇지 않고(1인 1방이 깨짐) 새 고객으로 올려 그 사건의 공동 의뢰인으로 잇는다.
//   고객관리를 못 읽으면 null.
function eumNameParts_(nm) { return String(nm || '').split(/\s*[,，、·\/&+]\s*|\s+(?:와|과|및)\s+/).map(eumNameKey_).filter(function (k) { return k.length >= 2; }); }
function eumNameCands_(room, all, max) {
  var m = eumRoomMemo_(room), keys = [eumNameKey_(room.이름), eumNameKey_(m.typed || '')].filter(function (k) { return k.length >= 2; }), phones = eumRoomPhones_(room), cand = [];
  var brief = function (c) { return { id: String(c.id), name: eumCaseLabel_(c) }; };
  try {
    var d = client_getSheets_().clients.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
    for (var i = 1; i < d.length && cand.length < (max || 8); i++) {
      var id = String(d[i][col.id] || ''), nm = String(d[i][col.성명] || '').trim(); if (!id || !nm) continue;
      var nums = client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_), nk = eumNameKey_(nm), parts = eumNameParts_(nm);
      var byPhone = phones.some(function (p) { return nums.indexOf(p) !== -1; }), byName = keys.indexOf(nk) !== -1;
      var byPart = !byName && parts.length > 1 && keys.some(function (k) { return parts.indexOf(k) !== -1; });
      if (!byPhone && !byName && !byPart) continue;
      var mob = nums.filter(eumPhoneOk_)[0] || '';
      cand.push({ clientId: id, name: nm, phone: mob ? eumPhoneFmt_(mob) : '', why: byPhone ? '같은 번호' : byName ? '같은 이름' : '여러 분 줄에 같은 이름', both: (byPhone && byName) ? 1 : 0, part: (byPart && !byName) ? 1 : 0, cases: eumCasesOf_(id, all || eumCases_()).own.map(brief) });
    }
  } catch (e) { return null; }
  // 사건 이름 안에 같은 이름이 든 진행 사건(「갑(을,병)_증여_신고」의 을·병) — 그 사건의 주 고객 줄이 다른 분이라 위에서 못 찾는 경우.
  //   이 분을 새 고객으로 올려 그 사건의 공동 의뢰인으로 잇는다(part 1). 이미 위 후보에 든 사건은 빼고.
  var seen = {}; cand.forEach(function (c) { c.cases.forEach(function (k) { seen[k.id] = 1; }); });
  (all || eumCases_()).forEach(function (c) {
    if (cand.length >= (max || 8) || seen[String(c.id)] || !eumCaseOpen_(c)) return;
    var toks = String(c.사건명 || '').split(/[^가-힣A-Za-z]+/).map(eumNameKey_).filter(function (k) { return k.length >= 2; });
    if (!keys.some(function (k) { return toks.indexOf(k) !== -1; })) return;
    seen[String(c.id)] = 1;
    cand.push({ clientId: String(c.고객ID || ''), name: String(c.고객명 || '').trim() || eumCaseLabel_(c), phone: '', why: '사건 이름에 같은 이름', part: 1, cases: [brief(c)] });
  });
  cand.sort(function (a, b2) { return (b2.why === '같은 번호') - (a.why === '같은 번호') || a.part - b2.part || b2.cases.length - a.cases.length; });
  return cand;
}
// 방 머리 「안내 문자」 단추 — 다시 보내기
function eumAdmInvite_(b) {
  var pid = String(b.pid || ''); if (!eumRoom_(pid)) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var iv = eumInvite_(pid);
  if (iv.inv === 'in') return { success: false, error: '고객이 이미 이 방에 들어왔습니다 — 안내 문자는 필요 없습니다.' };
  return { success: true, invite: iv.inv, invAt: iv.at || 0 };
}
// 「방 열기」 창의 고객관리 찾기 — 이름 일부나 번호 일부로, 12분까지
function eumAdmFindClient_(b) {
  var q = String(b.q || '').trim(), qd = eumDigits_(q), qk = eumNameKey_(q);
  if (qk.length < 1 && qd.length < 3) return { success: true, list: [] };
  var out = [];
  try {
    var d = client_getSheets_().clients.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS), rooms = {};
    eumRows_(EUM_R_, EUM_RH_).rows.forEach(function (r) { if (r.고객ID) rooms[String(r.고객ID)] = 1; });
    for (var i = 1; i < d.length && out.length < 12; i++) {
      var id = String(d[i][col.id] || ''), nm = String(d[i][col.성명] || '').trim(); if (!id || !nm) continue;
      var nums = client_splitPhoneNumbers_(d[i][col.전화번호]).map(eumDigits_), mob = nums.filter(eumPhoneOk_)[0] || '';
      var byName = qk && eumNameKey_(nm).indexOf(qk) !== -1, byNum = qd.length >= 3 && nums.some(function (n) { return n.indexOf(qd) !== -1; });
      if (byName || byNum) out.push({ id: id, name: nm, phone: mob ? eumPhoneFmt_(mob) : '', hasRoom: !!rooms[id] });
    }
  } catch (e) { return { success: false, error: '고객관리를 읽지 못했습니다.' }; }
  return { success: true, list: out };
}
// 세무사님 글 — 고객 대화방에 뜨고, 3분 뒤(그사이 더 쓰시면 묶어서) 알림 문자가 간다. 기다리던 「받은 파일 확인 글」은 걷는다(세무사님 답과 겹치지 않게).
function eumAdmReply_(b) {
  var pid = String(b.pid || ''), text = String(b.text || '').replace(/\r/g, '').trim().slice(0, 4000), files = Array.isArray(b.files) ? b.files : [];
  if (!text && !files.length) return { success: false, error: '보낼 말이 없습니다.' };
  var cfg = eumCfg_();
  var out = withLockStrict_(10000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var now = eumNow_();
    if (eumMidOk_(b.mid) && eumMidSeen_(b.mid)) return { msg: { mid: b.mid, 때: now }, room: x.room, dup: 1 }; // [2026-12-01] 같은 글 번호로 두 번 오면 한 번만(작은 서버가 이미 붙인 뒤 job 서버로 다시 온 것)
    var msg = { mid: eumMidOk_(b.mid) ? b.mid : eumId_('m'), pid: pid, 때: now, 누가: 't', 글: text, 파일: JSON.stringify(files), 사건ID: String(b.caseId || ''), 봇글: '', 표시: String(b.via || '') };
    eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, msg);
    var m = eumRoomMemo_(x.room);
    m.last = { w: 't', t: (text || ('📎 ' + (files[0] && files[0].name || '파일'))).slice(0, 60) };
    if (!m.smsDue) m.smsDue = now + cfg.smsWait * 60000; m.smsText = text || ('파일을 보냈습니다: ' + (files[0] && files[0].name || '')); m.smsAt = now;
    m.ack = []; m.ackFirst = 0; m.ackLast = 0;
    delete m.wait; delete m.waitTold; // [2026-12-01 다3] 답하셨으니 기다림 걷음
    x.room.메모 = JSON.stringify(m); x.room.마지막때 = now; x.room.고객안읽음 = Number(x.room.고객안읽음 || 0) + 1; x.room.세무사안읽음 = 0;
    eumPut_(x.sh, EUM_RH_, x.room);
    return { msg: msg, room: x.room };
  });
  try { if (text) eumCount_('out'); if (files.length) eumCount_('ofile', files.length); } catch (e) {} // [2026-11-30] 글과 파일을 따로 센다(쓰임 표 「넥스 글/파일」) — 그 전 달치는 파일만 보낸 것도 글로 세어져 있음
  return { success: true, id: out.msg.mid, at: out.msg.때, name: String(out.room.이름 || '') };
}
function eumAdmSendFile_(b) {
  var ids = Array.isArray(b.fileIds) ? b.fileIds : (b.fileId ? [b.fileId] : []);
  if (!ids.length) return { success: false, error: '보낼 파일을 골라 주세요.' };
  var files = ids.slice(0, 10).map(function (id) { var f = DriveApp.getFileById(String(id)); return { fid: f.getId(), name: f.getName(), mime: f.getMimeType(), size: f.getSize() }; });
  return eumAdmReply_({ pid: b.pid, text: String(b.text || ''), files: files, caseId: b.caseId, via: b.via });
}
// 세무사님 컴퓨터의 파일을 올려 보내기 — 사건 폴더 밖 「1 상담사건/이음챗 보낸 파일/이름」에 둔다(사건 서류로 읽히지 않게)
// [2026-12-17 세무사님 「다중선택으로 한방에 보낼 수 있도록」] 여러 개를 한 번에(uploads 배열) — 드라이브에서 고른 것(fileIds)도 같은 말풍선에. 한 번에 10개까지.
//   옛 한 개 모양(name·mime·b64)도 그대로 받는다.
function eumAdmSendUpload_(b) {
  var rr = eumRoom_(String(b.pid || '')); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var ups = Array.isArray(b.uploads) ? b.uploads : (b.b64 ? [{ name: b.name, mime: b.mime, b64: b.b64 }] : []);
  var ids = Array.isArray(b.fileIds) ? b.fileIds : [];
  if (!ups.length && !ids.length) return { success: false, error: '파일이 비어 있습니다.' };
  if (ups.length + ids.length > 10) return { success: false, error: '한 번에 10개까지 보낼 수 있습니다.' };
  for (var i = 0; i < ups.length; i++) {
    var len = String(ups[i].b64 || '').length;
    if (!len) return { success: false, error: '「' + eumSafeName_(ups[i].name) + '」 파일이 비어 있습니다.' };
    if (len > EUM_MAX_B64_) return { success: false, error: '「' + eumSafeName_(ups[i].name) + '」 파일이 너무 큽니다(한 개 10MB까지).' };
  }
  var files = ids.map(function (id) { var f = DriveApp.getFileById(String(id)); return { fid: f.getId(), name: f.getName(), mime: f.getMimeType(), size: f.getSize() }; });
  if (ups.length) {
    var base = getOrCreateSubfolder_(getConsultSharedFolder_(), '이음챗 보낸 파일');
    var folder = getOrCreateSubfolder_(base, eumSafeName_(String(rr.room.이름 || '이름없음')) + '_' + eumFolderKey_(rr.room));
    ups.forEach(function (u) {
      var name = eumSafeName_(u.name), b64 = String(u.b64 || ''), mime = String(u.mime || '');
      var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime || 'application/octet-stream', name));
      files.push({ fid: file.getId(), name: name, mime: mime, size: Math.round(b64.length * 0.75) });
    });
  }
  return eumAdmReply_({ pid: b.pid, text: String(b.text || ''), files: files, caseId: b.caseId });
}
// 사건 꼬리표 바꾸기 — 받은 자리에 있던 파일은 그 사건 「제출자료」로 옮긴다(옮긴 기록은 글에 남음)
function eumAdmTag_(b) {
  var mid = String(b.id || ''), caseId = String(b.caseId || '');
  var c = null; if (caseId) eumCases_().forEach(function (x) { if (String(x.id) === caseId) c = x; });
  if (caseId && !c) return { success: false, error: '그 사건을 찾지 못했습니다(완료됐거나 지워졌을 수 있음).' };
  // 같은 묶음으로 알린 글(표시에 with:첫글)도 함께 — 봇 단추 한 번에 그 묶음이 다 옮겨진다
  var M0 = eumRows_(EUM_M_, EUM_MH_), first = null; M0.rows.forEach(function (m) { if (m.mid === mid) first = m; });
  if (!first) return { success: false, error: '그 글을 찾지 못했습니다.' };
  var targets = M0.rows.filter(function (m) { return m.mid === mid || (m.pid === first.pid && String(m.표시 || '').indexOf('|with:' + mid) !== -1); });
  // 파일 옮기기(드라이브)는 잠금 밖에서 — 이미 그 사건 폴더에 든 것(받을 때 사건이 하나였던 것)은 그대로 둔다
  var moved = 0, missed = 0, movedIds = {}, dest = null;
  if (c && c.폴더ID) targets.forEach(function (msg) {
    if (msg.누가 !== 'c' || String(msg.사건ID || '') === caseId) return;
    eumJson_(msg.파일, []).forEach(function (f) {
      try { if (!dest) dest = eumCaseUploadFolder_(c); DriveApp.getFileById(String(f.fid)).moveTo(dest); movedIds[String(f.fid)] = 1; moved++; eumFiledToCase_(c, f.fid, f.name); } catch (e) { missed++; console.error('이음챗 파일 사건으로 못 옮김(' + f.fid + '): ' + ((e && e.message) || e)); }
    });
  });
  var ids = targets.map(function (m) { return m.mid; });
  withLockStrict_(15000, function () {
    var M = eumRows_(EUM_M_, EUM_MH_);
    M.rows.forEach(function (msg) {
      if (ids.indexOf(msg.mid) === -1) return;
      var files = eumJson_(msg.파일, []); files.forEach(function (f) { if (movedIds[String(f.fid)]) { f.hold = 0; f.movedAt = eumNow_(); } });
      msg.파일 = JSON.stringify(files); msg.사건ID = caseId; eumPut_(M.sh, EUM_MH_, msg);
    });
  });
  if (c && (moved || missed)) workAppendLog_({ caseId: caseId, text: '[이음챗] 고객 서류 받음 — 파일 ' + moved + '개(받은 자리에서 옮김)' + eumMissedNote_(missed) });
  return { success: true, moved: moved, missed: missed, caseName: c ? eumCaseLabel_(c) : '', pid: first.pid };
}
// 새 문의 방을 고객관리와 잇기 — same: 이미 있는 고객 본인(번호를 그분 전화번호에 더하고, 그분 방이 따로 있으면 합침) / new: 새 고객으로 올림(가족 등은 그분 방 그대로 — 1인 1방)
function eumAdmLink_(b) {
  var pid = String(b.pid || ''), mode = String(b.mode || 'new');
  var x0 = eumRoom_(pid); if (!x0) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var newName = String(b.name || x0.room.이름 || '').trim(), newId = '';
  if (mode !== 'same') { // 고객 올리기는 제 잠금을 따로 쥐므로 잠금 밖에서 먼저
    if (!newName) return { success: false, error: '이름이 필요합니다.' };
    var made = client_findOrCreateByName_(newName, eumPhoneFmt_(eumRoomCur_(x0.room)));
    newId = String(made && made.id || ''); if (!newId) return { success: false, error: (made && made.error) || '고객으로 올리지 못했습니다.' };
  }
  var out = withLockStrict_(20000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var digits = eumRoomCur_(x.room), clientId = '';
    if (mode === 'same') {
      var cl = eumClientById_(String(b.clientId || '')); if (!cl) throw new Error('그 고객을 찾지 못했습니다.');
      clientId = cl.id;
      var has = !digits || client_splitPhoneNumbers_(cl.phone).map(eumDigits_).indexOf(digits) !== -1;
      if (!has) cl._sh.getRange(cl._row, cl._col.전화번호 + 1).setNumberFormat('@').setValue((cl.phone ? cl.phone + ', ' : '') + eumPhoneFmt_(digits));
      var R = eumRows_(EUM_R_, EUM_RH_), keep = null; R.rows.forEach(function (r) { if (r.pid !== pid && String(r.고객ID || '') === clientId) keep = r; });
      if (keep) { eumMergeInto_(x, keep, R); return { success: true, pid: keep.pid, merged: true }; } // 그분 방이 이미 있다 — 이 방의 글·기기를 그 방으로 옮기고 이 방은 지운다
      // [2026-12-23 차례 3] 적으신 방 이름을 고객관리 이름으로 덮지 않는다(12-22 세무사님 「시스템이 … 강제로 반영하였다」) — 고객관리 이름은 같은 분의 다른 이름으로 받아 둠
      var ml = eumRoomMemo_(x.room), kc = eumNameKey_(cl.name);
      if (kc && !eumRoomNamed_(x.room, kc, ml)) { ml.aka = (Array.isArray(ml.aka) ? ml.aka : []).concat([cl.name]).slice(-10); x.room.메모 = JSON.stringify(ml); }
    } else {
      clientId = newId; x.room.이름 = newName;
    }
    x.room.고객ID = clientId; x.room.상태 = '고객'; eumPut_(x.sh, EUM_RH_, x.room);
    return { success: true, pid: pid, clientId: clientId };
  });
  if (out && out.clientId && b.caseId) { try { client_linkClientToCaseOverview_(String(b.caseId), out.clientId); } catch (e) {} } // 그 사건의 공동 의뢰인으로
  if (out && out.success && out.pid) { try { var sy = eumCaseSync_(null, null, out.pid); if (sy && sy.moved) out.moved = sy.moved; } catch (e) {} } // [2026-12-02] 이은 고객의 사건이 하나면 받아 둔 글·파일을 곧바로 그 사건으로
  return out;
}
// 방 x를 방 keep에 합친다(잠금 안에서) — 글·기억해 둔 확인(기기)을 옮기고 x는 지운다.
//   x의 번호는 keep에 붙이고(떼어 둔 번호였으면 다시 살림) 방금 쓰던 번호를 「지금 쓰는 번호」로, x에서 쓰던 이름은 같은 분의 다른 이름으로 받아 둔다(다음에 그 이름으로 들어와도 같은 방).
function eumMergeInto_(x, keep, R) {
  var pid = x.room.pid, mx = eumRoomMemo_(x.room), mk = eumRoomMemo_(keep), xs = eumRoomPhones_(x.room), cur = eumRoomCur_(x.room, mx);
  var M = eumRows_(EUM_M_, EUM_MH_); M.rows.forEach(function (m) { if (m.pid === pid) { m.pid = keep.pid; eumPut_(M.sh, EUM_MH_, m); } });
  var D = eumRows_(EUM_D_, EUM_DH_); D.rows.forEach(function (d) { if (d.pid === pid) { d.pid = keep.pid; eumPut_(D.sh, EUM_DH_, d); try { CacheService.getScriptCache().remove('eum_tk_' + d.표); } catch (e) {} } }); // 기억해 둔 표→방도 지워 곧바로 합친 방으로
  var ks = eumRoomPhones_(keep); xs.forEach(function (d) { if (ks.indexOf(d) === -1) ks.push(d); });
  keep.휴대폰 = ks.map(eumPhoneFmt_).join(',');
  if (Array.isArray(mk.off)) { mk.off = mk.off.filter(function (d) { return xs.indexOf(String(d)) === -1; }); if (!mk.off.length) delete mk.off; }
  var aka = Array.isArray(mk.aka) ? mk.aka.slice() : [];
  [x.room.이름, mx.typed].forEach(function (n) { n = String(n || '').trim(); var k = eumNameKey_(n); if (k && !eumRoomNamed_(keep, k, mk) && aka.map(eumNameKey_).indexOf(k) === -1) aka.push(n); });
  if (aka.length) mk.aka = aka.slice(-10);
  if (cur) mk.cur = cur;
  // [2026-12-23 차례 3] 창구 의뢰·방문 제안·주의·차단·입금 줄도 함께 옮긴다
  if (mx.ask && (!mk.ask || mk.ask.state === '끝' || Number(mx.ask.at) > Number(mk.ask.at))) mk.ask = mx.ask;
  if (mx.visit && !(mk.visit && mk.visit.state === '고르는 중')) mk.visit = mx.visit;
  if (mx.guard && !mk.guard) mk.guard = mx.guard; if (mx.block) mk.block = 1;
  try { var P = eumRows_(EUM_P_, EUM_PH_); P.rows.forEach(function (p) { if (p.pid === pid) { p.pid = keep.pid; eumPut_(P.sh, EUM_PH_, p); } }); if (mx.ask && mx.ask.row) eumBookSet_(pid, mx.ask, { 20: keep.pid }); } catch (e) { try { console.error('방 합치기 창구 줄: ' + (e && e.message || e)); } catch (e2) {} }
  if (Number(x.room.마지막때 || 0) > Number(keep.마지막때 || 0) && mx.last) mk.last = mx.last;
  keep.메모 = JSON.stringify(mk);
  keep.마지막때 = Math.max(Number(keep.마지막때 || 0), Number(x.room.마지막때 || 0)); keep.세무사안읽음 = Number(keep.세무사안읽음 || 0) + Number(x.room.세무사안읽음 || 0);
  eumPut_(R.sh, EUM_RH_, keep); x.sh.deleteRow(x.room._r);
}
// [2026-11-30 옛 번호 구멍 막기] 새 문의 방을 같은 번호의 다른 방과 합치기 — 같은 분이 이름을 달리 적고 들어와 방이 갈렸을 때(세무사님이 같은 분임을 아실 때만 누르신다)
function eumAdmMerge_(b) {
  var pid = String(b.pid || ''), into = String(b.into || '');
  if (!pid || !into || pid === into) return { success: false, error: '합칠 방을 다시 골라 주세요.' };
  return withLockStrict_(20000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    if (x.room.고객ID) throw new Error('고객으로 올린 방은 여기서 합치지 않습니다.');
    var R = eumRows_(EUM_R_, EUM_RH_), keep = null; R.rows.forEach(function (r) { if (r.pid === into) keep = r; });
    if (!keep) throw new Error('합칠 대화방을 찾지 못했습니다.');
    var ks = eumRoomPhones_(keep); if (!eumRoomPhones_(x.room).some(function (d) { return ks.indexOf(d) !== -1; })) throw new Error('같은 번호를 쓰는 방이 아닙니다.');
    eumMergeInto_(x, keep, R);
    return { success: true, pid: keep.pid, merged: true };
  });
}
// [2026-11-30 옛 번호 구멍 막기] 번호 떼기 — 고객이 이제 쓰지 않는 번호(해지·번호 바꿈)를 방에서 뗀다. 그 번호로는 이 방에 못 들어오고 알림 문자도 가지 않는다.
//   고객관리의 전화번호 칸은 건드리지 않는다(세무사님이 적으신 값) — 거기 남아 있어도 떼어 둔 번호(메모 off)는 이 방에 다시 붙지 않는다.
//   고객 기기에 기억해 둔 확인은 그대로 둔다(그 기기는 고객 본인 것 — 따로 끊으려면 「확인 끊기」).
function eumAdmDropPhone_(b) {
  var pid = String(b.pid || ''), d = eumDigits_(b.phone);
  return withLockStrict_(10000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var ps = eumRoomPhones_(x.room); if (!d || ps.indexOf(d) === -1) throw new Error('이 대화방에 없는 번호입니다.');
    var m = eumRoomMemo_(x.room);
    if (!m.fk) m.fk = ps[0].slice(-4); // 받은 파일 폴더 이름(이름_끝 4자리)은 그대로
    ps = ps.filter(function (p) { return p !== d; });
    m.off = (Array.isArray(m.off) ? m.off : []).filter(function (p) { return String(p) !== d; }).concat([d]).slice(-20);
    if (String(m.cur || '') === d) delete m.cur;
    x.room.휴대폰 = ps.map(eumPhoneFmt_).join(','); x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room);
    return { success: true, left: ps.length };
  });
}
// 번호 더하기 — 고객이 알려 온 새 번호를 세무사님이 붙이신다. 더한 번호가 「지금 쓰는 번호」(알림 문자 받는 번호)가 된다.
function eumAdmAddPhone_(b) {
  var pid = String(b.pid || ''), d = eumDigits_(b.phone);
  if (!eumPhoneOk_(d)) return { success: false, error: '휴대폰 번호를 다시 확인해 주세요.' };
  return withLockStrict_(10000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var ps = eumRoomPhones_(x.room), m = eumRoomMemo_(x.room);
    if (!m.fk && ps.length) m.fk = ps[0].slice(-4);
    if (ps.indexOf(d) === -1) ps.push(d);
    if (Array.isArray(m.off)) { m.off = m.off.filter(function (p) { return String(p) !== d; }); if (!m.off.length) delete m.off; }
    m.cur = d;
    x.room.휴대폰 = ps.map(eumPhoneFmt_).join(','); x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room);
    return { success: true, count: ps.length };
  });
}
// 확인 끊기 — 그 방의 기기표를 모두 지운다(다음에 들어올 때 휴대폰 확인을 다시 함)
function eumAdmCut_(b) {
  var pid = String(b.pid || ''), n = 0;
  withLockStrict_(10000, function () { var D = eumRows_(EUM_D_, EUM_DH_); D.rows.slice().reverse().forEach(function (d) { if (d.pid === pid) { D.sh.deleteRow(d._r); n++; try { CacheService.getScriptCache().remove('eum_tk_' + d.표); } catch (e) {} } }); });
  return { success: true, cut: n };
}
// [2026-12-16] 방 지우기 — 세무사님 「합치지 않고 없애는 방법은?」 → 「방지우기단추 만들고 커푸배」.
//   잘못 열리거나 겹친 방을 목록에서 없앤다. 바로 지우지 않고 「이음챗_지운방」·「이음챗_지운글」 탭으로 옮겨 둔다(시트에서 되살릴 수 있게).
//   그 방 기기표(기억해 둔 확인)는 지운다 — 그 휴대폰으로 다시 들어오면 휴대폰 확인부터 새로 하고 새 방이 생긴다.
//   받은 파일(드라이브)·사건·고객관리는 건드리지 않는다.
var EUM_DROPR_ = '이음챗_지운방', EUM_DROPM_ = '이음챗_지운글';
function eumAdmDrop_(b) {
  var pid = String(b.pid || '');
  if (!pid) return { success: false, error: '지울 방을 다시 골라 주세요.' };
  return withLockStrict_(20000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다(이미 지워졌을 수 있습니다).');
    var now = eumNow_(), nm = 0, nd = 0;
    var RH = ['지운때'].concat(EUM_RH_), MH = ['지운때'].concat(EUM_MH_);
    var rs = eumSheet_(EUM_DROPR_, RH); rs.appendRow([Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm')].concat(eumRowArr_(EUM_RH_, x.room)));
    var M = eumRows_(EUM_M_, EUM_MH_), mine = M.rows.filter(function (m) { return m.pid === pid; });
    if (mine.length) {
      var ms = eumSheet_(EUM_DROPM_, MH), when = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
      ms.getRange(ms.getLastRow() + 1, 1, mine.length, MH.length).setValues(mine.map(function (m) { return [when].concat(eumRowArr_(EUM_MH_, m)); }));
      mine.slice().sort(function (a, c) { return c._r - a._r; }).forEach(function (m) { M.sh.deleteRow(m._r); nm++; });
    }
    var D = eumRows_(EUM_D_, EUM_DH_);
    D.rows.slice().reverse().forEach(function (d) { if (d.pid === pid) { D.sh.deleteRow(d._r); nd++; try { CacheService.getScriptCache().remove('eum_tk_' + d.표); } catch (e) {} } });
    var x2 = eumRoom_(pid); if (x2) x2.sh.deleteRow(x2.room._r); // 글·기기 줄을 지우는 동안 방 줄 번호는 그대로(다른 탭)지만 한 번 더 읽어 지운다
    return { success: true, dropped: 1, msgs: nm, devices: nd, name: String(x.room.이름 || '') };
  });
}
// [2026-12-17] 잘못 보낸 글 회수·대화 정리 — 세무사님 「어라 이음챗에서 실수로 보낸 메시지를 회수하는 기능이 없다」 / 「회수든 삭제든 정리하고 싶다」
//   / 「읽은 글도 흔적없이 없애는 것이 깔끔하지 않나?」 → 「권커푸배」. 계획서 총괄관리자/_기록/이음챗_글회수_정리_계획서_20261217.html
//  · 세무사님 글(t)·저절로 나간 글(s) = 회수: 「이음챗_지운글」 탭으로 옮긴다(지운때 칸 「회수 yyyy-MM-dd HH:mm」 — 시트에서 되살릴 수 있게).
//    고객 화면에서는 읽었든 안 읽었든 흔적 없이 사라진다 — 읽기 답의 gone 목록(방 메모에 7일)으로 이미 그려진 말풍선도 걷는다(㉠).
//  · 고객 글(c) = 숨김: 표시 칸 끝에 「|hid」 — 세무사님 화면·넥스·처리일지에서만 빠지고 고객 화면엔 그대로(㉢). unhide로 되살림.
//  · 서명 요청 글: 아직 「요청」이면 서명 요청도 거두고 회수, 이미 서명했으면 회수하지 않는다(㉤).
//  · 아직 안 나간 알림 문자는 남은 글로 고치거나(남은 글 없으면) 취소한다. 이미 나간 문자는 되돌리지 못한다.
//  · 이미 처리일지에 들어간 글(|lg)이면 그 사건 처리일지에 「회수」 한 줄을 더한다(㉣).
//  · 파이어베이스 사본은 세무사님 화면이 출입증 서버(kind 'drop')에 지우라고 부른다 — 못 지워도 고객 화면은 gone 목록으로 걸러 낸다.
//  · 시간 제한 없음(㉡). 넥스는 eum_admin op=recall [실행] 카드로만(㉥ — NexScreen.js 표에서 eum_admin은 카드).
var EUM_GONE_KEEP_MS_ = 7 * 86400000;
function eumHid_(m) { return String(m && m.표시 || '').indexOf('|hid') !== -1; }
function eumGoneOf_(memo) { var now = eumNow_(); return (Array.isArray(memo && memo.gone) ? memo.gone : []).filter(function (g) { return g && g.id && now - Number(g.t || 0) < EUM_GONE_KEEP_MS_; }); }
function eumRecallIds_(b) { return (Array.isArray(b.ids) ? b.ids : [b.id]).map(function (x) { return String(x == null ? '' : x); }).filter(function (x) { return x && x.length <= 40; }).slice(0, 100); }
function eumAdmRecall_(b) {
  var pid = String(b.pid || ''), ids = eumRecallIds_(b);
  if (!pid || !ids.length) return { success: false, error: '회수할 글을 다시 골라 주세요.' };
  var cfg = eumCfg_(), signs = {}; try { signs = eumSignStates_(pid) || {}; } catch (e) {}
  var out = withLockStrict_(15000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var M = eumRows_(EUM_M_, EUM_MH_), mine = M.rows.filter(function (m) { return m.pid === pid && ids.indexOf(String(m.mid)) !== -1; });
    var gone = [], hid = [], skip = [], logged = [], sids = [], now = eumNow_();
    mine.forEach(function (m) {
      if (m.누가 === 'c') {
        if (/^fast/.test(String(m.표시 || ''))) { skip.push({ id: m.mid, why: '방금 들어온 글이라 몇 초 뒤에 다시 숨겨 주세요' }); return; }
        if (!eumHid_(m)) { m.표시 = String(m.표시 || '') + '|hid'; eumPut_(M.sh, EUM_MH_, m); }
        hid.push(m.mid); return;
      }
      var sg = /^sign:(\S+)/.exec(String(m.표시 || ''));
      if (sg) {
        var st = (signs[sg[1]] || {}).state || '';
        if (st && st !== EUM_SIGN_STATES_.req && st !== EUM_SIGN_STATES_.cancel) { skip.push({ id: m.mid, why: '고객이 이미 서명한 요청이라 회수하지 않았습니다' }); return; }
        if (st === EUM_SIGN_STATES_.req) sids.push(sg[1]);
      }
      if (String(m.표시 || '').indexOf('|lg') !== -1) logged.push(m);
      gone.push(m);
    });
    if (gone.length) {
      var MH = ['지운때'].concat(EUM_MH_), ms = eumSheet_(EUM_DROPM_, MH), when = '회수 ' + Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
      ms.getRange(ms.getLastRow() + 1, 1, gone.length, MH.length).setValues(gone.map(function (m) { return [when].concat(eumRowArr_(EUM_MH_, m)); }));
      gone.slice().sort(function (a, c) { return c._r - a._r; }).forEach(function (m) { M.sh.deleteRow(m._r); });
    }
    var mm = eumRoomMemo_(x.room), gids = gone.map(function (m) { return String(m.mid); });
    var rest = M.rows.filter(function (m) { return m.pid === pid && gids.indexOf(String(m.mid)) === -1; }).sort(function (a, c) { return Number(a.때) - Number(c.때); });
    var sms = '';
    if (gone.length) {
      mm.gone = eumGoneOf_(mm).filter(function (g) { return gids.indexOf(String(g.id)) === -1; }).concat(gids.map(function (id) { return { id: id, t: now }; })).slice(-200);
      var vis = rest.filter(function (m) { return !eumHid_(m); }), lm = vis[vis.length - 1];
      mm.last = lm ? { w: lm.누가, t: (String(lm.글 || '') || ('📎 ' + ((eumJson_(lm.파일, [])[0] || {}).name || '파일'))).slice(0, 60) } : null;
      if (!mm.last) delete mm.last;
      var nt = gone.filter(function (m) { return m.누가 === 't'; }).length;
      x.room.고객안읽음 = Math.max(0, Number(x.room.고객안읽음 || 0) - nt);
      if (mm.smsDue && !mm.inv) { // 아직 안 나간 알림 문자 — 기다리는 동안의 세무사님 글이 남았으면 그 글로, 다 거뒀으면 취소
        var from = Number(mm.smsDue) - cfg.smsWait * 60000 - 1000, left = rest.filter(function (m) { return m.누가 === 't' && Number(m.때) >= from; });
        if (!left.length) { delete mm.smsDue; delete mm.smsText; delete mm.smsAt; sms = 'cancel'; }
        else { var lt = left[left.length - 1], lf = eumJson_(lt.파일, []); mm.smsText = String(lt.글 || '') || ('파일을 보냈습니다: ' + ((lf[0] || {}).name || '')); mm.smsAt = Number(lt.때); sms = 'fix'; }
      }
      x.room.메모 = JSON.stringify(mm); eumPut_(x.sh, EUM_RH_, x.room);
    }
    return { gone: gids, hid: hid, skip: skip, logged: logged.map(function (m) { return { cid: String(m.사건ID || ''), at: Number(m.때), t: String(m.글 || '') || ('📎 ' + ((eumJson_(m.파일, [])[0] || {}).name || '파일')) }; }), sids: sids, sms: sms, fb: eumFbOk_(x.room) ? 1 : 0 };
  });
  out.sids.forEach(function (sid) { try { eumAdmSignCancel_({ sid: sid }); } catch (e) {} });
  if (out.gone.length) { try { eumDocsUnshow_(pid, out.gone); } catch (e) { try { console.error('받을 서류 거두기: ' + (e && e.message || e)); } catch (e2) {} } } // [2026-12-23 차례 4]
  var lg = 0;
  if (out.logged.length) {
    try {
      var all = eumCases_(), byC = {};
      out.logged.forEach(function (g) { if (g.cid) (byC[g.cid] = byC[g.cid] || []).push(g); });
      Object.keys(byC).forEach(function (cid) {
        var c = null; all.forEach(function (y) { if (String(y.id) === cid) c = y; }); if (!c) return;
        var add = byC[cid].map(function (g, i) { return { id: 'log_eumrc_' + eumNow_() + '_' + i, date: Utilities.formatDate(new Date(eumNow_()), 'Asia/Seoul', 'yyyy-MM-dd'), text: '[이음챗 회수] ' + eumHm_(g.at) + '에 보낸 글을 회수했습니다(고객 화면에서 지움): ' + g.t.replace(/\s+/g, ' ').slice(0, 60), dueDate: '' }; });
        var up = work_updateCase({ id: c.id, 작업일지: (Array.isArray(c.작업일지) ? c.작업일지 : []).concat(add) });
        if (!up || up.success !== false) lg += add.length;
      });
    } catch (e) { try { console.error('이음챗 회수 처리일지: ' + (e && e.message || e)); } catch (e2) {} }
  }
  eumVerBump_(pid);
  return { success: true, gone: out.gone, hid: out.hid, skip: out.skip, sms: out.sms, logLines: lg, signCancelled: out.sids.length, fb: out.fb };
}
function eumAdmUnhide_(b) {
  var pid = String(b.pid || ''), ids = eumRecallIds_(b); if (!pid || !ids.length) return { success: false, error: '다시 보일 글을 골라 주세요.' };
  var n = withLockStrict_(10000, function () {
    var M = eumRows_(EUM_M_, EUM_MH_), k = 0;
    M.rows.forEach(function (m) { if (m.pid === pid && ids.indexOf(String(m.mid)) !== -1 && eumHid_(m)) { m.표시 = String(m.표시 || '').replace(/\|hid/g, ''); eumPut_(M.sh, EUM_MH_, m); k++; } });
    return k;
  });
  eumVerBump_(pid);
  return { success: true, shown: n };
}
// 자주 쓰는 답 — 세무사님이 써 두신 글(골라서 고쳐 보내심). 기계가 저절로 보내지 않는다.
// [2026-12-01] 세무사님 「대답 초안은 업무별로 만들어 주라」 — 글마다 업무 갈래(g: 공통·양도·증여·상속·세무조사·불복·경정·가족법인). 처음 한 번 기본 초안(의뢰서 구비서류)을 넣어 둔다(EumWork.js)
function eumAdmQuick_(b) {
  var p = PropertiesService.getScriptProperties();
  if (Array.isArray(b.list)) {
    eumQuickRead_(); // 기본 초안을 넣었다는 표시가 먼저 서게(지우신 기본 초안이 다시 살아나지 않게)
    var list = b.list.slice(0, 80).map(eumQuickNorm_).filter(function (x) { return x.t && x.x; });
    p.setProperty(EUM_QUICK_PROP_, JSON.stringify(list)); return { success: true, list: list, groups: EUM_GROUPS_ };
  }
  return { success: true, list: eumQuickRead_(), groups: EUM_GROUPS_ };
}

// ── 텔레그램 봇 — 그 글에 「답장」으로 쓰면 고객에게 / 「어느 사건?」 단추 ─────────
function eumTgReply_(replyToMid, text) {
  var M = eumRows_(EUM_M_, EUM_MH_), pid = '', caseId = '';
  M.rows.forEach(function (m) { if (!pid && String(m.봇글 || '') === String(replyToMid)) { pid = m.pid; caseId = String(m.사건ID || ''); } });
  if (!pid) return null; // 이음챗 알림이 아닌 글에 단 답장 — 부른 쪽이 평소대로 처리
  var r = eumAdmReply_({ pid: pid, text: text, caseId: caseId, via: 'tg' });
  return r && r.success ? { ok: true, name: r.name } : { ok: false, error: (r && r.error) || '보내지 못했습니다' };
}
function eumTgPick_(mid, caseId) { var r = eumAdmTag_({ id: mid, caseId: caseId }); return r && r.success ? { ok: true, text: (r.caseName || '그 사건') + '에 넣었습니다' + (r.moved ? '(파일 ' + r.moved + '개 옮김)' : '') } : { ok: false, text: (r && r.error) || '넣지 못했습니다' }; }

// ── 1분 틱 — 파일 묶음 알림 · 받은 파일 확인 글 · 고객 알림 문자 ─────────────
function eumCountFiles_(files) { var img = 0, pdf = 0, etc = 0; files.forEach(function (f) { var k = eumFileKind_(f); if (k === 'img') img++; else if (k === 'pdf') pdf++; else etc++; }); var a = []; if (img) a.push('사진 ' + img + '장'); if (pdf) a.push('PDF ' + pdf + '건'); if (etc) a.push('파일 ' + etc + '건'); return a.join('·'); }
// 받은 파일의 서류 이름 — 저절로 정리가 붙인 이름·묶은 PDF 이름을 쓰고, 뜻 없는 이름은 「사진 n장」으로만(틀린 서류 이름을 대지 않는다)
function eumDocNames_(files, caseId) {
  var b = eumDocBases_(files, caseId), named = b.named, order = b.order, loose = b.loose;
  var parts = order.map(function (b) { return named[b] > 1 ? b + ' ' + named[b] + '건' : b; });
  if (loose.length) parts.push((parts.length ? '그 밖의 ' : '') + eumCountFiles_(loose));
  return parts.join(', ');
}
// 읽어 낸 서류 종류 이름들(order)과 종류를 모르는 파일(loose) — 확인 글(eumDocNames_)·요청자료 받음 표시(eumEvMark_)가 같이 쓴다
function eumDocBases_(files, caseId) {
  var tidy = {}, ren = {}; // 원본 사진 번호 → 묶인 PDF 이름 / 저절로 정리가 내용을 읽어 고친 이름(파일 번호 → 새 이름)
  try { if (caseId) { var sv = caseProcLoad_(caseId) || {}; (sv.autoTidy || []).forEach(function (rec) { if (!rec) return; if (rec.kind === 'photo' && rec.name) (rec.src || []).forEach(function (s) { tidy[String(s.id)] = String(rec.name); }); else if (rec.kind === 'rename' && rec.id && rec.name) ren[String(rec.id)] = String(rec.name); }); } } catch (e) {}
  var named = {}, order = [], loose = [];
  files.forEach(function (f) {
    var nm = tidy[String(f.fid)] || '';
    if (!nm) { try { nm = DriveApp.getFileById(String(f.fid)).getName(); } catch (e) { nm = String(f.nm || f.name || ''); } }
    // [2026-11-30] 내용을 읽어 붙인 이름(「서류종류_대상_사람_날짜」 — 묶은 PDF·저절로 정리·사건 밖 받은 자리)은 확인 글에 서류 종류만 적는다. 날짜 숫자가 잘려 「…_20261」처럼 나가던 것도 함께 바로잡음
    var ours = !!tidy[String(f.fid)] || (f.nm && nm === String(f.nm)) || ren[String(f.fid)] === nm;
    var stem = String(nm).replace(/\.[A-Za-z0-9]{2,5}$/, '');
    var base = ours ? stem.split('_')[0].trim() : stem.replace(/\(\d+쪽\)$/, '').replace(/[_\-\s]*\d{8}$/, '').replace(/[_\-\s]*\(?\d{1,3}\)?$/, '').replace(/_보정$/, '').trim();
    var serial = false;
    if (ours) serial = /^(사진|스캔|이미지|문서)$/.test(base); // 종류를 몰라 「사진_촬영일」로 묶인 것
    else { try { serial = caseProcScanSerial_(nm) || (typeof tcBlandName_ === 'function' && tcBlandName_(nm)); } catch (e) { serial = /^(kakaotalk|img|dsc|pxl|photo|image|screenshot|scan)/i.test(nm); } }
    if (!serial && /^(사진|스캔|캡처|캡쳐|이미지|문서|파일|첨부)$/.test(base)) serial = true; // 「스캔_1」처럼 기본 낱말뿐인 이름은 서류 이름으로 적지 않는다
    if (!base || serial || !/[가-힣]{2,}/.test(base)) { loose.push(f); return; }
    if (tidy[String(f.fid)]) { if (!named[base]) { named[base] = 1; order.push(base); } return; } // 여러 장이 한 PDF로 묶였으면 한 번만
    if (!named[base]) { named[base] = 0; order.push(base); } named[base]++;
  });
  return { order: order, named: named, loose: loose };
}
function eumTick_() {
  try { eumFastFinish_(''); } catch (e) { try { console.error('이음챗 빠른 길 마무리(틱): ' + (e && e.message || e)); } catch (e2) {} } // [2026-12-01] 고객 화면이 eum_after를 못 부르고 닫힌 때
  try { eumFastFinishT_(''); } catch (e) { try { console.error('이음챗 빠른 길 마무리(세무사님 글·틱): ' + (e && e.message || e)); } catch (e2) {} } // [2026-12-01 최고 속도] 세무사님 화면이 replyAfter를 못 부른 때
  try { eumCaseTick_(); } catch (e) { try { console.error('이음챗 사건 잇기·처리일지(틱): ' + (e && e.message || e)); } catch (e2) {} } // [2026-12-02] 5분마다 — 잇기 전에 받은 글·파일을 이은 사건으로, 대화는 처리일지로
  var R = eumRows_(EUM_R_, EUM_RH_); if (!R.rows.length) return { n: 0 };
  try { eumVisitSweep_(R.rows); eumFolderNameTick_(); } catch (e) { try { console.error('창구 틱: ' + (e && e.message || e)); } catch (e2) {} } // [2026-12-23 차례 3] 48시간 지난 방문 제안 풀기·폴더 이름 어긋남 알림(EumDesk.js)
  var cfg = eumCfg_(), now = eumNow_(), due = [];
  R.rows.forEach(function (r) {
    var m = eumRoomMemo_(r);
    var tell = (m.tell || []).length && now - Number(m.tellLast || 0) > cfg.tellWait * 1000;
    var ack = (m.ack || []).length && (now - Number(m.ackLast || 0) > cfg.ackMin * 60000 || now - Number(m.ackFirst || 0) > cfg.ackMax * 60000);
    var sms = m.smsDue && now >= Number(m.smsDue);
    var wait = eumWaitDue_(m, now); // [2026-12-01 다3] 낮에 온 고객 글에 3시간 답이 없음
    if (tell || ack || sms || wait) due.push({ pid: r.pid, tell: tell, ack: ack, sms: sms, wait: wait });
  });
  if (!due.length) return { n: 0 };
  var all = eumCases_(), did = 0;
  due.forEach(function (d) { try { if (d.tell) did += eumTickTell_(d.pid, all) ? 1 : 0; if (d.ack) did += eumTickAck_(d.pid) ? 1 : 0; if (d.sms) did += eumTickSms_(d.pid) ? 1 : 0; if (d.wait) did += eumTickWait_(d.pid) ? 1 : 0; } catch (e) { try { console.error('이음챗 틱 ' + d.pid + ': ' + (e && e.message || e)); } catch (e2) {} } });
  return { n: did };
}
// 파일 묶음 알림 — 「📎 홍길동 (사건) — 사진 3장 → 제출자료에 넣음」 / 사건이 여럿이면 「어느 사건입니까?」 단추
function eumTickTell_(pid, all) {
  var x = eumRoom_(pid); if (!x) return false;
  var m = eumRoomMemo_(x.room), mids = (m.tell || []).slice(); if (!mids.length) return false;
  var M = eumRows_(EUM_M_, EUM_MH_), msgs = M.rows.filter(function (g) { return mids.indexOf(g.mid) !== -1; }), files = [];
  msgs.forEach(function (g) { eumJson_(g.파일, []).forEach(function (f) { files.push(f); }); });
  var cs = eumCasesOf_(x.room.고객ID, all), own = cs.own, hold = files.some(function (f) { return f.hold; });
  var line = '📎 ' + eumCountFiles_(files);
  var buttons = [];
  if (hold && own.length > 1) { line += '\n어느 사건입니까?'; own.slice(0, 6).forEach(function (c) { msgs.slice(0, 1).forEach(function (g) { buttons.push([{ text: eumCaseLabel_(c).slice(0, 30), data: 'ec|' + g.mid + '|' + c.id }]); }); }); }
  else if (own.length === 1) line += ' → 제출자료에 넣음';
  else if (files.some(function (f) { return f.bk; })) line += ' → 기장 거래처 폴더(' + files.filter(function (f) { return f.bk; })[0].bk + ')'; // [2026-12-03] BookkeepCal.js
  else line += ' → 「1 상담사건/이음챗」에 받아 둠';
  var wf = files.filter(function (f) { return f && f.warn; }); if (wf.length) line += '\n⚠ 주의 — ' + wf.map(function (f) { return f.name + '(' + f.warn + ')'; }).join(', ') + '. 넥스 화면에서만 열어 주세요.';
  buttons.push([eumOpenBtn_(x.room, own)]);
  var tmid = '';
  // [2026-12-17] 이음챗 봇으로 · 같은 방 2분 안 글과 한 통(「어느 사건?」 단추가 붙는 묶음은 새 글로)
  if (typeof tg_ready_ === 'function' && tg_ready_()) { var askCase = buttons.length > 1; var r = eumTgSend_(x.room, own, '📎 ' + x.room.이름 + ' (' + eumRoomTag_(x.room, own) + ')', line.replace(/^📎 /, ''), askCase ? { merge: false, buttons: buttons } : { tail: line }); if (r && r.ok) tmid = String(r.key || ''); }
  if (!tmid) { try { notifyOwner_('urgent', '이음챗 — ' + x.room.이름 + ' 님 서류 도착(' + eumCountFiles_(files) + ')', own.length === 1 ? String(own[0].id) : ''); } catch (e) {} }
  if (own.length === 1) { try { workAppendLog_({ caseId: String(own[0].id), text: '[이음챗] 고객 서류 받음 — ' + eumCountFiles_(files) + ' (' + x.room.이름 + ')' }); } catch (e) {} }
  // 단추가 여러 글에 걸리면 한 번에 옮기도록 묶음의 다른 글도 같은 봇 글 번호로 적어 둔다
  withLockStrict_(8000, function () {
    var M2 = eumRows_(EUM_M_, EUM_MH_); M2.rows.forEach(function (g) { if (mids.indexOf(g.mid) !== -1) { if (tmid) g.봇글 = tmid; if (hold && msgs.length > 1 && g.mid !== msgs[0].mid) g.표시 = String(g.표시 || '') + '|with:' + msgs[0].mid; eumPut_(M2.sh, EUM_MH_, g); } });
    var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room); mm.tell = (mm.tell || []).filter(function (i) { return mids.indexOf(i) === -1; }); if (!mm.tell.length) mm.tellLast = 0; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room);
  });
  return true;
}
// 받은 파일 확인 글 — 세무사님 「충분히 기다렸다가 모두 한꺼번에 합쳐서」. 대화 가운데 작은 접수 글로 뜬다(문자 알림은 안 보냄).
function eumTickAck_(pid) {
  var x = eumRoom_(pid); if (!x) return false;
  var m = eumRoomMemo_(x.room), mids = (m.ack || []).slice(); if (!mids.length) return false;
  var M = eumRows_(EUM_M_, EUM_MH_), files = [], caseId = '';
  M.rows.forEach(function (g) { if (mids.indexOf(g.mid) !== -1) { eumJson_(g.파일, []).forEach(function (f) { files.push(f); }); if (g.사건ID) caseId = String(g.사건ID); } });
  if (!files.length) { withLockStrict_(5000, function () { var y = eumRoom_(pid); if (y) { var mm = eumRoomMemo_(y.room); mm.ack = []; mm.ackFirst = 0; mm.ackLast = 0; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); } }); return false; }
  var names = eumDocNames_(files, caseId) || eumCountFiles_(files);
  // [2026-12-01 다2] 읽어 낸 서류 종류가 그 사건 요청자료 하나와 맞으면 넥스 화면 요청자료에 「받음(이음챗 날짜)」 — 확인 글이 나가든 말든(세무사님이 먼저 답하셨어도) 표시는 한다
  try { var byCase = {}; M.rows.forEach(function (g) { if (mids.indexOf(g.mid) !== -1 && g.사건ID) { byCase[g.사건ID] = byCase[g.사건ID] || []; eumJson_(g.파일, []).forEach(function (f) { if (!f.hold) byCase[g.사건ID].push(f); }); } });
    Object.keys(byCase).forEach(function (cid) { if (byCase[cid].length) eumEvMark_(cid, eumDocBases_(byCase[cid], cid).order, eumNow_()); }); } catch (e) { try { console.error('이음챗 받음 표시: ' + (e && e.message || e)); } catch (e2) {} }
  var text = '보내 주신 ' + names + ' 잘 받았습니다';
  withLockStrict_(8000, function () {
    var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room);
    var left = (mm.ack || []).filter(function (i) { return mids.indexOf(i) === -1; });
    if ((mm.ack || []).length && !left.length) { // 그사이 세무사님이 답하셨으면(ack가 비워짐) 나가지 않는다
      eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, { mid: eumId_('m'), pid: pid, 때: eumNow_(), 누가: 's', 글: text, 파일: '[]', 사건ID: caseId, 봇글: '', 표시: 'ack' });
    }
    mm.ack = left; if (!left.length) { mm.ackFirst = 0; mm.ackLast = 0; }
    y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room);
  });
  return true;
}
// ── 사건 폴더 밖에 받은 파일 — 내용을 읽어 이름 고치기 ─────────────
// [2026-11-30] 세무사님 「내용을 읽어보고 파일명을 고쳐서 관리하면서 응답을 해야 하는 거 아닌가?」 → 「맞다 고치고 커푸배하라」
//  사건 「제출자료」로 들어간 파일은 저절로 정리(AutoTidy.js)가 읽고 이름을 고친다. 사건에 이어지지 않은 분(처음 오신 분·사건 없는 분·사건이 여럿이라 받아 둔 것)의 파일은
//  「1 상담사건/이음챗」·「이음챗 받은 자리」에 있어 그 정리가 닿지 않았다 — 여기서 같은 규칙(tcBlandName_·tcRenameSuggest_)으로 읽어 고친다.
//  뜻 없는 이름의 사진·PDF만, 서류 종류를 알 때만(모르면 그대로). 옛 이름은 파일 설명 칸과 글 기록(f.name)에 남고, 새 이름은 f.nm. 사진 묶기·PDF 나누기는 하지 않는다. GAS만(0원).
//  1분 틱이 넥스 일감 뒤에 부른다(쓴 시간만큼 그 틱의 나머지 일이 줄어듦). 방마다 메모 rn = 아직 볼 글 번호.
function eumLooseTick_(ms) {
  var R = eumRows_(EUM_R_, EUM_RH_); if (!R.rows.length) return { n: 0 };
  var pids = R.rows.filter(function (r) { return (eumRoomMemo_(r).rn || []).length; }).map(function (r) { return r.pid; });
  if (!pids.length) return { n: 0 };
  var until = Date.now() + (Number(ms) || 30000), n = 0;
  for (var i = 0; i < pids.length; i++) {
    if (Date.now() > until) break;
    try { n += eumLooseRename_(pids[i], until); } catch (e) { try { console.error('이음챗 이름 고치기 ' + pids[i] + ': ' + (e && e.message || e)); } catch (e2) {} }
  }
  return { n: n };
}
function eumLooseOpen_(g) { return !g.사건ID && eumJson_(g.파일, []).some(function (f) { return !f.nm && Number(f.rd || 0) < 2 && eumFileKind_(f) !== 'file'; }); }
function eumLooseRename_(pid, until) {
  var x = eumRoom_(pid); if (!x) return 0;
  var mids = (eumRoomMemo_(x.room).rn || []).slice(); if (!mids.length) return 0;
  var M = eumRows_(EUM_M_, EUM_MH_), todo = [];
  M.rows.forEach(function (g) {
    if (mids.indexOf(g.mid) === -1 || g.사건ID) return; // 그사이 사건으로 옮겨졌으면 저절로 정리 몫
    eumJson_(g.파일, []).forEach(function (f) { if (!f.nm && Number(f.rd || 0) < 2 && eumFileKind_(f) !== 'file') todo.push(String(f.fid)); });
  });
  var res = {}, n = 0;
  for (var i = 0; i < todo.length; i++) {
    if (Date.now() > until) break; // 남은 것은 다음 틱에
    var r = null; try { r = eumLooseRenameOne_(todo[i], x.room); } catch (e) { r = { nm: '', done: false }; }
    res[todo[i]] = r; if (r.nm) n++;
  }
  withLockStrict_(8000, function () {
    var M2 = eumRows_(EUM_M_, EUM_MH_), open = {};
    M2.rows.forEach(function (g) {
      if (mids.indexOf(g.mid) === -1) return;
      var arr = eumJson_(g.파일, []), ch = false;
      arr.forEach(function (f) { var r = res[String(f.fid)]; if (!r) return; f.rd = r.done ? 2 : Number(f.rd || 0) + 1; if (r.nm) f.nm = r.nm; ch = true; });
      if (ch) { g.파일 = JSON.stringify(arr); eumPut_(M2.sh, EUM_MH_, g); }
      if (eumLooseOpen_(g)) open[g.mid] = 1;
    });
    var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room);
    mm.rn = (mm.rn || []).filter(function (i) { return open[i]; }); if (!mm.rn.length) delete mm.rn;
    y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room);
  });
  return n;
}
// 파일 하나 — {nm: 새 이름(안 바꿨으면 ''), done: 더 볼 것 없음}. 글이 아직 안 읽혔거나 종류를 모르면 한 번 더 본다(done false)
function eumLooseRenameOne_(fid, room) {
  var df = DriveApp.getFileById(fid), name = String(df.getName() || '');
  if (!tcBlandName_(name)) return { nm: '', done: true }; // 고객이 뜻 있는 이름을 붙여 보낸 것은 그대로
  var f = { id: fid, name: name, mimeType: String(df.getMimeType() || ''), modified: df.getLastUpdated().getTime(), dir: '' };
  var text = ''; try { text = String(tc_docText_(f) || ''); } catch (e) { text = ''; }
  var s = tcRenameSuggest_({ 사건명: String(room.이름 || '') }, f, text); // 사람은 서류의 성명이 이 방의 분일 때만 이름에 넣는다
  if (!s || !s.name || s.name === name) return { nm: '', done: false };
  var nn = String(s.name), ext = (/\.[A-Za-z0-9]{2,5}$/.exec(nn) || [''])[0], stem = ext ? nn.slice(0, -ext.length) : nn;
  try { var ps = df.getParents(); if (ps.hasNext()) { var folder = ps.next(), k = 1; while (k < 30 && folder.getFilesByName(nn).hasNext()) { k++; nn = stem + ' (' + k + ')' + ext; } } } catch (e) {}
  var m0 = df.getLastUpdated().getTime();
  try { var d0 = String(df.getDescription() || ''); if (!/원래 이름:/.test(d0)) df.setDescription(('원래 이름: ' + name + (d0 ? ' · ' + d0 : '')).slice(0, 900)); } catch (e) {}
  df.setName(nn);
  try { var m1 = DriveApp.getFileById(fid).getLastUpdated().getTime(); if (m1 !== m0) tcMemCarry_(fid, m0, m1); } catch (e) {} // 글자 기억을 새 수정시각으로 옮김(다시 읽지 않게)
  return { nm: nn, done: true };
}
// 고객 알림 문자 — 이미 보셨으면 안 보냄, 밤 9시~아침 8시에는 아침으로 미룸.
// [2026-12-01] 세무사님이 정하신 한 줄로(들어온 적 있는 분·없는 분 같은 글): 한 줄에 주소 하나
//   [2026-12-01 저녁] 세무사님 「줄인 안으로」: 주소만 맨 끝에. [2026-12-23 차례 7] 「[이음세무컨설팅] ○○○님께 글을 남겼습니다. netax.kr」 — 고객 창구 주소가 netax.kr 하나로(계획서 2-사). 이미 들어오는 길을 아는 분께 가는 글이라 뒤 말을 걷고, 누르면 바로 열리게 주소만 맨 끝에 둔다.
//   글 앞부분은 싣지 않는다(세무 내용이 잠금 화면·문자 기록에 남지 않게). 「netax.kr 에서」는 띄어 쓴다 — 붙이면 휴대폰이 「에서」까지 주소로 잡는다.
//   누구에게나 같은 사무소 주소이고 들어와도 본인 확인을 거친다(고객마다 다른 주소로 방이 저절로 열리는 것과는 다름).
function eumTickSms_(pid) {
  var x = eumRoom_(pid); if (!x) return false;
  var m = eumRoomMemo_(x.room), now = eumNow_();
  var clear = function (invSent) { withLockStrict_(5000, function () { var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room); delete mm.smsDue; delete mm.smsText; delete mm.smsAt; delete mm.inv; if (invSent) mm.invAt = eumNow_(); y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); }); };
  if (eumSeenOf_(pid, m) >= Number(m.smsAt || 0)) { clear(); return false; }
  var hour = Number(Utilities.formatDate(new Date(now), 'Asia/Seoul', 'H'));
  if (hour >= 21 || hour < 8) return false;
  var digits = eumRoomCur_(x.room, m); // [2026-11-30 옛 번호 구멍 막기] 맨 앞(옛) 번호가 아니라 지금 쓰는 번호로 — 옛 번호를 받은 남에게 글 앞머리가 가지 않게
  if (!digits) { clear(); return false; } // 번호를 모두 떼어 둔 방 — 보낼 곳이 없다
  var who = String(x.room.이름 || '').replace(/[^가-힣A-Za-z ]/g, '').trim().slice(0, 10);
  // [2026-12-01] 직권으로 연 방의 안내 문자(inv) — 아직 들어오지 않은 분께 들어오는 길을 알린다(그사이 쓰신 글이 있어도 이 한 통으로 — 들어오면 바로 보임)
  var inv = !!m.inv && !!m.pre;
  var text = inv ? '[이음세무컨설팅]에서 ' + (who ? who + '님과 ' : '') + '이야기 나눌 고객 창구를 열었습니다. netax.kr 에서 「고객 창구」를 누르시고 성함과 이 휴대폰 번호로 들어오실 수 있습니다.'
    : '[이음세무컨설팅] ' + (who ? who + '님께 ' : '') + '글을 남겼습니다. netax.kr';
  var r = booking_sendSMS(digits, text);
  var ok = !!(r && r.success !== false);
  // 못 보냈으면 걸어 두지 않는다(같은 문자를 틱마다 되풀이하지 않게) — 방 머리 「안내 문자」 단추로 다시
  clear(inv && ok);
  if (ok) { try { eumCount_('sms'); if (inv) eumCount_('invite'); } catch (e) {} return true; }
  return false;
}

// ── 쓰이는지 세기 ────────────────────────────────────────
function eumCount_(kind, n) {
  var p = PropertiesService.getScriptProperties(), key = 'EUM_N_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMM');
  var o = eumJson_(p.getProperty(key), {}); o[kind] = Number(o[kind] || 0) + (Number(n) > 0 ? Number(n) : 1); p.setProperty(key, JSON.stringify(o));
}
// [2026-12-24] 전자명함 쓰임 — 관리 서버(gs-light light_cardHit_)가 센 달별 횟수를 받아 온다
function eumCardStats_() {
  try {
    var r = UrlFetchApp.fetch(UW_LIGHT_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, payload: JSON.stringify({ __cardStats: 1 }) });
    var j = JSON.parse(r.getContentText() || '{}'); return j && j.ok && j.months ? { months: j.months } : { error: '관리 서버가 답하지 않음' };
  } catch (e) { return { error: '명함 쓰임을 받지 못함' }; }
}
function eumStats_() {
  var p = PropertiesService.getScriptProperties(), now = new Date(), months = [];
  for (var i = 0; i < 3; i++) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1), k = Utilities.formatDate(d, 'Asia/Seoul', 'yyyyMM'); var o = eumJson_(p.getProperty('EUM_N_' + k), {}); months.push({ month: k, 고객글: Number(o.in || 0), 고객파일: Number(o.file || 0), 세무사님글: Number(o.out || 0), 세무사님파일: Number(o.ofile || 0), 알림문자: Number(o.sms || 0), 확인문자: Number(o.otp || 0), 앱으로들어옴: (eumJson_(p.getProperty('EUM_APP_' + k), {}).p || []).length }); }
  var R = eumRows_(EUM_R_, EUM_RH_);
  var byT = R.rows.filter(function (r) { return !!eumRoomMemo_(r).byT; });
  return { success: true, rooms: R.rows.length, newRooms: R.rows.filter(function (r) { return !r.고객ID; }).length, openedByT: byT.length, preRooms: byT.filter(function (r) { return !!eumRoomMemo_(r).pre; }).length, months: months, card: eumCardStats_() };
}
