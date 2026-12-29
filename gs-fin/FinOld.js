/** 예전에 적으신 답 옮기기 [2026.12.29 — 계획서 4번 차례]
 *  예전 화면(시트의 ✎ 칸)에 적으신 답은 `_금융거래_검토.json`에 그대로 있고 새 거래장도 그것을 읽어 센다.
 *  여기서는 답을 하나씩 훑어 새 거래장에 이어졌는지 가른다 — 이어진 것 + 자리가 없는 것 = 모두(하나도 말없이 빠지지 않음).
 *  셈은 바꾸지 않는다(보기만). 화면·시험이 같은 코드를 쓴다. */
function finOldTxt_(v) { if (v == null || typeof v === 'object') return ''; return String(finCellUser_(String(v)) || '').trim(); }
function finOldAnswers_(X, U) {
  var out = [], by = {}, bun = {}, wd = {}, ppl = {};
  U = U || {};
  (X.rows || []).forEach(function (r) {
    by[r.k] = r;
    if (r.묶음) (bun[r.묶음] = bun[r.묶음] || []).push(r);
    if (r.글열쇠) (wd[r.글열쇠] = wd[r.글열쇠] || []).push(r);
  });
  (X.사람표 || []).forEach(function (p) { ppl[finRvNorm_(p.이름)] = p; });
  var put = function (무엇, 글, 답, 어디, 까닭, keys) {
    out.push({ 무엇: 무엇, 글: 글, 답: 답, 이어짐: !!어디, 어디: 어디 || '', 까닭: 까닭 || '', keys: keys || [] });
  };
  var say = function (r, k) { return r ? r.d + ' ' + (r.out > 0 ? '나감 ' + finFixWon_(r.out) : '들어옴 ' + finFixWon_(r.in)) + ' ' + (r.글 || '') : '(찾지 못한 거래) ' + k; };
  // ① 거래 줄에 적으신 것
  Object.keys(U.rows || {}).forEach(function (k) {
    var o = U.rows[k] || {}, r = by[k], ks = r ? [k] : [], gone = '지금 합친 거래에 이 줄이 없습니다(파일이 빠졌거나 줄이 바뀜)', t;
    if ((t = finOldTxt_(o.상대))) put('상대', say(r, k), t, r && r.누가 === '세무사님' ? '누구' : '', r ? '새 거래장의 「누구」에 들어가지 않았습니다' : gone, ks);
    var why = function (이름, v) { put(이름, say(r, k), v, r && r.왜누가 === '세무사님' ? '왜' : '', r ? '새 거래장의 「왜」에 들어가지 않았습니다' : gone, ks); };
    if ((t = finOldTxt_(o.성격))) {
      // 소명도 함께 적으신 줄은 「왜」에 소명이 들어간다 — 이어졌다고 하지 않고 사실대로
      if (!r || r.왜 === t) why('성격', t); else put('성격', say(r, k), t, '', '「왜」에는 「' + r.왜 + '」이(가) 들어 있습니다 — 셈에는 이 성격도 그대로 씁니다', ks);
    }
    // 시트의 「소명 ✎」 칸은 이름이 소명액으로 저장된다 — 글도, 금액도 들어 있다
    if ((t = finOldTxt_(o.소명액 != null && o.소명액 !== '' ? o.소명액 : o.소명))) why('소명', /^[\d,.]+$/.test(t) ? finFixWon_(Number(t.replace(/,/g, '')) || 0) : t);
    if ((t = finOldTxt_(o.묶음))) put('묶음', say(r, k), t, '', r ? '새 거래장에는 묶음 칸이 없습니다 — 여러 줄을 골라 한 번에 고치시면 됩니다' : gone, ks);
    if ((t = finOldTxt_(o.메모))) put('메모', say(r, k), t, '', '새 거래장에는 메모 칸이 없습니다', ks);
  });
  // ② 사람
  (U.rel || []).forEach(function (x) {
    var p = ppl[finRvNorm_(x.이름)], t = finOldTxt_(x.갈래);
    if (t) put('사람', x.이름, t, p && p.정함 ? '사람' : '', '새 사람표에 없습니다');
    if ((t = finOldTxt_(x.메모))) put('사람 메모', x.이름, t, '', '새 거래장에는 메모 칸이 없습니다');
  });
  // ③ 글자마다 정하신 성격 · 묶음마다 정하신 판단
  var many = function (무엇, 이름, 답, rows, 없음) {
    rows = rows || [];
    var hit = rows.filter(function (r) { return r.왜 === 답 || r.왜누가 === '세무사님'; });
    put(무엇, 이름 + (rows.length ? ' — ' + rows.length + '줄' : ''), 답, rows.length && hit.length === rows.length ? '왜' : '',
      !rows.length ? 없음 : (rows.length - hit.length) + '줄의 「왜」가 이 답과 다릅니다', rows.map(function (r) { return r.k; }));
  };
  Object.keys(U.natWords || {}).forEach(function (k) { var t = finOldTxt_(U.natWords[k]); if (t) many('글자 성격', k, t, wd[k], '지금 합친 거래에 이 글자가 없습니다'); });
  Object.keys(U.bundles || {}).forEach(function (k) {
    var b = U.bundles[k] || {}, t = finOldTxt_(b.판단);
    if (t) many('묶음 판단', k, t === '생활비·부양' ? '가족비' : t, bun[k], '지금 합친 거래에 이 묶음이 없습니다');
    if ((t = finOldTxt_(b.메모))) put('묶음 메모', k, t, '', '새 거래장에는 메모 칸이 없습니다', (bun[k] || []).map(function (r) { return r.k; }));
  });
  // ④ 사건 기준
  Object.keys(U.base || {}).forEach(function (k) { var t = finOldTxt_(U.base[k]); if (t) put('사건 기준', k, t, '기준', ''); });
  // ⑤ 새 거래장에 자리가 없는 것 — 짚을 곳 · 받을 자료
  [['flags', '짚을 곳', '상태'], ['wants', '받을 자료', '요청']].forEach(function (z) {
    Object.keys(U[z[0]] || {}).forEach(function (k) {
      var o = U[z[0]][k] || {}, t = finOldTxt_(o[z[2]]), id = k.replace(/^[^:]*:/, ''), ks = by[id] ? [id] : [], nm = by[id] ? say(by[id], id) : k;
      if (t) put(z[1], nm, t, '', '검토서에는 그대로 들어갑니다 — 새 거래장에는 이 칸이 없습니다', ks);
      if ((t = finOldTxt_(o.메모))) put(z[1] + ' 메모', nm, t, '', '검토서에는 그대로 들어갑니다 — 새 거래장에는 이 칸이 없습니다', ks);
    });
  });
  var nex = Object.keys(U.nexV || {}).filter(function (k) { return U.nexV[k] && U.nexV[k].v; }).length;
  return { 답: out, 모두: out.length, 이어짐: out.filter(function (x) { return x.이어짐; }).length, 넥스: nex };
}
