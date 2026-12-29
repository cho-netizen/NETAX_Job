/** 돈 흐름 — 넥스가 추정하고 세무사님이 정하신다.
 *  흐름 추정은 줄의 「누구·왜」와 상속세 금액을 바꾸지 않는다. 금액은 줄 열쇠로 GAS가 센다.
 *  세무사님이 「맞음」 하시면 같은 줄들에 「누구·왜」가 적혀(고침 종류 '줄', 흐름 = 그 추정의 id) 그때 표와 금액이 바뀐다.
 *  서버와 화면이 같이 쓰는 셈이다(구글 서비스 안 부름, 맨 아래 입구 하나만 서버용). */
var FIN_FLOW_VER_ = '2026-12-29a';

function finFlowBad_(f) {
  if (!Array.isArray(f.keys) || !f.keys.length) return '어느 거래인지 줄을 골라 주세요';
  if (!String(f.누구 || '').trim()) return '누구와 오간 돈인지 적어 주세요';
  if (!String(f.왜 || '').trim()) return '왜 오간 돈인지 적어 주세요';
  if (!String(f.까닭 || '').trim()) return '그렇게 본 까닭을 적어 주세요';
  return '';
}

function finFlows_(X, fix) {
  var by = {}, ok = {};
  fix = finFixRekey_((X.rows || []).map(function (r) { return r.k; }), fix);
  (X.rows || []).forEach(function (r) { by[r.k] = r; });
  (fix || []).forEach(function (f) { if (f.종류 === '줄' && f.흐름 && f.by !== '넥스') ok[f.흐름] = f; });
  return (fix || []).filter(function (f) { return f.종류 === '흐름' && !finFlowBad_(f); }).map(function (f) {
    var c = ok[f.id], seen = {}, rs = [], gone = 0;
    ((c && c.keys) || f.keys).forEach(function (k) { if (seen[k]) return; seen[k] = 1; if (by[k]) rs.push(by[k]); else gone++; });
    rs.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var o = { id: f.id, 누구: (c && c.누구) || f.누구, 왜: (c && c.왜) || f.왜, 까닭: f.까닭, 뜻: f.뜻 || '', 확인: f.확인 || '',
      상태: c ? '확정' : '추정', 확정id: c ? c.id : '', 줄: rs.length, 없어진줄: gone, 들어옴: 0, 나감: 0,
      처음: rs.length ? rs[0].d : '', 마지막: rs.length ? rs[rs.length - 1].d : '', keys: rs.map(function (r) { return r.k; }) };
    rs.forEach(function (r) { o.들어옴 += (+r.in || 0); o.나감 += (+r.out || 0); });
    return o;
  }).sort(function (a, b) { return (a.상태 === b.상태 ? 0 : a.상태 === '추정' ? -1 : 1) || (b.들어옴 + b.나감) - (a.들어옴 + a.나감); });
}

function finFlowAcct_(a) { a = String(a || ''); var d = a.replace(/[^0-9]/g, ''); return d.length > 4 ? '끝 ' + d.slice(-4) : a; }

/** 넥스가 거래장을 읽는 셈. view: 요약(기본) · 상대별 · 일가 · 줄 · 흐름 */
function finNexView_(X, q, fix) {
  q = q || {};
  var v = String(q.view || '요약'), num = function (s) { return +String(s == null ? '' : s).replace(/[^0-9.]/g, '') || 0; };
  var sum = function (x) { return x ? { 줄: x.줄, 나감: x.나감, 들어옴: x.들어옴, 순: x.순 } : null; };
  var who = function (x) { return { 이름: x.이름, 상속인: x.상속인, 나감: x.나감, 들어옴: x.들어옴, 순: x.순, 줄: x.줄, 큰돈: sum(x.큰돈), 작은돈: sum(x.작은돈),
    처음: x.처음, 마지막: x.마지막, 이름대로: sum(x.이름대로), 상속인몫: sum(x.상속인몫) }; };
  var line = function (r) { return { 열쇠: r.k, 날짜: r.d, 통장: finFlowAcct_(r.acct), 들어옴: r.in || 0, 나감: r.out || 0, 글: r.글, 누구: r.누구 || '모름', 누가적음: r.누가 || '',
    왜: r.왜 || '모름', 왜누가: r.왜누가 || '', 일가: r.일가 || '' }; };
  if (v === '상대별' || v === '일가') { var L = X[v === '일가' ? '일가' : '사람'] || []; return { 표: L.slice(0, 80).map(who), 모두: L.length, 보인것: Math.min(80, L.length) }; }
  if (v === '흐름') return { 흐름: finFlows_(X, fix) };
  if (v === '줄') {
    var W = String(q.who || '').replace(/\s/g, ''), Y = String(q.why || '').replace(/\s/g, ''), T = String(q.text || '').replace(/\s/g, ''), big = num(q.big);
    var hit = function (a, b) { return String(a || '모름').replace(/\s/g, '').indexOf(b) >= 0; };
    var rs = (X.rows || []).filter(function (r) {
      return (!W || hit(r.누구, W) || (r.일가 && hit(r.일가, W))) && (!Y || hit(r.왜, Y)) && (!T || hit(r.글, T)) &&
        (!big || Math.max(r.in || 0, r.out || 0) >= big) && (!q.from || r.d >= q.from) && (!q.to || r.d <= q.to) && (q.inside || !r.안);
    });
    var n = Math.min(300, Math.max(1, num(q.limit) || 120)), a = 0, b = 0, s = num(q.skip);
    rs.forEach(function (r) { a += r.in || 0; b += r.out || 0; });
    return { 줄: rs.slice(s, s + n).map(line), 모두: rs.length, 들어옴: a, 나감: b, 보인것: Math.min(n, Math.max(0, rs.length - s)), 다음: s + n < rs.length ? s + n : 0 };
  }
  var lim = +((X.기준 || {}).큰돈) || 10000000;
  var B = (X.rows || []).filter(function (r) { return !r.안 && Math.max(r.in || 0, r.out || 0) >= lim; });
  return { 기준: X.기준, 가족과사람: (X.사람표 || []).slice(0, 80), 통장: (X.accts || []).map(function (a) { return { 통장: finFlowAcct_(a.acct), 은행: a.org, 본인것: a.own !== false, 줄: a.줄 }; }),
    일가: (X.일가 || []).slice(0, 25).map(who), 큰돈줄: B.slice(0, 150).map(line), 큰돈줄수: B.length, 흐름: finFlows_(X, fix),
    상속세: { 추정상속: X.s15, 사전증여: X.s13 } };
}

/** 서버 입구 — 넥스가 거래장을 읽는다(고치지 않음). */
function finNexLedger_(b) {
  var g = finLgFolder_(b), P = finLgRead_(g.folder, FIN_LG_NOW_) || finLgBuild_(g.c, g.folder);
  if (!P) return { ok: false, error: '아직 합친 거래가 없습니다' };
  P.words = finWordsLoad_().words;
  var fix = finFixLoad_(g.folder).fix, o = finNexView_(finFixRun_(P, fix), b.q || {}, fix);
  o.ok = true; return o;
}
