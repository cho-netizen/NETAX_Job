// ============================================================
// [2026-12-23 차례 4] netax.kr 창구 「받을 서류」·「내가 보낸 서류」 — 계획서 총괄관리자/_기록/이음챗_자문예약_자료창구_계획서_20261217.html 2-마·7절 차례 4
//  세무사님 「권장대로 하자」(㉩ 받을 서류 목록을 고객 화면에 둠 · ㉯ 항목마다 내기) → 「완전 자동모드로 만들고 커푸배하라」
// ------------------------------------------------------------
//  · 고객에게 보이는 것은 세무사님이 「서류요청」으로 그 방에 실제로 보내신 항목뿐이다. 장부·규칙이 올린 제안, 메모, 사건 번호는 싣지 않는다.
//  · 사건 줄 증빙목록(요청자료) 항목에 두 칸을 더한다 — 보임: [{ 방, 날, 글 }] / 고객냄: [{ 방, 날, 수, 묶음 }]. 확보됨·받음 칸은 바꾸지 않는다(「확보완료」는 세무사님).
//  · 상태 셋: 아직 → 냄 · 확인 전(고객이 그 항목으로 냈거나 GAS가 종류를 맞춰 「받음」) → 확인함(확보됨).
//  · 공동 의뢰인은 각자 방 — 요청을 보낸 방에만 보인다(1인 1방). 읽기(eum_docs)는 관리 서버도 같은 함수로 답한다(쓰기 없음).
// ============================================================
var EUM_DOCS_TAX_ = { transfer: '양도소득세', gift: '증여세', inheritance: '상속세', objection: '불복', vat: '부가가치세', income: '종합소득세', corp: '법인세', business: '사업자 세금', jong: '종합부동산세' };
function eumDocsDay_(t) { return Utilities.formatDate(new Date(Number(t || eumNow_())), 'Asia/Seoul', 'yyyy-MM-dd'); }
function eumDocsArr_(v) { return Array.isArray(v) ? v : []; }
function eumDocsSeenIn_(e, pid) { return !!e && e.source === 'requested' && eumDocsArr_(e.보임).some(function (v) { return v && v.방 === pid; }); }
// 고객이 알아보는 사건 이름 — 「상속세 신고 — ○○ 님 사건」
function eumDocsCaseName_(c) {
  var tax = EUM_DOCS_TAX_[String(c.세목 || '')] || '', kind = String(c.업무유형 || '').trim(), who = String(c.납세자 || c.고객명 || '').replace(/\([^)]*\)/g, '').trim();
  return ((tax + ' ' + kind).trim() || '맡기신 일') + (who ? ' — ' + who + ' 님 사건' : '');
}
function eumDocsState_(e) { return String(e.status || '') === '확보됨' ? 'ok' : (eumDocsArr_(e.고객냄).length || e.받음) ? 'sent' : 'todo'; }
function eumDocsSentDay_(e) { var a = eumDocsArr_(e.고객냄), l = a[a.length - 1]; return String((l && l.날) || (e.받음 && e.받음.at) || ''); }
// 고객 화면 목록(eum_docs) — 받을 서류 + 내가 보낸 서류
function eumDocsPub_(au) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var todo = 0, cases = [], got = {}; // got[글 번호] = 그 글로 낸 항목이 모두 확인됨
  eumCasesOf_(rr.room.고객ID).own.forEach(function (c) {
    var items = eumDocsArr_(c.증빙목록).filter(function (e) { return eumDocsSeenIn_(e, au.pid); }).map(function (e) {
      var st = eumDocsState_(e); if (st === 'todo') todo++;
      if (st === 'ok') eumDocsArr_(e.고객냄).forEach(function (s) { if (s.글) got[s.글] = 1; });
      return { id: String(e.id || ''), label: String(e.label || ''), state: st, day: st === 'todo' ? '' : eumDocsSentDay_(e) };
    });
    if (items.length) cases.push({ name: eumDocsCaseName_(c), items: items });
  });
  var mine = [];
  eumRows_(EUM_M_, EUM_MH_).rows.forEach(function (m) {
    if (m.pid !== au.pid || m.누가 !== 'c') return;
    eumJson_(m.파일, []).forEach(function (f, i) { if (f && f.fid) mine.push({ id: m.mid, idx: i, name: String(f.name || ''), kind: eumFileKind_(f), at: Number(m.때), item: String(f.item || ''), state: got[m.mid] ? 'ok' : (m.사건ID && !f.hold ? 'case' : '') }); });
  });
  mine.sort(function (a, b) { return b.at - a.at; });
  return { ok: true, todo: todo, cases: cases, mine: mine.slice(0, 200) };
}
// 고객이 고른 항목 → 그 사건과 항목(그 방에 보인 것·아직 확인 안 한 것만). 지우셨거나 끝난 사건이면 null
function eumDocsFind_(room, itemId) {
  var out = null; if (!itemId) return null;
  eumCasesOf_(room.고객ID).own.forEach(function (c) { eumDocsArr_(c.증빙목록).forEach(function (e) { if (!out && String(e.id) === String(itemId) && eumDocsSeenIn_(e, room.pid)) out = { c: c, e: e }; }); });
  return out;
}
// 증빙목록 고치기 — 지금 사건 줄을 읽어 고치고, 그 사이 다른 저장이 있었으면(수정일이 다르면) 새 줄로 다시 고친다. fn(항목) → 바뀐 항목 또는 null
function eumDocsPatch_(caseId, fn) {
  var c = null; eumCases_().forEach(function (x) { if (String(x.id) === String(caseId)) c = x; });
  for (var i = 0; c && i < 4; i++) {
    var n = 0, list = eumDocsArr_(c.증빙목록).map(function (e) { var x = e ? fn(e) : null; if (x) n++; return x || e; });
    if (!n) return 0;
    var wb = typeof WORK_WRITE_BY_ !== 'undefined' ? WORK_WRITE_BY_ : null, r;
    try { if (wb !== null) WORK_WRITE_BY_ = 'GAS'; r = work_updateCase({ id: c.id, 증빙목록: list, 기대수정일: c.수정일 }); } finally { if (wb !== null) WORK_WRITE_BY_ = wb; }
    if (r && r.success !== false) return n;
    if (!r || !r.conflict) throw new Error((r && (r.message || r.error)) || '사건 줄을 저장하지 못했습니다');
    Utilities.sleep(300); c = null; eumCases_().forEach(function (x) { if (String(x.id) === String(caseId)) c = x; });
  }
  throw new Error('사건 줄이 계속 바뀌어 저장하지 못했습니다');
}
// 고객이 항목으로 냄 — 같은 묶음(한 번에 고른 여러 장)은 한 줄로 센다
function eumDocsSent_(caseId, itemId, pid, batch, mid) {
  return eumDocsPatch_(caseId, function (e) {
    if (String(e.id) !== String(itemId)) return null;
    var a = eumDocsArr_(e.고객냄).slice(), l = a[a.length - 1];
    if (l && batch && l.묶음 === batch && l.방 === pid) a[a.length - 1] = Object.assign({}, l, { 수: Number(l.수 || 1) + 1 });
    else a.push({ 방: pid, 날: eumDocsDay_(), 수: 1, 묶음: batch || '', 글: mid || '' });
    return Object.assign({}, e, { 고객냄: a.slice(-20) });
  });
}
// 세무사님 화면(eum_admin docShown) — 서류 요청 글이 실제로 나간 뒤 그 항목들을 「이 방에 보임」으로
function eumDocsShown_(b) {
  var pid = String(b.pid || ''), ids = eumDocsArr_(b.items).map(String), rr = eumRoom_(pid); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  if (!ids.length) return { success: false, error: '고른 서류가 없습니다.' };
  if (!eumCasesOf_(rr.room.고객ID).own.some(function (c) { return String(c.id) === String(b.caseId); })) return { success: false, error: '이 방에 이어진 진행 중인 사건이 아닙니다.' };
  var day = eumDocsDay_();
  var n = eumDocsPatch_(b.caseId, function (e) {
    if (e.source !== 'requested' || ids.indexOf(String(e.id)) === -1) return null;
    var x = Object.assign({}, e, { 보임: eumDocsArr_(e.보임).filter(function (v) { return v && v.방 !== pid; }).concat([{ 방: pid, 날: day, 글: String(b.mid || '') }]) });
    delete x.제안; delete x.제안때; // 고객에게 보내셨으면 더는 제안이 아니라 요청자료
    return x;
  });
  return { success: true, shown: n };
}
// 요청 글을 회수하시면 그 글로 보인 항목도 고객 목록에서 걷는다(이미 낸 것은 그대로 보임)
function eumDocsUnshow_(pid, mids) {
  var rr = eumRoom_(pid), n = 0; if (!rr || !mids || !mids.length) return 0;
  var hit = function (e) { return eumDocsArr_(e.보임).some(function (v) { return v && v.방 === pid && v.글 && mids.indexOf(String(v.글)) !== -1; }) && !eumDocsArr_(e.고객냄).length; };
  eumCasesOf_(rr.room.고객ID).own.forEach(function (c) {
    if (!eumDocsArr_(c.증빙목록).some(hit)) return;
    n += eumDocsPatch_(c.id, function (e) { return hit(e) ? Object.assign({}, e, { 보임: e.보임.filter(function (v) { return v.방 !== pid; }) }) : null; });
  });
  return n;
}
// 세무사님 방 머리 「받을 서류 ○ 남음 · 낸 것 ○」 — 방 읽기가 이미 읽은 사건들로 센다
function eumDocsLeft_(own, pid) {
  var o = { n: 0, todo: 0, sent: 0 };
  (own || []).forEach(function (c) { eumDocsArr_(c.증빙목록).forEach(function (e) { if (!eumDocsSeenIn_(e, pid)) return; o.n++; var s = eumDocsState_(e); if (s === 'todo') o.todo++; else if (s === 'sent') o.sent++; }); });
  return o.n ? o : undefined;
}
