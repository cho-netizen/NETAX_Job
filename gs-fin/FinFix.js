/**
 * 금융거래 「고치기」 — 세무사님(또는 넥스가 대신) 말씀을 거래 줄에 덧입혀 다시 셈한다. [2026.12.25]
 *  계획서: 총괄관리자/_기록/금융거래분석_다시짜기_계획서_20261224.html 셋째 판 1번 차례.
 *  왜: 예전엔 「짚을 곳」·「여쭐 것」 답이 금액에 닿지 않았고, 이름을 바로잡아도 다시 합치면 돌아왔다.
 *  어떻게: 말씀은 목록(fix) 하나에 차례대로 쌓는다. 셈할 때마다 원래 자료의 사본에 덧입힌다 — 되돌리기는 목록에서 빼고 다시 셈하는 것뿐.
 *  이 파일은 구글 서버·화면(app/fin-engine.js)이 같이 쓰는 순수 함수다. 드라이브·시트를 부르지 않는다.
 *
 *  종류: 지점{글자} 본인{이름} 사람{이름,갈래,관계} 일가{이름,일가} 이름모두{글자,누구} 줄{keys,누구,왜} 사람왜{이름,왜} 기준{칸,값}
 *  이기는 차례: 줄 고침 > 모두 고침 · 같은 갈래면 나중 말씀이 이김.
 */
var FIN_FIX_VERSION_ = '2026-12-25b';
var FIN_FIX_KINDS_ = ['지점', '본인', '사람', '일가', '이름모두', '줄', '사람왜', '기준', '낱말', '흐름'];
var FIN_FIX_BASE_ = ['피상속인', '상속개시일', '큰돈'];
/** 「왜」에 이 말만 적혀 있으면 쓴 곳을 모르는 것 — 소명으로 세지 않는다 */
var FIN_FIX_NOWHY_ = /^(모름|모르겠음|미상|아님|소명 ?안 ?됨|용도 ?모름|현금 ?인출|현금|수표|확인 ?중|확인 ?필요)$/;

function finFixClone_(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

/** 고침 하나가 쓸 만한지 — 빈 글이면 돌려줌('' = 쓸 만함) */
function finFixBad_(f) {
  f = f || {}; var has = function (k) { return finRvNorm_(f[k]).length > 0; };
  if (FIN_FIX_KINDS_.indexOf(f.종류) === -1) return '무엇을 고치실지 알 수 없습니다.';
  if (f.종류 === '낱말') return finWordBad_(f);
  if (f.종류 === '흐름') return finFlowBad_(f);
  if (f.종류 === '지점' && finRvNorm_(f.글자).length < 2) return '지점 이름을 두 글자 넘게 적어 주세요.';
  if (f.종류 === '본인' && finRvNorm_(f.이름).length < 2) return '이름을 적어 주세요.';
  if (f.종류 === '사람' && (!has('이름') || !(has('갈래') || has('관계')))) return '이름과 어떤 분인지 골라 주세요.';
  if (f.종류 === '사람' && f.갈래 && FIN_RV_LANES_.indexOf(f.갈래) === -1) return '「' + f.갈래 + '」 갈래는 없습니다.';
  if (f.종류 === '일가' && !has('이름')) return '이름을 적어 주세요.';
  if (f.종류 === '이름모두' && (!has('글자') || !has('누구'))) return '누구인지 적어 주세요.';
  if (f.종류 === '줄' && !(f.keys && f.keys.length)) return '고치실 거래가 없습니다.';
  if (f.종류 === '줄' && f.누구 == null && f.왜 == null) return '「누구」나 「왜」를 적어 주세요.';
  if (f.종류 === '사람왜' && !has('이름')) return '이름을 적어 주세요.';
  if (f.종류 === '기준' && (FIN_FIX_BASE_.indexOf(f.칸) === -1 || !has('값'))) return '값을 적어 주세요.';
  if (f.종류 === '기준' && f.칸 === '상속개시일' && !/^\d{4}-\d{2}-\d{2}$/.test(String(f.값))) return '날짜는 2026-01-31처럼 적어 주세요.';
  if (f.종류 === '기준' && f.칸 === '큰돈' && !(Number(String(f.값).replace(/,/g, '')) > 0)) return '금액을 숫자로 적어 주세요.';
  return '';
}

/** 「왜」 글 → 셈이 읽는 두 칸(성격·소명액) */
function finFixWhy_(w) {
  w = String(w == null ? '' : w).trim();
  if (!w) return { 성격: '', 소명액: '' };
  if (FIN_FIX_NOWHY_.test(w)) return { 성격: '용도 모름', 소명액: '아님 — ' + w };
  return { 성격: w, 소명액: w };
}

/** 자료를 다시 합쳐 잔액·#번호가 달라진 줄 — 통장·날짜·시각·금액이 하나로만 맞으면 그 줄로 다시 붙인다(둘 이상이면 붙이지 않음) */
function finFixRekey_(keys, fix) {
  var has = {}, by = {}, base = function (k) { return String(k).replace(/#\d+$/, '').split('|').slice(0, 5).join('|'); };
  keys.forEach(function (k) { has[k] = 1; var b = base(k); (by[b] = by[b] || []).push(k); });
  return (fix || []).map(function (f) {
    if (!f || !f.keys || f.keys.every(function (k) { return has[k]; })) return f;
    var o = {}; Object.keys(f).forEach(function (x) { o[x] = f[x]; });
    o.keys = f.keys.map(function (k) { var c = has[k] ? null : by[base(k)]; return c && c.length === 1 ? c[0] : k; });
    return o;
  });
}
/** 말씀을 덧입힌 U 사본. 원래 U는 그대로 둔다 */
function finFixApply_(U, fix, R, words) {
  fix = finFixRekey_((R || []).map(function (r) { return r.k; }), fix);
  var V = finFixClone_(U || {}); V.rows = V.rows || {}; V.rel = V.rel || []; V.base = V.base || {};
  var N = finRvNorm_, fx = { places: [], self: {}, alias: {}, whoWhy: {}, house: {}, rows: {}, words: [] };
  var relOf = function (nm) {
    var n = N(nm), x = V.rel.filter(function (z) { return N(z.이름) === n; })[0];
    if (!x) { x = { 이름: String(nm).trim(), 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: '고치기', 상태: '' }; V.rel.push(x); }
    return x;
  };
  var dropName = function (test) { // 사람이 아니라고(또는 본인이라고) 하신 이름은 상대 자리에서 걷는다
    V.rel = V.rel.filter(function (z) { return !test(N(z.이름)); });
    V.rel.forEach(function (z) { z.별칭 = (z.별칭 || []).filter(function (a) { return !test(N(a)); }); });
    Object.keys(V.rows).forEach(function (k) { var o = V.rows[k]; if (o && o.상대 && test(N(o.상대))) delete o.상대; if (o && o._x && o._x.상대 && test(N(o._x.상대))) delete o._x.상대; });
    Object.keys(V.nexV || {}).forEach(function (k) { var m = /^rel:(.+):(갈래|관계)$/.exec(k), v = V.nexV[k]; if (m ? test(m[1]) : (/^row:.*:상대$/.test(k) && v && test(N(v.v)))) delete V.nexV[k]; });
  };
  // 세무사님이 고치신 것이 늘 이긴다 — 넥스가 스스로 적은 것을 먼저 입히고 그 위에 세무사님 것
  var isNex = function (f) { return f && f.by === '넥스'; };
  // 모든 사건 낱말표 먼저, 이 사건 고침이 나중(이김)
  (words || []).concat((fix || []).filter(isNex), (fix || []).filter(function (f) { return !isNex(f); })).forEach(function (f) {
    if (finFixBad_(f) || f.종류 === '흐름') return;   // 흐름 추정은 줄을 건드리지 않는다
    if (f.종류 === '지점' || (f.종류 === '낱말' && f.갈래 === '기관')) { var g = N(f.글자); if (fx.places.indexOf(g) === -1) fx.places.push(g); dropName(function (n) { return n.indexOf(g) === 0; }); }
    else if (f.종류 === '낱말') fx.words.push(f);
    else if (f.종류 === '본인') {
      var s = N(f.이름); fx.self[s] = 1; dropName(function (n) { return n === s; });
      // 지금 피상속인으로 아는 이름이 어느 통장의 예금주도 아니면(서류를 잘못 읽은 것) 이 이름으로 바꾼다
      var cur = N(V.base.피상속인), held = cur && (R || []).some(function (r) { return r.holder && finRvNameLike_(r.holder, V.base.피상속인); });
      if (!held) V.base.피상속인 = String(f.이름).trim();
    }
    else if (f.종류 === '사람') { delete fx.self[N(f.이름)]; var x = relOf(f.이름); if (f.갈래) x.갈래 = f.갈래; if (f.관계) x.관계 = String(f.관계).trim(); }
    else if (f.종류 === '일가') {
      var h = String(f.일가 || '').trim();
      if (h) { fx.house[N(f.이름)] = h; var y = relOf(f.이름); if (!FIN_RV_FAMILY_.test(y.갈래 || '')) y.갈래 = '상속인 아닌 가족·친척'; } else delete fx.house[N(f.이름)];
    }
    else if (f.종류 === '이름모두') { fx.alias[N(f.글자)] = N(f.누구); relOf(f.누구); }
    else if (f.종류 === '사람왜') fx.whoWhy[N(f.이름)] = String(f.왜 || '');
    else if (f.종류 === '기준') V.base[f.칸] = f.칸 === '큰돈' ? Number(String(f.값).replace(/,/g, '')) : String(f.값).trim();
    else if (f.종류 === '줄') f.keys.forEach(function (k) {
      var o = fx.rows[k] || (fx.rows[k] = {});
      if (f.누구 != null) o.누구 = String(f.누구).trim();
      if (f.왜 != null) o.왜 = String(f.왜).trim();
    });
  });
  Object.keys(fx.rows).forEach(function (k) {
    var o = fx.rows[k], t = V.rows[k] || (V.rows[k] = {});
    if (o.누구 != null) { if (o.누구) { t.상대 = o.누구; t._fx = 1; relOf(o.누구); } else delete t.상대; }
    if (o.왜 != null) { var w = finFixWhy_(o.왜); t.성격 = w.성격; t.소명액 = w.소명액; t._fxw = 1; }
  });
  V._fx = fx;
  return V;
}

/** 셈 안에서 부름 ① 통장 글자에서 지점 이름을 걷는다 */
function finFixText_(r, U) {
  var ps = U && U._fx && U._fx.places; if (!ps || !ps.length) return;
  var hit = function (n) { return !!n && ps.some(function (p) { return n.indexOf(p) === 0; }); };
  r.tok = r.tok.filter(function (w) { return !hit(finRvNorm_(w)); });
  r.tx.forEach(function (x) { if (hit(x.n)) x.gen = true; });
  if (r.best && hit(r.best.n)) { r.best = null; r.place = true; }
}
/** 셈 안에서 부름 ② 본인이라고 하신 이름의 줄인가 */
function finFixSelf_(r, U) {
  var s = U && U._fx && U._fx.self; if (!s) return false;
  if (r.best && s[r.best.n]) return true;
  return r.tok.some(function (w) { return s[finRvNorm_(w)]; });
}
/** 셈 안에서 부름 ③ 상대를 맞춘 뒤 — 「같은 사람 거래 모두」. 줄마다 정하신 것은 건드리지 않는다 */
function finFixParty_(R, U, relBy) {
  var fx = U && U._fx; if (!fx) return;
  var al = fx.alias, ww = fx.whoWhy, hasA = Object.keys(al).length, hasW = Object.keys(ww).length; if (!hasA && !hasW) return;
  R.forEach(function (r) {
    if (!r.own || r.inner || r.self) return;
    var line = fx.rows[r.k] || {}, nm = r.party ? finRvNorm_(r.party.이름) : r.best ? r.best.n : '';
    if (hasA && line.누구 == null) {
      var to = nm, seen = {}; while (al[to] && !seen[to]) { seen[to] = 1; to = al[to]; }
      if (to !== nm && to) { var x = relBy(to); if (x) { r.party = x; r.partyUser = true; nm = to; } }
    }
    if (hasW && line.왜 == null && ww[nm] != null) {
      var w = finFixWhy_(ww[nm]), o = U.rows[r.k] || (U.rows[r.k] = {}); o.성격 = w.성격; o.소명액 = w.소명액; o._fxw = 1;
    }
  });
}

/** 일가 이름 — 정하신 일가, 없으면 가족·상속인은 자기 이름 */
function finFixHouseOf_(x, U) {
  if (!x) return ''; var h = U && U._fx && U._fx.house[finRvNorm_(x.이름)]; if (h) return h;
  return FIN_RV_FAMILY_.test(x.갈래 || x.짐작 || '') ? x.이름 : '';
}

/** 거래장 줄 — 화면·넥스가 보는 모양(「누구」「왜」 두 칸) */
function finFixRows_(A, U) {
  var fx = (U && U._fx) || { rows: {}, alias: {}, whoWhy: {} };
  return A.order.map(function (ix) {
    var r = A.R[ix], line = fx.rows[r.k] || {}, o = (U && U.rows && U.rows[r.k]) || {};
    var 누구 = r.inner ? '본인 다른 통장' : r.self ? '본인' : r.party ? r.party.이름 : r.best ? r.best.raw : '';
    var ut = o._fxw ? (line.왜 != null ? line.왜 : fx.whoWhy[finRvNorm_(누구)]) : '';
    var 왜 = o._fxw ? String(ut || '') : finCellUser_(o.소명액) || finCellUser_(o.성격) || String(r.smText || '').replace(/^\S+ · /, '') || r.nature || ''; // 시트에 적으신 성격이 GAS 짐작보다 먼저
    return { k: r.k, d: r.d, t: r.t || '', in: r.in || 0, out: r.out || 0, bal: r.bal, acct: r.acct, org: r.org || '', own: !!r.own, krw: !!r.krw,
      글: r.tx.map(function (x) { return x.raw; }).filter(String).join(' · '), 누구: 누구, 누가: (line.누구 != null || (r.partyUser && !r.inner && !r.self)) ? '세무사님' : 'GAS',
      묶음: r.bundle || '', 글열쇠: r.txtKey || '',
      왜: 왜, 왜누가: o._fxw || o.성격 || o.소명액 ? '세무사님' : r.smWho === 'nex' ? '넥스' : 'GAS',
      갈래: r.party ? (r.party.갈래 || r.party.짐작 || '') : '', 일가: r.inner || r.self ? '' : finFixHouseOf_(r.party, U), 안: !!(r.inner || r.self), 소명: (r.smSum || 0) };
  });
}

/** 줄 묶음 합계 — 모든 표가 이것 하나로 셈한다 */
function finFixSum_(rows) {
  var o = { 줄: 0, 나감: 0, 들어옴: 0 };
  rows.forEach(function (r) { o.줄++; if (!r.krw) return; o.나감 += r.out; o.들어옴 += r.in; });
  o.순 = o.나감 - o.들어옴; return o;
}

/** 큰돈 표시 — 같은 상대와 같은 방향으로 이레 안에 오간 돈을 합쳐 큰돈 이상이면 그 줄들이 모두 큰돈이다(나누어 보낸 돈을 놓치지 않게).
 *  누구인지 모르는 줄은 서로 다른 사람일 수 있어 합치지 않고 한 줄 금액으로만 본다. 외화는 세지 않는다. */
function finFixBig_(rows, key, big) {
  var mark = {}, g = {};
  if (!(big > 0)) return mark;
  rows.forEach(function (r) {
    if (!r.own || r.안 || !r.krw) return;
    ['out', 'in'].forEach(function (c) {
      if (!(r[c] > 0)) return;
      var who = r[key] || '';
      if (!who) { if (r[c] >= big) mark[r.k] = true; return; }
      var gk = c + '|' + who; (g[gk] = g[gk] || []).push({ k: r.k, d: r.d, a: r[c] });
    });
  });
  Object.keys(g).forEach(function (gk) {
    var L = g[gk].sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }), sum = 0, lo = 0, upto = -1;
    for (var hi = 0; hi < L.length; hi++) {
      sum += L[hi].a;
      while (L[lo].d < finRvAddD_(L[hi].d, -6)) sum -= L[lo++].a;
      if (sum >= big) { for (var i = Math.max(lo, upto + 1); i <= hi; i++) mark[L[i].k] = true; upto = hi; }
    }
  });
  return mark;
}
/** 상대별 표 한 벌 — key 가 '누구'면 이름대로, '일가'면 상속인 일가로 합친 표. 금액은 모두 finFixSum_ 하나로 센다.
 *  이름대로 = 상속인 10년·그 밖 5년(상증법 §13①) 안 순액 / 상속인몫 = 그 돈을 실제로는 상속인이 받았다고 볼 때(모두 10년). */
function finFixFlow_(rows, key, 기준, 사람표) {
  var heir = {}, B = { D: 기준.상속개시일 || '', Dt: 기준.시각 || '' }, big = finFixBig_(rows, key, 기준.큰돈), g = {};
  (사람표 || []).forEach(function (x) { if (x.갈래 === '상속인') heir[finRvNorm_(x.이름)] = true; });
  rows.forEach(function (r) { if (!r.own || r.안) return; var k = r[key] || ''; (g[k] = g[k] || []).push(r); });
  function within(r, y) { return finRvBefore_(r, B, y); }
  function yrs(r) { return heir[finRvNorm_(r.누구 || '')] ? 10 : 5; }
  function pack(L) {
    var o = finFixSum_(L);
    o.큰돈 = finFixSum_(L.filter(function (r) { return big[r.k]; }));
    o.작은돈 = finFixSum_(L.filter(function (r) { return !big[r.k]; }));
    o.처음 = L.reduce(function (m, r) { return !m || r.d < m ? r.d : m; }, '');
    o.마지막 = L.reduce(function (m, r) { return r.d > m ? r.d : m; }, '');
    o.이름대로 = B.D ? finFixSum_(L.filter(function (r) { return within(r, yrs(r)); })) : null;
    o.상속인몫 = B.D ? finFixSum_(L.filter(function (r) { return within(r, 10); })) : null;
    return o;
  }
  var out = Object.keys(g).map(function (k) {
    var o = pack(g[k]); o.이름 = k; o.상속인 = !!heir[finRvNorm_(k)];
    if (key === '일가' && k) {
      var by = {}; g[k].forEach(function (r) { (by[r.누구 || ''] = by[r.누구 || ''] || []).push(r); });
      o.식구 = Object.keys(by).map(function (n) { var m = pack(by[n]); m.이름 = n; m.상속인 = !!heir[finRvNorm_(n)]; return m; })
        .sort(function (a, b) { return b.나감 + b.들어옴 - a.나감 - a.들어옴; });
    }
    return o;
  }).sort(function (a, b) { return b.나감 + b.들어옴 - a.나감 - a.들어옴; });
  return { 표: out, 큰줄: big };
}
/** 한 번에 셈 — D = {R, U, taxpayer, notTx, learn}. R·U는 사본으로 셈하므로 D는 그대로 남는다 */
function finFixRun_(D, fix) {
  var R = finFixClone_(D.R), U = finFixApply_(D.U, fix, R, D.words);
  var A = finRvAnalyze_(R, U, { taxpayer: D.taxpayer, notTx: finFixClone_(D.notTx || []), learn: finFixClone_(D.learn || null) });
  var rows = finFixRows_(A, U);
  var 사람표 = A.rels.map(function (x) { return { 이름: x.이름, 갈래: x.갈래 || x.짐작 || '', 정함: !!x.갈래, 관계: x.관계 || x.관계짐작 || '', 일가: finFixHouseOf_(x, U) }; });
  var 기준 = { 상속아님: A.B.상속아님 || undefined, 피상속인: A.B.피상속인 || '', 상속개시일: A.B.D || '', 큰돈: A.B.T.큰돈, 시각: A.B.Dt || '' };
  var F1 = finFixFlow_(rows, '누구', 기준, 사람표), F2 = finFixFlow_(rows, '일가', 기준, 사람표);
  rows.forEach(function (r) { r.큼 = !!(r.일가 ? F2 : F1).큰줄[r.k]; });
  return { rows: rows, 사람: F1.표, 일가: F2.표.filter(function (x) { return x.이름; }), s15: A.s15, s13: A.s13,
    기준: 기준,
    사람표: 사람표,
    accts: A.accts.map(function (a) { return { acct: a.acct, org: a.org || '', holder: a.holder || '', own: a.own, 줄: a.rows.length }; }) };
}

/** 원 → 읽기 쉬운 돈(3억 5,000만원) */
function finFixWon_(n) {
  var neg = n < 0; n = Math.round(Math.abs(n)); if (!n) return '0원';
  var e = Math.floor(n / 1e8), m = Math.floor((n % 1e8) / 1e4), w = n % 1e4, c = function (x) { return String(x).replace(/\B(?=(\d{3})+$)/g, ','); }, s = [];
  if (e) s.push(c(e) + '억'); if (m) s.push(c(m) + '만'); if (w) s.push((s.length ? '' : '') + c(w));
  return (neg ? '−' : '') + s.join(' ') + '원';
}
/** 받침에 맞는 조사 */
function finFixJosa_(w, a, b) { var c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28 ? a : b) : b; }

/** 고치기 전·뒤 견줌 → 바뀐 줄과 금액, 세무사님께 드릴 답 */
function finFixDiff_(X, Y, 고침) {
  var a = {}, ch = [], same = X.rows.length === Y.rows.length; X.rows.forEach(function (r) { a[r.k] = r; });
  Y.rows.forEach(function (r) { var o = a[r.k]; if (!o || o.누구 !== r.누구 || o.왜 !== r.왜 || o.일가 !== r.일가 || o.갈래 !== r.갈래 || o.안 !== r.안 || o.소명 !== r.소명) ch.push(r.k); });
  var money = [], cmp = function (nm, 무엇, p, q) { if (Math.round(p || 0) !== Math.round(q || 0)) money.push({ 이름: nm, 무엇: 무엇, 전: Math.round(p || 0), 뒤: Math.round(q || 0) }); };
  var tab = function (P, Q, tail) {
    var m = {}; P.forEach(function (x) { m[x.이름] = [x, null]; }); Q.forEach(function (x) { (m[x.이름] = m[x.이름] || [null, null])[1] = x; });
    Object.keys(m).forEach(function (k) { var p = m[k][0] || {}, q = m[k][1] || {}; cmp((k || '상대를 모르는 거래') + tail, '나간 돈', p.나감, q.나감); cmp((k || '상대를 모르는 거래') + tail, '들어온 돈', p.들어옴, q.들어옴); });
  };
  tab(X.일가, Y.일가, ' 일가'); tab(X.사람, Y.사람, '');
  Y.s15.forEach(function (q, i) { var p = X.s15[i] || {}; cmp('사망 전 ' + q.y + '년', '소명 안 된 돈', p.미소명, q.미소명); cmp('사망 전 ' + q.y + '년', '추정상속재산', p.추정, q.추정); });
  var say = [];
  var 기준 = (고침 || []).filter(function (f) { return f.종류 === '기준'; });
  기준.forEach(function (f) { say.push('적었습니다 — ' + finFixSay_(f) + '.'); });
  if (ch.length || !기준.length) say.push(ch.length ? '거래 ' + ch.length + '줄이 바뀌었습니다.' : '바뀐 거래가 없습니다.');
  money.slice(0, 4).forEach(function (m) { var t = m.이름 + (/일가$|년$/.test(m.이름) ? '' : ''); say.push(t + ' ' + m.무엇 + finFixJosa_(m.무엇, '이', '가') + ' ' + finFixWon_(m.전) + '에서 ' + finFixWon_(m.뒤) + '으로 바뀌었습니다.'); });
  if ((ch.length || 기준.length) && !money.length) say.push('금액은 그대로입니다.');
  if (money.length > 4) say.push('그 밖에 금액 ' + (money.length - 4) + '곳이 바뀌었습니다.');
  return { 줄: ch.length, keys: ch, 금액: money, 말: say.join(' '), 같은줄수: same };
}

/** 고침 한 줄을 세무사님 말로 — 「고치신 목록」 */
function finFixSay_(f) {
  if (f.말) return f.말;
  if (f.종류 === '흐름') return '돈 흐름 추정 — ' + f.누구 + ' · ' + f.왜 + ' (' + f.keys.length + '줄)';
  var j = function (w, a, b) { return '「' + w + '」' + finFixJosa_(w, a, b); };
  if (f.종류 === '낱말') return finWordSay_(f);
  if (f.종류 === '지점') return j(f.글자, '은', '는') + ' 은행 지점 이름';
  if (f.종류 === '본인') return j(f.이름, '은', '는') + ' 피상속인 본인';
  if (f.종류 === '사람') return j(f.이름, '은', '는') + ' ' + [f.갈래, f.관계].filter(String).filter(Boolean).join(' · ');
  if (f.종류 === '일가') return f.일가 ? j(f.이름, '은', '는') + ' ' + f.일가 + ' 일가' : j(f.이름, '을', '를') + ' 일가에서 뺌';
  if (f.종류 === '이름모두') return '「' + f.글자 + '」 거래 모두 「' + f.누구 + '」';
  if (f.종류 === '사람왜') return '「' + f.이름 + '」 거래 모두 왜: ' + (f.왜 || '비움');
  if (f.종류 === '기준') { var nm = f.칸 === '큰돈' ? '큰돈 기준' : f.칸 === '상속개시일' ? '사망일' : f.칸, v = f.칸 === '큰돈' ? finFixWon_(Number(String(f.값).replace(/,/g, ''))) : String(f.값); return nm + ': ' + v; }
  return '거래 ' + f.keys.length + '줄 ' + [f.누구 != null ? '누구: ' + (f.누구 || '비움') : '', f.왜 != null ? '왜: ' + (f.왜 || '비움') : ''].filter(Boolean).join(' · ');
}
