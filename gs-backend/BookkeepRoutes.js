// ============================================================
// [2026-12-10 기장 서버 나누기] 기장대행·위하고 화면이 부르는 일 목록·때마다 도는 일
// ------------------------------------------------------------
// 세무사님 12-10 「분리하라」 — job 서버가 구글 크기 한도(약 10MB)에 닿아 기장대행·위하고(Bookkeep*.js·Wehago*.js·BizVatJob.js)를
//  기장 서버(gs-bk)로 옮긴다. 이 파일은 예전 Code.js dispatchClientAction0_ 안의 기장 줄(bk_list ~ bktb_scan)과
//  1분 틱(cpWatchTick_)·새벽 2시 묶음(runNightlyChiefManager)의 기장 줄을 한곳에 모은 것 — 하는 일은 그대로.
//  · 화면(진행판·거래처·위하고)은 기장 서버를 바로 부른다(manage/gasbridge.html — job 서버를 거치지 않음, 바깥 호출 60초 한도도 없음)
//  · job 서버 안(넥스·텔레그램·이음챗·브리핑)에서 부르는 기장 함수는 job 서버의 대리 함수(gs-backend/bk-remote/BkRemote.js, tools/build-bk.js)가 기장 서버로 넘긴다
//  · 때마다 도는 일은 기장 서버 자기 예약(5분마다·새벽 2시)으로 돈다(gs-bk/Bk.js bkEnsureTriggers_)
// ============================================================
var BK_ROUTES_ = {
  // [2026-12-03] 기장 거래처 대장·법인 장부(Bookkeep.js) — 화면 기장대행 › 거래처(manage/bookkeep.html). 계획서 기장조정_위하고_계획서_20261203 6절 A 가·5-4절 다
  bk_list: function (body) { return bk_list_(body); },
  bk_get: function (body) { return bk_get_(body); },
  bk_save: function (body) { // [2026-12-08] 거래처를 저장하면 그 해 일정이 저절로(이미 있는 줄은 그대로 — bkcal_make_). 계획서 세목서비스_기장대행_다시짜기
    var bkS = bk_save_(body);
    if (bkS && bkS.ok && body.autoCal !== false && (bkS.row.status || '진행') === '진행') {
      try { var bkM = bkcal_make_({ year: bk_today_().slice(0, 4), id: bkS.row.id }); bkS.made = bkM && bkM.ok ? { year: bkM.year, added: bkM.added, past: bkM.past || 0 } : { error: (bkM && bkM.error) || '일정을 만들지 못했습니다' }; } catch (e) { bkS.made = { error: String(e && e.message || e).slice(0, 120) }; }
    }
    return bkS;
  },
  bk_people_save: function (body) { return bk_people_save_(body); },
  bke_list: function (body) { return bke_list_(body); }, // [2026-12-08] 기장대행 × 이음챗 — 거래처 관계자·안내(BookkeepEum.js)
  bke_save: function (body) { return bke_save_(body); },
  bke_open: function (body) { return bke_open_(body); },
  bke_import: function (body) { return bke_import_(body); },
  bke_auto: function (body) { return bke_auto_(body); },
  bke_guide_act: function (body) { return bke_guide_act_(body); },
  bke_tpl_get: function (body) { return bke_tpl_get_(body); },
  bke_tpl_set: function (body) { return bke_tpl_set_(body); },
  bk_history_add: function (body) { return bk_history_add_(body); },
  bk_check_status: function (body) { return bk_check_status_(body); },
  // [2026-12-03] 기장 신고 달력·진행판·자료 받기(BookkeepCal.js)
  bkcal_make: function (body) { return bkcal_make_(body); },
  bkcal_list: function (body) { return bkcal_list_(body); },
  bkcal_set: function (body) { return bkcal_set_(body); },
  bkcal_draft: function (body) { return bkcal_draft_(body); },
  bkcal_folder: function (body) { return bkcal_folder_(body); },
  bkcal_soon: function (body) { return bkcal_soon_(body); },
  bkdoc_scan: function (body) { return bkdoc_scan_(body); }, // [2026.12.03] 기장 — 위하고에서 나온 서류 읽기·검토(BookkeepDocs.js)
  bkvat_save: function (body) { return bkvat_save_(body); }, // [2026-12-03 B 부가세 ④] 세액계산 결과 저장·위하고 서류 세액과 맞대기(BizVatJob.js)
  bkvat_load: function (body) { return bkvat_load_(body); },
  bkpay_wehago_pay: function (body) { return bkpay_wehagoPay_(body); }, // [2026-12-05 위하고 앞뒤] 원천세 저장본 → 위하고 급여자료입력 엑셀(BookkeepPay.js)
  bkpay_collect: function (body) { return bkpay_collect_(body); }, // [2026-12-04 원천세 셋째] 지급명세서·간이지급명세서 모음(BookkeepPay.js)
  bkdoc_pay_prep: function (body) { return bkdoc_payPrep_(body); }, // 납부서 보낼 글·파일(보내기는 세무사님)
  bkx_add: function (body) { return bkx_add_row_(body); }, // [2026-12-03 기장 A 자·차·카] 진행판 일 더하기·증명 묶음·창업 감면 판정(BookkeepMore.js)
  bkcert_list: function (body) { return bkcert_list_(body); },
  bkcert_prep: function (body) { return bkcert_prep_(body); },
  bkx_judge: function (body) { return bkx_judge_(body); },
  bkfee_list: function (body) { return bkfee_list_(body); }, // [2026-12-04 기장 바] 기장료 미수
  bkfee_add: function (body) { return bkfee_add_(body); },
  bkwh_flow: function (body) { return bkwh_flow_(body); }, // [2026-12-04 위하고 심층] 신고별 위하고 순서표·거래처 위하고 준비(BookkeepWehago.js)
  bkwh_step: function (body) { return bkwh_step_(body); },
  bkwh_ready: function (body) { return bkwh_ready_(body); },
  bkwt_save: function (body) { return bkwt_save_(body); }, // [2026-12-08 위하고 도구 1단계] 커넥터가 읽어 온 수임처·미처리 건수 → 대장(WehagoTool.js)
  bkwt_status: function (body) { return bkwt_status_(body); },
  bkwt_note: function (body) { return bkwt_note_(body); },
  bkwt_export: function (body) { return bkwt_export_(body); }, // [2026-12-09 1단계 남은 것] 읽은 표를 거래처 폴더 「위하고 꺼낸 것」에 CSV로
  bkwt_adopt: function (body) { return bkwt_adopt_(body); }, // 위하고에만 있는 수임처를 거래처 대장에 올림
  bkwt_menu: function (body) { return bkwt_menuIn_(body); }, // 화면이 읽은 차림표를 「위하고 화면」 탭에
  bkwt_find: function (body) { return bkwt_findIn_(body); },
  bkwt_dash: function (body) { return bkwt_dashIn_(body); }, // [2026-12-09 1.9.0] 커넥터가 읽은 위하고 대시보드 신고현황·오늘할일
  bkwt_agent: function (body) { return bkwt_agentIn_(body); }, // 수임처관리 칸 → (fill이면) 거래처 대장 빈칸
  bkwt_flow: function (body) { return bkwt_flow_(body.q); },
  bkwt_key: function (body) { return bkwt_key_(body); }, // [2026-12-08 커넥터 직통] 넥스 화면(로그인 뒤)이 커넥터에 심을 열쇠를 받음
  bkwt_done: function (body) { return bkwt_done_(body); }, // 넥스가 건 위하고 일감의 답(넥스 창이 커넥터로 하고 돌려줌)
  bkpay_wh: function (body) { return bkpay_whApi_(body); }, // [2026-12-09 위하고 5단계 급여] 위하고 급여자료입력 사원별 급여·공제 → 넥스 원천세 계산과 맞대기(BookkeepPay.js)
  bkcorp_wh: function (body) { return bkcorp_whApi_(body); }, // [2026-12-09 위하고 6단계 조정] 위하고 법인세 세액조정계산서 → 진행판 세액·넥스 법인세 계산과 맞대기(BizVatJob.js)
  bkfile_check: function (body) { return bkfile_check_(body); }, // [2026-12-09 위하고 7단계 신고] 신고 점검(읽기만 — 전자신고·제출은 세무사님 손)
  bkfile_approve: function (body) { return bkfile_approve_(body); }, // [2026-12-09 7단계 뒤쪽] 신고 승인 표(10분·한 번) — WehagoFile.js
  bkfile_card: function (body) { return bkfile_card_(body); }, // 신고 준비 뒤 텔레그램 승인 카드 [신고]/[보류]
  bkfile_result: function (body) { return bkfile_result_(body); }, // 커넥터가 제출을 누른 뒤 본 단계·신고상태 → 진행판
  bkclose_wh: function (body) { return bkclose_wh_(body); }, // [2026-12-09 6단계 결산] 위하고 결산자료입력 읽기 → 진행판
  bkclose_approve: function (body) { return bkclose_approve_(body); }, // 결산 전표추가·마감후이월 승인 표
  bkclose_result: function (body) { return bkclose_result_(body); },
  bkfile_state: function (body) { return bkfile_state_(body); }, // [2026-12-09 7단계] 커넥터가 읽은 위하고 전자신고 「신고상태」를 진행판 줄에(제출확인이면 단계 신고)
  bkinc_wh: function (body) { return bkinc_whApi_(body); }, // [2026-12-09 위하고 6단계 조정] 위하고 종합소득세신고서 소득세액의 계산 → 진행판 세액·넥스 종소세 계산과 맞대기(BizVatJob.js)
  bkwht_wh: function (body) { return bkwht_whApi_(body); }, // [2026-12-09 위하고 4단계 원천세] 위하고 원천징수이행상황신고서 읽은 줄 → 진행판 세액·넥스 계산과 맞대기(BizVatJob.js)
  bkvat_wh: function (body) { return bkvat_whApi_(body); }, // [2026-12-09 위하고 4단계] 위하고 부가세신고서 읽은 칸 → 진행판 세액·넥스 계산과 맞대기(BizVatJob.js)
  bktb_scan: function (body) { return bktb_scan_(body); }, // [2026-12-04 위하고 심층] 위하고 합계잔액시산표 결산 점검(BookkeepClose.js)
};
function bkDispatch_(body) {
  body = body || {};
  var run = BK_ROUTES_[String(body.action || '')];
  if (!run) return { error: '기장 서버가 받지 않는 요청입니다: ' + body.action };
  return run(body);
}
// 5분마다(기장 서버 예약) — 예전 1분 틱의 기장 세 줄. started·DEADLINE은 그 차례에 쓸 수 있는 시간(밀리초)
function bkTick_(started, DEADLINE) {
  started = started || Date.now(); DEADLINE = DEADLINE || 240000;
  var lines = [];
  try { var bd = bkdoc_tick_(started, DEADLINE); if (bd) lines.push(bd); } catch (e) { lines.push('기장 서류 읽기 실패: ' + String(e && e.message || e).slice(0, 80)); } // [2026.12.03] 기간 폴더에 넣은 위하고 서류(BookkeepDocs.js) — 10분마다
  try { var be = bke_tick_(started, DEADLINE); if (be) lines.push(be); } catch (e) { lines.push('기장 이음챗 실패: ' + String(e && e.message || e).slice(0, 80)); } // [2026-12-08] 기장대행 × 이음챗 — 들어온 파일 묶음 처리·안내 만들기(BookkeepEum.js)
  try { var br = bk_regTick_(started, DEADLINE); if (br) lines.push(br); } catch (e) { lines.push('기장 대장 서류 읽기 실패: ' + String(e && e.message || e).slice(0, 80)); } // [2026-12-04 가] 이음챗으로 받은 사업자등록증·법인 등기부 → 대장 빈칸 잠정(Bookkeep.js)
  return lines;
}
// 새벽 2시(기장 서버 예약) — 기장 거래처 사업자 상태(휴·폐업·과세유형). 국세청 공공데이터 0원, 바뀌면 「답하실 것」
function bkNight_() {
  // [2027-01-02] 실패하면 맡은 자리(기장) 이름과 함께 「답하실 것」에 — 전에는 서버 기록에만 남고, 국세청이 답하지 않은 것은 그마저 없었다
  var bad = '';
  try { var r = bk_nightStatus_(); if (r && r.error) bad = String(r.error).slice(0, 120); } catch (err) { bad = String(err && err.message || err).slice(0, 120); }
  if (!bad) return '';
  console.error('기장 사업자 상태 확인 실패: ' + bad);
  try { awNoticeAdd_('기장 사업자 상태', '밤 일 실패(' + og_nm_('book') + ') — 거래처 사업자 상태를 확인하지 못함: ' + bad, '', 'bknight|' + bk_today_()); } catch (e) { console.error('알림을 못 남김: ' + (e && e.message || e)); }
  return '실패: ' + bad;
}
