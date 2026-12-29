// [2026-12-08] 기장대행 × 이음챗 — 거래처 관계자·안내 셋·들어온 파일 저절로 처리 (모두 GAS · AI 0원)
//  세무사님 「기장거래처의 고객은 업체별 직책을 반영한 복수의 관계자가 등록되어야 한다. 각각 이음챗으로 들어올 수 있다」
//  「기장대행을 위한 준비사항을 이음챗으로 안내하는 기능도 있어야 하고, 기장중에 받을 서류를 안내하거나 세금납부를 안내라는 기능도 있어야 하고,
//   이음챗으로 들어온 파일을 자동처리하는 기능도 있어야 한다」 / 「기장대행은 … 최대한 gas로 자동화해야 하는 영역이다」 → 계획서 「권커푸배」(12-08)
//  ㉠ 안내는 봇으로 초안을 보여 드리고 [보내기] 한 번 — 거래처 칸 「안내 저절로 보내기」가 「예」면 묻지 않고 나감 ㉡ 관계자 「받을 안내」대로
//  ㉢ 자료 요청은 기한 15일 전, 7일 전까지 안 오면 한 번 더 ㉣ 밤(21~8시)엔 안 만듦 ㉤ 관계자 표는 「주주·임원」과 따로 ㉥ 저가 AI는 이번에 안 넣음
var BKE_CON_HEAD_ = ['거래처번호', '이름', '직책', '휴대폰', '받을 안내', '방', '메모'];
var BKE_CON_KEYS_ = ['bid', 'name', 'title', 'phone', 'guide', 'pid', 'memo'];
var BKE_LOG_HEAD_ = ['번호', '거래처번호', '종류', '진행판 줄', '때', '상태', '받는 분', '글', '파일'];
var BKE_LOG_KEYS_ = ['gid', 'bid', 'kind', 'key', 'at', 'state', 'to', 'text', 'files'];
var BKE_GUIDES_ = ['둘 다', '자료 요청', '납부 안내', '없음'];
var BKE_KIND_NAME_ = { prep: '준비사항', docs1: '받을 서류', docs2: '받을 서류(다시)', pay1: '세금 납부', pay2: '세금 납부(다시)', recv: '받은 자료' };
var BKE_TPL_DEF_ = {
  prep: '[이음세무컨설팅] {이름}님, {상호} 기장을 맡게 되어 준비하실 것을 안내드립니다.\n{목록}\n자료는 이 이음챗 방의 「파일 제출」·「촬영 제출」로 보내 주시면 됩니다.',
  docs2: '[이음세무컨설팅] {이름}님, {기간} {신고} 자료가 아직 다 오지 않았습니다. 신고 기한이 {기한}이라 이번 주 안에 보내 주시면 좋겠습니다.',
  pay2: '[이음세무컨설팅] {이름}님, {기간} {신고} 납부 기한이 {기한}입니다. 앞서 보내 드린 납부서로 기한 안에 납부해 주세요.'
};

function bke_book_() {
  var book = bk_book_();
  book.con = bk_tab_(book.ss, '관계자', BKE_CON_HEAD_, [80, 90, 90, 120, 90, 110, 200]);
  book.log = bk_tab_(book.ss, '안내 기록', BKE_LOG_HEAD_, [110, 80, 90, 200, 130, 70, 200, 420, 200]);
  return book;
}
function bke_bookIfAny_() { return bkcal_bookIfAny_() ? bke_book_() : null; }
function bke_cons_(book) { return bk_readTab_(book.con, BKE_CON_KEYS_).filter(function (o) { return o.bid && o.name; }); }
function bke_logs_(book) { return bk_readTab_(book.log, BKE_LOG_KEYS_).filter(function (o) { return o.gid; }); }
function bke_digits_(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function bke_json_(s, d) { try { var v = JSON.parse(String(s || '')); return v == null ? d : v; } catch (e) { return d; } }
function bke_rooms_() { try { return eumRows_(EUM_R_, EUM_RH_).rows; } catch (e) { return []; } }
function bke_roomPhones_(room) { return String(room.휴대폰 || '').split(',').map(bke_digits_).filter(Boolean); }
// 같은 분이 두 업체의 관계자면 방은 하나 — 방 번호가 빈 줄은 같은 이름·같은 번호의 방으로 잇는다
function bke_resolve_(cons, rooms) {
  rooms = rooms || bke_rooms_();
  cons.forEach(function (c) {
    if (c.pid || !c.phone) return; var d = bke_digits_(c.phone), nk = String(c.name || '').replace(/s+/g, '');
    var r = rooms.filter(function (x) { return bke_roomPhones_(x).indexOf(d) !== -1 && String(x.이름 || '').replace(/s+/g, '') === nk; })[0];
    if (r) c.pid = r.pid;
  });
  return cons;
}
function bke_gid_() { return 'G' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
function bke_putRows_(sh, keys, rows) {
  var old = sh.getLastRow();
  if (rows.length) sh.getRange(2, 1, rows.length, keys.length).setNumberFormat('@').setValues(rows.map(function (o) { return keys.map(function (k) { return bk_safe_(bk_str_(o[k], 3000)); }); }));
  if (old - 1 > rows.length) sh.getRange(rows.length + 2, 1, old - 1 - rows.length, keys.length).clearContent();
}

// ---- 가. 거래처 관계자 ----
function bke_list_(body) {
  var id = String((body && body.id) || ''); if (!id) return { ok: false, message: '거래처를 먼저 저장하세요' };
  var book = bke_book_(), rooms = bke_rooms_(), byPid = {};
  rooms.forEach(function (r) { byPid[r.pid] = r; });
  var cons = bke_resolve_(bke_cons_(book).filter(function (c) { return c.bid === id; }), rooms).map(function (c) {
    var r = c.pid ? byPid[c.pid] : null, room = '';
    if (r) room = eumRoomMemo_(r).pre ? '아직 안 들어옴' : '들어옴';
    return { name: c.name, title: c.title, phone: c.phone, guide: c.guide || '둘 다', pid: r ? c.pid : '', room: room, memo: c.memo };
  });
  var log = bke_logs_(book).filter(function (g) { return g.bid === id && g.kind !== 'recv'; }).slice(-12).reverse().map(function (g) {
    return { gid: g.gid, kind: BKE_KIND_NAME_[g.kind] || g.kind, at: g.at, state: g.state, to: bke_json_(g.to, []).map(function (t) { return t.name + (t.title ? '(' + t.title + ')' : ''); }).join(', '), text: g.text };
  });
  return { ok: true, contacts: cons, log: log, guides: BKE_GUIDES_ };
}
function bke_save_(body) {
  var id = String((body && body.id) || ''); if (!id) return { ok: false, message: '거래처를 먼저 저장하세요' };
  var list = ((body && body.contacts) || []).map(function (c) {
    var d = bke_digits_(c.phone);
    return { bid: id, name: bk_str_(c.name, 20), title: bk_str_(c.title, 20), phone: d ? d.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : '', guide: BKE_GUIDES_.indexOf(c.guide) === -1 ? '둘 다' : c.guide, pid: '', memo: bk_str_(c.memo, 200) };
  }).filter(function (c) { return c.name; });
  var bad = list.filter(function (c) { return c.phone && !/^01[016789]\d{7,8}$/.test(bke_digits_(c.phone)); })[0];
  if (bad) return { ok: false, message: bad.name + ' 님 휴대폰 번호를 다시 확인해 주세요(010으로 시작하는 번호)' };
  return withLock_(15000, function () {
    var book = bke_book_(), all = bke_cons_(book), mine = all.filter(function (c) { return c.bid === id; });
    list.forEach(function (c) { // 방은 이름·번호가 그대로인 줄만 이어 둔다(번호가 바뀌면 다시 열어야 함)
      var o = mine.filter(function (m) { return m.pid && m.name === c.name && bke_digits_(m.phone) === bke_digits_(c.phone); })[0];
      if (o) c.pid = o.pid;
    });
    bke_putRows_(book.con, BKE_CON_KEYS_, all.filter(function (c) { return c.bid !== id; }).concat(list));
    try { CacheService.getScriptCache().remove('bke_labels'); } catch (e) {}
    return { ok: true, n: list.length };
  });
}
// 관계자 한 분의 이음챗 방 열기 — 세무사님이 누를 때만(안내 문자는 이음챗의 방 열기 규칙대로)
function bke_open_(body) {
  var id = String((body && body.id) || ''), i = Number(body && body.i);
  var book = bke_book_(), all = bke_cons_(book), mine = all.filter(function (c) { return c.bid === id; }), c = mine[i];
  if (!c) return { ok: false, message: '관계자를 먼저 저장하세요' };
  if (!c.phone) return { ok: false, message: c.name + ' 님 휴대폰 번호를 적고 저장한 뒤 여세요' };
  var r = eumAdmOpen_({ name: c.name, phone: c.phone, noLink: true });
  if (!r || !r.success || !r.pid) return { ok: false, message: (r && (r.error || r.message)) || '방을 열지 못했습니다' };
  withLockStrict_(15000, function () { var sh = book.con; sh.getRange(c._row, BKE_CON_KEYS_.indexOf('pid') + 1).setNumberFormat('@').setValue(bk_safe_(r.pid)); return true; });
  try { CacheService.getScriptCache().remove('bke_labels'); } catch (e) {}
  return { ok: true, pid: r.pid, existed: !!r.existed, invite: r.invite || '' };
}
// 「주주·임원」 탭의 임원을 관계자로 가져오기(이름·직위만 — 휴대폰은 세무사님이 적음)
function bke_import_(body) {
  var id = String((body && body.id) || ''); if (!id) return { ok: false, message: '거래처를 먼저 저장하세요' };
  var book = bke_book_(), have = {}, add = [];
  bke_cons_(book).forEach(function (c) { if (c.bid === id) have[c.name] = 1; });
  bk_readTab_(book.ppl, BK_PEOPLE_KEYS_).forEach(function (p) {
    if (p.bid !== id || !p.name || have[p.name] || p.to && p.to < bk_today_()) return;
    if (p.role !== '임원' && !/대표|이사|감사/.test(p.title || '')) return;
    have[p.name] = 1; add.push({ name: p.name, title: p.title || p.role, phone: '', guide: '둘 다', memo: '' });
  });
  return { ok: true, add: add };
}

// 거래처 칸 「안내 저절로 보내기」만 켜고 끔(대장의 다른 칸은 건드리지 않음)
function bke_auto_(body) {
  var id = String((body && body.id) || ''), v = body && body.on ? '예' : '';
  return withLock_(15000, function () {
    var book = bk_book_(), o = bk_rows_(book).filter(function (r) { return r.id === id; })[0]; if (!o) return { ok: false, message: '거래처를 찾지 못했습니다' };
    book.sh.getRange(o._row, BK_KEYS_.indexOf('autoGuide') + 1).setNumberFormat('@').setValue(v);
    return { ok: true, autoGuide: v };
  });
}

// ---- 나. 관계자 방 → 거래처 ----
function bke_ofRoom_(book, room, cons) {
  var ps = bke_roomPhones_(room);
  return (cons || bke_cons_(book)).filter(function (c) { return (c.pid && c.pid === room.pid) || (c.phone && ps.indexOf(bke_digits_(c.phone)) !== -1); });
}
// 이음챗 방 목록 꼬리표 「상호 · 직책」 — 방 목록을 그릴 때마다 시트를 읽지 않게 2분 기억
function bke_roomLabels_() {
  var c = CacheService.getScriptCache(), hit = c.get('bke_labels'); if (hit) return bke_json_(hit, {});
  var out = { pid: {}, phone: {} }, book = null; try { book = bke_bookIfAny_(); } catch (e) { book = null; }
  if (book) {
    var names = {}; bk_rows_(book).forEach(function (o) { if ((o.status || '진행') === '진행') names[o.id] = o.name; });
    bke_cons_(book).forEach(function (x) {
      if (!names[x.bid]) return; var t = names[x.bid] + (x.title ? ' · ' + x.title : '');
      if (x.pid) out.pid[x.pid] = out.pid[x.pid] ? out.pid[x.pid] + ' / ' + t : t;
      var d = bke_digits_(x.phone); if (d) out.phone[d] = out.phone[d] ? out.phone[d] + ' / ' + t : t;
    });
  }
  try { c.put('bke_labels', JSON.stringify(out), 120); } catch (e) {}
  return out;
}
function bke_roomLabel_(room, L) {
  L = L || bke_roomLabels_(); if (L.pid[room.pid]) return L.pid[room.pid];
  var ps = bke_roomPhones_(room); for (var i = 0; i < ps.length; i++) if (L.phone[ps[i]]) return L.phone[ps[i]];
  return '';
}
// 이음챗 올림(eumUpload_)이 부름 — 고객으로 이어진 거래처가 없을 때, 방의 주인이 관계자인 거래처의 기간 폴더로
function bke_eumTarget_(room, fileName) {
  var book = bke_bookIfAny_(); if (!book) return null;
  var bids = {}; bke_ofRoom_(book, room).forEach(function (c) { bids[c.bid] = 1; });
  var os = bk_rows_(book).filter(function (o) { return bids[o.id] && (o.status || '진행') === '진행'; });
  if (!os.length) return null;
  var nm = String(fileName || '').replace(/\s/g, ''), pick = os.filter(function (o) { var k = String(o.name || '').replace(/\s|\(주\)|주식회사/g, ''); return k.length >= 2 && nm.indexOf(k) !== -1; })[0];
  var t = bkcal_eumTargetOf_(book, pick || os[0]);
  if (os.length > 1 && !pick) t.asks = os.filter(function (o) { return o.id !== os[0].id; }).map(function (o) { return { bid: o.id, name: o.name }; });
  return t;
}
// 올린 파일을 줄에 세워 두고(뒤 틱이 종류 가르기·위하고 엑셀), 두 업체에 걸친 분이면 봇으로 「어느 업체?」
function bke_fileIn_(t, fid, name) {
  if (!t || !t.bid) return;
  withLockStrict_(20000, function () {
    var P = PropertiesService.getScriptProperties(), q = bke_json_(P.getProperty('bke_q'), []);
    q.push({ bid: t.bid, key: t.key || '', fid: String(fid), name: String(name || '').slice(0, 80), at: Date.now() });
    P.setProperty('bke_q', JSON.stringify(q.slice(-60))); return true;
  });
  if (t.asks && t.asks.length && typeof tg_send_ === 'function') {
    try {
      tg_send_('📒 「' + String(name || '').slice(0, 40) + '」 파일을 ' + t.label + ' 폴더에 넣었습니다. 다른 업체 것이면 골라 주세요.', { topic: 'work', silent: true,
        buttons: t.asks.slice(0, 4).map(function (a) { return [{ text: a.name + ' 것', data: ('bk|mv|' + fid + '|' + a.bid).slice(0, 64) }]; }) });
    } catch (e) {}
  }
}
function bke_moveFile_(fid, bid) {
  var book = bke_book_(), o = bk_rows_(book).filter(function (r) { return r.id === bid; })[0]; if (!o) return { ok: false, text: '거래처를 찾지 못했습니다' };
  var t = bkcal_eumTargetOf_(book, o), f = DriveApp.getFileById(fid);
  f.moveTo(t.folder); if (t.key) bkcal_eumMark_(t.key, f.getName());
  withLockStrict_(8000, function () {
    var P = PropertiesService.getScriptProperties(), q = bke_json_(P.getProperty('bke_q'), []);
    q.forEach(function (x) { if (x.fid === fid) { x.bid = t.bid; x.key = t.key || ''; } }); P.setProperty('bke_q', JSON.stringify(q)); return true;
  });
  return { ok: true, text: t.label + ' 폴더로 옮겼습니다' };
}

// ---- 다. 안내 셋(준비사항 · 받을 서류 · 세금 납부) ----
function bke_tpl_() { var t = bke_json_(PropertiesService.getScriptProperties().getProperty('BKE_TPL'), {}), o = {}; Object.keys(BKE_TPL_DEF_).forEach(function (k) { o[k] = String(t[k] || BKE_TPL_DEF_[k]); }); return o; }
function bke_tpl_get_() { return { ok: true, tpl: bke_tpl_(), def: BKE_TPL_DEF_ }; }
function bke_tpl_set_(body) {
  var t = {}, src = (body && body.tpl) || {}; Object.keys(BKE_TPL_DEF_).forEach(function (k) { var v = String(src[k] || '').trim().slice(0, 1500); if (v && v !== BKE_TPL_DEF_[k]) t[k] = v; });
  PropertiesService.getScriptProperties().setProperty('BKE_TPL', JSON.stringify(t)); return { ok: true, tpl: bke_tpl_() };
}
function bke_fill_(tpl, m) { return String(tpl).replace(/\{([^{}]+)\}/g, function (a, k) { return m[k] != null ? String(m[k]) : a; }); }
function bke_dueText_(ymd) { var p = String(ymd || '').split('-'); return p.length === 3 ? (+p[1]) + '월 ' + (+p[2]) + '일' : String(ymd || ''); }
function bke_prepList_(o) {
  var L = ['- 홈택스 세무대리 수임동의(홈택스 › 세무대리·납세관리 › 나의 세무대리 수임동의)'];
  L.push('- 사업자등록증 사본' + (/법인/.test(o.entity || '') ? '·법인 등기사항전부증명서·정관·주주명부' : ''));
  L.push('- 사업용 통장·사업용 카드 목록(홈택스 등록 여부도 알려 주세요)');
  if (Number(o.staff) > 0) L.push('- 직원 명단(입사일·급여)·4대보험 사업장 관리번호');
  if (o.platforms) L.push('- 오픈마켓·배달앱·PG 정산 내역을 내려받는 계정 또는 정산 자료');
  L.push('- 직전 신고서(부가세·' + (/법인/.test(o.entity || '') ? '법인세' : '종합소득세') + ')와 재무제표가 있으면 함께');
  return L.join('\n');
}
function bke_recipients_(cons, pay) {
  return cons.filter(function (c) { var g = c.guide || '둘 다'; return c.pid && g !== '없음' && (g === '둘 다' || (pay ? g === '납부 안내' : g === '자료 요청')); })
    .map(function (c) { return { pid: c.pid, name: c.name, title: c.title }; });
}
// 「안내 기록」 탭에 한 줄
function bke_logAdd_(book, rec) {
  withLockStrict_(15000, function () { var sh = book.log, at = sh.getLastRow() + 1; sh.getRange(at, 1, 1, BKE_LOG_KEYS_.length).setNumberFormat('@').setValues([BKE_LOG_KEYS_.map(function (k) { return bk_safe_(bk_str_(rec[k], 3000)); })]); return true; });
}

// 안내 한 건을 만든다 — 저절로 보내기면 곧바로, 아니면 봇에 초안과 [보내기]
function bke_make_(book, o, kind, x, text, files, to) {
  var rec = { gid: bke_gid_(), bid: o.id, kind: kind, key: x ? x.key : '', at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), state: '초안', to: JSON.stringify(to), text: text, files: JSON.stringify(files || []) };
  bke_logAdd_(book, rec);
  var who = to.map(function (t) { return t.name + (t.title ? '(' + t.title + ')' : ''); }).join(', ');
  var head = '📒 ' + o.name + ' — ' + BKE_KIND_NAME_[kind] + ' 안내' + (x ? ' · ' + x.period + ' ' + x.tax : '') + '\n받는 분: ' + who;
  if (o.autoGuide === '예') {
    var s = bke_sendRec_(book, rec.gid);
    try { tg_send_(head + '\n' + (s.ok ? '저절로 보냈습니다.' : '보내지 못했습니다 — ' + s.message), { topic: 'work', silent: true }); } catch (e) {}
    return rec.gid;
  }
  // [2026-12-23 ㉦] 고객에게 나갈 글이라 전문을 보인다. 600자가 넘으면 앞 세 줄과 [전체 보기]
  try {
    var full = text.replace(/\{이름\}/g, to[0].name), long = full.length > 600, row = [{ text: '보내기', data: 'bk|go|' + rec.gid }, { text: '건너뛰기', data: 'bk|no|' + rec.gid }];
    tg_send_(head + '\n\n' + (long ? full.split('\n').filter(function (l) { return l.trim(); }).slice(0, 3).join('\n').slice(0, 300) + '\n…(모두 ' + full.length + '자)' : full) + ((files || []).length ? '\n(파일 ' + files.length + '개 함께)' : ''), { topic: 'work', buttons: long ? [row, [{ text: '전체 보기', data: 'bk|vw|' + rec.gid }]] : [row] });
  } catch (e) {}
  return rec.gid;
}
// 「안내 기록」 한 줄의 상태를 from → to로(잠금 안에서 지금 상태를 다시 보고 바꾼다). 돌려줌: { ok } 또는 { ok:false, message }
function bke_logState_(book, row, from, to) {
  var r = withLock_(15000, function () {
    var cell = book.log.getRange(row, BKE_LOG_KEYS_.indexOf('state') + 1, 1, 1), cur = String(cell.getValue());
    if (cur !== from) return { ok: false, message: '이미 ' + cur + ' 처리된 안내입니다' };
    cell.setValue(to);
    if (to === '보냄') book.log.getRange(row, BKE_LOG_KEYS_.indexOf('at') + 1, 1, 1).setNumberFormat('@').setValue(Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'));
    return { ok: true };
  });
  return r && r.ok !== undefined ? r : { ok: false, message: (r && r.error) || '저장 잠금을 얻지 못했습니다' };
}
// 초안을 실제로 보낸다(봇 [보내기]·화면 「보내기」·저절로 보내기) — 받는 분마다 그분 이음챗 방으로
function bke_sendRec_(book, gid) {
  book = book || bke_book_();
  var g = bke_logs_(book).filter(function (r) { return r.gid === gid; })[0]; if (!g) return { ok: false, message: '그 안내를 찾지 못했습니다' };
  if (g.state !== '초안') return { ok: false, message: '이미 ' + g.state + ' 처리된 안내입니다' };
  var hold = bke_logState_(book, g._row, '초안', '보냄'); if (!hold.ok) return hold; // 먼저 잡고 보낸다 — 보낸 뒤 적다가 실패하면 같은 안내가 두 번 나간다
  var to = bke_json_(g.to, []), files = bke_json_(g.files, []), sent = 0, err = '';
  to.forEach(function (t) {
    var text = String(g.text).replace(/\{이름\}/g, t.name), r;
    try { r = files.length ? eumAdmSendFile_({ pid: t.pid, text: text, fileIds: files, via: '기장 안내' }) : eumAdmReply_({ pid: t.pid, text: text, via: '기장 안내' }); } catch (e) { r = { success: false, error: String(e && e.message || e) }; }
    if (r && r.success) sent++; else err = (r && r.error) || '보내지 못함';
  });
  if (!sent) { var back = bke_logState_(book, g._row, '보냄', '초안'); return { ok: false, message: (err || '받는 분의 이음챗 방이 없습니다') + (back.ok ? '' : ' (안내 기록을 「초안」으로 되돌리지 못함: ' + back.message + ')') }; }
  try { // 진행판 단계도 같이(화면에서 손으로 보낼 때와 같은 단계)
    if (g.key && g.kind === 'docs1') { var x = bkcal_rows_(book).filter(function (r) { return r.key === g.key; })[0]; if (x && x.stage === '') bkcal_set_({ key: g.key, stage: '자료 요청' }); }
    if (g.key && g.kind === 'pay1') bkcal_set_({ key: g.key, stage: '납부서 전달' });
  } catch (e) {}
  return { ok: true, sent: sent, message: sent + '분께 보냈습니다' };
}
function bke_guide_act_(body) {
  var gid = String((body && body.gid) || ''), act = String((body && body.act) || '');
  if (act === 'go') return bke_sendRec_(null, gid);
  var book = bke_book_(), g = bke_logs_(book).filter(function (r) { return r.gid === gid; })[0]; if (!g) return { ok: false, message: '그 안내를 찾지 못했습니다' };
  if (g.state !== '초안') return { ok: false, message: '이미 ' + g.state + ' 처리된 안내입니다' };
  var st = bke_logState_(book, g._row, '초안', '건너뜀'); if (!st.ok) return st;
  return { ok: true, message: '건너뛰었습니다' };
}
// 텔레그램 단추 — bk|go|번호 · bk|no|번호 · bk|mv|파일|거래처
function bke_tgButton_(parts) {
  try {
    if (parts[1] === 'mv') return bke_moveFile_(String(parts[2] || ''), String(parts[3] || ''));
    if (parts[1] === 'vw') { // [전체 보기] — 안내 기록의 글 그대로. 단추는 걷지 않는다(keep)
      var g = bke_logs_(bke_book_()).filter(function (r) { return r.gid === String(parts[2] || ''); })[0]; if (!g) return { ok: false, text: '그 안내를 찾지 못했습니다' };
      var t0 = bke_json_(g.to, [])[0] || {}; tg_send_(String(g.text).replace(/\{이름\}/g, t0.name || ''), { topic: 'work', silent: true });
      return { ok: true, keep: true, text: '전체 글을 보냈습니다' };
    }
    var r = bke_guide_act_({ gid: parts[2], act: parts[1] === 'go' ? 'go' : 'no' });
    return { ok: !!r.ok, text: r.message || (r.ok ? '했습니다' : '하지 못했습니다') };
  } catch (e) { return { ok: false, text: String(e && e.message || e).slice(0, 150) }; }
}
// 안내 만들기 — 10분마다, 낮(8~21시)에만, 한 번에 셋까지
function bke_guideRun_() {
  var book = bke_bookIfAny_(); if (!book) return 0;
  var cons = bke_resolve_(bke_cons_(book)); if (!cons.some(function (c) { return c.pid; })) return 0;
  var logs = bke_logs_(book), rows = bkcal_rows_(book), tpl = bke_tpl_(), today = bk_today_(), made = 0;
  var p = today.split('-'), plus = function (n) { return bkcal_ymd_(+p[0], +p[1], +p[2] + n); };
  var has = function (bid, kind, key) { return logs.filter(function (g) { return g.bid === bid && g.kind === kind && (g.key || '') === (key || ''); })[0]; };
  bk_rows_(book).forEach(function (o) {
    if (made >= 3 || (o.status || '진행') !== '진행') return;
    var mine = cons.filter(function (c) { return c.bid === o.id; }), toDocs = bke_recipients_(mine, false), toPay = bke_recipients_(mine, true);
    if (!toDocs.length && !toPay.length) return;
    if (toDocs.length && !has(o.id, 'prep', '')) { bke_make_(book, o, 'prep', null, bke_fill_(tpl.prep, { 상호: o.name, 목록: bke_prepList_(o) }), [], toDocs); made++; return; }
    rows.forEach(function (x) {
      if (made >= 3 || x.bid !== o.id || BKCAL_DONE_.indexOf(x.stage) !== -1) return;
      var m = { 상호: o.name, 기간: x.period, 신고: x.tax, 기한: bke_dueText_(x.due) };
      if (toDocs.length && bkcal_needsDocs_(x.tax) && (x.stage === '' || x.stage === '자료 요청') && x.due >= today && x.due <= plus(15)) {
        var d1 = has(o.id, 'docs1', x.key);
        if (!d1) { var d = bkcal_draft_({ key: x.key }); if (d && d.ok && d.text) { bke_make_(book, o, 'docs1', x, String(d.text).replace(/^(\[이음세무컨설팅\] )[^,]+,/, '$1{이름}님,'), [], toDocs); made++; } return; }
        if (d1.state === '보냄' && x.due <= plus(7) && !has(o.id, 'docs2', x.key)) { bke_make_(book, o, 'docs2', x, bke_fill_(tpl.docs2, m), [], toDocs); made++; }
        return;
      }
      if (!toPay.length) return;
      if (x.stage === '신고' && x.amt && !has(o.id, 'pay1', x.key)) {
        var pp = bkdoc_payPrep_({ key: x.key });
        if (pp && pp.ok && pp.text && (pp.files || []).length) { bke_make_(book, o, 'pay1', x, String(pp.text).replace(/^(\[이음세무컨설팅\] )[^,]+,/, '$1{이름}님,'), pp.files.map(function (f) { return f.id; }), toPay); made++; }
        return;
      }
      var p1 = has(o.id, 'pay1', x.key);
      if (x.stage === '납부서 전달' && p1 && p1.state === '보냄' && x.due >= today && x.due <= plus(1) && !has(o.id, 'pay2', x.key)) { bke_make_(book, o, 'pay2', x, bke_fill_(tpl.pay2, m), [], toPay); made++; }
    });
  });
  return made;
}

// ---- 라. 들어온 파일 저절로 처리 ----
function bke_kind_(name) {
  var n = String(name || '');
  if (/통장|거래내역|입출금|계좌/.test(n)) return '통장';
  if (/카드|승인내역|이용내역|매출전표/.test(n)) return '카드';
  if (/세금계산서|계산서/.test(n)) return '세금계산서';
  if (/급여|임금|근로계약|4대보험|보수/.test(n)) return '급여';
  if (/사업자등록/.test(n)) return '사업자등록증';
  if (/영수증/.test(n)) return '영수증';
  return '종류 모름';
}
// 마지막 파일 뒤 10분 조용한 묶음 하나를 처리 — 종류 세기 · 통장/카드면 위하고 엑셀 · 아직 안 온 것 · 봇 한 줄
function bke_fileRun_() {
  var P = PropertiesService.getScriptProperties(), q = bke_json_(P.getProperty('bke_q'), []); if (!q.length) return '';
  var now = Date.now(), groups = {}; q.forEach(function (f) { var k = f.bid + '\n' + (f.key || ''); (groups[k] = groups[k] || []).push(f); });
  var gk = Object.keys(groups).filter(function (k) { return groups[k].every(function (f) { return now - f.at >= 10 * 60000; }); })[0]; if (!gk) return '';
  var fs = groups[gk], bid = fs[0].bid, key = fs[0].key;
  withLockStrict_(8000, function () { var cur = bke_json_(P.getProperty('bke_q'), []), ids = {}; fs.forEach(function (f) { ids[f.fid] = 1; }); P.setProperty('bke_q', JSON.stringify(cur.filter(function (f) { return !ids[f.fid]; }))); return true; });
  var book = bke_book_(), o = bk_rows_(book).filter(function (r) { return r.id === bid; })[0]; if (!o) return '';
  var x = key ? bkcal_rows_(book).filter(function (r) { return r.key === key; })[0] : null;
  var cnt = {}; fs.forEach(function (f) { var k = bke_kind_(f.name); cnt[k] = (cnt[k] || 0) + 1; });
  var prev = bke_logs_(book).filter(function (g) { return g.kind === 'recv' && g.bid === bid && (g.key || '') === (key || ''); }), seen = {};
  prev.forEach(function (g) { bke_json_(g.files, []).forEach(function (k) { seen[k] = 1; }); }); Object.keys(cnt).forEach(function (k) { seen[k] = 1; });
  var made = -1, why = '';
  if (x && (cnt['통장'] || cnt['카드']) && typeof finProxyCall_ === 'function') {
    try { var fd = bkcal_folder_({ key: key }), fr = finProxyCall_('fin_bk_wehago', { folderId: fd.folderId, label: x.period + '_' + x.tax }); made = fr && fr.ok ? (fr.만든 || []).length : 0; if (fr && !fr.ok) why = String(fr.message || fr.error || '').slice(0, 80); }
    catch (e) { made = 0; why = String(e && e.message || e).slice(0, 80); }
  }
  var miss = [];
  if (x && bkcal_needsDocs_(x.tax) && !/원천세/.test(x.tax)) { if (o.bizAccount && !seen['통장']) miss.push('통장 거래내역'); if (o.bizCard && !seen['카드']) miss.push('카드 사용내역'); }
  var kinds = Object.keys(cnt).map(function (k) { return k + ' ' + cnt[k]; }).join(' · ');
  var line = '📒 ' + o.name + (x ? ' · ' + x.period + ' ' + x.tax : '') + ' — 받은 자료 ' + fs.length + '개(' + kinds + ')'
    + (made > 0 ? '\n위하고 엑셀 ' + made + '개를 기간 폴더에 만들었습니다.' : made === 0 ? '\n위하고 엑셀은 만들지 못했습니다' + (why ? ' — ' + why : '') + '. 진행판 「위하고 엑셀」로 다시 해 보세요.' : '')
    + (cnt['종류 모름'] ? '\n종류를 모르는 파일 ' + cnt['종류 모름'] + '개는 폴더에서 봐 주세요.' : '')
    + (x && bkcal_needsDocs_(x.tax) && !/원천세/.test(x.tax) ? (miss.length ? '\n아직 안 온 것: ' + miss.join(', ') : '\n대장에 적힌 통장·카드 자료는 다 왔습니다.') : '');
  var rec = { gid: bke_gid_(), bid: bid, kind: 'recv', key: key, at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), state: '받음', to: '[]', text: line, files: JSON.stringify(Object.keys(seen)) };
  bke_logAdd_(book, rec);
  try { if (typeof tg_send_ === 'function') tg_send_(line, { topic: 'work', silent: true }); } catch (e) {}
  return o.name + ' 받은 자료 ' + fs.length + '개';
}

// ---- 1분 틱(cpWatchTick_)이 부름 — 파일 묶음은 틱마다 하나, 안내 만들기는 10분마다 낮에만 ----
function bke_tick_(started, DEADLINE) {
  if (!PropertiesService.getScriptProperties().getProperty('BK_SHEET_ID')) return '';
  var out = [], P = PropertiesService.getScriptProperties();
  if (!DEADLINE || Date.now() - started < DEADLINE - 90000) { try { var f = bke_fileRun_(); if (f) out.push(f); } catch (e) { console.error('기장 들어온 파일 처리 실패: ' + e.message); } }
  var last = Number(P.getProperty('bke_tick_at') || 0), h = Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'H'));
  if (Date.now() - last >= 10 * 60000 && h >= 8 && h < 21 && (!DEADLINE || Date.now() - started < DEADLINE - 60000)) {
    P.setProperty('bke_tick_at', String(Date.now()));
    var n = bke_guideRun_(); if (n) out.push('안내 ' + n + '건');
  }
  return out.length ? '기장 이음챗 ' + out.join(' · ') : '';
}
