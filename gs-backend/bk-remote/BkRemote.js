// 자동 생성 — 직접 고치지 말 것. 원본: gs-backend/Bookkeep*.js·Wehago*.js·BizVatJob.js·Federation.js, 생성: tools/build-bk.js
// [2026-12-10 기장 서버 나누기] 세무사님 「분리하라」 — 기장대행·위하고는 기장 서버(gs-bk)에서 돈다. job 서버엔 이 파일만 올라가고 기장 원본은 .claspignore로 빠진다.
// 이름·돌려주는 모양은 원본과 같다. 기장 서버에 닿지 못하면 오류로 드러낸다(빈 결과로 삼키지 않음) — 단 이음챗 받기·방 목록·브리핑·넥스 화면 기다림·밤 감시처럼
// job 쪽 일이 막히면 안 되는 몇 개(BK_SOFT_)는 null로 넘긴다.
var BK_SERVER_URL_ = "https://script.google.com/macros/s/AKfycbzu-0_2KIm-VgHfTWCzQrTGkij0KrR6uu6YAMowxJs9a9QezGGrDgBPZdXratBQNvTiBw/exec";
var BK_SOFT_ = {"bke_roomLabels_":300,"bkwt_pendingForScreen_":8,"bkcal_brief_":0,"bkwt_brief_":0,"envWatchWehago_":0,"bkcal_eumTarget_":0,"bke_eumTarget_":0,"bkcal_eumMark_":0,"bke_fileIn_":0,"bk_regQueue_":0,"bkcert_guess_":0};
var BK_LINK_FNS_ = ["akReadCase_","awNoticeAdd_","caseProcLog_","client_addConsultLog","client_getConsultLogs","envWatchLast_","eumAdmOpen_","eumAdmReply_","eumAdmSendFile_","eumRoomMemo_","eumRows_","finProxyCall_","tg_ready_","tg_send_","toolLookupBusinessStatus","work_updateCase"]; // 기장 서버가 되물을 수 있는 job 함수(이것 말고는 거절)
function bkLinkKey_() {
  var P = PropertiesService.getScriptProperties(), k = P.getProperty('BK_LINK_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); P.setProperty('BK_LINK_KEY', k); }
  return k;
}
function bkRemote_(fn, args, opt) {
  opt = opt || {};
  if (!BK_SERVER_URL_) throw new Error('기장 서버 주소가 없음(gs-bk/server-url.txt 뒤 node tools/build-bk.js)');
  var cache = null, ck = '';
  if (opt.cacheSec) { try { cache = CacheService.getScriptCache(); ck = 'bkr_' + fn + '_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(args || []))).slice(0, 16); var hit = cache.get(ck); if (hit) return JSON.parse(hit).r; } catch (e) {} }
  var res, d;
  try { res = UrlFetchApp.fetch(BK_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ __bklink: { lk: bkLinkKey_(), fn: fn, a: args || [] } }), muteHttpExceptions: true }); }
  catch (e) { throw new Error('기장 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120)); }
  try { d = JSON.parse(res.getContentText()); } catch (e) { throw new Error('기장 서버에 닿지 못함: 답 모양이 틀림(' + res.getResponseCode() + ')'); }
  if (d && d.error) throw new Error('기장 서버: ' + d.error);
  var r = d ? d.r : null;
  if (cache && ck) { try { cache.put(ck, JSON.stringify({ r: r }), opt.cacheSec); } catch (e) {} }
  return r;
}
function bkCall_(fn, args) {
  if (fn in BK_SOFT_) { try { return bkRemote_(fn, args, { cacheSec: BK_SOFT_[fn] }); } catch (e) { try { console.warn('[기장 서버] ' + fn + ' — ' + e.message); } catch (x) {} return null; } }
  var r = bkRemote_(fn, args), resume = {"bkwt_nex_":"bkwt_nexResume_"}[fn], n = 0;
  while (resume && r && r.__bkwait && n++ < 4) r = bkRemote_(resume, [r.__bkwait]);
  if (r && r.__bkwait) return { ok: false, error: '위하고 일감이 너무 오래 걸립니다 — 잠시 뒤 다시' };
  return r;
}
function bkLinkEntry_(body) {
  var P = PropertiesService.getScriptProperties(), k = P.getProperty('BK_LINK_KEY');
  if (!k || typeof body.lk !== 'string' || body.lk !== k) return { error: '인증 실패' };
  if (body.op === 'verify') return { ok: true };
  if (body.op === 'props') {
    var names = Array.isArray(body.names) ? body.names : [], all = P.getProperties(), out = {};
    Object.keys(all).forEach(function (n) { if (/^(BK|bk)/.test(n) && n !== 'BK_LINK_KEY' || names.indexOf(n) !== -1) out[n] = all[n]; });
    return { ok: true, props: out };
  }
  if (body.op === 'call') {
    if (BK_LINK_FNS_.indexOf(body.fn) === -1) return { error: 'job 서버가 기장 서버에 열지 않은 함수: ' + body.fn };
    try { return { r: JSON.parse(JSON.stringify(globalThis[body.fn].apply(null, Array.isArray(body.a) ? body.a : [])) || null) }; }
    catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }
  }
  return { error: '모르는 요청' };
}
function bkDispatch_() { return bkCall_("bkDispatch_", Array.prototype.slice.call(arguments)); }
function bk_regQueue_() { return bkCall_("bk_regQueue_", Array.prototype.slice.call(arguments)); }
function bkcal_brief_() { return bkCall_("bkcal_brief_", Array.prototype.slice.call(arguments)); }
function bkcal_eumMark_() { return bkCall_("bkcal_eumMark_", Array.prototype.slice.call(arguments)); }
function bkcal_eumTarget_() { return bkCall_("bkcal_eumTarget_", Array.prototype.slice.call(arguments)); }
function bkcert_guess_() { return bkCall_("bkcert_guess_", Array.prototype.slice.call(arguments)); }
function bke_eumTarget_() { return bkCall_("bke_eumTarget_", Array.prototype.slice.call(arguments)); }
function bke_fileIn_() { return bkCall_("bke_fileIn_", Array.prototype.slice.call(arguments)); }
function bke_roomLabels_() { return bkCall_("bke_roomLabels_", Array.prototype.slice.call(arguments)); }
function bke_tgButton_() { return bkCall_("bke_tgButton_", Array.prototype.slice.call(arguments)); }
function bkfile_tgButton_() { return bkCall_("bkfile_tgButton_", Array.prototype.slice.call(arguments)); }
function bkpay_nexCollect_() { return bkCall_("bkpay_nexCollect_", Array.prototype.slice.call(arguments)); }
function bkvat_nexLookup_() { return bkCall_("bkvat_nexLookup_", Array.prototype.slice.call(arguments)); }
function bkvat_save_() { return bkCall_("bkvat_save_", Array.prototype.slice.call(arguments)); }
function bkwt_brief_() { return bkCall_("bkwt_brief_", Array.prototype.slice.call(arguments)); }
function bkwt_conn_() { return bkCall_("bkwt_conn_", Array.prototype.slice.call(arguments)); }
function bkwt_dashPeek_() { return bkCall_("bkwt_dashPeek_", Array.prototype.slice.call(arguments)); }
function bkwt_dict_() { return bkCall_("bkwt_dict_", Array.prototype.slice.call(arguments)); }
function bkwt_keyHas_() { return bkCall_("bkwt_keyHas_", Array.prototype.slice.call(arguments)); }
function bkwt_nex_() { return bkCall_("bkwt_nex_", Array.prototype.slice.call(arguments)); }
function bkwt_pendingForScreen_() { return bkCall_("bkwt_pendingForScreen_", Array.prototype.slice.call(arguments)); }
function envWatchWehago_() { return bkCall_("envWatchWehago_", Array.prototype.slice.call(arguments)); }
function wkbNexLookup_() { return bkCall_("wkbNexLookup_", Array.prototype.slice.call(arguments)); }

// ---- job 서버에 남는 일반 서비스 함수(기장 파일 원본 그대로 사본) ----
function bkvat_nonZero_(c) { var o = {}; Object.keys(c || {}).forEach(function (k) { var v = c[k] || {}; if (typeof v === 'number') { if (v !== 0) o[k] = v; return; } /* 종합소득세 엔진은 칸 = 숫자 */ if ((v.금액 != null && v.금액 !== 0) || (v.세액 != null && v.세액 !== 0)) o[k] = v; else if (v.코드 && Object.keys(v).some(function (q) { return typeof v[q] === 'number' && v[q] !== 0; })) o[k] = v; /* 원천세 엔진은 칸 = 코드 줄(인원·총지급·소득세…) */ }); return o; }
// 넥스 도구 biz_vat_calc — 엔진 계산(금융 서버) + key가 있으면 저장·맞대기
// [2026-12-03 B 종소 ④] 넥스 biz_inc_calc — 금융 서버 종합소득세 엔진(BizInc.js), key가 있으면 같은 저장·맞대기 길
function bkinc_nexCalc_(input) {
  input = input || {};
  var inp = input.input || input; if (input.input == null) { inp = JSON.parse(JSON.stringify(input)); delete inp.key; delete inp.save; delete inp.caseId; delete inp.name; }
  var r = finProxyCall_('fin_biz_inc', { input: inp });
  if (!r || r.error || r.ok === false) return { ok: false, error: (r && r.error) || '계산하지 못했습니다' };
  if (r.세목 === '토지등 매매차익예정신고') return r; // [2026-12-17 양코 흡수] 매매업 예정신고(input.매매차익예정) — 결과 그대로, 저장 길 없음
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
  var out = { ok: true, 세목: r.세목, 판: r.판, 연도: r.연도, 납세자: r.납세자, 일세대일주택: r.일세대일주택, 주택수: r.주택수, 구분: r.구분, 합계: r.합계, 경고: r.경고, 메모: r.메모, 근거: r.근거, 공동명의비교: r.공동명의비교, 납부유예: r.납부유예, 추징: r.추징, 연도별예상: r.연도별예상 }; // (2026.12.17) 공동명의·납부유예·추징 결과가 넥스에게 안 가던 것도 함께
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
// ---- 날짜 ----
function bkcal_pad_(n) { return (n < 10 ? '0' : '') + n; }
function bkcal_holidays_() {
  if (!bkcal_holidays_.set) { bkcal_holidays_.set = {}; (typeof NX_HOLIDAY_DATES_ !== 'undefined' ? NX_HOLIDAY_DATES_ : []).forEach(function (d) { bkcal_holidays_.set[d] = 1; }); }
  return bkcal_holidays_.set;
}
// 토·일·공휴일·대체공휴일·노동절이면 다음 날로(국세기본법 §5① · 지방세기본법 §24①). 공휴일 목록은 조견표 1부-02에서 뽑은 것 — 2027년까지
// [2027-01-02] 표가 끝난 해 뒤에도 양력 고정 공휴일은 안다(설·추석·대체공휴일은 표에만 — 표가 끝나기 전에 밤 점검이 알린다)
function bkcal_fixedBeyond_(s) {
  var D = typeof NX_HOLIDAY_DATES_ !== 'undefined' ? NX_HOLIDAY_DATES_ : [], last = D.length ? String(D[D.length - 1]).slice(0, 4) : '0000';
  return s.slice(0, 4) > last && ['01-01', '03-01', '05-01', '05-05', '06-06', '07-17', '08-15', '10-03', '10-09', '12-25'].indexOf(s.slice(5)) !== -1;
}
function bkcal_roll_(ymd) {
  var h = bkcal_holidays_(), p = ymd.split('-'), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])), moved = 0;
  for (var i = 0; i < 15; i++) {
    var s = t.getUTCFullYear() + '-' + bkcal_pad_(t.getUTCMonth() + 1) + '-' + bkcal_pad_(t.getUTCDate()), w = t.getUTCDay();
    if (w !== 0 && w !== 6 && !h[s] && !bkcal_fixedBeyond_(s)) return { ymd: s, moved: moved };
    t = new Date(t.getTime() + 86400000); moved++;
  }
  return { ymd: ymd, moved: 0 };
}
function bke_digits_(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function bke_roomPhones_(room) { return String(room.휴대폰 || '').split(',').map(bke_digits_).filter(Boolean); }
function bke_roomLabel_(room, L) {
  L = L || bke_roomLabels_(); if (L.pid[room.pid]) return L.pid[room.pid];
  var ps = bke_roomPhones_(room); for (var i = 0; i < ps.length; i++) if (L.phone[ps[i]]) return L.phone[ps[i]];
  return '';
}

var BK_SEAM_NAMES_ = ["기장대행 × 이음챗(BookkeepEum.js) — 거래처 관계자 · 관계자 방 파일 → 거래처 · 안내 셋(봇 초안 [보내기]) · 들어온 파일 저절로 처리","기장 거래처 대장·법인 장부(Bookkeep.js) — 화면 기장대행 › 거래처","기장 신고 달력·진행판(BookkeepCal.js) — 기장대행 진행판 · 이음챗 받은 파일 · 아침 브리핑 📒 · 대시보드 기장 기한","기장 사업자의 일생·민원증명·세무서 자료요구(BookkeepMore.js) — 진행판 일 더하기 → 창업 감면 판정(판정 서버 「창업감면」)·증명 묶음 이음챗 / 이음챗 「○○ 제출용」 → 봇 알림 묶음 한 줄","기장 신고만·조정만·비영리·공익법인·인수인계·기장료(BookkeepCal.js·BookkeepMore.js) — 진행판 갈래별 줄 · 공익법인 의무 판정(판정 서버 「공익법인의무」) · 기장료 미수(고객관리 수금 기록과 맞댐) · 새해 일정 저절로(아침 브리핑)","넥스 → 위하고 쓰기(2단계) — 기장 서버 쪽(넥스 위하고 도구 동작 목록)","진행판·넥스 → 위하고 부가세신고서 읽기(4단계) — 「위하고 신고서」 단추·넥스 wehago action=vat → 커넥터가 기간 골라 조회해 칸 읽음(저장·마감 안 누름) → 진행판 세액·넥스 계산 세액 맞대기","진행판·넥스 → 위하고 법인세 세액조정계산서 읽기(6단계 조정) — 법인세 신고 줄 「위하고 신고서」·넥스 wehago action=corp → 커넥터가 법인조정 SCTP0102 서식 번호 101~155를 읽음(저장·마감 안 누름) → 진행판 세액(⑮⑤ 차감납부세액)·넥스 법인세 계산 맞대기","진행판·텔레그램 → 위하고 제출·결산 승인 표(7단계 뒤쪽·6단계) — 세무사님 [신고]/[승인] → 승인 표(10분·한 번) → 커넥터가 bkwt_conn op=apv로 받아 간 뒤에만 efsubmit(홈택스 자동 전자신고·검증·제출)·closeadd·yearclose를 누름 → efres/clres로 진행판·텔레그램 / 넥스 도구엔 없음","진행판 → 위하고 신고 준비·신고상태(7단계) — 신고 점검의 「신고 준비」는 커넥터 efile(부가·원천·종소·법인 전자신고 제작 창까지 열고 멈춤 — 비밀번호·제출·인증서 암호는 세무사님 손)·「신고상태 읽기」(부가세만 — 다른 화면엔 상태 칸 없음)는 커넥터 efstat → bkfile_state(제출확인이면 단계 신고) / 넥스 wehago action=efstat(읽기만)","진행판·넥스 → 신고 점검(7단계 신고) — 신고 줄 「신고 점검」·넥스 wehago action=filecheck → 위하고 신고서 읽음·마감·넥스 계산 맞대기·검토 칸·기한을 짚고 위하고 전자신고 화면 코드를 돌려줌(전자신고 제작·제출은 넥스가 안 누름) / 납부서 파일이 없으면 위하고 신고서 세액으로 납부 안내 글(bkdoc_pay_prep → 이음챗 글만)","진행판·넥스 → 위하고 종합소득세신고서 읽기(6단계 조정) — 종합소득세 확정신고 줄 「위하고 신고서」·넥스 wehago action=inc → 커넥터가 개인조정 SRTP0102 「종합소득세」 탭 소득세액의 계산을 읽음(저장·마감 안 누름) → 진행판 세액(신고기한내 납부할 세액)·넥스 종소세 계산 맞대기","진행판·넥스 → 위하고 원천세신고서 읽기(4단계) — 「위하고 신고서」 단추·넥스 wehago action=wht → 커넥터가 「신고리스트」에서 그 지급연월 신고서를 불러와 A01~A99 읽음(저장·마감 안 누름) → 진행판 세액(A99 납부 소득세)·넥스 계산 세액 맞대기","진행판·넥스 → 위하고 급여자료 읽기(5단계) — 원천세 줄 「위하고 급여」 단추·넥스 wehago action=pay → 커넥터가 급여자료입력 귀속연월마다 사원별 지급·공제를 읽음(재계산·완료·엑셀 불러오기 안 누름) → 넥스 원천세 계산(사람별 급여대장)과 사람마다 맞대기 → 진행판 읽음·검토 칸","넥스 도구 「위하고」 1.9.0 — 화면 사전(app/wehago-screens.json) find·flow·account / 안쪽 탭·조회 조건 골라 읽기 / 대시보드 신고현황 → 아침 브리핑 / 수임처관리 칸 → 대장 빈칸(잠정)","넥스 도구 「위하고」 1단계(읽기) — 진행판 「위하고 읽기」·「열기」/넥스 도구 wehago → (넥스 창 또는 직통) NX 커넥터 1.8.0 → 위하고 화면(표 속 줄 포함) → 대장 「위하고 미처리」 칸·「위하고 기록」 탭","기장 위하고 순서표·결산 점검 — 진행판 「순서」 → 단계 표시 → 「위하고 순서」 칸·단계 위하고 입력 / 「결산 점검」 → 기간 폴더 합계잔액시산표 → 점검·결산점검_기간.json·답하실 것","위하고 도우미 — 넥스 job_lookup wehago·화면 「위하고 도우미」·순서표 단계 도움말 → app/wehago-kb.json(위하고 공식 FAQ) / 밤 감시 → 위하고 새 공지 → 아침 브리핑 📒 기장","기장 위하고 엑셀·나온 서류 읽기 — 진행판 기간 폴더 → 금융거래 서버 위하고_ 엑셀 / 1분 틱 서류 읽기 → 단계·세액·검토 알림 / 납부서 보내기","기장 대장 밤 사업자 상태·이음챗 사업자등록증 → 대장 빈칸 잠정(Bookkeep.js) — 새벽 2시 묶음 → 국세청 상태 → 바뀌면 답하실 것 / 이음챗 올림 → 줄 → 1분 틱 글자 읽기 → 빈칸만 채움·메모 잠정","부가세 계산 — 화면 세액계산·넥스 biz_vat_calc → 금융 서버 엔진(BizVat.js) → 진행판 계산 세액·위하고 서류와 맞대기","4대보험 입사·퇴사·보수총액·고지서 맞대기(BookkeepMore.js 일 더하기 입사/퇴사 · BookkeepCal.js 정기 줄 · BizIns.js 고지맞대기)","위하고 급여자료 엑셀 — 화면 진행판 원천세 줄 「급여 엑셀」·넥스 biz_pay_collect wehago_excel → 원천세 계산 저장본(근로 명세·4대보험 본인 몫) → 위하고 [급여자료입력] 엑셀불러오기용 엑셀(BookkeepPay.js)","지급명세서·간이지급명세서 모음 — 화면 진행판 「모음」·넥스 biz_pay_collect → 원천세 계산 저장본(사람별 명세)·연말정산 저장본 → 사람 × 지급월 합계·맞대기(BookkeepPay.js)"];
// 이음매 점검: 기장 서버에서 도는 줄은 한 번 물어 줄마다 그 답을 돌려준다
function bkSeamFilter_(list) {
  var memo = null;
  var get = function () { if (!memo) { try { memo = { r: bkRemote_('__seams', []) || [] }; } catch (e) { memo = { err: e.message }; } } return memo; };
  var ver = { 길: 'job 서버 → 기장 서버(닿는지·같은 판인지·연결 열쇠)', fn: function () { var v; try { v = bkRemote_('__ver', []); } catch (e) { return e.message; } return v === "2dc10497a7dc" ? '' : '기장 서버 판이 다름(' + v + ' ≠ 2dc10497a7dc) — node tools/build-bk.js 뒤 gs-bk 를 clasp push·deploy -i 로 다시 올릴 것'; } };
  var tick = { 길: '기장 서버 5분 예약(서류 읽기·기장 이음챗·대장 서류)', fn: function () { var m = get(); if (m.err) return m.err; var x = m.r.filter(function (y) { return y.길 === tick.길; })[0]; return x ? x.msg : '기장 서버에 이 줄이 없음(기장 서버를 다시 올릴 것)'; } };
  return [ver, tick].concat(list.map(function (s) {
    if (BK_SEAM_NAMES_.indexOf(s.길) === -1) return s;
    return { 길: s.길 + ' (기장 서버)', fn: function () { var m = get(); if (m.err) return m.err; var x = m.r.filter(function (y) { return y.길 === s.길; })[0]; return x ? x.msg : '기장 서버에 이 줄이 없음(기장 서버를 다시 올릴 것)'; } };
  }));
}
