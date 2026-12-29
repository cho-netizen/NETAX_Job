// [2026-12-29] 거래장 ↔ 엑셀. 시트에는 줄마다 열쇠가 있어 차례를 바꾸거나 줄을 지워도 제 거래를 찾는다.
// 받는 것은 「누구」「왜」뿐이다 — 날짜·금액은 통장이 준 것이라 엑셀에서 고쳐도 받지 않고 알린다.
// 내려받을 때의 글을 같이 실어, 손대지 않은 칸이 그 사이 화면에서 고치신 것을 덮지 않게 한다.
var FIN_XLS_HEAD_ = ['날짜', '시각', '통장', '들어옴', '나감', '통장에 적힌 글', '누구', '왜', '일가', '열쇠 (지우지 마세요)', '내려받을 때 누구', '내려받을 때 왜'];

function finFixSheet_(X) {
  var top = X.기준 || {}, days = !!top.상속개시일;
  var flow = function (list, name) {
    return [[name, '건수', '들어옴', '나감', '나감 − 들어옴', '큰돈 나감', '작은 돈 나감', '이름대로 기간 안 나감', '상속인이 받았다고 볼 때 나감', '처음', '마지막']].concat((list || []).map(function (x) {
      return [x.이름 || '사람 없음', x.줄, x.들어옴, x.나감, x.나감 - x.들어옴, x.큰돈 ? x.큰돈.나감 : 0, x.작은돈 ? x.작은돈.나감 : 0,
        days && x.이름대로 ? x.이름대로.나감 : '', days && x.상속인몫 ? x.상속인몫.나감 : '', x.처음 || '', x.마지막 || ''];
    }));
  };
  return {
    거래장: [FIN_XLS_HEAD_.slice()].concat((X.rows || []).map(function (r) {
      return [r.d, r.t || '', r.acct, r.in || '', r.out || '', r.글 || '', r.누구 || '', r.왜 || '', r.일가 || '', r.k, r.누구 || '', r.왜 || ''];
    })),
    상대별: flow(X.사람, '상대'),
    일가: flow(X.일가, '일가')
  };
}

function finXlsTx_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function finXlsNum_(v) { return Number(finXlsTx_(v).replace(/[^\d.\-]/g, '')) || 0; }
// 엑셀이 날짜 칸을 제멋대로 바꾸어도(2025-1-3·2025. 1. 3·1/3/25) 같은 날이면 같게 본다
function finXlsDay_(v) {
  var s = finXlsTx_(v), m = /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(s), p = function (x) { return ('0' + x).slice(-2); };
  if (m) return m[1] + '-' + p(m[2]) + '-' + p(m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + p(m[1]) + '-' + p(m[2]) : s;
}

function finFixFromSheet_(X, tbl) {
  var at = -1, i, col = {}, say = [];
  for (i = 0; i < Math.min((tbl || []).length, 20) && at < 0; i++) if ((tbl[i] || []).some(function (c) { return /^열쇠/.test(finXlsTx_(c)); })) at = i;
  if (at < 0) return { 고침: [], 알림: [], error: '「열쇠」 칸을 찾지 못했습니다. 여기서 내려받은 엑셀의 「거래장」 시트를 올려 주세요.' };
  tbl[at].forEach(function (c, j) { var t = finXlsTx_(c); if (/^열쇠/.test(t)) t = '열쇠'; if (col[t] == null) col[t] = j; });
  if (col.누구 == null && col.왜 == null) return { 고침: [], 알림: [], error: '「누구」와 「왜」 칸이 모두 없습니다.' };
  var byK = {}, seen = {}, grp = {}, order = [], none = 0, dup = 0, amt = 0, late = 0;
  (X.rows || []).forEach(function (r) { byK[r.k] = r; });
  tbl.slice(at + 1).forEach(function (row) {
    row = row || [];
    if (!row.some(function (c) { return finXlsTx_(c); })) return;
    var get = function (nm) { return col[nm] == null ? null : finXlsTx_(row[col[nm]]); };
    var k = String(row[col.열쇠] == null ? '' : row[col.열쇠]).trim(), r = byK[k];
    if (!r) { none++; return; }
    if (seen[k]) { dup++; return; }
    seen[k] = 1;
    if ((col.들어옴 != null && finXlsNum_(row[col.들어옴]) !== (r.in || 0)) || (col.나감 != null && finXlsNum_(row[col.나감]) !== (r.out || 0)) ||
      (col.날짜 != null && finXlsDay_(row[col.날짜]) !== r.d)) amt++;
    var f = {};
    ['누구', '왜'].forEach(function (nm) {
      var v = get(nm); if (v == null) return;
      var was = get('내려받을 때 ' + nm), now = finXlsTx_(r[nm]);
      if (was == null) was = now;
      if (v === was || v === now) return;
      if (was !== now) late++;
      f[nm] = v;
    });
    if (f.누구 == null && f.왜 == null) return;
    var g = JSON.stringify([f.누구 == null ? null : f.누구, f.왜 == null ? null : f.왜]);
    if (!grp[g]) { grp[g] = { 종류: '줄', keys: [] }; if (f.누구 != null) grp[g].누구 = f.누구; if (f.왜 != null) grp[g].왜 = f.왜; order.push(g); }
    grp[g].keys.push(k);
  });
  if (none) say.push('이 사건 거래장에 없는 줄 ' + none + '개는 넣지 않습니다.');
  if (dup) say.push('같은 거래가 두 번 있는 줄 ' + dup + '개는 먼저 나온 것만 봅니다.');
  if (amt) say.push('날짜나 금액이 통장과 다른 줄이 ' + amt + '개 있습니다. 날짜와 금액은 통장 그대로 둡니다.');
  if (late) say.push('내려받으신 뒤 화면에서 바뀐 칸 ' + late + '개는 엑셀에 적으신 글로 바꿉니다.');
  return { 고침: order.map(function (g) { return grp[g]; }), 알림: say };
}
