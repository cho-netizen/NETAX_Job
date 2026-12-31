// DiagNote.js — [2026-12-31] 진단이 나중에 읽을 쪽지. 세무사님 「권장대로 시행하라」(종합진단 계획서 3차례)
//  보고서 저장·AI 비용 기록 자리에서 부르는 짧은 함수와 아침 브리핑에 낼 두 줄만 둔다. 큰 진단 코드(Diag.js)는 묶음에 있어 저장 때마다 받아오지 않게 따로 뗐다.
//  글·이름·금액은 적지 않는다(파일 번호·사건 번호·수만). 적다가 실패해도 저장은 그대로 끝난다 — 실패는 기록으로 드러낸다. AI를 부르지 않는다(0원).
//  시험: node tools/diag-check.js

var DGN_PRE_ = 'DG_NOTE_', DGN_KEEP_ = 9, DGN_MAX_ = 60, DGN_FREE_GAP_MS_ = 60000;
var DGN_ALERT_PROP_ = 'DIAG_ALERT', DGN_BAD_PROP_ = 'DIAG_BAD';
var DGN_FREE_FAIL_ = 0; // 이 실행에서 무료 AI가 못 답한 때

function dg_noteDay_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyyMMdd'); }
function dg_notePut_(fn) {
  try {
    withLockStrict_(5000, function () {
      var p = PropertiesService.getScriptProperties(), key = DGN_PRE_ + dg_noteDay_(Date.now()), raw = p.getProperty(key), o = null;
      if (raw) { try { o = JSON.parse(raw); } catch (e) { o = { 깨짐: 1 }; } }
      else {
        var old = DGN_PRE_ + dg_noteDay_(Date.now() - DGN_KEEP_ * 86400000);
        p.getKeys().forEach(function (k) { if (k.indexOf(DGN_PRE_) === 0 && k < old) p.deleteProperty(k); });
      }
      o = o || {}; o.s = o.s || []; o.f = o.f || []; fn(o); p.setProperty(key, JSON.stringify(o));
    });
  } catch (e) { console.error('진단 쪽지를 적지 못함: ' + (e && e.message || e)); }
}
// 넥스가 보고서를 저장한 직후 — [파일, 사건, 없는 인용, 못 찾은 인용, 저장본에 없는 세액, 계산 저장본 수]. 못 맞댄 것은 -1. 같은 파일을 다시 저장하면 뒤의 것만
function dg_noteSave_(fileId, caseId, cite) {
  if (!fileId || !caseId) return;
  var n = cite && !cite.error ? cite.수 : null, t = cite && cite.tax, row = [String(fileId), String(caseId), n ? n.bad || 0 : -1, n ? (n.warn || 0) + (n.unk || 0) : -1, t ? t.없음.length : -1, t ? t.저장본수 || 0 : 0];
  dg_notePut_(function (o) {
    o.s = o.s.filter(function (x) { return x[0] !== row[0]; });
    if (o.s.length >= DGN_MAX_) { o.넘침 = (o.넘침 || 0) + 1; return; }
    o.s.push(row);
  });
}
function dg_noteFreeFail_() { DGN_FREE_FAIL_ = Date.now(); }
// 유료 비용을 적을 때마다 — 바로 앞(60초)에서 무료 AI가 막혔으면 넘어간 것으로 적는다. 넥스 자신의 대화는 무료에서 넘어온 것이 아니라 뺀다
function dg_noteCost_(kind) {
  if (!DGN_FREE_FAIL_ || Date.now() - DGN_FREE_FAIL_ > DGN_FREE_GAP_MS_ || /^넥스/.test(String(kind || ''))) return;
  DGN_FREE_FAIL_ = 0;
  dg_notePut_(function (o) { if (o.f.length < 40) o.f.push([Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm'), String(kind || '그 밖').slice(0, 20)]); });
}

// ---------- 아침 브리핑 ----------
// { top: 답을 기다리는 급한 알림(맨 위), bad: 밤 점검 줄에 넣을 것 }
function dg_brief_(now) {
  now = now || Date.now();
  var p = PropertiesService.getScriptProperties(), out = { top: [], bad: [] }, al, b;
  if (!p.getProperty('DIAG_SHEET_ID') || String(p.getProperty('DIAG_OFF') || '') === '1') return out;
  try { al = JSON.parse(p.getProperty(DGN_ALERT_PROP_) || '[]'); if (!Array.isArray(al)) throw new Error('목록 아님'); } catch (e) { al = []; out.bad.push('· ⚠ 급한 알림 기록이 깨져 읽지 못함'); }
  al.forEach(function (x) {
    var ans = x.답 || ''; if (!ans && x.nid) { try { var it = notifyGet_(x.nid); ans = it && it.status !== '대기' && it.status || ''; } catch (e) { ans = ''; } }
    if (!ans) out.top.push('[' + x.종류 + '] ' + x.이름);
  });
  try { b = JSON.parse(p.getProperty(DGN_BAD_PROP_) || 'null'); } catch (e) { b = null; }
  if (!b || !b.at) out.bad.push('· ⚠ 일일점검이 끝까지 돈 기록이 없음');
  else if (now - b.at > 30 * 3600000) out.bad.push('· ⚠ 일일점검이 하루 넘게 안 돎(마지막 ' + Utilities.formatDate(new Date(b.at), 'Asia/Seoul', 'MM-dd HH:mm') + ')');
  else if ((b.l || []).length) out.bad.push('· ⚠ 일일점검 고장 ' + b.n + ': ' + b.l.join(' · '));
  return out;
}
