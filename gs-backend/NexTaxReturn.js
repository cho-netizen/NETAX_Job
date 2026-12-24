// [2026-12-17] 국세 과세표준신고서 본체(증여 별지 제10호·상속 제9호·양도 제84호 본표)를 md 서식으로 채운다.
//  세무사님 원문(12-17): 「…증여세신고서를 pdf로 만든다고 대답하고서는 멈췄다. 아니 내가 요구하는 것은 md서식에 데이타를 채워넣는 서식작성이었다.」
//   → 「신고서 본체도 만들어라. 그리고 md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」
//  원인: 12-02 서식 목록에서 국세 신고서 본체만 「화면 PDF」 길(print_pdf)로 남겨 md 서식이 없었다 — 넥스가 PDF를 제안하고 멈춤.
//  길: 사건에 저장된 세액계산(장부 계산·경우(안)·화면 저장) 하나를 고른다 → 저장된 입력으로 엔진을 다시 돌린다(runUiEngineCalcTool_)
//   → 원본 서식 출력 모듈(job.netax.kr/app/formprint/mappers.js — 화면 원본 PDF와 같은 칸 지도)이 칸 값을 낸다
//   → 양식(templates/보고서/<서식>.md, tools/sform-parts/l-taxreturn.js)의 ⚠[확인필요: 칸 키] 자리에 넣는다. 넥스·사람은 금액을 짓지 않는다.
//  인적사항은 사건 장부(수증자·증여자·피상속인 칸)·고객관리·세무대리인 정보로 채우고, 모르는 칸은 ⚠로 남겨 여쭌다.
var TXR_FORMS_ = {
  '증여세과세표준신고서': { tax: '증여세', map: '증여10호', tool: 'calculate_gift_tax', rate: '㉟',
    ask: ['①', '②', '④', '⑦', '⑧', '⑨', '⑩', '⑪', '⑮', '서명~신고인 성명(서명란)', '서명~관할 세무서 이름("세무서장" 앞)'],
    phones: [['⑥~전화번호(자택) (수증자)', '⑥~전화번호(휴대전화) (수증자)'], ['⑫~전화번호(자택) (증여자)', '⑫~전화번호(휴대전화) (증여자)']],
    pays: [['51~납부방법 — 연부연납 금액', '51~납부방법 — 연부연납 납부 및 신청일'], ['52~납부방법 — 분납 금액', '52~납부방법 — 분납 납부 및 신청일'], ['53~납부방법 — 신고납부 금액', '53~납부방법 — 신고납부 납부 및 신청일']] },
  '상속세과세표준신고서': { tax: '상속세', map: '상속9호', tool: 'calculate_inheritance_tax', rate: '㉒',
    ask: ['①', '②', '④', '⑤', '⑧', '⑨', '⑪', '⑬', '⑭~⑰~세무대리인 관리번호(⑯)', '신고인(서명)', '세무서장'],
    phones: [['⑥~전화번호(자택)', '⑥~전화번호(휴대전화)']],
    pays: [['㊷~연부연납 (납부·신청 일자)', '㊷~연부연납 — 납부·신청 일자'], ['㊸~물납', '㊸~물납 — 납부·신청 일자'], ['㊹~분납 (현금)', '㊹~분납 — 납부·신청 일자'], ['㊺~신고납부 (현금)', '㊺~신고납부 — 납부·신청 일자']] },
  '양도소득세과세표준신고서': { tax: '양도소득세', map: '양도84호', tool: 'calculate_transfer_tax_multi', rate: '',
    ask: ['귀속연도', '①@성명', '①@주민등록번호', '①@주소', '①@전화번호', '②@성명', '②@주민등록번호', '②@양도자산소재지', '②@관계', '신고인서명', '세무서', '세무대리인@관리번호'],
    phones: [], pays: [] }
};
var TXR_MAP_URL_ = 'https://job.netax.kr/app/formprint/mappers.js';
var TXR_NF_ = null;
var TXR_FILING_ = { ontime: '기한 내 신고', underreported: '수정신고', unreported: '기한 후 신고' };

function txrIsForm_(form) { return !!TXR_FORMS_[String(form || '')]; }
// 원본 서식 출력 모듈 — 화면과 같은 파일을 받아 서버에서 돌린다(document가 없으면 화면 칸 읽기는 건너뜀)
function txrNF_() {
  if (TXR_NF_) return TXR_NF_;
  var res = UrlFetchApp.fetch(TXR_MAP_URL_ + '?t=' + Math.floor(Date.now() / 600000), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('원본 서식 출력 모듈(mappers.js)을 받지 못했습니다(' + res.getResponseCode() + ')');
  var m = { exports: {} };
  new Function('module', 'exports', res.getContentText('UTF-8'))(m, m.exports);
  if (!m.exports || !m.exports.mappers) throw new Error('원본 서식 출력 모듈 모양이 다릅니다');
  TXR_NF_ = m.exports;
  return TXR_NF_;
}
// 그 세목의 계산 저장본(경우(안) 포함) — 넥스·화면이 고를 목록
function txrCalcs_(c, def) {
  var all = Array.isArray(c.세액계산결과) ? c.세액계산결과 : [];
  return all.filter(function (e) { return e && e.세목 === def.tax && e.저장값; }).map(function (e) {
    return { id: e.id, 이름: e.안 ? '[경우(안)] ' + (e.안.이름 || '') : (e.구분 || '계산'), 납세자: e.납세자 || '', 최종세액: e.최종세액, 계산일: e.계산일 || '', 장부: !!e.저장값.ledger };
  });
}
function txrPick_(c, def, calcId) {
  var all = (Array.isArray(c.세액계산결과) ? c.세액계산결과 : []).filter(function (e) { return e && e.세목 === def.tax && e.저장값; });
  var list = txrCalcs_(c, def);
  if (!all.length) return { error: '이 사건에 저장된 ' + def.tax + ' 계산이 없습니다 — 먼저 계산을 저장하세요(case_ledger do=calc 또는 calc_scenario, 화면 세액계산 「저장」). 신고서 금액은 저장된 계산으로만 채웁니다.' };
  if (calcId) { var hit = all.filter(function (e) { return e.id === calcId; })[0]; return hit ? { entry: hit } : { error: '계산 저장본 ' + calcId + '을(를) 찾지 못했습니다.', 계산저장본: list }; }
  if (all.length === 1) return { entry: all[0] };
  return { error: def.tax + ' 계산 저장본이 ' + all.length + '개입니다 — 어느 계산으로 신고서를 채울지 calcId로 정하세요(세무사님께 여쭐 일이면 여쭘).', 계산저장본: list };
}
function txrRow_(L, p) { var r = L && L.rows ? (typeof ledgerAliasRow_ === 'function' ? ledgerAliasRow_(L, p) : L.rows[p]) : null; return r && (r.state === '확정' || r.state === '추정') ? String(r.v == null ? '' : r.v) : ''; }
function txrToday_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
// 고객관리 사람 — 이름이 같으면 고객관리 주소·연락처·등록번호로 빈 칸을 채움
function txrPerson_(base, cl) {
  var p = base || {};
  if (cl && cl.name && p.name && String(cl.name).replace(/\s/g, '') === String(p.name).replace(/\s/g, '')) {
    if (!p.regNo && cl.regNo) p.regNo = cl.regNo;
    if (!p.address && cl.addr) p.address = cl.addr;
    if (!p.phone && cl.phone) p.phone = cl.phone;
  }
  return p;
}
function txrAgent_() {
  var a = typeof poaAgent_ === 'function' ? poaAgent_() : {}, s = {};
  try { s = getTaxAgentSettings_() || {}; } catch (e) { s = {}; }
  return { name: a.name || '', bizNo: a.bizNo || '', phone: a.phone || '', mgmtNo: String(s.taxAgentMgmtNo || '').trim() };
}
// 저장본 → 칸 지도에 넘길 ctx 묶음(사람이 여럿인 저장본은 which로 고름)
function txrRuns_(c, def, entry, opts) {
  var sv = entry.저장값 || {}, runs = [], who = String(opts.who || '').trim();
  var L = null; try { L = ledgerLoad_(c.id, true); } catch (e) { L = null; }
  var pf = null; try { pf = eumAdmSignPrefill_({ caseId: c.id }); } catch (e) { pf = null; }
  var cl = pf && !pf.none && pf.success !== false ? pf : null;
  var ta = txrAgent_(), today = txrToday_();
  if (def.map === '증여10호') {
    var items = sv.inputs ? [{ input: sv.inputs, result: null }] : (sv.giftResults || []);
    items.forEach(function (it, i) {
      var input = it.input || {}, r = sv.inputs || !it.result ? runUiEngineCalcTool_(def.tool, input) : it.result;
      var gno = Number(sv.증여번호) || 0, P = gno > 0 ? 'g' + gno + '.' : 'g.';
      var donee = txrPerson_({ name: (sv.inputs ? entry.납세자 : '') || txrRow_(L, P + 'giftDoneeName'), regNo: txrRow_(L, P + 'giftDoneeRegNo'), address: txrRow_(L, P + 'giftDoneeAddress'), resident: input.isDoneeResident === false ? 'nonresident' : 'resident' }, cl);
      var donor = txrPerson_({ name: txrRow_(L, P + 'giftDonorName'), regNo: txrRow_(L, P + 'giftDonorRegNo'), address: txrRow_(L, P + 'giftDonorAddress'), filingStatus: input.filingStatus || 'ontime' }, null);
      runs.push({ who: donee.name || ('수증자' + (i + 1)), r: r, ctx: { r: r, donee: donee, donor: donor, relation: input.relation, genSkip: !!input.isGenerationSkip, giftDate: input.giftDate || '', item: {}, taxAgent: ta,
        신고구분: opts.신고구분 || undefined, 신고일: today, installment: Number(opts.installment) || 0, split: Number(opts.split) || 0 } });
    });
  } else if (def.map === '상속9호') {
    var input = sv.inputs || null, r = input ? runUiEngineCalcTool_(def.tool, input) : sv.result;
    var rp = txrPerson_({ name: cl && cl.name ? cl.name : String(c.고객명 || '') }, cl);
    var hn = ''; Object.keys((L && L.rows) || {}).forEach(function (p) { var m = /^i\.heir(\d+)\.name$/.exec(p); if (m && !hn && txrRow_(L, p).replace(/\s/g, '') === String(rp.name || '').replace(/\s/g, '')) hn = 'i.heir' + m[1] + '.relation'; });
    rp.relation = hn ? txrRow_(L, hn) : '';
    var dc = { name: txrRow_(L, 'i.deceasedName'), regNo: txrRow_(L, 'i.deceasedRegNo'), address: txrRow_(L, 'i.deceasedAddress'), deathDate: (input && input.dateOfDeath) || txrRow_(L, '기준일') || c.기준일 || '' };
    runs.push({ who: rp.name, r: r, ctx: { r: r, reporter: rp, deceased: dc, phone: rp.phone, taxAgent: ta, 신고구분: opts.신고구분 || TXR_FILING_[(input && input.filingStatus) || 'ontime'], 신고일: today,
      installment: Number(opts.installment) || 0, split: Number(opts.split) || 0 } });
  } else {
    var F = txrCodeFns_();
    var groups = (sv.inputs && sv.inputs.transactions) ? [{ seller: { name: entry.납세자 || String(c.납세자 || c.고객명 || '') }, assets: ((sv.inputs || {}).transactions) || [], result: null }] : (sv.transferResults || []);
    groups.forEach(function (gr, i) {
      var tx = gr.assets || [], r = gr.result || runUiEngineCalcTool_(def.tool, { transactions: tx });
      var seller = txrPerson_(Object.assign({}, gr.seller || {}), cl);
      var assets = tx.map(function (a) { var s = null; try { s = runUiEngineCalcTool_('calculate_transfer_tax', a); } catch (e) { s = null; } return { asset: a, single: s, rateCode: F.rate(a), typeCode: F.type(a) }; });
      var td = tx.map(function (a) { return String(a.transferDate || ''); }).filter(Boolean).sort().pop() || '';
      runs.push({ who: seller.name || ('양도인' + (i + 1)), r: r, ctx: { r: r, assets: assets, seller: seller, buyers: gr.buyers || [], 귀속연도: td ? td.slice(0, 4) : '', taxAgent: ta, 신고구분: opts.신고구분 || undefined, 신고일: today } });
    });
  }
  if (runs.length > 1 && !who && !opts.which) return { error: '이 계산 저장본에 신고인이 ' + runs.length + '명입니다(' + runs.map(function (x, k) { return (k + 1) + '. ' + x.who; }).join(', ') + ') — which(번호) 또는 who(이름)로 정하세요.' };
  var pick = who ? runs.filter(function (x) { return x.who.replace(/\s/g, '') === who.replace(/\s/g, ''); })[0] : runs[(Number(opts.which) || 1) - 1];
  return pick ? { run: pick } : { error: '그 신고인을 저장본에서 찾지 못했습니다(' + runs.map(function (x) { return x.who; }).join(', ') + ')' };
}
function txrFmt_(def, k, v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && isFinite(v)) {
    if (def.rate && k === def.rate) return v + '%';
    var s = String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (v < 0 ? '-' : '') + s;
  }
  return String(v).replace(/\|/g, '/').replace(/\r?\n/g, ' ');
}
// 칸 값 넣기 — 값 있는 칸은 값, 체크 칸은 [√], 모르는 인적사항은 ⚠로 남기고 나머지 빈 금액 칸은 비움
function txrFill_(tpl, def, out, calcId) {
  var vals = out.values || {}, md = String(tpl);
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var ph = function (k) { return '⚠[확인필요: ' + k + ']'; };
  var used = {};
  Object.keys(vals).forEach(function (k) {
    if (md.indexOf(ph(k)) >= 0) { md = md.split(ph(k)).join(txrFmt_(def, k, vals[k])); used[k] = 1; return; }
    var v = String(vals[k]); var re = new RegExp('\\[ \\] ' + esc(v) + '(?![가-힣])');
    if (re.test(md)) { md = md.replace(re, '[√] ' + v); used[k] = 1; }
  });
  def.phones.forEach(function (pr) { if (!(pr[0] in vals) && !(pr[1] in vals)) md = md.split(ph(pr[0])).join(''); });
  def.pays.forEach(function (pr) { if (!(pr[0] in vals) || !Number(vals[pr[0]])) { md = md.split(ph(pr[0])).join('').split(ph(pr[1])).join(''); } });
  var keep = def.ask.concat(def.phones.map(function (p) { return p[1]; })).concat(def.pays.map(function (p) { return p[1]; }));
  md = md.replace(/⚠\[확인필요:\s*([^\]]+)\]/g, function (m, k) { return keep.indexOf(k.trim()) >= 0 ? m : ''; });
  md = md.replace(/ \/ (?=\s*\|)/g, ' '); // 납부방법 칸: 금액·날짜 둘 다 빈 줄의 「 / 」
  // 서식표 표시 줄 안에 계산저장본 번호(넥스에게 줄 때 작성 안내 주석은 떼지만 이 줄은 남는다) — 저장할 때 금액을 이 저장본과 맞댄다
  return md.replace(/(<!--\s*서식표[^\n]*?)\s*-->/, '$1 · 계산저장본: ' + calcId + ' (금액 칸은 GAS가 이 저장본으로 채움 — 숫자는 계산을 고쳐 저장한 뒤 다시 만든다) -->');
}
// 신고서 md 만들기 — {md, calcId, 남은칸, 알림}
function txrMake_(c, form, opts) {
  opts = opts || {};
  var def = TXR_FORMS_[form]; if (!def) return { error: form + '은(는) 국세 신고서 본체가 아닙니다.' };
  var pk = txrPick_(c, def, String(opts.calcId || '').trim()); if (pk.error) return pk;
  var rr = txrRuns_(c, def, pk.entry, opts); if (rr.error) return Object.assign(rr, { 계산저장본: txrCalcs_(c, def) });
  var t = nxfTemplate_(form); if (t.error) return t;
  var out = txrNF_().mappers[def.map](rr.run.ctx);
  var md = txrFill_(nxfPrefillOld_(t.md, c), def, out, pk.entry.id);
  // [2026.12.17 양코 흡수] 관할 세무서 — 납세지 주소로 저절로(증여 = 수증자 주소지 상증법 §6②, 상속 = 피상속인 주소지 §6①, 양도 = 양도인 주소지 소득세법 §6①). 못 정하면 ⚠ 그대로
  var tok = { '증여10호': '서명~관할 세무서 이름("세무서장" 앞)', '상속9호': '세무서장', '양도84호': '세무서' }[def.map];
  var cx = rr.run.ctx || {}, adr = def.map === '증여10호' ? (cx.donee || {}).address : def.map === '상속9호' ? (cx.deceased || {}).address : (cx.seller || {}).address;
  var toR = null;
  if (tok && adr && typeof taxOfficeFromAddress_ === 'function') { try { toR = taxOfficeFromAddress_(adr); } catch (e) { toR = null; } }
  if (toR && toR.ok) md = md.split('⚠[확인필요: ' + tok + ']').join(toR.세무서);
  var r = rr.run.r || {}, warn = [];
  var pay = Number(r.납부세액 != null ? r.납부세액 : r.납부세액_합계);
  if (pk.entry.최종세액 != null && isFinite(pay) && Math.abs(pay - Number(pk.entry.최종세액)) > 0) warn.push('저장할 때 세액 ' + pk.entry.최종세액 + '원과 지금 엔진으로 다시 셈한 ' + pay + '원이 다릅니다 — 계산을 다시 저장해 맞춘 뒤 만드세요(신고서는 지금 엔진 값).');
  if (toR && !toR.ok) warn.push('관할 세무서를 납세지 주소로 정하지 못함 — ' + (toR.까닭 || '') + (toR.후보 ? ' (후보: ' + toR.후보.join(', ') + ')' : ''));
  (out.checks || []).forEach(function (k) { if (!k.맞음) warn.push('서식 산식 검산 틀림: ' + k.식 + ' (서식 ' + k.서식값 + ' / 계산 ' + k.계산값 + ')'); });
  (out.notes || []).forEach(function (n) { if (/^⚠/.test(String(n))) warn.push(String(n)); });
  return { md: md, calcId: pk.entry.id, 신고인: rr.run.who, 남은칸: nxfLeft_(md), 비운칸: (out.missing || []).map(function (m) { return m.칸 + (m.이유 ? '(' + m.이유 + ')' : ''); }), 알림: warn, template: t.md,
    금액: (String(t.md).match(/⚠\[확인필요:\s*[^\]]+\]/g) || []).map(function (p) { return p.replace(/^⚠\[확인필요:\s*|\]$/g, '').trim(); }).filter(function (k) { return typeof (out.values || {})[k] === 'number' && k !== def.rate; }).map(function (k) { return txrFmt_(def, k, out.values[k]); }) }; // 양식 차례대로
}
// 넥스가 고쳐 보낸 신고서 글 — GAS가 낸 금액이 그대로 같은 차례로 남아 있어야 저장(숫자를 지어 넣거나 바꾸지 못함)
function txrCheckAmounts_(c, form, content) {
  var m = /<!--\s*서식표[^\n]*계산저장본:\s*([A-Za-z0-9_]+)/.exec(String(content || ''));
  if (!m) return '신고서 글에 계산저장본 표시가 없습니다 — office_form do=get{form, calcId}로 GAS가 채운 신고서를 받아 인적사항 ⚠ 칸만 채우거나, do=make로 바로 저장하세요.';
  var g = txrMake_(c, form, { calcId: m[1] });
  if (g.error) return g.error;
  var s = String(content), at = 0, bad = [];
  g.금액.forEach(function (a) { var i = s.indexOf(a, at); if (i < 0) bad.push(a); else at = i + a.length; });
  return bad.length ? '금액 칸이 계산저장본 ' + m[1] + '의 값과 다릅니다(' + bad.slice(0, 6).join(', ') + ' 없음) — 신고서 금액은 고치지 않습니다. 숫자가 틀렸으면 계산을 고쳐 저장한 뒤 다시 만드세요.' : '';
}
// 넥스 office_form — 국세 신고서 본체. make = GAS가 채워 바로 저장(권장) / get = 채운 글을 받아 인적사항 ⚠만 채움 / save = 그 글 저장(금액 대조)
function txrNexTool_(c, form, d, input) {
  var opts = { calcId: input.calcId, which: input.which, who: input.who, 신고구분: input.filing || input.신고구분, installment: input.installment, split: input.split };
  if (d === 'make' || d === 'get') {
    var g; try { g = txrMake_(c, form, opts); } catch (e) { return { error: '신고서를 채우지 못했습니다: ' + String(e && e.message || e) }; }
    if (g.error) return { error: g.error, 계산저장본: g.계산저장본 };
    if (d === 'get') {
      var pre = nxfStripNotes_(g.md);
      return { 서식: form, 신고서: pre.md, calcId: g.calcId, 신고인: g.신고인, 남은칸: g.남은칸, 비운칸: g.비운칸, 알림: g.알림,
        안내: '금액 칸은 GAS가 계산저장본 ' + g.calcId + '으로 채웠다 — 숫자는 고치지 않는다(바꾸면 저장 거절). 남은 ⚠ 칸(인적사항·날짜)만 사건 장부·서류 값으로 채우고, 근거 없으면 ⚠ 그대로 둔다. 체크 칸은 [ ]→[√]. 다 채우면 do=save{form, content, detail}. 고칠 칸이 없으면 do=make가 바로 저장한다.' };
    }
    var sv = nxfSave_(c, form, g.md, String(input.detail || g.신고인 || ''), input.overwrite === true, g.template);
    if (sv.error) return sv;
    return Object.assign(sv, { calcId: g.calcId, 신고인: g.신고인, 비운칸: g.비운칸, 알림: g.알림 });
  }
  if (d !== 'save') return { error: '국세 신고서는 do=make(GAS가 채워 저장)·get·save 가운데 하나입니다.' };
  var content = nxfUnmask_(String(input.content || ''), c);
  if (!NXF_MARK_RE_.test(content)) return { error: '서식표 표시가 없습니다 — do=get{form, calcId}로 받은 신고서 글에서 ⚠ 칸만 채우세요.' };
  var bad = txrCheckAmounts_(c, form, content); if (bad) return { error: bad };
  var t = nxfTemplate_(form); if (t.error) return t;
  return nxfSave_(c, form, content, String(input.detail || ''), input.overwrite === true, t.md);
}
// 화면 입구 — 보고서 탭 「관청 서식 만들기」에서 신고서를 고르면 GAS가 채워 저장
function taxretMake_(b) {
  b = b || {};
  var c = null; try { c = akReadCase_(String(b.caseId || '')); } catch (e) { c = null; }
  if (!c) return { success: false, error: '사건을 찾지 못했습니다.' };
  var form = String(b.form || '');
  if (!txrIsForm_(form)) return { success: false, error: form + '은(는) 국세 신고서 본체가 아닙니다.' };
  if (b.list) return { success: true, 계산저장본: txrCalcs_(c, TXR_FORMS_[form]) };
  var g; try { g = txrMake_(c, form, b); } catch (e) { return { success: false, error: String(e && e.message || e) }; }
  if (g.error) return { success: false, error: g.error, 계산저장본: g.계산저장본 };
  var sv = nxfSave_(c, form, g.md, String(b.detail || g.신고인 || ''), b.overwrite === true, g.template);
  if (sv.error) return { success: false, error: sv.error, fileId: sv.fileId };
  return { success: true, fileId: sv.fileId, name: sv.name, 신고인: g.신고인, calcId: g.calcId, 남은칸: sv.남은칸, 비운칸: g.비운칸, 알림: g.알림 };
}
var TAXRET_ACTIONS_ = ['taxret_make'];
function taxret_dispatch_(body) { return taxretMake_(body || {}); }
