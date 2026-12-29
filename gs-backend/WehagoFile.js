// [2026-12-09 위하고 7단계 뒤쪽·6단계 결산] 세무사님 12-09 「모두 하고 커푸배」 — 계획서 총괄관리자/_기록/위하고_7단계_실제신고_계획서_20261209.html ④⑤⑥
//  · 승인 표: 신고(제출)·결산 전표추가·마감후이월은 세무사님이 한 건마다 [신고]/[승인]을 누르셔야만 커넥터가 누른다(계획 ㉢ 「신고·마감·결제는 늘 세무사님 승인」).
//    승인 표는 서버 캐시에 10분(BKAP_TTL_), 한 번 쓰면 없어진다. 커넥터는 누르기 전에 직통 열쇠로 이 표를 받아 가야 한다(bkwt_conn op=apv) — 표가 없으면 누르지 않는다.
//  · 넥스 도구(BKWT_OPS_)에는 efsubmit·closeadd·yearclose가 없다 — 넥스는 승인 표를 만들 수도, 제출을 시킬 수도 없다.
//  · 인증서 암호·변환파일 비밀번호는 세무사님이 위하고 창에 직접 넣으신다(넥스·Claude는 넣지 않음, 계획 ㉤).
//  · 개발 중 실제 제출 0건: 이 길은 가짜 커넥터(시험 서버)로만 돌려 보았다.
var BKAP_TTL_ = 600;
var BKAP_KINDS_ = { efsubmit: '전자신고 제출', closeadd: '결산 전표추가', yearclose: '마감후이월 마감' };
var BKFILE_KIND_OF_ = { SAVQ0101: 'vat', SWER0101: 'wht', SRER0101: 'inc', SCIH0101: 'corp' };

function bkap_put_(rec) {
  var id = 'ap' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
  rec.id = id; rec.at = Date.now();
  CacheService.getScriptCache().put('bkap_' + id, JSON.stringify(rec), BKAP_TTL_);
  try { if (typeof bkwt_log_ === 'function') bkwt_log_(null, rec.who || '세무사님', '승인', rec.name, BKAP_KINDS_[rec.op] || rec.op, (rec.tax || '') + ' ' + (rec.period || '') + ' — 10분 안 한 번'); } catch (e) {}
  return rec;
}
// 커넥터가 누르기 직전에 받아 간다(한 번만). 이름·종류가 다르면 내주지 않는다.
function bkap_claim_(id, op, name) {
  id = String(id || '').replace(/[^\w]/g, '').slice(0, 20); if (!id) return { ok: false, error: '승인 표 없음' };
  var c = CacheService.getScriptCache(), t = c.get('bkap_' + id), rec = null;
  try { rec = t ? JSON.parse(t) : null; } catch (e) { rec = null; }
  if (!rec) return { ok: false, error: '승인 표가 없거나 10분이 지났습니다 — 진행판에서 다시 승인해 주세요' };
  if (rec.op !== op) return { ok: false, error: '승인한 일이 아닙니다(' + (BKAP_KINDS_[rec.op] || rec.op) + ')' };
  if (name != null && bkwt_nm_(name) !== bkwt_nm_(rec.name)) return { ok: false, error: '승인한 거래처(' + rec.name + ')와 위하고 작업 거래처(' + name + ')가 다릅니다' };
  try { c.remove('bkap_' + id); } catch (e) {}
  return { ok: true, rec: rec };
}

// ④ 신고 승인 — 진행판 「신고 승인」 또는 텔레그램 [신고]. 신고 점검이 다 맞아야만 표를 만든다.
function bkfile_approve_(body) {
  body = body || {};
  var c = bkfile_check_({ key: body.key });
  if (!c.ok) return c;
  if (!c.ready) return { ok: false, error: '신고 점검에 빨간 줄이 있어 승인 표를 만들지 않았습니다 — 먼저 맞추세요', checks: c.checks };
  var kind = BKFILE_KIND_OF_[c.code]; if (!kind) return { ok: false, error: '이 신고 줄은 위하고 전자신고 제출 길이 없습니다' };
  var rec = bkap_put_({ op: 'efsubmit', key: bk_str_(body.key, 200), kind: kind, code: c.code, name: c.name, tax: c.tax, period: c.period, who: String(body.who || '세무사님(진행판)').slice(0, 30) });
  return { ok: true, apv: rec.id, kind: kind, code: c.code, part: c.part, name: c.name, tax: c.tax, period: c.period,
    message: c.name + ' ' + c.period + ' ' + c.tax + ' — 승인 표를 만들었습니다(10분 안, 한 번). 커넥터가 위하고 「홈택스 자동 전자신고」 → 「전자파일 검증」 → 「전자파일 제출」을 누릅니다. 인증서 창이 뜨면 세무사님이 암호를 넣어 주세요.' };
}
// 신고 준비(제작 창 열기)가 끝나면 텔레그램에 승인 카드를 보낸다 — [신고]/[보류]
function bkfile_card_(body) {
  body = body || {};
  var c = bkfile_check_({ key: body.key });
  if (!c.ok || !c.ready) return { ok: false, error: (c && c.error) || '신고 점검이 다 맞지 않아 카드를 보내지 않음' };
  var sid = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  CacheService.getScriptCache().put('bkfc_' + sid, bk_str_(body.key, 200), 21600);
  var x = bkcal_rows_(bk_book_()).filter(function (r) { return r.key === body.key; })[0] || {};
  var amt = String(x.amt || '') === '' ? '' : ' · 낼 세액 ' + Number(String(x.amt).replace(/[^\d.-]/g, '')).toLocaleString('ko-KR') + '원';
  // [2026-12-23 넥스 봇 글 재검토] 맞는 항목(✓)은 수만, △·✗만 적는다. 손 순서와 모든 항목은 [자세히]
  var mark = function (k) { return (k.ok === 1 ? '✓ ' : (k.ok === 0 ? '△ ' : '✗ ')) + k.t; }, off = c.checks.filter(function (k) { return k.ok !== 1; });
  var text = '📨 신고 승인 — ' + c.name + ' ' + c.period + ' ' + c.tax + amt + '\n' + (off.length ? off.map(mark).join('\n') : '점검 ' + c.checks.length + '가지 모두 맞음');
  var more = '📨 ' + c.name + ' ' + c.period + ' ' + c.tax + '\n' + c.checks.map(mark).join('\n') + '\n'
    + '위하고 「' + c.screen + '」 제작 창을 열어 두었습니다. 위하고 창에 변환파일 비밀번호를 넣으신 뒤 [신고]를 누르시면 커넥터가 검증 → 제출을 누릅니다. 인증서 암호는 세무사님이 넣으십니다.';
  CacheService.getScriptCache().put('bkfm_' + sid, more.slice(0, 3500), 21600);
  var sent = typeof tg_send_ === 'function' ? tg_send_(text, { buttons: [[{ text: '신고', data: 'fl|ok|' + sid }, { text: '보류', data: 'fl|no|' + sid }], [{ text: '자세히', data: 'fl|dt|' + sid }]] }) : null;
  return { ok: true, sent: !!(sent && sent.ok !== false) };
}
// 텔레그램 [신고]/[보류] — Telegram.js 단추 갈래 'fl'
function bkfile_tgButton_(parts) {
  var key = CacheService.getScriptCache().get('bkfc_' + String(parts[2] || '').replace(/[^\w]/g, ''));
  if (!key) return { ok: false, text: '시간이 지나 사라졌습니다 — 진행판 「신고 점검」에서 다시' };
  if (parts[1] === 'dt') { // [자세히] — 점검 항목 모두와 손 순서. 단추는 걷지 않는다(keep)
    var more = CacheService.getScriptCache().get('bkfm_' + String(parts[2]).replace(/[^\w]/g, ''));
    if (!more) return { ok: false, text: '시간이 지나 사라졌습니다 — 진행판 「신고 점검」에서 보실 수 있습니다' };
    tg_send_(more, { silent: true }); return { ok: true, keep: true, text: '자세한 글을 보냈습니다' };
  }
  if (parts[1] !== 'ok') { try { CacheService.getScriptCache().remove('bkfc_' + parts[2]); } catch (e) {} return { ok: true, text: '보류했습니다 — 제출하지 않음' }; }
  var a = bkfile_approve_({ key: key, who: '세무사님(텔레그램)' });
  if (!a.ok) return { ok: false, text: a.error };
  var q = bkwt_pending_();
  if (q) return { ok: false, text: '커넥터가 다른 일을 하는 중 — 진행판 「신고 승인」으로 다시' };
  CacheService.getScriptCache().put(BKWT_Q_, JSON.stringify({ id: 'whsub' + Date.now(), op: 'efsubmit', kind: a.kind, apv: a.apv, name: a.name, key: key, who: '세무사님(텔레그램)' }), 120);
  try { CacheService.getScriptCache().remove('bkfc_' + parts[2]); } catch (e) {}
  return { ok: true, text: '승인했습니다 — 커넥터가 제출을 누릅니다. 인증서 창이 뜨면 암호를 넣어 주세요' };
}
// ⑥ 제출 결과 — 커넥터가 누른 뒤 본 것(단계·창 글·읽은 신고상태)을 진행판 줄에 남기고 텔레그램 한 줄. 신고상태가 읽혔으면 bkfile_state_로(제출확인이면 단계 신고).
var BKFILE_STEPS_ = { cert: '인증서 암호를 기다림', verified: '검증 통과', 'verify-error': '검증 오류', submitted: '제출 누름', 'submit-error': '제출 오류', stopped: '멈춤', 'no-auto': '자동 제출 단추 없음' };
function bkfile_result_(body) {
  body = body || {};
  var key = bk_str_(body.key, 200), step = String(body.step || ''), txt = String(body.text || '').replace(/\s+/g, ' ').slice(0, 200);
  if (!BKFILE_STEPS_[step]) return { ok: false, error: '모르는 단계(' + step.slice(0, 20) + ')' };
  var out = { ok: true, step: step };
  if (key) {
    out = withLock_(15000, function () {
      var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
      if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
      var note = '위하고 제출 ' + BKFILE_STEPS_[step] + ' ' + bkwt_now_().slice(5) + (txt ? '(' + txt.slice(0, 80) + ')' : '');
      y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 제출') !== 0; })).join(' / ').slice(0, 1000);
      y.updated = bk_today_(); y.by = '커넥터';
      var at = y._row; delete y._row; bkcal_put_(sh, at, y);
      try { bkwt_log_(b2, '커넥터', '제출 단계', y.name, BKFILE_STEPS_[step], txt); } catch (e) {}
      return { ok: true, step: step, row: y };
    });
  }
  if (out.ok && body.state && BKFILE_STATES_.indexOf(String(body.state)) >= 0 && key) { var s = bkfile_state_({ key: key, state: body.state, by: '커넥터' }); out.state = s.ok ? s.state : ''; out.staged = !!(s && s.staged); }
  try { if (typeof tg_send_ === 'function' && (step !== 'verified')) tg_send_((step === 'cert' ? '🔐 ' : step === 'submitted' ? '✅ ' : '⚠ ') + (body.name || '') + ' 위하고 전자신고 — ' + BKFILE_STEPS_[step] + (txt ? '\n' + txt : '') + (step === 'cert' ? '\n위하고 창에서 인증서 암호를 넣어 주세요.' : '') + (out.state ? '\n신고상태: ' + out.state : ''), { silent: step !== 'cert' }); } catch (e) {}
  return out;
}

// ---- 6단계 결산 — 위하고 결산자료입력(SACL0101) 읽기 → 진행판 줄에 적기, 전표추가·마감후이월은 승인 표로만 ----
//  결산자료입력 표 칸: 과목|결산분개|결산정리사항|결산금액(합계) (위하고 화면 사전 12-09). 읽기만 — 금액을 넣거나 저장하지 않는다.
function bkclose_wh_(body) {
  body = body || {};
  var key = bk_str_(body.key, 200), grids = (body.read && body.read.grids) || body.grids || [];
  var g = null; for (var i = 0; i < grids.length; i++) { var colTxt = (grids[i].cols || []).join('|'); if (/과목/.test(colTxt) && /결산분개/.test(colTxt)) { g = grids[i]; break; } }
  if (!g) return { ok: false, error: '위하고 결산자료입력 표(과목·결산분개·결산금액)를 찾지 못했습니다 — 화면이 열려 있는지 보세요' };
  var cols = g.cols || [], ci = function (re) { for (var j = 0; j < cols.length; j++) if (re.test(cols[j])) return j; return -1; };
  var iN = ci(/과목/), iJ = ci(/결산분개/), iS = ci(/결산정리/), iT = ci(/결산금액/);
  var num = function (v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };
  var rows = (g.rows || []).map(function (r) { return { item: String(r[iN] || '').trim(), journal: iJ >= 0 ? num(r[iJ]) : 0, adj: iS >= 0 ? num(r[iS]) : 0, total: iT >= 0 ? num(r[iT]) : 0 }; }).filter(function (r) { return r.item; });
  var adj = rows.filter(function (r) { return r.adj; }), sumAdj = adj.reduce(function (a, r) { return a + r.adj; }, 0);
  var watch = ['감가상각비', '퇴직급여', '대손상각비', '기말재고', '기말상품', '법인세'], miss = watch.filter(function (w) { return rows.some(function (r) { return r.item.indexOf(w) >= 0; }) && !rows.some(function (r) { return r.item.indexOf(w) >= 0 && (r.adj || r.journal); }); });
  var note = '위하고 결산자료입력 읽음 ' + bkwt_now_().slice(5) + ' — 결산정리 ' + adj.length + '과목 ' + sumAdj.toLocaleString('ko-KR') + '원' + (miss.length ? ' · 빈 과목 ' + miss.join('·') : '');
  var saved = false;
  if (key) {
    var w = withLock_(15000, function () {
      var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
      if (!y) return { ok: false };
      y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 결산자료입력') !== 0; })).join(' / ').slice(0, 1000);
      if (miss.length) y.check = (String(y.check || '').split(' / ').filter(function (s) { return s && s.indexOf('결산 빈 과목') !== 0; }).concat(['결산 빈 과목: ' + miss.join('·')])).join(' / ').slice(0, 500);
      y.updated = bk_today_(); y.by = '세무사님';
      var at = y._row; delete y._row; bkcal_put_(sh, at, y); return { ok: true, row: y };
    });
    saved = !!(w && w.ok);
  }
  try { bkwt_log_(null, '세무사님', '결산 읽기', body.name || '', '결산자료입력', note); } catch (e) {}
  return { ok: true, rows: rows, adj: adj, sumAdj: sumAdj, miss: miss, saved: saved, message: note + (miss.length ? ' — 빈 과목은 결산정리 금액을 넣을지 보세요(넥스는 금액을 넣지 않음)' : '') };
}
// 결산 전표추가·마감후이월 승인 — 진행판 「승인」만. 결산자료입력을 읽은 줄이어야 한다.
function bkclose_approve_(body) {
  body = body || {};
  var op = String(body.op || ''); if (op !== 'closeadd' && op !== 'yearclose') return { ok: false, error: '승인할 일은 결산 전표추가(closeadd)·마감후이월(yearclose)뿐' };
  var key = bk_str_(body.key, 200), x = bkcal_rows_(bk_book_()).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^(법인세 신고|종합소득세 확정신고)/.test(x.tax)) return { ok: false, error: '결산 승인은 법인세·종합소득세 줄에서만(' + x.tax + ')' };
  if (String(x.read || '').indexOf('위하고 결산자료입력 읽음') < 0) return { ok: false, error: '위하고 결산자료입력을 먼저 읽으세요(줄의 「위하고 결산」)' };
  if (op === 'yearclose' && String(x.read || '').indexOf('위하고 결산 전표추가') < 0) return { ok: false, error: '마감후이월은 결산 전표추가를 마친 뒤에' };
  var rec = bkap_put_({ op: op, key: key, name: x.name, tax: x.tax, period: x.period, who: '세무사님(진행판)' });
  return { ok: true, apv: rec.id, op: op, name: x.name, message: x.name + ' — ' + BKAP_KINDS_[op] + ' 승인 표(10분 안, 한 번)' };
}
var BKCLOSE_STEPS_ = { added: '결산 전표추가 누름', closed: '마감후이월 마감 누름', asked: '확인 창에서 멈춤', stopped: '멈춤' };
function bkclose_result_(body) {
  body = body || {};
  var key = bk_str_(body.key, 200), step = String(body.step || ''), txt = String(body.text || '').replace(/\s+/g, ' ').slice(0, 160);
  if (!BKCLOSE_STEPS_[step]) return { ok: false, error: '모르는 단계' };
  return withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    var tag = step === 'added' ? '위하고 결산 전표추가' : step === 'closed' ? '위하고 마감후이월' : '위하고 결산 멈춤';
    y.read = [tag + ' ' + bkwt_now_().slice(5) + (txt ? '(' + txt.slice(0, 80) + ')' : '')].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf(tag) !== 0; })).join(' / ').slice(0, 1000);
    y.updated = bk_today_(); y.by = '커넥터';
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    try { bkwt_log_(b2, '커넥터', '결산', y.name, BKCLOSE_STEPS_[step], txt); } catch (e) {}
    return { ok: true, step: step, row: y };
  });
}
