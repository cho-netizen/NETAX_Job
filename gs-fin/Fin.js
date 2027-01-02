// ============================================================
// [2026.11.20] 금융거래 합치기 서버 — 은행 원시파일을 한 구글 시트로 합치는 작은 GAS 프로젝트
// ------------------------------------------------------------
// 세무사님 11-20 「권장대로 하자」(docs/_기록/금융거래_10년검토_계획서_20261120.html ㉦ "작은 서버 따로") — job 서버는 크기 지킴이
// (8.80MB) 때문에 큰 코드를 더하면 모든 호출이 느려진다. 판정 서버(gs-judge)·관리 서버(gs-light)와 같은 방식.
//
// 화면(manage/finmerge.html)이 로그인 표를 실어 여기를 바로 부른다(한 번에 4분 30초까지 읽고, 다 될 때까지 다시 부름).
// 넥스 도구 bank_merge는 job 서버(FinProxy.js)가 job 서버 로그인 표를 새로 받아 여기를 부른다(한 번 45초).
// 로그인 확인은 관리 서버와 같다 — 표가 맞는지 job 서버(manageApp_checkToken)에 한 번 묻고, 맞으면 표가 끝날 때까지 기억.
// 이 프로젝트에 비밀값은 없다. 사건 암호(암호 걸린 은행 엑셀·압축)만 이 서버 스크립트 속성에 둔다(FinRun.js finPwSet_).
//
// 파일: Fin.js(입구) · FinMerge.js(서식표·읽기) · FinRun.js(나눠 돌리기·합치기·시트) · FinCrypt.js(암호 풀기) — 손으로 고침
//       Generated.js — 자동 생성(node tools/build-light.js gs-fin): 엑셀 정리·글자 읽기·사건 찾기 함수를 gs-backend에서 복사
// ============================================================
var FIN_MAIN_URL_ = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
var FIN_VERSION_ = '2026-12-25a';
var FIN_ACTIONS_ = {
  fin_merge_list: function (b) { return finMergeList_(b); },
  // [2026.11.20] 합치기는 명령이 아니라 자동(세무사님 "따로 명령하는 것이 아니다") — job 서버가 밤마다 한 번(0시~)·급한 줄이면 바로 부른다. 암호·서식표가 바뀌면 그 사건을 바로 다시 합친다
  fin_merge_auto: function (b) { return finMergeAuto_(b); },
  fin_pw_set: function (b) { var r = finPwSet_(b); if (r && r.ok && b.caseId) { try { r.합침 = finMergeAuto_({ caseId: b.caseId, budgetMs: 240000 }); } catch (e) { r.합침 = { error: String(e.message || e) }; } } return r; },
  // [2026.11.26] 「지금 다시 셈」 — 세무사님 「그렇게 만들고 커푸배하라」(조사 사건을 고치는 동안 30분 틱을 기다리지 않게). 그 사건 하나만, 1분 틱과 같은 길(GAS만, 0원)
  fin_merge_now: function (b) { if (!b || !b.caseId) return { error: '사건이 정해지지 않았습니다.' }; return finMergeAuto_({ caseId: b.caseId, budgetMs: 240000 }); },
  // [2026-12-25] 거래장 화면 — 보기·고치기·되돌리기·새 결과로 바꾸기(FinLedger.js)
  fin_ledger_get: function (b) { return finLedgerGet_(b); },
  fin_fix_add: function (b) { return finFixAdd_(b); },
  fin_fix_undo: function (b) { return finFixUndo_(b); },
  fin_ledger_take: function (b) { return finLedgerTake_(b); },
  fin_words_get: function (b) { return finWordsGet_(); },
  fin_words_add: function (b) { return finWordsAdd_(b); },
  fin_words_undo: function (b) { return finWordsUndo_(b); },
  fin_nex_ledger: function (b) { return finNexLedger_(b); },
  fin_formats_get: function (b) { return finFormatsGet_(); },
  // [2026.11.25] 넥스가 쓰는 길 — 세무사님이 넥스를 부르실 때만(job 서버 넥스 도구 bank_note). 통장 글자 뜻·대상자 짐작·넥스 의견 → 다시 셈(FinDocs.js)
  fin_nex_note: function (b) { return finNexNote_(b); },
  // [2026.11.21] 서식 점검용 — 서버가 PDF·사진(압축 안 포함)에서 읽어 낸 글자를 그대로 돌려준다(읽기만, 고치지 않음). 개발자가 처음 보는 서식을 맞추는 데 쓴다
  fin_text: function (b) { return finTextOf_(b); },
  // [2026.12.03] 기장 거래처 — 진행판 기간 폴더의 통장·카드 자료로 위하고에 넣을 엑셀(FinBk.js, 화면 「위하고 엑셀」 단추가 바로 부름)
  fin_bk_wehago: function (b) { return finBkWehago_(b); },
  fin_biz_vat: function (b) { return bizVatCalc(b && b.input); },
  fin_biz_inc: function (b) { return bizIncCalc(b && b.input); },
  fin_biz_corp: function (b) { return bizCorpCalc(b && b.input); },
  fin_biz_ins: function (b) { return bizInsCalc(b && b.input); },
  fin_biz_adj: function (b) { return bizAdjCalc(b && b.input); }, // [2026-12-04 ㉩] 세무조정 한도(BizAdj.js — 별지 23호(갑)·21호·29호) — 넥스 biz_adj_calc
  fin_biz_jong: function (b) { return bizJongCalc(b && b.input); }, // [2026-12-04 종부세 ③④] 종합부동산세 엔진(BizJong.js — 서식 31·35호) — 넥스 biz_jong_calc // [2026-12-04 4대보험] 월 보험료 엔진(BizIns.js) — 넥스 biz_ins_calc
  fin_biz_ye: function (b) { return bizYeCalc(b && b.input); }, // [2026-12-04 연말정산 ③④] 근로소득 연말정산 엔진(BizYe.js — 원천징수영수증 별지 제24호(1)) — 넥스 biz_ye_calc(BizVatJob.js bkye_nexCalc_)
  fin_biz_wht: function (b) { return bizWhtCalc(b && b.input); }, // [2026-12-04 원천세 ③④] 원천세 엔진(BizWht.js — 원천징수이행상황신고서·근로 간이세액표) — 넥스 biz_wht_calc // [2026-12-04 B 법인세 ③④] 법인세 엔진(BizCorp.js) — 넥스 biz_corp_calc // [2026-12-03 B 종소 ③④] 종합소득세 엔진(BizInc.js) — 넥스 biz_inc_calc // [2026-12-03 B 부가세 ③④] 부가세 엔진(BizVat.js) — 넥스 biz_vat_calc
  fin_formats_save: function (b) { var r = finFormatsSave_(b); if (r && !r.error && b.caseId) { try { r.합침 = finMergeAuto_({ caseId: b.caseId, budgetMs: 240000 }); } catch (e) { r.합침 = { error: String(e.message || e) }; } } return r; }
};

function doGet(e) {
  // 편집기에서 doGet을 한 번 실행하면(e 없음) 구글 권한 승인 창이 뜬다 — 처음 설치할 때 한 번만.
  // [2026.11.20] 구글 문서 권한 더함 — 글자인식 결과를 구글 문서로 열어 읽는 글자 읽기(tc_docText_)가 쓴다(압축 안 PDF·글자인식 기억이 없는 새 PDF)
  if (!e) { SpreadsheetApp.openById(WORK_SHEET_ID).getName(); DriveApp.getRootFolder().getName(); Drive.Files.list({ pageSize: 1 }); DocumentApp.getActiveDocument(); UrlFetchApp.fetch(FIN_MAIN_URL_ + '?ping=1', { muteHttpExceptions: true }); return; }
  return jsonResponse({ status: 'ok', server: 'job-fin', version: FIN_VERSION_ });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return jsonResponse({ error: '요청 형식 오류' }); }
  var items = Array.isArray(body.__manageBatch) ? body.__manageBatch.slice(0, 5) : null;
  if (!items) return jsonResponse({ error: '허용되지 않은 요청입니다.' });
  return jsonResponse({ __results: items.map(fin_dispatch_), server: 'job-fin', version: FIN_VERSION_ });
}

// 화면이 보내는 모양: { fn: 'manageApp_call', args: [action, payload, sessionToken] } — job 서버 manageApp_call과 같은 모양
function fin_dispatch_(req) {
  if (!req || req.fn !== 'manageApp_call' || !Array.isArray(req.args)) return { error: '허용되지 않은 요청입니다.' };
  var action = req.args[0], payload = req.args[1] || {}, token = req.args[2];
  if (action === 'bk_sess_ping') return { __result: { sess: fin_tokenOk_(token) } }; // job 서버가 로그인을 끊은 뒤 알림(Code.js sessTell_)
  var run = FIN_ACTIONS_[action];
  if (!run) return { error: '금융거래 서버가 받지 않는 요청입니다: ' + action };
  if (!fin_tokenOk_(token)) return { error: '로그인이 확인되지 않았습니다(다시 로그인해 주세요).' };
  try { fin_ensureProps_(); } catch (e) {}
  try { return { __result: JSON.parse(JSON.stringify(run(Object.assign({}, payload, { action: action })))) }; }
  catch (err) { return { error: '금융거래 서버 처리 중 오류: ' + String(err && err.message ? err.message : err).slice(0, 300) }; }
}

// 업무관리자 폴더 번호는 job 서버 스크립트 속성에 있다 — 이 서버에선 안 보이므로 job 서버가 적어 두는 거울 파일(_속성거울.json)에서
// 그 한 값만 처음 한 번 옮겨 둔다(서식표 파일·글자인식 기억 폴더를 찾는 데). 비밀값은 옮기지 않는다.
function fin_ensureProps_() {
  var P = PropertiesService.getScriptProperties(), k = 'BUSINESS_MANAGER_FOLDER_ID';
  if (P.getProperty(k)) return;
  var it = DriveApp.getFilesByName('_속성거울.json'); if (!it.hasNext()) return;
  var o = JSON.parse(it.next().getBlob().getDataAsString()) || {}, v = (o.props || {})[k];
  if (v) P.setProperty(k, String(v));
}

function fin_tokenOk_(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return false;
  var expiresAt = Number(token.split('.')[0]);
  if (!expiresAt || Date.now() > expiresAt) return false;
  var cache = CacheService.getScriptCache();
  var key = 'ftok_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  if (expiresAt - 43200000 < Number(cache.get('sess_rev') || 0)) return false; // [2027-01-02] 모두 로그아웃·비밀번호 바꾸기 전에 만든 표(로그인 12시간)
  if (cache.get(key) === '1') return true;
  var ok = false;
  try {
    var res = UrlFetchApp.fetch(FIN_MAIN_URL_, {
      method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true,
      payload: JSON.stringify({ __manage: { fn: 'manageApp_checkToken', args: [token] } })
    });
    var data = JSON.parse(res.getContentText());
    ok = !!(data && data.__result && data.__result.ok === true);
    if (ok && data.__result.revokedAt) cache.put('sess_rev', String(data.__result.revokedAt), 21600);
  } catch (err) { ok = false; }
  if (ok) { var sec = Math.floor(Math.min(21600, (expiresAt - Date.now()) / 1000)); if (sec > 60) cache.put(key, '1', sec); }
  return ok;
}
