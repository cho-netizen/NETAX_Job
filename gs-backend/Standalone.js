// [2026-11-27] 넥스 독립 업무처리 — 넥스시스템 밖(탐색기·드라이브·지메일·구글 달력)으로 나가지 않게 하는 서버 도구.
//  근거: 세무사님 11-27 「넥스시스템만으로도 완전한 독립적인 업무처리가 가능하도록 시스템을 개선하고 …」 → 계획서
//  총괄관리자/_기록/넥스_독립업무처리_기기별_전수검사_계획서_20261127.html → 「권장대로 하자」.
//  화면(manage/fileview.html·docs.html·dashboard.html)과 넥스 도구(job_propose_action·job_lookup)가 같은 입구를 쓴다(10-22 원칙: 넥스 도구 = 화면 도구).
//  입구: dispatchClientAction0_의 sf_ 묶음(로그인 표가 있어야 닿는 manageApp_call 길) — 로그인 없는 입구는 늘리지 않는다.

function sf_dispatch_(body) {
  switch (body.action) {
    case 'sf_copy_item': return sfCopyItem_(body);
    case 'sf_unzip_to_folder': return sfUnzipToFolder_(body);
    case 'sf_mail_get': return sfMailGet_(body);
    case 'sf_mail_save': return sfMailSave_(body);
    case 'sf_cal_add': return sfCalAdd_(body);
    case 'sf_cal_update': return sfCalUpdate_(body);
    case 'sf_cal_delete': return sfCalDelete_(body);
    case 'sf_ext_log': return sfExtLog_(body);
    case 'sf_ext_stats': return sfExtStats_(body);
    case 'sf_fp_info': return sfFpInfo_(body);
    case 'sf_fp_subs': return sfFpSubs_(body);
    case 'sf_fp_move': return sfFpMove_(body);
    case 'sf_fp_undo': return sfFpUndo_(body);
    case 'sf_fp_log': return sfFpLog_(body);
    case 'sf_fp_text': return sfFpText_(body);
  }
  return { error: '알 수 없는 작업: ' + body.action };
}
var SF_ACTIONS_ = ['sf_copy_item', 'sf_unzip_to_folder', 'sf_mail_get', 'sf_mail_save', 'sf_cal_add', 'sf_cal_update', 'sf_cal_delete', 'sf_ext_log', 'sf_ext_stats', 'sf_fp_info', 'sf_fp_subs', 'sf_fp_move', 'sf_fp_undo', 'sf_fp_log', 'sf_fp_text'];

// ---------- 사본 만들기(같은 폴더에 「이름 - 사본.확장자」) ----------
function sfCopyItem_(body) {
  if (!body.id) return { error: 'id가 없습니다.' };
  try {
    var f = DriveApp.getFileById(body.id);
    var ps = f.getParents();
    var parent = body.folderId ? DriveApp.getFolderById(body.folderId) : (ps.hasNext() ? ps.next() : null);
    if (!parent) return { error: '파일이 든 폴더를 찾지 못했습니다.' };
    var name = String(body.name || '').trim();
    if (!name) {
      var n = f.getName(), m = /^(.*?)(\.[^.]{1,6})?$/.exec(n);
      name = (m[1] || n) + ' - 사본' + (m[2] || '');
      var k = 2; while (parent.getFilesByName(name).hasNext() && k < 50) { name = (m[1] || n) + ' - 사본 ' + k + (m[2] || ''); k++; }
    }
    var c = f.makeCopy(name, parent);
    return { ok: true, id: c.getId(), name: c.getName(), url: c.getUrl() };
  } catch (e) { return { error: '사본을 만들지 못했습니다: ' + (e && e.message || e) }; }
}

// ---------- 압축 전부 풀기(서버) — 화면이 못 받는 큰 압축(15MB 넘음)이나 넥스가 부를 때 ----------
//  같은 폴더의 「압축풀기_이름」에 푼다(서류 읽기 caseProcUnzipAll_과 같은 폴더 이름 — 그래서 서류 읽기가 다시 풀지 않는다).
//  이름이 깨진 옛 윈도 압축·비밀번호 걸린 안 파일 안내는 tcUnzip_(서류 읽기와 같은 함수)이 맡는다. 이미 같은 이름·크기 파일이 있으면 건너뜀.
function sfUnzipToFolder_(body) {
  if (!body.fileId) return { error: 'fileId가 없습니다.' };
  try {
    var file = DriveApp.getFileById(body.fileId);
    var name = file.getName();
    if (!/\.zip$/i.test(name) && !/zip/i.test(file.getMimeType())) return { error: 'zip 압축이 아닙니다 — 7z·rar·알집은 아직 못 엽니다.' };
    if (file.getSize() > 48 * 1024 * 1024) return { error: '압축이 너무 큽니다(' + Math.round(file.getSize() / 1048576) + 'MB, 서버 한도 48MB) — 나눠 받아 주세요.' };
    var ps = file.getParents(); if (!ps.hasNext()) return { error: '압축이 든 폴더를 찾지 못했습니다.' };
    var parent = ps.next();
    // onlyFolder: 비밀번호 압축 — 화면이 풀어 한 파일씩 올리므로 넣을 폴더만 같은 이름 규칙으로 만들어 준다
    if (body.onlyFolder) {
      var b0 = name.replace(/\.zip$/i, ''), it0 = parent.getFoldersByName('압축풀기_' + b0);
      var d0 = it0.hasNext() ? it0.next() : parent.createFolder('압축풀기_' + b0);
      return { ok: true, folderId: d0.getId(), folderName: d0.getName(), done: [], skipped: [], fail: [] };
    }
    var blobs;
    try { blobs = tcUnzip_(file.getBlob()); } catch (e) { return { error: '압축을 풀지 못했습니다: ' + (e && e.message || e) }; }
    var want = Array.isArray(body.names) && body.names.length ? body.names.map(String) : null;
    var base = name.replace(/\.zip$/i, '');
    var it = parent.getFoldersByName('압축풀기_' + base);
    var dest = it.hasNext() ? it.next() : parent.createFolder('압축풀기_' + base);
    var done = [], skipped = [], fail = [], caution = [], encNote = '';
    blobs.slice(0, 200).forEach(function (b) {
      var raw = String(b.getName() || ''), leaf = raw.split('/').pop();
      if (!leaf || /^__MACOSX/.test(raw) || /\/$/.test(raw) || /^\./.test(leaf)) return;
      if (/^\(비밀번호 걸린 안 파일/.test(leaf)) { encNote = leaf.replace(/\.txt$/, ''); return; }
      if (want && want.indexOf(leaf) === -1 && want.indexOf(raw) === -1) return;
      var bytes = b.getBytes();
      if (!bytes.length) return;
      if (bytes.length > 45 * 1024 * 1024) { fail.push(leaf + '(너무 큼)'); return; }
      var sl = fsafeLook_(leaf, bytes); if (sl.kind === 'run') { fail.push(leaf + '(' + sl.why + '이라 넣지 않음)'); return; } // [2027-01-02] FileSafe.js
      if (sl.kind) caution.push(leaf + '(' + sl.why + ')');
      var ex = dest.getFilesByName(leaf), same = false;
      while (ex.hasNext()) { if (ex.next().getSize() === bytes.length) { same = true; break; } }
      if (same) { skipped.push(leaf); return; }
      try {
        var nb = Utilities.newBlob(bytes, sfMimeOf_(leaf), leaf);
        var nf = dest.createFile(nb);
        done.push({ id: nf.getId(), name: leaf, size: bytes.length });
      } catch (e2) { fail.push(leaf + '(' + (e2 && e2.message || e2) + ')'); }
    });
    if (done.length) { try { done.forEach(function (d) { if (typeof cpPrereadQueue_ === 'function') cpPrereadQueue_(d.id); }); if (typeof cpPrereadEnsureTrigger_ === 'function') cpPrereadEnsureTrigger_(); } catch (e3) {} }
    return { ok: true, folderId: dest.getId(), folderName: dest.getName(), done: done, skipped: skipped, fail: fail, caution: caution, encNote: encNote };
  } catch (e) { return { error: '압축 풀기 중 오류: ' + (e && e.message || e) }; }
}
function sfMimeOf_(n) {
  var x = (String(n).split('.').pop() || '').toLowerCase();
  return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', txt: 'text/plain',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', hwp: 'application/x-hwp', hwpx: 'application/hwp+zip',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', zip: 'application/zip', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4' })[x] || 'application/octet-stream';
}

// ---------- 메일 — 본문·첨부를 시스템 안에서 보고 사건 폴더에 넣기 ----------
//  대시보드는 제목 목록(toolSearchEmails)만 보여 주고 누르면 지메일로 나갔다(D1). 이제 그 줄을 누르면 이것으로 본문·첨부를 받는다.
function sfMailGet_(body) {
  if (!body.threadId) return { error: 'threadId가 없습니다.' };
  try {
    var th = GmailApp.getThreadById(body.threadId);
    if (!th) return { error: '메일을 찾지 못했습니다.' };
    var msgs = th.getMessages().slice(-10).map(function (m) {
      var atts = [];
      try { m.getAttachments({ includeInlineImages: false, includeAttachments: true }).forEach(function (a, i) { atts.push({ i: i, name: a.getName(), size: a.getSize(), type: a.getContentType() }); }); } catch (e) {}
      var text = '';
      try { text = String(m.getPlainBody() || ''); } catch (e) {}
      if (!text.trim()) { try { text = String(m.getBody() || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } catch (e) {} }
      return { id: m.getId(), from: m.getFrom(), to: m.getTo(), date: Utilities.formatDate(m.getDate(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), subject: m.getSubject(), body: text.slice(0, 20000), cut: text.length > 20000, attachments: atts };
    });
    var last = msgs[msgs.length - 1] || {};
    return { ok: true, threadId: body.threadId, subject: th.getFirstMessageSubject(), messages: msgs, suggest: sfMailSuggestCases_(last.from || '') };
  } catch (e) { return { error: '메일을 읽지 못했습니다: ' + (e && e.message || e) }; }
}
// 보낸 사람 → 고객 → 사건(권장안 ㉢: 맞으면 그 사건을 먼저 띄우고, 넣기는 세무사님이 누름). 이름(보낸 사람 표시 이름)·메일 주소(고객 메모·추가연락처)로 찾는다.
function sfMailSuggestCases_(from) {
  var out = [];
  try {
    var addr = (/<([^>]+)>/.exec(from) || [null, from])[1].trim().toLowerCase();
    var disp = String(from).replace(/<[^>]*>/, '').replace(/["']/g, '').trim();
    var cl = (client_getClients({}) || {}).clients || [];
    var hits = cl.filter(function (c) {
      var nm = String(c.성명 || '').trim();
      var blob = (String(c.메모 || '') + ' ' + String(c.추가연락처 || '') + ' ' + String(c.전화번호 || '')).toLowerCase();
      return (addr && addr.indexOf('@') > 0 && blob.indexOf(addr) !== -1) || (nm.length >= 2 && disp && disp.indexOf(nm) !== -1);
    }).slice(0, 5);
    if (!hits.length) return out;
    var cases = (work_getCases({}) || {}).cases || [];
    hits.forEach(function (c) {
      cases.filter(function (k) { return (k.고객ID && k.고객ID === c.id) || String(k.사건명 || '').indexOf(String(c.성명 || '').trim()) === 0; })
        .slice(0, 6).forEach(function (k) { if (k.폴더ID) out.push({ caseId: k.id, 사건명: k.사건명, 상태: k.상태 || '', folderId: k.폴더ID, 고객: c.성명, why: (addr && (String(c.메모 || '') + String(c.추가연락처 || '')).toLowerCase().indexOf(addr) !== -1) ? '메일 주소가 고객관리에 있음' : '보낸 사람 이름이 고객 이름과 같음' }); });
    });
  } catch (e) {}
  return out.slice(0, 8);
}
// 첨부 → 폴더(folderId 또는 caseId의 사건 폴더). indexes가 없으면 그 메일 첨부 전부.
function sfMailSave_(body) {
  if (!body.messageId) return { error: 'messageId가 없습니다.' };
  try {
    var folderId = body.folderId;
    if (!folderId && body.caseId) {
      var k = ((work_getCases({}) || {}).cases || []).filter(function (x) { return x.id === body.caseId; })[0];
      folderId = k && k.폴더ID;
      // [2026-12-24] 사건 폴더 맨 위에 넣던 것 → 받은 서류 자리 「제출자료」로(저절로 정리·이음챗 받은 파일과 같은 자리)
      if (folderId) folderId = my_getOrCreateSubfolder_(DriveApp.getFolderById(folderId), MY_SUBFOLDER_UPLOAD).getId();
    }
    if (!folderId) return { error: '넣을 폴더(사건)를 고르세요.' };
    var folder = DriveApp.getFolderById(folderId);
    var m = GmailApp.getMessageById(body.messageId);
    var atts = m.getAttachments({ includeInlineImages: false, includeAttachments: true });
    var idx = Array.isArray(body.indexes) && body.indexes.length ? body.indexes.map(Number) : atts.map(function (_, i) { return i; });
    var saved = [], skipped = [], blocked = [], caution = [];
    idx.forEach(function (i) {
      var a = atts[i]; if (!a) return;
      var nm = a.getName() || ('첨부' + (i + 1));
      var ex = folder.getFilesByName(nm), same = false;
      while (ex.hasNext()) { if (ex.next().getSize() === a.getSize()) { same = true; break; } }
      if (same) { skipped.push(nm); return; }
      var sl = fsafeLook_(nm, a.getBytes()); // [2027-01-02] 받은 파일 검사(FileSafe.js) — 실행 파일은 넣지 않는다(메일에는 그대로 남음)
      if (sl.kind === 'run' || sl.kind === 'zip') { blocked.push(nm + '(' + sl.why + ')'); return; }
      if (sl.kind) caution.push(nm + '(' + sl.why + ')');
      var f = folder.createFile(a.copyBlob().setName(nm));
      saved.push({ id: f.getId(), name: nm });
      try { if (typeof cpPrereadQueue_ === 'function') cpPrereadQueue_(f.getId()); } catch (e) {}
    });
    try { if (saved.length && typeof cpPrereadEnsureTrigger_ === 'function') cpPrereadEnsureTrigger_(); } catch (e) {}
    return { ok: true, folderId: folderId, saved: saved, skipped: skipped, blocked: blocked, caution: caution };
  } catch (e) { return { error: '첨부를 넣지 못했습니다: ' + (e && e.message || e) }; }
}

// ---------- 달력 — 대시보드에서 바로 넣기·고치기·지우기(E1) ----------
function sfCalTimes_(b) {
  var d = String(b.date || '').trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('날짜(yyyy-mm-dd)가 없습니다.');
  if (b.allDay || !b.start) return { allDay: true, start: new Date(d + 'T00:00:00') };
  var s = new Date(d + 'T' + b.start + ':00'), e = b.end ? new Date(d + 'T' + b.end + ':00') : new Date(s.getTime() + 60 * 60000);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) throw new Error('시각 모양이 이상합니다(00:00).');
  if (e <= s) e = new Date(s.getTime() + 30 * 60000);
  return { allDay: false, start: s, end: e };
}
function sfCalAdd_(body) {
  try {
    var t = String(body.title || '').trim(); if (!t) return { error: '내용을 적어 주세요.' };
    var tm = sfCalTimes_(body), cal = CalendarApp.getDefaultCalendar();
    var ev = tm.allDay ? cal.createAllDayEvent(t, tm.start, { description: String(body.desc || '') }) : cal.createEvent(t, tm.start, tm.end, { description: String(body.desc || '') });
    return { ok: true, id: ev.getId() };
  } catch (e) { return { error: '일정을 넣지 못했습니다: ' + (e && e.message || e) }; }
}
function sfCalUpdate_(body) {
  try {
    var ev = CalendarApp.getDefaultCalendar().getEventById(String(body.id || ''));
    if (!ev) return { error: '일정을 찾지 못했습니다(지워졌을 수 있음).' };
    if (body.title != null && String(body.title).trim()) ev.setTitle(String(body.title).trim());
    if (body.date) { var tm = sfCalTimes_(body); if (tm.allDay) ev.setAllDayDate(tm.start); else ev.setTime(tm.start, tm.end); }
    if (body.desc != null) ev.setDescription(String(body.desc));
    return { ok: true, id: ev.getId() };
  } catch (e) { return { error: '일정을 고치지 못했습니다: ' + (e && e.message || e) }; }
}
function sfCalDelete_(body) {
  try {
    var ev = CalendarApp.getDefaultCalendar().getEventById(String(body.id || ''));
    if (!ev) return { error: '일정을 찾지 못했습니다(이미 지워졌을 수 있음).' };
    ev.deleteEvent();
    return { ok: true };
  } catch (e) { return { error: '일정을 지우지 못했습니다: ' + (e && e.message || e) }; }
}

// ---------- 밖으로 나간 횟수 세기(6단계, 비용 0) ----------
//  화면이 바깥 주소로 나갈 때마다 {cat(무엇을 하려고), dev(PC·태블릿·폰), host}를 보낸다. 날짜별·종류별 횟수만 남긴다(주소·파일 이름은 안 남김).
//  60일만 남기고, sf_ext_stats가 최근 n일 순위를 돌려준다(대시보드·설정 › 점검·쓰임 탭 「어젯밤 점검」 카드).
var SF_EXT_PROP_ = 'sf_ext_counts_v1';
function sfExtLog_(body) {
  var cat = String(body.cat || '기타').slice(0, 40), dev = /^(PC|태블릿|폰)$/.test(String(body.dev)) ? String(body.dev) : 'PC';
  var host = String(body.host || '').replace(/[^a-z0-9.\-]/gi, '').slice(0, 60);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return { ok: false };
  try {
    var p = PropertiesService.getScriptProperties(), all = {};
    try { all = JSON.parse(p.getProperty(SF_EXT_PROP_) || '{}'); } catch (e) { all = {}; }
    var day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    var d = all[day] = all[day] || {};
    var k = cat + '|' + dev + '|' + host;
    d[k] = (d[k] || 0) + 1;
    var days = Object.keys(all).sort(); while (days.length > 60) delete all[days.shift()];
    var s = JSON.stringify(all); if (s.length > 8500) { delete all[Object.keys(all).sort()[0]]; s = JSON.stringify(all); }
    p.setProperty(SF_EXT_PROP_, s);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function sfExtStats_(body) {
  var n = Math.min(Math.max(Number(body.days) || 7, 1), 60);
  var all = {}; try { all = JSON.parse(PropertiesService.getScriptProperties().getProperty(SF_EXT_PROP_) || '{}'); } catch (e) {}
  var since = Utilities.formatDate(new Date(Date.now() - (n - 1) * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  var by = {}, total = 0, first = Object.keys(all).sort()[0] || '';
  Object.keys(all).forEach(function (day) {
    if (day < since) return;
    Object.keys(all[day]).forEach(function (k) {
      var parts = k.split('|'), c = all[day][k]; total += c;
      var row = by[parts[0]] = by[parts[0]] || { cat: parts[0], n: 0, dev: {}, hosts: {} };
      row.n += c; row.dev[parts[1]] = (row.dev[parts[1]] || 0) + c; if (parts[2]) row.hosts[parts[2]] = (row.hosts[parts[2]] || 0) + c;
    });
  });
  var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; });
  return { ok: true, days: n, since: since, firstDay: first, total: total, rows: rows };
}


// =========================================================
// [2026-12-22] 탐색기 「보내기 › 넥스」 파일 창 — 고른 파일을 옮기기(사건 안 하위폴더·다른 사건·사건 밖·사건으로 가져오기)와
//  넥스에 이미 있는 기능을 바로 하기. 세무사님 12-22 「사건폴더 안에 있는 것을 눌렀다는 것은, 사건폴더 밖으로 빼거나, 다른 사건으로 보내거나
//  사건폴더 안에서 하위폴더를 변경하고자 할 때이다. 사건폴더 밖에 있는 것을 눌렀다는 것은, 사건폴더 안으로 가져오려고 하는 것이다.」 /
//  「이 외에도 넥스에 내재되어 있는 기능을 바로 수행하려고 누를 수도 있다.」 → 계획서 총괄관리자/_기록/보내기_넥스단추_계획서_20261222.html(넷째 판) → 「권커푸배」.
//  0원(AI 없음). 옮기기는 파일 번호 그대로(moveTo) · 업무관리자·총괄관리자·「_」 폴더 파일은 복사 · 같은 이름이면 「(2)」 · 사건 폴더 자체는 막음 ·
//  사건 처리일지(작업일지)에 한 줄 · 되돌리기 6시간(캐시). 화면 manage/fileview.html FV.panel 과 넥스 screen_action 이 같은 입구를 쓴다.
var FP_OUT_FOLDER_ = '_사건밖으로뺀파일';
function sfFpCases_() {
  var r = work_getCases({}); var all = (r && r.cases) || [];
  var byFolder = {};
  all.forEach(function (c) { var f = String(c.폴더ID || '').trim(); if (f) byFolder[f] = c; });
  return { all: all, byFolder: byFolder };
}
function sfFpCaseOut_(c) { return { id: String(c.id), name: String(c.사건명 || c.고객명 || ''), client: String(c.고객명 || ''), folderId: String(c.폴더ID || ''), status: String(c.상태 || ''), closed: caseClosed_(c) }; }
function sfFpRootId_() { try { return getDefaultFolder().getId(); } catch (e) { return ''; } }
// 위 폴더 사슬(가까운 것부터) — 같은 부름 안에서는 폴더마다 한 번만 묻는다
function sfFpChain_(item, memo) {
  var chain = [], ps = item.getParents(), guard = 0;
  var cur = ps.hasNext() ? ps.next() : null;
  while (cur && guard++ < 14) {
    var id = cur.getId(), m = memo[id];
    if (!m) { var pp = cur.getParents(); m = memo[id] = { id: id, name: cur.getName(), parent: pp.hasNext() ? pp.next() : null }; }
    chain.push({ id: m.id, name: m.name });
    cur = m.parent;
  }
  return chain;
}
function sfFpGet_(id) {
  try { return { it: DriveApp.getFileById(id), folder: false }; } catch (e) {}
  try { return { it: DriveApp.getFolderById(id), folder: true }; } catch (e) {}
  return null;
}
// 시스템 폴더(업무관리자·총괄관리자·「_」로 시작) 안이면 옮기지 않고 복사한다 — 시스템이 그 자리에서 읽기 때문
function sfFpSystem_(chain, selfName) {
  var hit = '';
  [{ name: selfName }].concat(chain).some(function (p) { var n = String(p.name || ''); if (n === '업무관리자' || n === '총괄관리자' || /^_/.test(n)) { hit = n; return true; } return false; });
  return hit;
}
function sfFpInfo_(body) {
  var ids = [].concat(body.ids || []).map(function (x) { return String(x || '').trim(); }).filter(function (x) { return /^[\w-]{10,90}$/.test(x); }).slice(0, 60);
  if (!ids.length) return { error: '파일 번호가 없습니다.' };
  var cs = sfFpCases_(), rootId = sfFpRootId_(), memo = {};
  var items = ids.map(function (id) {
    var g = sfFpGet_(id); if (!g) return { id: id, missing: true };
    try { if (g.it.isTrashed()) return { id: id, missing: true, trashed: true, name: g.it.getName() }; } catch (e) {} // 휴지통에 있는 것은 옮기지 않음
    var it = g.it, chain = sfFpChain_(it, memo), name = it.getName();
    var o = { id: id, name: name, folder: g.folder, mimeType: g.folder ? 'application/vnd.google-apps.folder' : it.getMimeType(), sizeBytes: g.folder ? 0 : it.getSize(),
      modifiedTime: it.getLastUpdated().toISOString(), parentId: chain[0] ? chain[0].id : '', path: chain.slice(0, 6).map(function (p) { return p.name; }).reverse().join(' › ') };
    if (g.folder && cs.byFolder[id]) { o.isCaseFolder = true; o.caseId = String(cs.byFolder[id].id); o.caseName = String(cs.byFolder[id].사건명 || ''); }
    else {
      for (var i = 0; i < chain.length; i++) {
        var c = cs.byFolder[chain[i].id]; if (!c) continue;
        o.caseId = String(c.id); o.caseName = String(c.사건명 || ''); o.caseFolderId = chain[i].id;
        o.sub = chain.slice(0, i).map(function (p) { return p.name; }).reverse().join(' › '); // 사건 폴더 안 자리(맨 위면 빈칸)
        o.subId = i > 0 ? chain[0].id : '';
        break;
      }
    }
    if (!o.caseId) {
      o.system = sfFpSystem_(chain, '');
      // 사건 후보 — 이름·위 폴더 이름에 든 고객 이름(두 글자 넘게)으로(진행 사건만)
      var hay = [name].concat(chain.slice(0, 4).map(function (p) { return p.name; })).join(' ');
      o.cand = cs.all.filter(function (c) { var n = String(c.고객명 || '').trim(); return n.length >= 2 && !caseClosed_(c) && hay.indexOf(n) !== -1; }).slice(0, 5).map(function (c) { return String(c.id); });
    }
    o.inRoot = chain.some(function (p) { return p.id === rootId; });
    return o;
  });
  return { ok: true, items: items, rootId: rootId, cases: cs.all.filter(function (c) { return String(c.폴더ID || '').trim(); }).map(sfFpCaseOut_) };
}
// 사건 폴더 바로 아래 하위폴더(이름·번호) — 옮길 자리 고르기
function sfFpSubs_(body) {
  var fid = String(body.folderId || '').trim();
  if (!fid && body.caseId) { var cs = sfFpCases_(); cs.all.some(function (c) { if (String(c.id) === String(body.caseId)) { fid = String(c.폴더ID || ''); return true; } return false; }); }
  if (!fid) return { error: '이 사건은 드라이브 폴더가 없습니다.' };
  try {
    var f = DriveApp.getFolderById(fid), it = f.getFolders(), subs = [];
    while (it.hasNext() && subs.length < 80) { var s = it.next(); if (!/^_/.test(s.getName())) subs.push({ id: s.getId(), name: s.getName() }); }
    subs.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    var out = { ok: true, folderId: fid, subs: subs };
    // ensure: PC 파일을 올릴 하위폴더(없으면 만듦 — 「(맨 위)」면 사건 폴더 그대로)
    if (body.ensure != null) {
      var en = String(body.ensure).replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 80);
      out.ensureId = en ? sfFpSubFolder_(f, en, true).getId() : fid;
    }
    return out;
  } catch (e) { return { error: '사건 폴더를 열지 못했습니다: ' + (e && e.message || e) }; }
}
function sfFpFreeName_(folder, name) {
  if (!folder.getFilesByName(name).hasNext() && !folder.getFoldersByName(name).hasNext()) return name;
  var m = /^(.*?)(\.[^.]{1,8})?$/.exec(name), stem = m[1] || name, ext = m[2] || '';
  for (var k = 2; k < 100; k++) { var n = stem + ' (' + k + ')' + ext; if (!folder.getFilesByName(n).hasNext() && !folder.getFoldersByName(n).hasNext()) return n; }
  return stem + ' (' + Date.now() + ')' + ext;
}
function sfFpSubFolder_(caseFolder, sub, make) {
  sub = String(sub || '').trim(); if (!sub) return caseFolder;
  var it = caseFolder.getFoldersByName(sub); if (it.hasNext()) return it.next();
  return make ? caseFolder.createFolder(sub) : null;
}
// dest: {kind:'case', caseId, sub, subId} — 사건(그 하위폴더, 없으면 만듦) / {kind:'out', fromCaseName} — 고객사건/_사건밖으로뺀파일/사건 이름 / {kind:'folder', folderId}
function sfFpDest_(dest, cs) {
  dest = dest || {};
  if (dest.kind === 'folder') { var df = DriveApp.getFolderById(String(dest.folderId)); return { folder: df, label: df.getName(), caseId: '' }; }
  if (dest.kind === 'out') {
    var root = getDefaultFolder(), hold = sfFpSubFolder_(root, FP_OUT_FOLDER_, true);
    var nm = String(dest.fromCaseName || '사건 이름 모름').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
    return { folder: sfFpSubFolder_(hold, nm, true), label: FP_OUT_FOLDER_ + ' › ' + nm, caseId: '' };
  }
  var c = null; cs.all.some(function (x) { if (String(x.id) === String(dest.caseId)) { c = x; return true; } return false; });
  if (!c) throw new Error('보낼 사건을 찾지 못했습니다.');
  if (!String(c.폴더ID || '').trim()) throw new Error('「' + (c.사건명 || '') + '」 사건은 드라이브 폴더가 없습니다.');
  var cf = DriveApp.getFolderById(String(c.폴더ID));
  var f = dest.subId ? DriveApp.getFolderById(String(dest.subId)) : sfFpSubFolder_(cf, dest.sub, true);
  return { folder: f, label: String(c.사건명 || '') + (f.getId() === cf.getId() ? ' (맨 위)' : ' › ' + f.getName()), caseId: String(c.id), caseFolderId: cf.getId() };
}
function sfFpJournal_(caseId, text, cs) {
  if (!caseId) return false;
  var c = null; (cs ? cs.all : sfFpCases_().all).some(function (x) { if (String(x.id) === String(caseId)) { c = x; return true; } return false; });
  if (!c) return false;
  var now = new Date();
  var add = { id: 'log_fp_' + now.getTime() + '_' + Math.floor(Math.random() * 1000), date: Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), text: String(text).slice(0, 300), dueDate: '' };
  try { var up = work_updateCase({ id: c.id, 작업일지: (Array.isArray(c.작업일지) ? c.작업일지 : []).concat([add]) }); c.작업일지 = (Array.isArray(c.작업일지) ? c.작업일지 : []).concat([add]); return !up || up.success !== false; }
  catch (e) { try { console.error('파일 창 처리일지: ' + (e && e.message || e)); } catch (e2) {} return false; }
}
function sfFpNames_(arr) { return arr.length ? ('「' + arr[0] + '」' + (arr.length > 1 ? ' 외 ' + (arr.length - 1) + '개' : '')) : ''; }
function sfFpMove_(body) {
  var list = [].concat(body.items || []).filter(function (x) { return x && /^[\w-]{10,90}$/.test(String(x.id || '')); }).slice(0, 60);
  if (!list.length) return { error: '옮길 파일이 없습니다.' };
  return withLock_(25000, function () {
    var cs = sfFpCases_(), memo = {}, d;
    try { d = sfFpDest_(body.dest, cs); } catch (e) { return { error: (e && e.message) || String(e) }; }
    var destId = d.folder.getId(), destChain = [destId].concat(sfFpChain_(d.folder, memo).map(function (p) { return p.id; }));
    var done = [], fail = [], byCase = {};
    list.forEach(function (x) {
      var g = sfFpGet_(String(x.id)); if (!g) { fail.push({ id: x.id, why: '파일을 찾지 못함' }); return; }
      var it = g.it, name = it.getName(), id = it.getId();
      if (g.folder && cs.byFolder[id]) { fail.push({ id: id, name: name, why: '사건 폴더는 옮기지 않습니다(사건 목록이 이 폴더를 봄)' }); return; }
      if (g.folder && destChain.indexOf(id) !== -1) { fail.push({ id: id, name: name, why: '폴더를 그 안으로 옮길 수 없습니다' }); return; }
      var chain = sfFpChain_(it, memo), fromId = chain[0] ? chain[0].id : '';
      if (fromId === destId) { fail.push({ id: id, name: name, why: '이미 그 폴더에 있습니다' }); return; }
      var fromCase = null; for (var i = 0; i < chain.length; i++) { if (cs.byFolder[chain[i].id]) { fromCase = cs.byFolder[chain[i].id]; break; } }
      var copy = !fromCase && !!sfFpSystem_(chain, '');
      if (copy && g.folder) { fail.push({ id: id, name: name, why: '업무관리자·총괄관리자 안 폴더는 복사하지 않습니다 — 파일을 골라 주세요' }); return; }
      var nn = sfFpFreeName_(d.folder, name);
      try {
        var rec = { id: id, name: name, folder: g.folder, from: fromId, to: destId };
        if (copy) { var cp = it.makeCopy(nn, d.folder); rec.copyId = cp.getId(); rec.newName = nn; }
        else { it.moveTo(d.folder); if (nn !== name) { it.setName(nn); rec.newName = nn; } }
        done.push(rec);
        if (!g.folder && d.caseId) { try { if (typeof tcPdfConvQueue_ === 'function') tcPdfConvQueue_(rec.copyId || id); } catch (e) {} }
        var nm = rec.newName || name;
        if (fromCase) { var k1 = String(fromCase.id); (byCase[k1] = byCase[k1] || { out: [], inn: [], name: fromCase.사건명 }).out.push(nm); }
        if (d.caseId && (!fromCase || String(fromCase.id) !== d.caseId)) (byCase[d.caseId] = byCase[d.caseId] || { out: [], inn: [], name: '' }).inn.push(nm);
        else if (d.caseId && fromCase && String(fromCase.id) === d.caseId) byCase[d.caseId].same = true;
      } catch (e) { fail.push({ id: id, name: name, why: (e && e.message) || String(e) }); }
    });
    if (!done.length) return { ok: false, done: [], fail: fail, error: fail.length ? fail[0].why : '옮긴 것이 없습니다.' };
    var token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    try { CacheService.getScriptCache().put('fp_undo_' + token, JSON.stringify({ at: Date.now(), recs: done }), 21600); } catch (e) {}
    var copies = done.filter(function (r) { return r.copyId; }).length, logs = 0;
    Object.keys(byCase).forEach(function (cid) {
      var b = byCase[cid], t;
      if (b.same && !b.inn.length) t = '[파일 옮김] ' + sfFpNames_(b.out) + ' → ' + d.label;
      else if (b.inn.length && !b.out.length) t = '[파일 가져옴] ' + sfFpNames_(b.inn) + (copies ? '(업무관리자 등에서 복사)' : '') + ' → ' + d.label;
      else t = '[파일 내보냄] ' + sfFpNames_(b.out) + ' → ' + d.label;
      if (sfFpJournal_(cid, t + ' (탐색기 보내기 › 넥스)', cs)) logs++;
    });
    return { ok: true, token: token, dest: d.label, destId: destId, destCaseId: d.caseId, done: done.map(function (r) { return { id: r.copyId || r.id, name: r.newName || r.name, copied: !!r.copyId, renamed: !!r.newName }; }), fail: fail, logs: logs };
  });
}
function sfFpUndo_(body) {
  var token = String(body.token || '').replace(/[^\w]/g, '');
  var raw = token ? CacheService.getScriptCache().get('fp_undo_' + token) : null;
  if (!raw) return { error: '되돌릴 기록이 없습니다(6시간이 지났거나 이미 되돌림).' };
  var rec = JSON.parse(raw), back = 0, fail = [];
  return withLock_(25000, function () {
    rec.recs.forEach(function (r) {
      try {
        if (r.copyId) { DriveApp.getFileById(r.copyId).setTrashed(true); back++; return; }
        var it = r.folder ? DriveApp.getFolderById(r.id) : DriveApp.getFileById(r.id);
        it.moveTo(DriveApp.getFolderById(r.from)); if (r.newName) it.setName(r.name); back++;
      } catch (e) { fail.push((r.name || r.id) + ': ' + ((e && e.message) || e)); }
    });
    CacheService.getScriptCache().remove('fp_undo_' + token);
    return { ok: true, back: back, fail: fail };
  });
}
// PC에서 올린 파일(가져오기)·휴지통 등 화면이 직접 한 일의 처리일지 한 줄
function sfFpLog_(body) {
  var t = String(body.text || '').trim(); if (!t || !body.caseId) return { error: '적을 글이 없습니다.' };
  return { ok: sfFpJournal_(String(body.caseId), t.slice(0, 280) + ' (탐색기 보내기 › 넥스)') };
}
// 글자 뽑기 — 드라이브 무료 글자 읽기(서류 읽기와 같은 ocrFileText_, 0원). PDF·사진만.
function sfFpText_(body) {
  var id = String(body.id || '').trim(); if (!/^[\w-]{10,90}$/.test(id)) return { error: '파일 번호가 없습니다.' };
  try {
    var f = DriveApp.getFileById(id), mt = String(f.getMimeType() || '');
    if (!/pdf|image\//.test(mt)) return { error: 'PDF·사진만 글자를 뽑습니다(이 파일: ' + mt + ')' };
    var text = String(ocrFileText_(id) || '');
    return { ok: true, name: f.getName(), text: text.slice(0, 200000), cut: text.length > 200000 };
  } catch (e) { return { error: '글자를 뽑지 못했습니다: ' + ((e && e.message) || e) }; }
}
