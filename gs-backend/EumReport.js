// [2026-12-23 창구 차례 5] netax.kr 창구 「받은 보고서」·「보기만」 — 계획서 총괄관리자/_기록/이음챗_자문예약_자료창구_계획서_20261217.html 2절 바(㉪·㉬·㉭ (나)·㉲).
//  📤 발행(보고서 탭)·📎 파일 보내기의 「보기만」이 부르는 길. 고객에게 가는 것은 두 가지뿐이다.
//   · 파일로 보냄 — 완성본 PDF의 그때 판을 「보고서/_보낸 판」에 사본으로 떠서 보낸다(「보고서」 폴더의 PDF는 다시 만들면 내용이 바뀌므로, 고객이 받은 판은 따로 남긴다)
//   · 보기만 — 원본 파일은 고객 기기로 가지 않는다. 세무사님 화면이 쪽마다 그림으로 바꿔 「보고서/_보기만/문서 이름/」에 올리고, 고객이 열 때마다
//     본인 확인·생년월일·기한·거둠을 보고 쪽 그림만 몇 장씩 내준다. 기한이 지나거나 거두시거나 글을 회수하시면 그 뒤로는 한 장도 안 나간다.
//  열람 기록은 새 탭 「이음챗_열람」에 한 줄씩, 세무사님 화면에 보일 셈(횟수·처음·마지막)은 그 글의 파일 칸에 같이 둔다(방을 열 때 시트를 더 읽지 않게).
//  AI를 부르지 않는다(0원).
var EUM_O_ = '이음챗_열람', EUM_OH_ = ['oid', '때', 'pid', 'mid', '몇째', '갈래', '이름'];
var EUM_VIEW_DIR_ = '_보기만', EUM_SENT_DIR_ = '_보낸 판', EUM_VIEW_MAX_ = 80, EUM_VIEW_DAYS_ = 30, EUM_PAGE_CHUNK_ = 3 * 1024 * 1024;
function eumViewUntil_(days) { // 오늘부터 days일째 되는 날의 끝(한국 시각)
  var n = Math.max(1, Math.min(365, Math.round(Number(days) || EUM_VIEW_DAYS_))), d = Utilities.formatDate(new Date(eumNow_() + n * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  return new Date(d + 'T23:59:59+09:00').getTime();
}
function eumViewState_(f) { var v = f && f.view; return !v ? '' : v.off ? 'off' : Number(v.until || 0) < eumNow_() ? 'over' : 'on'; }
function eumReportCase_(caseId) { var c = null; if (caseId) eumCases_().forEach(function (x) { if (String(x.id) === String(caseId)) c = x; }); return c; }
// 검토서는 내부 문서 — 이름이 검토서면 이 길로 나가지 않는다(화면도 막지만 서버에서 한 번 더)
function eumReportInner_(name) { return /^\s*(종합검토서|개별검토서|내부보고서|검토서)/.test(String(name || '')); }
// 보내기 전 확인 — 방·사건·이름
function eumReportWho_(b) {
  var rr = eumRoom_(String(b.pid || '')); if (!rr) return { error: '그 대화방을 찾지 못했습니다.' };
  var name = eumSafeName_(String(b.name || '')).replace(/\.(md|html?|docx?)$/i, ''); if (!name) return { error: '보낼 문서 이름이 없습니다.' };
  if (!/\.pdf$/i.test(name)) name += '.pdf';
  if (b.rep && eumReportInner_(name)) return { error: '검토서는 내부 문서라 고객에게 보낼 수 없습니다.' };
  var c = null;
  if (b.caseId) {
    c = eumReportCase_(b.caseId); if (!c) return { error: '그 사건을 찾지 못했습니다(완료됐거나 지워졌을 수 있음).' };
    if (b.rep && !(eumAdmForCase_({ caseId: b.caseId }).rooms || []).some(function (r) { return r.pid === rr.room.pid; })) return { error: '「' + rr.room.이름 + '」 님은 이 사건에 이어진 분이 아닙니다. 받는 분을 다시 골라 주세요.' };
  }
  return { rr: rr, c: c, name: name };
}
function eumReportDir_(w, sub) { // 사건이면 「보고서」, 사건 없는 분이면 「1 상담사건/이음챗 보낸 파일」 아래
  var up = w.c && w.c.폴더ID ? reportFolderOf_(DriveApp.getFolderById(String(w.c.폴더ID)), true) : getOrCreateSubfolder_(getConsultSharedFolder_(), '이음챗 보낸 파일');
  return getOrCreateSubfolder_(up, sub);
}
// 쪽 그림 올리기 — 화면이 몇 장씩 나눠 부른다. 첫 번은 set 없이 불러 새 자리를 받고, 이어서는 그 자리로
function eumAdmReportPages_(b) {
  var w = eumReportWho_(b); if (w.error) return { success: false, error: w.error };
  var pages = Array.isArray(b.pages) ? b.pages : [], from = Math.max(0, Number(b.from || 0)), folder;
  if (!pages.length || from + pages.length > EUM_VIEW_MAX_) return { success: false, error: pages.length ? '보기만은 ' + EUM_VIEW_MAX_ + '쪽까지 보낼 수 있습니다. 「파일로 보냄」으로 보내 주세요.' : '쪽 그림이 비어 있습니다.' };
  if (pages.some(function (p) { return !eumSignB64Ok_(p, 4 * 1024 * 1024); })) return { success: false, error: '쪽 그림이 비었거나 너무 큽니다.' };
  if (b.set) { folder = eumViewFolder_(b.set); if (!folder) return { success: false, error: '쪽 그림을 둘 자리를 찾지 못했습니다. 다시 보내 주세요.' }; }
  else folder = getOrCreateSubfolder_(eumReportDir_(w, EUM_VIEW_DIR_), w.name.replace(/\.pdf$/i, '')).createFolder(eumSafeName_(String(w.rr.room.이름 || '')) + '_' + eumSignStamp_(eumNow_()) + '_' + eumId_('v').slice(-4));
  pages.forEach(function (p, i) { folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(p)), 'image/jpeg', ('00' + (from + i + 1)).slice(-3) + '.jpg')); });
  return { success: true, set: folder.getId(), n: from + pages.length };
}
// 「_보기만/문서 이름/○」 자리인가 — 다른 폴더의 그림을 고객에게 내주는 길로 쓰이지 않게
function eumViewFolder_(id) {
  try {
    var f = DriveApp.getFolderById(String(id)), p1 = f.getParents(); if (!p1.hasNext()) return null;
    var p2 = p1.next().getParents(); return p2.hasNext() && p2.next().getName() === EUM_VIEW_DIR_ ? f : null;
  } catch (e) { return null; }
}
// 보내기 — how: 'file'(fileId = 「보고서」의 PDF) / 'view'(set = 올린 쪽 그림 자리, days = 기간)
function eumAdmReportSend_(b) {
  var w = eumReportWho_(b); if (w.error) return { success: false, error: w.error };
  var f;
  if (b.how === 'view') {
    var folder = eumViewFolder_(b.set), n = Number(b.n || 0); if (!folder) return { success: false, error: '쪽 그림이 아직 올라가지 않았습니다. 다시 보내 주세요.' };
    var got = [], it = folder.getFiles(); while (it.hasNext()) { var g = it.next(); got.push([g.getName(), g.getId()]); }
    got.sort(function (x, y) { return x[0] < y[0] ? -1 : 1; });
    if (!got.length || got.length !== n) return { success: false, error: '쪽 그림이 다 올라가지 않았습니다(' + got.length + ' / ' + n + '쪽). 다시 보내 주세요.' };
    f = { name: w.name, mime: 'application/pdf', view: { until: eumViewUntil_(b.days), off: 0, pages: got.map(function (x) { return x[1]; }) } };
    if (b.fileId) f.src = String(b.fileId);
  } else {
    var src = DriveApp.getFileById(String(b.fileId || '')), size = src.getSize();
    if (src.getMimeType() !== 'application/pdf') return { success: false, error: 'PDF가 아닙니다. 다시 보내 주세요.' };
    if (size > 10 * 1024 * 1024) return { success: false, error: 'PDF가 10MB를 넘어 고객 화면에서 열리지 않습니다. 「보기만」으로 보내거나 쪽을 줄여 주세요.' };
    var copy = src.makeCopy(w.name.replace(/\.pdf$/i, '') + '_' + eumSignStamp_(eumNow_()) + '.pdf', eumReportDir_(w, EUM_SENT_DIR_));
    f = { fid: copy.getId(), name: w.name, mime: 'application/pdf', size: size };
  }
  if (b.rep) f.rep = 1;
  var r = eumAdmReply_({ pid: b.pid, text: String(b.text || ''), files: [f], caseId: b.caseId, via: 'rep' });
  if (!r || !r.success) return r;
  r.closed = eumViewCloseOld_(b.pid, w.name, r.id); // 같은 이름을 다시 보내면 앞의 보기만 판은 닫는다(최신 판만 열림)
  r.until = f.view ? f.view.until : 0; r.who = String(w.rr.room.이름 || '');
  eumVerBump_(b.pid);
  return r;
}
// 그 글의 파일 칸 하나를 고쳐 적는다 — fn(f, m)이 바꾼 것이 있으면 true
function eumFilePatch_(pid, pick, fn) {
  return withLockStrict_(10000, function () {
    var M = eumRows_(EUM_M_, EUM_MH_), n = 0;
    M.rows.forEach(function (m) {
      if (m.pid !== String(pid) || m.누가 !== 't' || !pick(m)) return;
      var fs = eumJson_(m.파일, []), ch = 0; fs.forEach(function (f, i) { if (f && fn(f, i, m)) ch++; });
      if (ch) { m.파일 = JSON.stringify(fs); eumPut_(M.sh, EUM_MH_, m); n += ch; }
    });
    return n;
  });
}
function eumViewCloseOld_(pid, name, keep) {
  var k = String(name).trim().toLowerCase(), now = eumNow_();
  try { return eumFilePatch_(pid, function (m) { return String(m.mid) !== String(keep) && String(m.파일 || '').indexOf('"view"') !== -1; }, function (f) { if (!f.view || f.view.off || String(f.name || '').trim().toLowerCase() !== k) return false; f.view.off = now; f.view.why = 'new'; return true; }); }
  catch (e) { try { console.error('앞 판 닫기: ' + (e && e.message || e)); } catch (e2) {} return -1; }
}
// 기간 늘리기(닫은 것·지난 것은 다시 열림) / 보기 닫기
function eumAdmViewSet_(b, close) {
  var idx = Number(b.idx || 0), until = close ? 0 : eumViewUntil_(b.days);
  var n = eumFilePatch_(b.pid, function (m) { return String(m.mid) === String(b.id); }, function (f, i) { if (i !== idx || !f.view) return false; if (close) { f.view.off = eumNow_(); delete f.view.why; } else { f.view.until = until; f.view.off = 0; delete f.view.why; } return true; });
  if (!n) return { success: false, error: '「보기만」으로 보낸 글을 찾지 못했습니다. 방을 다시 열어 주세요.' };
  eumVerBump_(b.pid);
  return { success: true, until: until, closed: close ? 1 : 0 };
}
// 고객이 열었음 — 기록 한 줄 + 그 글의 셈. 못 적어도 여는 것은 막지 않는다
function eumOpenNote_(au, msg, idx, f, kind) {
  if (msg.누가 !== 't') return;
  var now = eumNow_();
  try { eumAdd_(eumSheet_(EUM_O_, EUM_OH_), EUM_OH_, { oid: eumId_('o'), 때: now, pid: au.pid, mid: msg.mid, 몇째: idx, 갈래: kind, 이름: String(f.name || '') }); } catch (e) {}
  try { eumFilePatch_(au.pid, function (m) { return m.mid === msg.mid; }, function (x, i) { if (i !== idx) return false; var o = x.op || { n: 0, a: now }; x.op = { n: Number(o.n || 0) + 1, a: Number(o.a || now), z: now }; return true; }); } catch (e) {}
}
// 고객이 「보기만」을 엶 — 쪽 그림을 from쪽부터 몇 장씩(한 번에 약 3MB). 원본은 어느 길로도 안 나간다
function eumPage_(au, b) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var msg = null; eumRows_(EUM_M_, EUM_MH_).rows.forEach(function (m) { if (m.mid === String(b.id) && m.pid === au.pid && m.누가 === 't') msg = m; });
  var idx = Number(b.idx || 0), f = msg ? eumJson_(msg.파일, [])[idx] : null;
  if (!f || !f.view) return { ok: false, gone: true, message: '보고서를 찾지 못했습니다. 세무사가 거두었을 수 있습니다.' };
  var st = eumViewState_(f), vw = eumPubRep_(f, {}).view;
  if (st === 'off') return { ok: false, gone: true, view: vw, message: f.view.why === 'new' ? '새로 보낸 판이 있어 이 판은 닫혔습니다. 아래 새 판을 열어 주세요.' : '세무사가 보기를 닫은 보고서입니다. 더 보셔야 하면 글을 남겨 주세요.' };
  if (st === 'over') return { ok: false, gone: true, view: vw, message: '보기 기간이 지났습니다. 더 보셔야 하면 글을 남겨 주세요.' };
  var gate = eumDobGate_(au, rr, b); if (gate) return gate;
  var ids = f.view.pages || [], from = Math.max(0, Math.floor(Number(b.from || 0))), out = [], sum = 0;
  for (var i = from; i < ids.length && (i === from || sum < EUM_PAGE_CHUNK_); i++) { var by = DriveApp.getFileById(String(ids[i])).getBlob().getBytes(); sum += by.length; out.push(Utilities.base64Encode(by)); }
  if (!from) eumOpenNote_(au, msg, idx, f, '보기만');
  return { ok: true, name: String(f.name || ''), total: ids.length, from: from, pages: out, view: vw };
}
// 고객 화면에 나가는 파일 한 칸(eumPub_) — 원본 번호·쪽 그림 번호는 절대 안 나간다
function eumPubRep_(f, o) {
  if (f.rep) o.rep = 1;
  if (f.view) o.view = { until: Number(f.view.until || 0), n: (f.view.pages || []).length, off: f.view.off ? (f.view.why === 'new' ? 2 : 1) : 0 };
  return o;
}
// 세무사님 화면에 나가는 파일 한 칸(eumAdmMsg_) — 쪽 번호 목록은 빼고 쪽 수만, 이름을 누르면 우리 쪽 원본 PDF가 열리게
function eumAdmRep_(f) { if (f && f.view) { f.view = { until: Number(f.view.until || 0), n: (f.view.pages || []).length, off: Number(f.view.off || 0), why: f.view.why }; f.fid = f.src || ''; } return f; }
