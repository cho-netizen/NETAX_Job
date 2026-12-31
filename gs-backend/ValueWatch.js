// 값이 바뀌면 알림 [2026-12-31] — 업무분장표 「협조하는 법」: 앞 팀의 값이 바뀌면 그 값을 쓴 팀 모두에 GAS가 알린다(AI를 쓰지 않는다, 0원)
//  사건 장부를 저장할 때(CaseLedger.js ledgerMutate_) 바뀐 칸과 옛 값을 적어 두고, 10분 조용하면 그 값을 쓴 것을 찾는다:
//   ① 그 전에 저장한 세액계산 ② 옛 값이 글에 들어 있는 업무지시 결과 ③ 옛 값이 들어 있는 검토서(심사한 것)
//  찾은 것이 있을 때만 그 사건 대화(담당자가 다음에 이어 읽는다)와 업무지시 결과 머리, 「답하실 것」 알림에 적는다. 결과를 저절로 다시 만들지는 않는다
var VW_Q_ = 'VW_Q', VW_ = 'VW_', VW_WAIT_MS_ = 600000, VW_MAX_ = 20;
function vw_on_(p, r) { return !!r && (r.state === '확정' || r.state === '추정') && r.v !== '' && r.v !== undefined && r.v !== null && !/^(q|doc):/.test(p); }
function vw_snap_(L) { var o = {}; Object.keys((L && L.rows) || {}).forEach(function (p) { if (vw_on_(p, L.rows[p])) o[p] = JSON.stringify(L.rows[p].v); }); return o; }
function vw_diff_(caseId, was, L) {
  try {
    var ch = Object.keys(was).filter(function (p) { return vw_on_(p, L.rows[p]) && JSON.stringify(L.rows[p].v) !== was[p]; }); if (!ch.length) return;
    var P = PropertiesService.getScriptProperties(), k = VW_ + caseId, e = JSON.parse(P.getProperty(k) || 'null') || { t0: Date.now(), v: {} };
    ch.forEach(function (p) { if (!e.v[p] && Object.keys(e.v).length < VW_MAX_) e.v[p] = [String(ledgerValueText_(p, JSON.parse(was[p]))).slice(0, 60), Date.now()]; }); // 여러 번 바뀌면 처음 값을 둔다
    e.at = Date.now(); P.setProperty(k, JSON.stringify(e));
    var q = JSON.parse(P.getProperty(VW_Q_) || '[]'); if (q.indexOf(caseId) < 0) P.setProperty(VW_Q_, JSON.stringify(q.concat([caseId]).slice(-200)));
  } catch (x) { console.error('값 바뀜을 적지 못함: ' + (x && x.message || x)); }
}
// 옛 값이 글에 있나 — 짧은 숫자나 「예」 같은 값은 우연히 맞을 수 있어 보지 않는다
function vw_has_(text, old) { var f = function (s) { return String(s).replace(/[\s,]/g, ''); }, o = f(old).replace(/원$/, ''), t = f(text); if (o.length < 4 || (/^\d+$/.test(o) && o.length < 5)) return false; var i = t.indexOf(o); while (i >= 0) { if (!/\d/.test(o.charAt(0)) || (!/\d/.test(t.charAt(i - 1)) && !/\d/.test(t.charAt(i + o.length)))) return true; i = t.indexOf(o, i + 1); } return false; }
function vw_calcOld_(e, at) { var m = /^tc_(\d{12,})/.exec(String((e && e.id) || '')); return !!m && +m[1] < at; }
// 그 계산을 저장할 때의 값이 지금 값과 같으면 옛 값으로 만든 것이 아니다(바꿨다가 되돌린 때) [2026-12-31]. 이력으로 가릴 수 없으면 알린다
function vw_calcSame_(e, r) {
  var m = /^tc_(\d{12,})/.exec(String((e && e.id) || '')), at = m ? +m[1] : 0, h = ((r && r.hist) || []).filter(function (x) { return x && x.next && 'v' in x.next; }); if (!at || !h.length) return false;
  var on = null, i;
  for (i = 0; i < h.length; i++) { var t = or_ms_(h[i].at); if (!t || (at >= t && at < t + 60000)) return false; if (t < at) on = h[i].next; else { if (!on) on = h[i].prev; break; } }
  return !!on && 'v' in on && JSON.stringify(on.v) === JSON.stringify(r.v);
}
function vw_tick_() {
  var P = PropertiesService.getScriptProperties(), q = JSON.parse(P.getProperty(VW_Q_) || '[]'), done = [], told = 0; if (!q.length) return null;
  q.slice(0, 5).forEach(function (id) {
    var e = JSON.parse(P.getProperty(VW_ + id) || 'null'); if (e && Date.now() - e.at < VW_WAIT_MS_) return;
    var r = null; try { r = e ? vw_case_(id, e) : null; } catch (x) { console.error('값 바뀜 알림 실패 ' + id + ': ' + (x && x.message || x)); if (e && Date.now() - e.at < 6 * 3600000) return; }
    if (r && r.wait && Date.now() - e.at < 2 * 86400000) return; // 그 사건 일을 하는 중 — 끝난 뒤에 결과를 본다
    done.push([id, e && e.at]); if (r && r.told) told++;
  });
  if (done.length) withLockStrict_(10000, function () { var l = JSON.parse(P.getProperty(VW_Q_) || '[]'); done.forEach(function (d) { var n = JSON.parse(P.getProperty(VW_ + d[0]) || 'null'); if (n && n.at !== d[1]) return; P.deleteProperty(VW_ + d[0]); l = l.filter(function (x) { return x !== d[0]; }); }); P.setProperty(VW_Q_, JSON.stringify(l)); });
  if (q.length > 5 && !done.length) P.setProperty(VW_Q_, JSON.stringify(q.slice(5).concat(q.slice(0, 5)))); // 앞의 것이 기다리는 동안 뒤의 것도 본다
  return { done: done.length, told: told };
}
function vw_case_(id, e) {
  var L = ledgerLoad_(id), ch = Object.keys(e.v).filter(function (p) { return vw_on_(p, L.rows[p]); }).map(function (p) { return { p: p, at: e.v[p][1], name: L.rows[p].label || ledgerLabel_(p), old: e.v[p][0], now: String(ledgerValueText_(p, L.rows[p].v)).slice(0, 60) }; }).filter(function (x) { return x.old !== x.now; });
  if (!ch.length) return null; // 처음 값으로 되돌아감
  var c = akReadCase_(id); if (!c) return null;
  var used = [], b = or_book_(false), rows = b ? or_read_(b.sh).filter(function (o) { return o.caseId === String(id) && o.status !== '거둠'; }) : [];
  if (rows.some(function (o) { return o.status === '하는 중'; })) return { wait: true };
  var calcs = (Array.isArray(c.세액계산결과) ? c.세액계산결과 : []).slice(-12).filter(function (x) { return ch.some(function (y) { return /^(seller|c\d|a\d|g\d*\.|i\.|costs|taxfee)/.test(y.p) && vw_calcOld_(x, y.at) && !vw_calcSame_(x, L.rows[y.p]); }); });
  if (calcs.length) used.push('세액계산 저장본 ' + calcs.length + '개');
  var hit = rows.filter(function (o) { return o.result && ch.some(function (y) { return or_ms_(o.at) < y.at && vw_has_(o.result, y.old); }); });
  hit.forEach(function (o) { used.push(o.team + ' 결과(' + o.id + ')'); });
  Object.keys((caseProcLoad_(id) || {}).csr || {}).slice(-6).forEach(function (f) { try { var d = DriveApp.getFileById(f); if (d.isTrashed()) return; var t = d.getBlob().getDataAsString('UTF-8'); if (ch.some(function (y) { return vw_has_(t, y.old); })) used.push('검토서 「' + d.getName() + '」'); } catch (x) {} });
  if (!used.length) return null;
  var line = ch.slice(0, 6).map(function (x) { return '「' + x.name + '」 ' + x.old + ' → ' + x.now; }).join(', ') + (ch.length > 6 ? ' 외 ' + (ch.length - 6) + '칸' : ''), txt = '사건 장부의 값이 바뀌었습니다: ' + line + '\n이 값을 쓴 것: ' + used.join(', ') + '\n옛 값으로 만든 것이니 쓰기 전에 다시 보아야 합니다.';
  cpNexChatNote_(c, txt, 'GAS 알림 — 값이 바뀜');
  hit.forEach(function (o) { or_set_(o.id, null, function (y) { if (y.result.indexOf('[값이 바뀜]') !== 0) y.result = ('[값이 바뀜] 이 결과를 낸 뒤 ' + line + '. 다시 보아야 합니다.\n\n' + y.result).slice(0, 40000); or_log_(y, '값이 바뀜 — 다시 볼 것'); }); });
  awNoticeAdd_('값이 바뀜', String(c.사건명 || c.고객명 || '') + ' — ' + line + '. 이 값을 쓴 것: ' + used.join(', '), String(id), 'vw:' + id + ':' + e.at, false);
  return { told: true, used: used };
}
