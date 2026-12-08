// ============================================================
// [2026-12-03 기장·조정 B 부가가치세 ④] job 서버 쪽 — 계산 저장·다시 열기·위하고 숫자와 맞대기·넥스 도구
// ------------------------------------------------------------
// 계산 본체(엔진)는 job 서버에 두지 않는다(계획서 ㉭ — 크기·여는 시간 보호). 엔진은 gs-fin/BizVat.js 하나:
//  화면(manage/bizcalc.html)은 앱에 끼운 같은 엔진으로 바로 계산, 넥스 도구는 금융 서버(fin_biz_vat)로 부른다(FinProxy.js finProxyCall_).
//  여기는 결과를 진행판 줄(「계산 세액」 칸)과 거래처 기간 폴더(부가세계산_….json)에 남기고, 위하고 서류에서 읽은 세액과 맞댄다.
// 세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 ㉠~㉸) · 지침 부가_계산구조_기본흐름·부가_간이과세 · 조견표 2부-67
// ============================================================
var BKVAT_FILE_PREFIX_ = '부가세계산_';

function bkvat_fileName_(x, res) { return ((res && res.세목 === '종합소득세' ? '종소세계산_' : res && res.세목 === '법인세' ? '법인세계산_' : res && res.세목 === '원천세' ? '원천세계산_' : res && res.세목 === '연말정산' ? '연말정산계산_' : BKVAT_FILE_PREFIX_) + String(x.period || '') + '.json').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_'); }

// 계산 결과 저장 — body: { key: 진행판 줄 열쇠, input: 엔진 입력, result: 엔진 결과(요약·칸), by }
function bkvat_save_(body) {
  var key = bk_str_(body && body.key, 200), input = body && body.input, res = body && body.result;
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  if (!res || !res.요약) return { ok: false, error: '계산 결과가 없습니다' };
  var f = bkcal_folder_({ key: key }); if (!f || !f.ok) return f || { ok: false, error: '기간 폴더를 열지 못했습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var folder = DriveApp.getFolderById(f.folderId), name = bkvat_fileName_(x, res);
  var keep = { 판: res.판 || '', 갈래: res.갈래 || res.세목 || '', 저장: new Date().toISOString(), 저장한이: String(body.by || '세무사님'), 입력: input || {}, 요약: res.요약,
    칸: bkvat_nonZero_(res.칸), 가산세줄: res.가산세줄 || [], 알림: res.알림 || [], 경고: res.경고 || [] };
  if (res.환급) keep.환급 = res.환급; if (res.명세) keep.명세 = res.명세; // 원천세 — 환급세액 조정·사람별 명세(급여대장)
  if (res.직원) { // [2026-12-04 연말정산] 직원마다 요약·세액명세·칸(원천징수영수증 ㉑~⑧⓪)
    keep.직원 = res.직원.map(function (r) { return r && r.ok ? { 이름: r.이름, 방식: r.방식, 견줌: r.견줌 || null, 요약: r.요약, 세액명세: r.세액명세, 칸: bkvat_nonZero_(r.칸), 알림: r.알림 || [], 경고: r.경고 || [] } : { 이름: r && r.이름, error: r && r.error }; });
    keep.합계 = res.합계 || {};
  }
  if (res.보험 && res.보험.ok) keep.보험 = { 판: res.보험.판, 연도: res.보험.연도, 월: res.보험.월, 요약: res.보험.요약, 고지맞대기: res.보험.고지맞대기 || [], 직원: (res.보험.직원 || []).map(function (p) { return { 이름: p.이름, 보수: p.보수, 기준소득월액: p.기준소득월액, 보수월액: p.보수월액, 본인: p.본인, 사업주: p.사업주, 두루누리: p.두루누리 }; }) }; // [2026-12-04 4대보험] 원천세 계산과 같이 셈한 보험료(고지서 맞대기용)
  var txt = JSON.stringify(keep, null, 1), it = folder.getFilesByName(name), file;
  if (it.hasNext()) { file = it.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  var due = Math.round(Number(res.요약.낼세액) || 0);
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    y.calc = String(due); y.calcAt = bk_today_() + ' ' + (res.갈래 || res.세목 || '') + (keep.저장한이 === '넥스' ? ' 넥스' : '');
    var flag = bkvat_compare_(y);
    y.check = bkvat_mergeFlag_(y.check, flag);
    y.updated = bk_today_(); y.by = keep.저장한이;
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok && out.flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', out.flag, '', 'bkvat|' + key); } catch (e) {} }
  if (out && out.ok) { out.fileUrl = file.getUrl(); out.fileName = name; }
  return out;
}
function bkvat_nonZero_(c) { var o = {}; Object.keys(c || {}).forEach(function (k) { var v = c[k] || {}; if (typeof v === 'number') { if (v !== 0) o[k] = v; return; } /* 종합소득세 엔진은 칸 = 숫자 */ if ((v.금액 != null && v.금액 !== 0) || (v.세액 != null && v.세액 !== 0)) o[k] = v; else if (v.코드 && Object.keys(v).some(function (q) { return typeof v[q] === 'number' && v[q] !== 0; })) o[k] = v; /* 원천세 엔진은 칸 = 코드 줄(인원·총지급·소득세…) */ }); return o; }
// 읽은 세액(위하고 납부서·접수증) ↔ 계산 세액 — 끝수 차이(10원 미만)는 같다고 본다
function bkvat_compare_(y) {
  if (y.calc === '' || y.calc == null || y.amt === '' || y.amt == null) return '';
  var c = Number(y.calc), a = Number(y.amt); if (!isFinite(c) || !isFinite(a)) return '';
  if (Math.abs(c - a) < 10) return '';
  return y.name + ' ' + y.period + ' ' + y.tax + ' — 넥스 계산 세액 ' + c.toLocaleString('ko-KR') + '원 ≠ 위하고 서류 세액 ' + a.toLocaleString('ko-KR') + '원(차이 ' + (a - c).toLocaleString('ko-KR') + '원). 세액계산의 칸과 위하고 신고서를 맞대 보세요' + (/원천세/.test(y.tax) ? ' — 원천세 납부서는 소득종류별(근로·퇴직·사업·기타 등)로 따로 나오니 빠진 납부서가 없는지도 보세요' : '');
}
function bkvat_mergeFlag_(check, flag) {
  var parts = String(check || '').split(' / ').filter(function (s) { return s && s.indexOf('넥스 계산 세액') === -1; });
  if (flag) parts.push(flag);
  return parts.join(' / ').slice(0, 1000);
}
// 다시 열기 — 기간 폴더의 저장 파일
function bkvat_load_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var base = { ok: true, row: { key: x.key, name: x.name, tax: x.tax, period: x.period, due: x.due, amt: x.amt, calc: x.calc || '' },
    client: { name: o.name || x.name, kind: o.kind || '', vatType: o.vatType || '', bno: o.bno || '', ceo: o.ceo || '', entity: o.entity || '', bizType: o.bizType || '', bizItem: o.bizItem || '', incomeFiling: o.incomeFiling || '', sme: o.sme || '', fiscalEnd: o.fiscalEnd || '' } };
  if (!x.fid) return base;
  try {
    var it = DriveApp.getFolderById(x.fid).getFilesByName(bkvat_fileName_(x, { 세목: /종합소득/.test(x.tax) ? '종합소득세' : /법인세 신고/.test(x.tax) ? '법인세' : /원천세/.test(x.tax) ? '원천세' : /지급명세서 제출|중도퇴사 연말정산/.test(x.tax) ? '연말정산' : '' }));
    if (it.hasNext()) { var f = it.next(); base.saved = JSON.parse(f.getBlob().getDataAsString()); base.fileUrl = f.getUrl(); }
  } catch (e) { base.loadError = String(e && e.message || e).slice(0, 120); }
  return base;
}

// ---- 넥스 ----
// job_lookup kind=bookkeep — 기장 거래처 대장·진행판 읽기(토큰 0)
function bkvat_nexLookup_(input) {
  input = input || {};
  var l = bk_list_({}), rows = (l && l.rows) || [], q = String(input.search || '').trim();
  if (q) rows = rows.filter(function (r) { return String(r.name || '').indexOf(q) !== -1 || String(r.bno || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '@') !== -1; });
  var cal = bkcal_list_({ openOnly: !input.all }), cr = (cal && cal.rows) || [];
  if (q) { var ids = rows.map(function (r) { return r.id; }); cr = cr.filter(function (x) { return ids.indexOf(x.bid) !== -1; }); }
  var fee = []; // [2026-12-04 기장 바] 올해 기장료 미수(고객관리 수금 기록과 맞댄 셈 — BookkeepMore.js)
  try { var fl = typeof bkfee_list_ === 'function' ? bkfee_list_({}) : null, ids2 = rows.map(function (r) { return r.id; }); fee = ((fl && fl.rows) || []).filter(function (f) { return f.unpaid > 0 && ids2.indexOf(f.id) !== -1; }).slice(0, 30).map(function (f) { return { 상호: f.name, 받을돈: f.owed, 받은돈: f.received, 미수: f.unpaid, CMS: f.cms }; }); } catch (e) { fee = [{ error: String(e && e.message || e).slice(0, 80) }]; }
  return { ok: true, 거래처수: rows.length, 기장료미수: fee, 거래처: rows.slice(0, 40).map(function (r) { return { id: r.id, 상호: r.name, 갈래: r.kind, 과세유형: r.vatType, 사업자번호: r.bno, 대표: r.ceo, 사업자종류: r.entity }; }),
    진행판: cr.slice(0, 60).map(function (x) { return { key: x.key, 상호: x.name, 신고: x.tax, 기간: x.period, 기한: x.due, 단계: x.stage, 읽은세액: x.amt, 계산세액: x.calc || '', 검토: x.check || '', 위하고순서: x.flowN ? (x.steps ? x.steps.split(',').length : 0) + '/' + x.flowN + (x.steps ? ' (' + x.steps + ')' : '') : '', 결산점검: x.close || '' }; }),
    안내: '부가세는 biz_vat_calc, 종합소득세는 biz_inc_calc, 법인세는 biz_corp_calc, 원천세는 biz_wht_calc, 근로소득 연말정산(원천징수영수증)은 biz_ye_calc, 4대보험 월 보험료는 biz_ins_calc, 종합부동산세는 biz_jong_calc, 세무조정 한도(기업업무추진비·기부금·업무용승용차)는 biz_adj_calc(엔진 계산, 토큰 0)로 — 머리로 셈하지 않는다(공통원칙 3). 진행판 key를 주면 결과를 그 줄 「계산 세액」과 기간 폴더에 남기고 위하고 서류 세액과 맞댄다.' };
}
// 넥스 도구 biz_vat_calc — 엔진 계산(금융 서버) + key가 있으면 저장·맞대기
// [2026-12-03 B 종소 ④] 넥스 biz_inc_calc — 금융 서버 종합소득세 엔진(BizInc.js), key가 있으면 같은 저장·맞대기 길
function bkinc_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_inc', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 공제줄: r.공제줄, 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '종합소득세', inp, r, '넥스'); // [2026-12-08]
  return out;
}
// [2026-12-04 B 법인세 ④] 넥스 biz_corp_calc — 금융 서버 법인세 엔진(BizCorp.js), key가 있으면 같은 저장·맞대기 길
function bkcorp_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_corp', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 가산세줄: r.가산세줄, 토지등줄: r.토지등줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '법인세', inp, r, '넥스'); // [2026-12-08]
  return out;
}
// [2026-12-04 원천세 ④] 넥스 biz_wht_calc — 금융 서버 원천세 엔진(BizWht.js — 원천징수이행상황신고서·근로 간이세액표), key가 있으면 같은 저장·맞대기 길
function bkwht_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; }
  var r = finProxyCall_('fin_biz_wht', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 환급: r.환급, 명세: r.명세, 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  return out;
}
// [2026-12-04 연말정산 ④] 넥스 biz_ye_calc — 금융 서버 연말정산 엔진(BizYe.js — 근로소득 원천징수영수증 ㉑~⑧⓪), key(진행판 「지급명세서 제출」 줄)가 있으면 같은 저장 길
// [2026-12-04 4대보험] 넥스 biz_ins_calc — 금융 서버 4대보험 엔진(BizIns.js), 읽기만(저장은 원천세 계산과 함께 — 화면)
function bkins_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_ins', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  return { ok: true, 세목: r.세목, 판: r.판, 연도: r.연도, 월: r.월, 요약: r.요약, 직원: r.직원, 경고: r.경고, 알림: r.알림 };
}
// [2026-12-04 ㉩] 넥스 biz_adj_calc — 금융 서버 세무조정 한도 엔진(BizAdj.js — 기업업무추진비 23호(갑)·기부금 21호·업무용승용차 29호), 읽기만
function bkadj_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_adj', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  return { ok: true, 세목: r.세목, 판: r.판, 요약: r.요약, 법인세에: r.법인세에, 기업업무추진비: r.기업업무추진비 && { 칸: r.기업업무추진비.칸, 월수: r.기업업무추진비.월수, 요약: r.기업업무추진비.요약 }, 기부금: r.기부금 && { 칸: r.기부금.칸, 이월명세: r.기부금.이월명세, 요약: r.기부금.요약 }, 승용차: r.승용차, 알림: r.알림, 경고: r.경고 };
}
// [2026-12-04 종부세 ④] 넥스 biz_jong_calc — 금융 서버 종부세 엔진(BizJong.js — 서식 31·35호), 읽기만(진행판 줄이 없어 저장 안 함)
function bkjong_nexCalc_(input) {
  input = input || {}; var inp = input.input || input;
  var r = finProxyCall_('fin_biz_jong', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 판: r.판, 연도: r.연도, 납세자: r.납세자, 일세대일주택: r.일세대일주택, 주택수: r.주택수, 구분: r.구분, 합계: r.합계, 경고: r.경고, 메모: r.메모, 근거: r.근거 };
  if (input.caseId) out.저장 = bkjong_caseSave_(String(input.caseId), String(input.name || '').trim(), inp, r, '넥스');
  return out;
}
// [2026-12-04] 종부 사건 — 계산을 그 사건의 계산 저장본(세액계산결과)에 「종합부동산세」 안 한 줄로(화면 bizcalc.html bzJCaseSave_와 같은 모양).
//  세무사님 「넣어라」 → 「권커푸배」(계획서 종부세_사건세목_계획서_20261204 ㉤). 잠금 안 덧붙이기(세액계산결과추가 — 잇단 저장이 앞 저장본을 덮지 않게)
function bkjong_caseSave_(caseId, name, inp, r, by) {
  var c = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null;
  if (!c) return { error: '사건을 찾지 못했습니다: ' + caseId };
  if (c.세목 !== 'jong') return { error: '세목이 「종부」인 사건에만 저장합니다(이 사건 세목: ' + (c.세목 || '없음') + ')' };
  var S = r.합계 || {}, all = Array.isArray(c.세액계산결과) ? c.세액계산결과 : [];
  var n = all.filter(function (e) { return e && e.세목 === '종합부동산세'; }).length + 1;
  name = (name || ('안 ' + n)).slice(0, 60);
  if (all.some(function (e) { return e && e.세목 === '종합부동산세' && e.안 && e.안.이름 === name; })) name += '(' + n + ')';
  var won = function (v) { return Number(v || 0).toLocaleString('ko-KR'); };
  var lines = [];
  Object.keys(r.구분 || {}).forEach(function (k) { var g = r.구분[k]; if (!g) return; lines.push(k + ' — 공시가격 ' + won(g.공시가격) + ' · 과세표준 ' + won(g.과세표준) + ' · 산출세액 ' + won(g.산출세액) + ' · 결정세액 ' + won(g.결정세액)); });
  lines.push('종부세 결정세액 ' + won(S.결정세액) + ' · 농어촌특별세 ' + won(S.농어촌특별세) + ' · 낼 세액 ' + won(S.합계납부));
  var entry = { id: 'jong_' + Date.now(), 세목: '종합부동산세', 구분: r.연도 + '년도 · ' + name, 계산일: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    최종세액: S.합계납부, 기준일스냅샷: r.연도 + '-06-01', 안: { 이름: name, 누가: by || '넥스' }, 요약: lines.join('\n').slice(0, 3000),
    종부입력: inp, 종부결과: { 판: r.판, 연도: r.연도, 일세대일주택: r.일세대일주택, 주택수: r.주택수, 합계: S, 구분: Object.keys(r.구분 || {}).reduce(function (o, k) { var g = r.구분[k]; if (!g) return o; o[k] = { 공시가격: g.공시가격, 과세표준: g.과세표준, 산출세액: g.산출세액, 결정세액: g.결정세액 }; return o; }, {}), 경고: r.경고 || [] } };
  var up = work_updateCase({ id: caseId, 세액계산결과추가: entry });
  if (!up || up.success === false) return { error: '저장 실패: ' + ((up && up.message) || '사건 행을 못 고침') };
  try { if (typeof caseProcLog_ === 'function') caseProcLog_(caseId, { by: by || '넥스', what: '세액계산 저장', key: entry.id, detail: '종합부동산세 ' + r.연도 + '년도 「' + name + '」 낼 세액 ' + won(S.합계납부) + '원' }); } catch (e) {}
  return { ok: true, id: entry.id, 안: name, 최종세액: S.합계납부 };
}
// [2026-12-08] 부가·종소·법인 사건 — 계산을 그 사건의 계산 저장본(세액계산결과)에 안 한 줄로(화면 bizcalc.html bzCaseSave_와 같은 모양).
//  세무사님 「서비스는 기존 서비스의 확대」 → 「권장대로 하고 커푸배하라」(계획서 세목서비스_기장대행_다시짜기_계획서_20261208 3절). 기장 진행판 줄 저장(bkvat_save_)과는 다른 자리
var BKBIZ_CASE_TAX_ = { 부가가치세: { vat: 1, business: 1 }, 종합소득세: { income: 1, business: 1 }, 법인세: { corp: 1, business: 1 } };
function bkbiz_periodLabel_(taxName, inp) {
  var P = (inp && inp.기간) || {};
  if (taxName === '부가가치세') return (P.연 || '') + '년' + (inp && inp.갈래 === '간이' ? '' : ' ' + (P.기 || 1) + '기') + ' ' + (P.구분 || '확정') + (inp && inp.갈래 === '간이' ? '(간이)' : '');
  if (taxName === '종합소득세') return (P.연 || '') + '년 귀속 ' + (P.구분 || '확정');
  return (P.개시일 || '') + '~' + (P.종료일 || '') + ' 사업연도';
}
function bkbiz_caseSave_(caseId, name, taxName, inp, r, by) {
  var c = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null;
  if (!c) return { error: '사건을 찾지 못했습니다: ' + caseId };
  if (!BKBIZ_CASE_TAX_[taxName]) return { error: '저장할 수 없는 세목: ' + taxName }; // 사건 세목과 달라도 저장(세목 비교 자문 — 공통원칙 「사건은 맥락이지 도구의 한계가 아니다」)
  var S = r.요약 || {}, all = Array.isArray(c.세액계산결과) ? c.세액계산결과 : [];
  var n = all.filter(function (e) { return e && e.세목 === taxName; }).length + 1;
  name = (name || ('안 ' + n)).slice(0, 60);
  if (all.some(function (e) { return e && e.세목 === taxName && e.안 && e.안.이름 === name; })) name += '(' + n + ')';
  var won = function (v) { return Number(v || 0).toLocaleString('ko-KR'); };
  var lines = Object.keys(S).filter(function (k) { return typeof S[k] === 'number' && S[k]; }).map(function (k) { return k + ': ' + won(S[k]); });
  var entry = { id: 'biz_' + Date.now(), 세목: taxName, 구분: bkbiz_periodLabel_(taxName, inp) + ' · ' + name, 계산일: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    최종세액: Math.round(Number(S.낼세액) || 0), 안: { 이름: name, 누가: by || '넥스' }, 요약: lines.join('\n').slice(0, 3000), 사업입력: inp, 사업결과: { 판: r.판, 갈래: r.갈래 || inp.갈래 || '', 요약: S, 경고: r.경고 || [] } };
  var up = work_updateCase({ id: caseId, 세액계산결과추가: entry });
  if (!up || up.success === false) return { error: '저장 실패: ' + ((up && up.message) || '사건 행을 못 고침') };
  try { if (typeof caseProcLog_ === 'function') caseProcLog_(caseId, { by: by || '넥스', what: '세액계산 저장', key: entry.id, detail: taxName + ' ' + entry.구분 + ' 낼 세액 ' + won(entry.최종세액) + '원' }); } catch (e) {}
  return { ok: true, id: entry.id, 안: name, 최종세액: entry.최종세액 };
}
function bkye_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; }
  var r = finProxyCall_('fin_biz_ye', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || (r && r.경고 && r.경고[0]) || '계산하지 못했습니다' };
  var out = { ok: true, 세목: r.세목, 요약: r.요약, 합계: r.합계, 알림: r.알림, 판: r.판,
    직원: (r.직원 || []).map(function (p) { return p.ok ? { 이름: p.이름, 방식: p.방식, 견줌: p.견줌 || null, 요약: p.요약, 세액명세: p.세액명세, 칸: bkvat_nonZero_(p.칸), 알림: p.알림, 경고: p.경고 } : { 이름: p.이름, error: p.error }; }) };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName } : { error: s && s.error };
  }
  return out;
}
function bkvat_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_vat', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  var out = { ok: true, 갈래: r.갈래, 요약: r.요약, 칸: bkvat_nonZero_(r.칸), 가산세줄: r.가산세줄, 알림: r.알림, 경고: r.경고, 판: r.판 };
  if (input.key && input.save !== false) {
    var s = bkvat_save_({ key: input.key, input: inp, result: r, by: '넥스' });
    out.저장 = s && s.ok ? { 파일: s.fileName, 맞대기: s.flag || '위하고 서류 세액과 같음(또는 아직 서류 없음)' } : { error: s && s.error };
  }
  if (input.caseId) out.사건저장 = bkbiz_caseSave_(String(input.caseId), String(input.name || '').trim(), '부가가치세', inp, r, '넥스'); // [2026-12-08]
  return out;
}

