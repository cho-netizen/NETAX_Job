// [2026.12.29] 업무지시 일감에서 대표만 하는 일 막기
// 대표만 하는 일 — 신고 제출 · 고객에게 보내기 · 돈 · 지우기(사건 취소 포함) · 운영 반영.
// 업무지시 일감(body.order가 객체이고 id가 있음)에서 넥스가 그 일을 하는 도구를 부르면 여기서 거절한다.
// 세무사님과 직접 하는 대화·화면 단추·사건 지휘에는 닿지 않는다(그 길에는 body.order가 없다).
// 부르는 곳: Code.js runToolBlock_ 맨 앞 한 곳.
// 새 도구·새 do/action·새 화면 입구를 만들면 아래 표에 한 줄 적는다 — 안 적으면 tools/nex-order-guard-check.js가 실패한다.

const OR_GUARD_FILE_ = '신고 제출';
const OR_GUARD_SEND_ = '고객에게 보내기';
const OR_GUARD_MONEY_ = '돈';
const OR_GUARD_DEL_ = '지우기';
const OR_GUARD_DONE_ = '사건 완료';     // [2026-12-31 위임전결규정] 완료는 대표 결정 — 남은 질문이 함께 닫힌다
const OR_GUARD_CANCEL_ = '사건 취소';   // [2026.12.30] 사건을 지우는 것과 같은 무게 — 상태를 취소로 바꾸는 것만 막고, 다른 사건 고치기는 둔다
// 운영 반영은 그 일을 하는 넥스 도구가 없다(화면 입구는 nexScreenRun_이 거절, 화면 단추는 아래에서 모두 막음)
const OR_GUARD_ANY_ = '대표가 [실행]을 눌러야 하는 일';

// 통째로 막는 도구
const OR_GUARD_DENY_ = { delete_work_case: OR_GUARD_DEL_ };

// 일부 동작만 막는 도구 — by: 동작을 고르는 칸, deny: 막음(갈래), keep: 둠
const OR_GUARD_PART_ = {
  job_propose_action: {
    by: 'action',
    deny: {
      client_sms: OR_GUARD_SEND_, receipt_sms: OR_GUARD_SEND_, sign_req: OR_GUARD_SEND_,
      booking_approve: OR_GUARD_SEND_, booking_reject: OR_GUARD_SEND_, booking_cancel: OR_GUARD_SEND_, booking_result: OR_GUARD_SEND_,
      blog_naver: OR_GUARD_SEND_, blog_google: OR_GUARD_SEND_,
      hometax_press: OR_GUARD_FILE_, wetax_press: OR_GUARD_FILE_, yangdo_press: OR_GUARD_FILE_,
      wehago_send: OR_GUARD_MONEY_, wehago_acct: OR_GUARD_MONEY_, wehago_jnl: OR_GUARD_MONEY_,
      receipts_scan: OR_GUARD_MONEY_, receipts_import: OR_GUARD_MONEY_
    },
    keep: 'booking_link_case booking_dismiss_candidate eum_draft eum_summary mail_attach_save zip_unzip file_view print_pdf doc_pdf case_update memo_save'
  },
  case_ledger: {
    by: 'do',
    // asset_drop은 undo를 함께 주면 되살리기라 둔다(or_guard_에서 봄)
    deny: { object_drop: OR_GUARD_DEL_, family_drop: OR_GUARD_DEL_, asset_drop: OR_GUARD_DEL_ },
    keep: 'set ask decide undo calc lookup estimate compare import hyp facts brief objects object object_sell judge family person transfer chain plan advice advice_view taxes cite check_refs corp share holdings'
  },
  yangdo_korea: {
    by: 'action',
    // 제출은 아니지만 홈택스에 전자신고 파일을 올리는 일
    deny: { htx_upload: OR_GUARD_FILE_ },
    keep: 'status autorun start find plan htx_verify windows read gettext open tap fill type pick key close esc scroll children uia'
  }
};

// 선택지가 있으나 모두 두는 도구 — 선택지까지 적어 새 선택지가 생기면 점검이 잡는다
const OR_GUARD_KEEP_DO_ = {
  case_link: 'list link unlink',
  doc_organize: 'rename_plan rename_apply scan_cands submit_plan tidy_status tidy_undo tidy_merge tidy_keep tidy_split split_list split_view split_lines rules_list rules_preview rules_save rules_off',
  filing_chain: 'status mark unmark',
  followup_note: 'add done', // done은 넥스가 적은 줄만 닫는다(Followup.js nexdone)
  gemini_ask: 'issue rebut general research result night',
  hometax: 'status find menus open read',
  manage_task_plan: 'create update read',
  office_form: 'list get save make',
  poa_form: 'status make revoke submitted',
  tax_gap_case: 'list read add',
  wehago: 'status find flow account clients dash agent open menu screen read save acctPlan vat wht pay efstat efrep inc corp filecheck',
  wetax: 'status find menus open read fill step',
  work_order: 'create list report answer up move drop due seat ask'
};

// 그냥 두는 도구(조회·계산·초안·기록). calculate_로 시작하는 계산기는 모두 둠
const OR_GUARD_KEEP_ = 'add_consult_log add_google_task add_log_entry add_work_subtask allocate_inheritance_tax_by_heir apply_diagram_edit apply_document_edit ask_higher audit_business_managers bank_merge bank_note biz_adj_calc biz_corp_calc biz_inc_calc biz_ins_calc biz_jong_calc biz_pay_collect biz_vat_calc biz_wht_calc biz_ye_calc browse_tax_calculators calc_fill calc_scenario case_files case_read case_status case_view check_correction_claim_eligibility check_fair_market_value_recognition check_major_shareholder close_question contract_list create_client create_work_case doc_facts doc_find edit_drive_file explain_conditional_right_valuation_factors export_to_google_doc judge_slip fact_map facts_find file_read find_judgment find_tax_cases form_needs forms_check get_building_price_index_tables get_tax_precedent_detail issue_bundle job_lookup job_open_screen judge_tax_relief law_attach law_checks law_decisions law_lookup law_search ledger_read list_business_managers list_clients list_consult_logs list_drive_folder list_work_cases load_business_manager lookup_adjusted_area lookup_building_register lookup_business_status lookup_calendar_events lookup_exchange_rate lookup_google_tasks lookup_land_info lookup_nts_ruling lookup_official_price lookup_real_estate_price lookup_statute_article money_links navigate_to_folder owner_assets people_roster propose_new_business_manager public_lookup quick_judge read_drive_file read_tax_item remember_fact report_capability_gap save_file_to_folder search_address search_address_kakao search_drive_text search_emails search_tax_items search_tax_precedent send_email set_read_scope time_order update_client update_work_case_status update_work_subtask_status verify_business_registration web_search web_fetch code_execution advisor tool_search_tool_bm25';

// 화면 일 대행(screen_action) — 넥스가 바로 하는 쓰기 입구 가운데 막는 것
const OR_GUARD_W_DENY_ = {
  bke_open: OR_GUARD_SEND_, bke_auto: OR_GUARD_SEND_,
  bkfee_add: OR_GUARD_MONEY_,
  ai_clear_bugs: OR_GUARD_DEL_, bg_failed_act: OR_GUARD_DEL_,
  order_add: '업무지시 장부 고치기', order_again: '업무지시 장부 고치기', order_move: '업무지시 장부 고치기', order_drop: '업무지시 장부 고치기', order_answer: '업무지시 장부 고치기', order_paste: '업무지시 장부 고치기'
};
const OR_GUARD_W_KEEP_ = 'add_google_task ai_conv_archive ai_conv_rename aw_nightly_now aw_notice_seen bk_history_add bk_people_save bk_save bkcal_folder bkcal_make bkcal_set bkclose_result bkdoc_scan bke_import bke_save bke_tpl_set bkpay_wehago_pay bkvat_save bkwh_step bkwt_adopt bkwt_export bkx_add bkx_judge case_proc client_add_consult_log client_create_client client_update_client comm_dev_answer comm_request_confirm consult_inbox_move createBlankDoc createFolder create_advisory_slide_report ensure_case_folder export_user_manual fin_now followup_add followup_answer generate_report_content hpost_out_mark hpost_out_save hpost_out_write hpost_save topic_add topic_fix topic_mark improve_report_run improve_request_add key_recheck knh_cls_run knh_law_confirm knh_run mark_email_read naver_generate_title_card nr_run_case ocr_batch_run poa_make poa_submitted reftable_judgment_set reftable_review_set rename_report_file restoreItem run_template_review_now sc_save self_check_run selfimp_set sf_copy_item sf_fp_log sf_fp_undo sf_mail_save sf_unzip_to_folder sform_fill shorts_create_episode shorts_set_posted shorts_voice_make syncGlobalLog sysaudit_ai_run sysaudit_run system_audit_run tax_gap_from_case tax_gap_save taxret_make uploadFile uw_run work_add_subtask work_append_log work_create_case work_update_case work_update_subtask env_watch_run doc_regress_run booking_link_review';
// 이음챗 관리 입구 하나에 읽기와 보내기가 같이 들어 있어, 읽는 일만 둔다
const OR_GUARD_EUM_READ_ = 'rooms room forCase signList signPrefill seal stats findClient caseCheck deskReceipts deskSlots';

// 사건 상태를 고치는 도구에서 새 상태를 꺼냄 — 사건 상태를 바꾸는 도구·입구를 새로 만들면 여기에도 적는다
function or_guardCaseStatus_(name, input) {
  const obj = function (x) { return x && typeof x === 'object' ? x : {}; };
  const act = String(input.action || '').trim();
  let v = '';
  if (name === 'update_work_case_status') v = input.status;
  else if (name === 'job_propose_action' && act === 'case_update') v = obj(input.params).상태;
  else if (name === 'screen_action' && !input.find && /^work_(update|create)_case$/.test(act)) v = obj(input.payload).상태;
  return String(v == null ? '' : v).trim();
}

function or_guardHas_(list, name) { return (' ' + list + ' ').indexOf(' ' + name + ' ') >= 0; }

// 막을 일이면 갈래 글, 아니면 '' — 일감인지는 보지 않는다(점검 도구도 이것을 부른다)
function or_guardWhy_(name, input) {
  input = input || {};
  const st = or_guardCaseStatus_(name, input);
  if (st === '취소') return OR_GUARD_CANCEL_;
  if (st === '완료') return OR_GUARD_DONE_;
  if (Object.prototype.hasOwnProperty.call(OR_GUARD_DENY_, name)) return OR_GUARD_DENY_[name];
  if (name === 'screen_action') return or_guardScreen_(input);
  const part = Object.prototype.hasOwnProperty.call(OR_GUARD_PART_, name) ? OR_GUARD_PART_[name] : null;
  if (!part) return '';
  const act = String(input[part.by] || '').trim();
  if (!Object.prototype.hasOwnProperty.call(part.deny, act)) return '';
  if (name === 'case_ledger' && act === 'asset_drop' && (input.undo === true || input.undo === 'true')) return '';
  return part.deny[act];
}

function or_guardScreen_(input) {
  const act = String(input.action || '').trim();
  if (!act || act === '?' || input.find) return '';              // 찾기만 함
  if (act.indexOf('btn:') === 0) return OR_GUARD_ANY_;           // 화면 단추 — 눌러 줄 분이 없고 무슨 일인지 가릴 수 없음
  if (Object.prototype.hasOwnProperty.call(OR_GUARD_W_DENY_, act)) return OR_GUARD_W_DENY_[act];
  const spec = nexScreenSpec_(act);
  if (!spec || spec[0] !== 'c') return '';                       // 조회·쓰기는 두고, 주지 않는 입구는 도구가 스스로 거절
  if (act === 'eum_admin') {
    const op = input.payload && typeof input.payload === 'object' ? String(input.payload.op || '') : '';   // 도구도 객체만 받는다
    if (op && or_guardHas_(OR_GUARD_EUM_READ_, op)) return '';
    return OR_GUARD_SEND_;
  }
  return OR_GUARD_ANY_;
}

// 세무사님이 앞에 안 계신 자리 — 업무지시, 그리고 [2026-12-31] 서류·고객 글이 와서 사건 담당자가 혼자 이어 하는 일(NexJob.js nxJob_body_ solo)
function or_seatOf_(body) {
  const o = body && body.order;
  if (o && typeof o === 'object' && !Array.isArray(o) && o.id) return { id: String(o.id), team: String(o.team || '').normalize('NFC') };
  if (!body || body.solo !== true) return null;
  const lc = body.context && body.context.linkedCase;
  return { id: '이어 하기', team: (lc && lc.id && typeof cs_teamOf_ === 'function' && cs_teamOf_(lc.id)) || '사건 담당', solo: true };
}

// 도구 실행 직전에 부른다. 막으면 넥스에게 돌려줄 거절 글, 아니면 null
function or_guard_(name, input, body) {
  const seat = or_seatOf_(body); if (!seat) return null;
  const why = or_guardWhy_(name, input);
  if (!why) return null;
  const act = String((input && (input.action || input.do)) || '').trim();
  if (seat.solo) return '세무사님이 안 계신 자리에서는 할 수 없습니다 — 막은 것: ' + name + (act ? ' ' + act : '') + ' (' + why + '). 다른 도구로 돌아서 하지 말고, 준비까지만 한 뒤 보고에 무엇이 남았는지 적고 「알림: [여쭘] …」으로 끝낸다.';
  return '업무지시로 맡은 일에서는 할 수 없습니다 — 막은 것: ' + name + (act ? ' ' + act : '') + ' (' + why + '). '
    + '신고 제출·고객에게 보내기·돈·지우기·사건 완료와 취소·운영 반영은 대표만 합니다. 다른 도구로 돌아서 하지 말고, 여기까지 한 일과 함께 '
    + 'work_order do=report의 blocked에 까닭을 적어 막힘으로 보고하라.';
}

// ---------- [2026-12-31 위임전결규정] 지금 이 도구를 부른 자리 ----------
// 업무지시와 혼자 이어 하는 일감이 도구를 부르는 동안만 { id, team }, 그 밖(세무사님 화면·대화·밤 점검)에는 null — Code.js가 도구 하나를 부르기 앞뒤로 켜고 끈다.
// 어느 도구로 돌아서 오더라도 막히게, 저장하는 함수(ledgerDecide_·caseProcDecide_·work_updateCase0_·caseProcRenameApply_·si_set_)가 이것을 본다.
var OR_ACT_ = null;
function or_actOn_(body) { OR_ACT_ = or_seatOf_(body); }
function or_actOff_() { OR_ACT_ = null; }
function or_actor_() { return OR_ACT_; }
// 질문을 닫아도 되나 — 안 되면 까닭. d: done·확정·보류·무시·예정, owner: 대표께 여쭌 질문인가
function or_actNoDecide_(d, owner) {
  const a = or_actor_(); if (!a) return '';
  const tail = ' — 위임전결규정. 닫지 말고, 까닭과 권하는 답을 ' + (a.solo ? '보고에 적고 「알림: [여쭘]」으로 알린다' : 'work_order do=report의 blocked나 result에 적는다');
  if (owner) return '대표께 여쭌 질문은 대표만 닫습니다' + tail;
  if (d === 'done' || d === '확정') return '';
  if (d === '보류') return or_deleHas_(a.team, '질문 보류', or_isChief_(a.team)) ? '' : '질문 「보류」는 ' + og_nm_('coord') + '만 합니다' + tail; // [2026-12-31] 정하는 일은 조정팀으로(조정팀이 없으면 총괄실장)
  return '질문 「' + d + '」는 대표만 정합니다' + tail;
}
// 장부 줄이 대표께 여쭌 질문인가 — 받을 서류를 기다리는 줄은 서류가 오면 팀이 닫는다
function or_askOwner_(r) { return !!r && ledgerQOpenState_(r.state) && r.state !== '증빙받을것' && ledgerQTurnOf_(r, false) === '세무사님'; }
// 닫은 뒤 — 어느 자리가 닫았는지 전결 기록에
function or_actClosed_(d, n, caseId, why) {
  const a = or_actor_(); if (!a || !n) return;
  const hold = d === '보류';
  or_deleAdd_({ step: hold ? a.team : '팀장', seat: a.team, kind: hold ? '질문 보류' : '질문 닫기', n: n, why: why, caseId: caseId, order: a.id });
}
