// ============================================================
// SformFill.js — md 서식 자동채움 [2026-12-17]
// ------------------------------------------------------------
// 세무사님 원문(12-17): 「자동채움 목적으로 이 MD서식을 구현하는 것이다. 보기용으로 참고용으로 구현한 것이 아니다.」
//   「개별사건에 연결되어 서식을 출력할때 사건정보에서 서식에 채울 데이타를 가져오지 못하는 경우를 대비해야 한다. 원칙적으로 데이타를 100% 가져올 수 있도록 해야 하며
//    그럴려면 사건정보를 충실히 확보해야 한다는 것을 시스테에 피드백시키기 위한 목적도 있는 것이다」
//   「사건정보에 없음 이라는 표시로 끝낼 것이 아니라, 시스템이 그 정보를 확보하도록 하라는 것이다」
//   「변형, 유추, 계산하여 도출하는 값을 … 시스템에다가 해당정보를 달라고 해야지」 · 「대리인정보도 채워도 된다」
// 계획서: docs/_기록/서식_기재규칙_자동채움_계획서_20261217.html(셋째 판)
//
// 하는 일 — 양식의 칸 표시 ⚠[확인필요: 칸 이름]마다 「무엇을 적는 칸인가(갈래)」를 칸 이름으로 가르고, 채울 칸은 사건 정보에서 값을 받아 넣는다.
//   갈래: 채움(사람·날짜·사건·자산 — 고객관리·설정 세무대리인·사건·장부) / 관청(접수번호 등 — 빈칸) / 도출(금액·세액 — 계산 도구·넥스가 셈해 넣음)
//         / 서술(이유·의견 — 넥스·세무사님이 씀) / 사람(서명·근로자·계좌 — 사람이 적음) / 그 밖
//   채움 칸인데 값이 없으면 「없음」으로 끝내지 않고 장부에 「물어볼것」으로 세운다(확보 고리) — 값이 들어오면 다음 채움 때 저절로 들어간다.
//   세무사님·넥스가 장부 「sf.…」 줄에 적은 값은 칸 지도가 그대로 받는다(사건 정보에 자리가 없던 값).
// 쓰는 곳: 보고서 탭 「관청 서식 만들기」(sform_fill 입구) · 넥스 office_form(nxfPrefill_) · 이음챗 서명 받기 앞 채움 — 한 함수(sfFill_)
// ============================================================

var SFORM_ACTIONS_ = ['sform_fill'];
function sform_dispatch_(body) {
  body = body || {};
  if (body.action === 'sform_fill') {
    var c = null; try { c = body.caseId ? akReadCase_(String(body.caseId)) : null; } catch (e) { c = null; }
    if (!c) return { success: false, error: '사건을 찾지 못했습니다.' };
    var r = sfFill_(String(body.md || ''), c, { form: String(body.form || ''), ask: body.ask === true });
    return Object.assign({ success: true }, r);
  }
  return { success: false, error: '모르는 요청입니다.' };
}

var SF_NEED_RE_ = /⚠\[확인필요:\s*([^\]]+)\]/g;
function sfDot_(ymd) { var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(ymd || '')); return m ? m[1] + '. ' + Number(m[2]) + '. ' + Number(m[3]) + '.' : String(ymd || ''); }
function sfToday_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function sfNum_(v) { var n = Number(String(v == null ? '' : v).replace(/[,\s원]/g, '')); return isFinite(n) && String(v).trim() !== '' ? n.toLocaleString('ko-KR') : String(v == null ? '' : v); }

// 칸 이름 → { base, idx } (「소재지 (2)」·「성명 (줄 3)」의 차례, 「⑭~⑰~세무대리인 성명(⑭)」의 마지막 마디)
function sfSplitKey_(key) {
  var k = String(key || '').trim(), idx = 1, m;
  if ((m = /\s*\((?:줄\s*)?(\d+)\)\s*$/.exec(k))) { idx = Number(m[1]); k = k.slice(0, m.index).trim(); }
  if (k.indexOf('~') >= 0) k = k.split('~').pop().trim();
  k = k.replace(/\([①-⑳㉑-㉟㊱-㊿][^)]*\)/g, '').replace(/[①-⑳㉑-㉟㊱-㊿]/g, '').trim();
  return { base: k, idx: idx };
}

// 갈래 가르기 — 칸 이름(띄어쓰기 뺀 글)으로
var SF_PARTY_ = [
  [/세무대리인|대리인|세무사|위임받는자|위임받은자|수임인|수임자|납세관리인|번역담당자/, 'agent'],
  [/양수인|양수자|매수인|취득자/, 'buyer'],
  [/양도인|양도자|매도인/, 'seller'],
  [/증여자/, 'donor'],
  [/수증자|수증인/, 'donee'],
  [/피상속인|사망자/, 'deceased'],
  [/위임자|신청인|신고인|청구인|납세자|의뢰인|고객|본인|상속인|상속받은사람|이의신청인|심사청구인|대표자|소득자/, 'client']
];
function sfClassify_(key) {
  var sp = sfSplitKey_(key), b = sp.base, n = b.replace(/\s+/g, '');
  var r = { key: key, base: b, idx: sp.idx, kind: 'other', party: '', field: '' };
  if (/접수증/.test(n)) { r.kind = 'person'; return r; }
  if (/^(접수번호|접수일자?|처리기간|처리결과|결재|담당자?|확인자|확인란|수수료|처리부서|접수자|접수처|접수인|세무서장확인|처리일자?)/.test(n)) { r.kind = 'office'; return r; }
  if (/서명|날인|\(인\)$|근로자|계좌|입금/.test(n)) { r.kind = 'person'; return r; }
  if (/(이유|사유|내용|요지|의견|쟁점|해명|취지|경위|설명|목적|범위|주제|사실)/.test(n) && !/(소재지|성명|주소)/.test(n)) { r.kind = 'write'; return r; }
  for (var i = 0; i < SF_PARTY_.length; i++) if (SF_PARTY_[i][0].test(n)) { r.party = SF_PARTY_[i][1]; break; }
  var f = '';
  if (/생년월일/.test(n)) f = 'birth';
  else if (/주민등록번호|주민번호|주민\(사업자\)등록번호|^등록번호$|등록번호$/.test(n) && !/사업자등록번호$/.test(n)) f = 'regNo';
  else if (/사업자등록번호|사업자번호/.test(n)) f = 'bizNo';
  else if (/관리번호/.test(n)) f = 'mgmtNo';
  else if (/전화|휴대|연락처/.test(n)) f = 'phone';
  else if (/주소|거소|주소지/.test(n)) f = 'addr';
  else if (/(사업장|사무소|본점|주된).{0,3}소재지/.test(n)) f = 'bizAddr';
  else if (/성명|이름|^상호$|상호\(법인명\)|법인명|명칭$|^고객명$|^의뢰인$|^납세자$|^청구인$|^신고인$|^피상속인$|^수증자$|^상속인$/.test(n)) f = 'name';
  else if (/상호$|상호\(/.test(n) && !/사업자등록번호/.test(n)) f = r.party === 'agent' ? 'firm' : 'name';
  else if (/자격/.test(n) && r.party === 'agent') f = 'qual';
  if (f) { r.kind = 'fill'; r.field = f; if (!r.party) r.party = f === 'mgmtNo' ? 'agent' : 'client'; return r; }
  if (/^(작성일|작성일자|신고일|신고일자|신청일|신청일자|청구일|청구일자|제출일|제출일자|날짜|년월일|일자|번역일|계산일)$/.test(n)) { r.kind = 'fill'; r.field = 'today'; return r; }
  if (/^(증여일|상속개시일|양도일|기준일|사망일|양도일\(기준\)|증여일\(기준\))/.test(n)) { r.kind = 'fill'; r.field = 'baseDate'; return r; }
  if (/^취득일/.test(n)) { r.kind = 'fill'; r.field = 'acqDate'; return r; }
  if (/^(귀속연도|귀속년도|과세연도|과세기간연도)$/.test(n)) { r.kind = 'fill'; r.field = 'year'; return r; }
  if (/^사건명$/.test(n)) { r.kind = 'fill'; r.field = 'caseName'; return r; }
  if (/^세목$/.test(n)) { r.kind = 'fill'; r.field = 'tax'; return r; }
  if (/^업무유형$/.test(n)) { r.kind = 'fill'; r.field = 'workType'; return r; }
  if (/^(법정신고기한|신고기한|예정신고기한|법정일)/.test(n)) { r.kind = 'fill'; r.field = 'dueDate'; return r; }
  if (/^(소재지|소재 ?지|양도자산소재지|자산소재지|부동산소재지)/.test(n) || /^소재지/.test(n)) { r.kind = 'fill'; r.field = 'assetLoc'; return r; }
  if (/^(양도가액|양도금액|양도대가|매매계약서금액)/.test(n)) { r.kind = 'fill'; r.field = 'trPrice'; return r; }
  if (/^취득가액/.test(n)) { r.kind = 'fill'; r.field = 'acqPrice'; return r; }
  if (/면적/.test(n) && !/금액/.test(n)) { r.kind = 'fill'; r.field = /토지|대지/.test(n) ? 'areaLand' : /건물|건축|연면적|전용/.test(n) ? 'areaBldg' : 'area'; return r; } // 토지·건물 면적은 따로(장부 자산 면적 하나를 두 칸에 같이 넣지 않음)
  if (/(금액|가액|세액|과세표준|합계|세율|공제|차익|소득금액|산출|누진|감면|단가|평균|할증|비율|지분율|주식수|건수|^계$|세$|기준시가|평가액)/.test(n)) { r.kind = 'derive'; return r; }
  return r;
}

// 사건 정보 모으기(한 번 채울 때 한 번)
function sfSources_(c) {
  var S = { c: c || {}, client: {}, agent: {}, L: null };
  try { var pf = eumAdmSignPrefill0_({ caseId: c.id }); if (pf && !pf.none && pf.success !== false) S.client = pf; } catch (e) {}
  // 고객 주민번호 전부(관청 제출 서식은 전부 — 계획서 ㉥) · 구분·사업자번호
  try {
    var d = client_getSheets_().clients.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
    for (var i = 1; i < d.length; i++) {
      if (String(d[i][col.id] || '') !== String(c.고객ID || '')) continue;
      var rrn = ''; try { if (col.주민등록번호암호화 !== undefined && d[i][col.주민등록번호암호화]) rrn = String(client_decryptRRN_(String(d[i][col.주민등록번호암호화]))).replace(/\D/g, ''); } catch (e) { rrn = ''; }
      S.client.rrn = rrn.length === 13 ? rrn.slice(0, 6) + '-' + rrn.slice(6) : '';
      S.client.kind = col.구분 !== undefined ? String(d[i][col.구분] || '') : '';
      S.client.bizNo = col.사업자번호 !== undefined ? String(d[i][col.사업자번호] || '').trim() : '';
      break;
    }
  } catch (e) {}
  try { S.agent = (typeof poaAgent_ === 'function' ? poaAgent_() : {}) || {}; } catch (e) { S.agent = {}; }
  try { var st = getTaxAgentSettings_() || {}; S.agent.mgmtNo = String(st.taxAgentMgmtNo || '').trim(); } catch (e) {}
  try { S.agent.rrn = sfAgentRrn_(); } catch (e) { S.agent.rrn = ''; }
  try { S.L = typeof ledgerLoad_ === 'function' ? ledgerLoad_(c.id) : null; } catch (e) { S.L = null; }
  return S;
}
function sfRow_(S, path) {
  var r = S.L && S.L.rows ? S.L.rows[path] : null;
  if (!r || (r.state !== '확정' && r.state !== '추정') || r.v === '' || r.v == null) return null;
  return { v: typeof r.v === 'object' ? (r.v.name || r.v.label || JSON.stringify(r.v)) : r.v, est: r.state === '추정' };
}

// 갈래(채움) 하나 → { v, src, path(장부에 청할 자리), label } — idx 2 이상은 줄 있는 자리(자산 a1·a2 …)만
function sfValue_(S, r) {
  var c = S.c, f = r.field, p = r.party, idx = r.idx, cl = S.client, ag = S.agent;
  var led = function (path, label) { var x = sfRow_(S, path); return { v: x ? x.v : '', src: x ? ('장부 ' + label + (x.est ? '(잠정)' : '')) : '', path: path, label: label }; };
  if (idx > 1 && /^(baseDate|caseName|tax|workType|dueDate|year)$/.test(f)) return { v: '', skip: true };
  if (f === 'today') return { v: sfDot_(sfToday_()), src: '오늘' };
  if (f === 'baseDate') { var x = led('기준일', '기준일'); if (!x.v && c.기준일) { x.v = String(c.기준일).slice(0, 10); x.src = '사건 기준일'; } x.v = x.v ? sfDot_(x.v) : ''; return x; }
  if (f === 'year') { var by = sfRow_(S, '기준일'), yy = String((by && by.v) || c.기준일 || '').slice(0, 4); return { v: /^\d{4}$/.test(yy) ? yy : '', src: '기준일의 해', path: '기준일', label: '기준일' }; }
  if (f === 'caseName') return { v: c.사건명 || '', src: '사건' };
  if (f === 'tax') return { v: c.세목 || '', src: '사건' };
  if (f === 'workType') return { v: c.업무유형 || '', src: '사건' };
  if (f === 'dueDate') return { v: c.법정일 ? sfDot_(String(c.법정일).slice(0, 10)) : '', src: '사건 법정일', path: 'sf.법정신고기한', label: '법정신고기한' };
  var ai = 'a' + Math.max(0, idx - 1);
  if (f === 'assetLoc') return led(ai + '.assetLocation', '자산' + idx + ' 소재지');
  if (f === 'area') return led(ai + '.assetArea', '자산' + idx + ' 면적');
  if (f === 'areaLand' || f === 'areaBldg') { // 자산 종류가 토지(건물)뿐일 때만 장부 면적을 그 칸에 — 토지+건물이면 따로 받은 값(sf.○.토지면적·건물면적)을 청함
    var kd = sfRow_(S, ai + '.assetKind'), kv = String((kd && kd.v) || ''), want = f === 'areaLand' ? 'land' : 'building';
    if (kv === want) return led(ai + '.assetArea', '자산' + idx + ' 면적');
    var sub = f === 'areaLand' ? '토지면적' : '건물면적';
    return led('sf.' + ai + '.' + sub, '자산' + idx + ' ' + sub);
  }
  if (f === 'acqDate') { var y = led(ai + '.acquisitionDate', '자산' + idx + ' 취득일'); y.v = y.v ? sfDot_(y.v) : ''; return y; }
  if (f === 'acqPrice') { var z = led(ai + '.acquisitionPrice', '자산' + idx + ' 취득가액'); z.v = z.v ? sfNum_(z.v) : ''; return z; }
  if (f === 'trPrice') { var w = led('c' + Math.max(0, idx - 1) + '.totalPrice', '양도가액'); w.v = w.v ? sfNum_(w.v) : ''; return w; }
  if (idx > 1) return { v: '', skip: true }; // 사람 칸 둘째 줄부터는 그 줄 값이 있을 때만(빈 줄 허용)
  if (p === 'agent') {
    var am = { name: ag.name, firm: ag.firm, addr: ag.addr, bizAddr: ag.addr, phone: ag.phone, birth: ag.birth, bizNo: ag.bizNo, mgmtNo: ag.mgmtNo, qual: ag.qual, regNo: ag.rrn };
    return { v: am[f] || '', src: '설정 › 기본 › 세무대리인 정보', path: 'sf.agent.' + f, label: '세무대리인 ' + sfFieldKo_(f), setting: true };
  }
  if (p === 'buyer') return led('c0.buyer.' + (f === 'name' ? 'name' : f === 'addr' ? 'address' : 'regNo'), '양수인 ' + sfFieldKo_(f));
  if (p === 'seller' && f !== 'phone' && f !== 'birth') { var s1 = led('seller.' + (f === 'name' ? 'name' : f === 'addr' ? 'address' : 'regNo'), '양도인 ' + sfFieldKo_(f)); if (s1.v) return s1; }
  if (p === 'donor') return led('g.giftDonor' + (f === 'name' ? 'Name' : f === 'addr' ? 'Address' : 'RegNo'), '증여자 ' + sfFieldKo_(f));
  if (p === 'donee' && f !== 'phone' && f !== 'birth') { var d1 = led('g.giftDonee' + (f === 'name' ? 'Name' : f === 'addr' ? 'Address' : 'RegNo'), '수증자 ' + sfFieldKo_(f)); if (d1.v) return d1; }
  if (p === 'deceased') { var dd = led('i.deceasedName', '피상속인 성명'); if (f === 'name') return dd; return led('sf.deceased.' + f, '피상속인 ' + sfFieldKo_(f)); }
  // 고객(신청인·신고인·납세자·위임자 …)
  var biz = /법인|사업/.test(cl.kind || '') || !!cl.bizNo;
  var v = '', src = '고객관리';
  if (f === 'name') v = cl.name || c.고객명 || '';
  else if (f === 'addr' || f === 'bizAddr') v = cl.addr || '';
  else if (f === 'phone') v = cl.phone || '';
  else if (f === 'birth') v = cl.birth || '';
  else if (f === 'bizNo') v = cl.bizNo || '';
  else if (f === 'regNo') v = /위임자/.test(r.base) ? (cl.regNo || '') : (biz && /사업자|법인/.test(r.base) ? cl.bizNo : (cl.rrn || cl.regNo || ''));
  return { v: v, src: src, path: 'sf.client.' + f, label: '고객 ' + sfFieldKo_(f), client: true };
}
function sfFieldKo_(f) { return ({ name: '성명', addr: '주소', bizAddr: '사업장 소재지', phone: '전화번호', birth: '생년월일', regNo: '주민등록번호', bizNo: '사업자등록번호', mgmtNo: '관리번호', qual: '자격', firm: '상호' })[f] || f; }

// 채우기 — md의 칸 표시를 갈래대로 처리. opts.ask면 못 받은 채움 칸을 장부에 「물어볼것」으로 세운다(만들 때만 — 보기만 할 땐 안 씀)
function sfFill_(md, c, opts) {
  opts = opts || {};
  var S = sfSources_(c), out = String(md || ''), keys = [], seen = {};
  var m; SF_NEED_RE_.lastIndex = 0;
  while ((m = SF_NEED_RE_.exec(out))) { var k = m[1].trim(); if (!seen[k]) { seen[k] = 1; keys.push(k); } }
  var res = { filled: [], asked: [], left: { derive: [], write: [], person: [], other: [], missing: [] }, office: 0, total: keys.length };
  var asks = [];
  keys.forEach(function (k) {
    var r = sfClassify_(k), tag = '⚠[확인필요: ' + k + ']';
    if (r.kind === 'office') { out = out.split(tag).join(''); res.office++; return; }
    if (r.kind !== 'fill') {
      // 세무사님·넥스가 장부에 적어 둔 값(사건 정보에 자리가 없던 칸)
      var own = sfRow_(S, 'sf.k.' + r.base);
      if (own) { out = out.split(tag).join(String(own.v)); res.filled.push({ k: k, src: '장부(sf)' }); return; }
      res.left[r.kind === 'derive' ? 'derive' : r.kind === 'write' ? 'write' : r.kind === 'person' ? 'person' : 'other'].push(k); return;
    }
    var x = sfValue_(S, r);
    if (!x.v && x.path) { var own2 = sfRow_(S, x.path.indexOf('sf.') === 0 ? x.path : 'sf.' + x.path); if (own2) x = Object.assign({}, x, { v: own2.v, src: '장부(sf)' }); }
    if (x.v) { out = out.split(tag).join(String(x.v)); res.filled.push({ k: k, src: x.src }); return; }
    if (x.skip || r.idx > 1) { res.left.other.push(k); return; } // 둘째 줄부터(둘째 자산·둘째 사람)는 값이 없으면 빈 줄 그대로 — 묻지 않음
    res.left.missing.push(k);
    if (x.path && asks.every(function (a) { return a.path !== x.path; })) asks.push({ path: x.path, label: x.label || r.base, key: k, setting: x.setting, client: x.client });
  });
  if (opts.ask && c && c.id && asks.length && typeof ledgerAsk_ === 'function') {
    asks.slice(0, 20).forEach(function (a) {
      var where = a.setting ? '설정 › 기본 › 세무대리인 정보' : a.client ? '고객관리(또는 장부)' : '사건 장부';
      var q = (opts.form ? '서식 「' + opts.form + '」' : '서식') + ' 칸 「' + a.key + '」에 넣을 ' + a.label + '이(가) 사건 정보에 없습니다 — ' + where + '에 넣어 주시면 다음에 서식을 만들 때 저절로 채웁니다.';
      try { var rr = ledgerAsk_(c.id, { path: a.path, label: a.label, question: q, by: 'GAS', turn: '세무사님' }); if (rr && rr.ok !== false) res.asked.push(a.label); } catch (e) {}
    });
  }
  res.md = out;
  res.요약 = '채운 칸 ' + res.filled.length + ' · 사건 정보에 없어 청한 칸 ' + res.left.missing.length + (res.asked.length ? '(장부 물어볼 것 ' + res.asked.length + ')' : '') + ' · 셈해 넣을 칸 ' + res.left.derive.length + ' · 쓸 칸 ' + res.left.write.length + ' · 사람이 적을 칸 ' + res.left.person.length + (res.office ? ' · 관청 칸 ' + res.office + '(빈칸)' : '');
  return res;
}

// 세무대리인 주민등록번호 — 세무사님 12-17 「대리인정보도 채워도 된다」. 스크립트 속성에 암호로(고객 주민번호와 같은 방식), 화면에는 가린 꼴만
function sfAgentRrn_() {
  var e = PropertiesService.getScriptProperties().getProperty('TAX_AGENT_RRN_ENC');
  if (!e) return '';
  var r = String(client_decryptRRN_(e) || '').replace(/\D/g, '');
  return r.length === 13 ? r.slice(0, 6) + '-' + r.slice(6) : '';
}
function sfAgentRrnSave_(v) {
  var d = String(v || '').replace(/\D/g, ''), P = PropertiesService.getScriptProperties();
  if (!d) { P.deleteProperty('TAX_AGENT_RRN_ENC'); return { success: true, cleared: true }; }
  if (d.length !== 13) return { success: false, error: '주민등록번호는 13자리입니다.' };
  P.setProperty('TAX_AGENT_RRN_ENC', client_encryptRRN_(d));
  return { success: true };
}
function sfAgentRrnMasked_() { var r = ''; try { r = sfAgentRrn_(); } catch (e) { r = ''; } return r ? r.slice(0, 8) + '******' : ''; }
