// [2026-12-16] 넥스 화면 일 대행(screen_action) — 화면 단추가 부르는 서버 입구를 넥스도 같은 입구로 부른다.
//  세무사님 원문(12-16): 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다고 대체 몇번을 말해야 알아듣냐?」
//   (10-27 「ai는 내가 직접 작업하는 것을 완전히 대행할 수 있어야 한다」 — 공통원칙 1절)
//  전수조사(12-16): 화면 원본이 부르는 서버 입구 212개 중 넥스가 닿는 길이 없던 것 159개(기장대행 진행판·노하우·고객관리 정리·
//   상담 녹음·서식 양식·파일 복사/공유·보고서 모음·설정 등). 하나씩 넥스 도구를 따로 만들지 않고, 화면과 같은 입구(dispatchClientAction_)를
//   넥스가 부르는 길 하나로 잇는다 — 화면에 단추가 늘면 이 표에 한 줄이 늘어야 하고, 빠지면 tools/nex-parity-check.js가 올리기 전에 막는다.
//  갈래(세무사님 공통원칙 1절·L2 — 위험한 일 전 허락):
//   r 조회 — 넥스가 바로 / w 넥스가 바로 함(시스템 안 기록·저장·만들기, 작업일지에 「넥스」로 남김) /
//   c 세무사님 [실행] 카드 — 바깥으로 나가는 일(문자·글 게시·고객에게 감)·지우기·합치기·한꺼번에 바꾸기·되돌리기 어려운 일 /
//   i 화면 안 일 — 화면이 저절로 하는 연결·자리 기억·커넥터(위하고·녹음) 결과 받기라 사람이 하는 업무가 아님(넥스는 wehago·대화 도구로 같은 일을 한다) /
//   o 세무사님만 — 열쇠·비밀번호·로그인 허락·배포·깃허브 병합(넥스가 하면 안 되는 보안 일, 까닭을 돌려준다)
//  값 이름(k)은 tools/build-nex-screen.js가 화면 원본에서 뽑은 NEX_SCREEN_GEN_(NexScreenGen.js)을 쓴다.
var NEX_SCREEN_ACTS_ = {
  add_google_task: ['w', '구글 할 일 더하기'],
  admin_apply: ['c', '상담 예약 직권등록(고객에게 확정 문자가 나감)'],
  ai_clear_bugs: ['w', '넥스 오류 기록 비우기(설정)'],
  ai_conv_archive: ['w', '넥스 대화 보관함으로'],
  ai_conv_list: ['r', '넥스 대화 목록'],
  ai_conv_load: ['r', '넥스 대화 하나 열기'],
  ai_conv_save: ['i', '넥스 대화 저장(화면·서버가 저절로)'],
  ai_conv_sync_work: ['i', '옛 work 대화 잇기(화면이 저절로)'],
  ai_conv_unify: ['i', '한 사건 대화 하나로 잇기(화면이 저절로)'],
  ai_cross_check: ['r', '세액계산 AI 교차 확인'],
  ai_set_key: ['o', 'AI 열쇠 넣기·지우기 — 열쇠(비밀값)는 세무사님만'],
  approve: ['c', '상담 예약 승인(고객에게 문자)'],
  aw_nightly_now: ['w', '밤 점검 지금 돌리기'],
  bk_check_status: ['r', '기장 거래처 국세청 사업자 상태 확인'],
  bk_get: ['r', '기장 거래처 하나 읽기'],
  bk_history_add: ['w', '기장 거래처 변동 이력 한 줄'],
  bk_people_save: ['w', '기장 거래처 주주·임원 저장'],
  bk_save: ['w', '기장 거래처 저장(새 거래처·고침)'],
  bkcal_draft: ['r', '기장 진행판 자료 요청 글 초안'],
  bkcal_folder: ['w', '기장 거래처 기간 폴더 만들기·열기'],
  bkcal_make: ['w', '기장 진행판 그 해 일정 만들기'],
  bkcal_set: ['w', '기장 진행판 줄 칸 바꾸기(단계·받은 자료·메모 등)'],
  bkcal_soon: ['r', '다가오는 기장 기한'],
  bkcert_list: ['r', '증명 묶음표 읽기'],
  bkcert_prep: ['r', '증명 묶음 맞대기(있는 것·없는 것)'],
  bkclose_approve: ['c', '위하고 결산 단계 승인(위하고에 남는 일)'],
  bkclose_result: ['w', '결산 점검 단계 결과 적기'],
  bkclose_wh: ['i', '위하고 결산자료 읽은 결과 받기(커넥터 — 넥스는 wehago 도구)'],
  bkdoc_pay_prep: ['r', '납부서 보낼 글·파일 준비(보내기는 이음챗 카드)'],
  bkdoc_scan: ['w', '기간 폴더 납부서·접수증·세무조정계산서 읽기'],
  bke_auto: ['w', '기장 거래처 이음챗 자동 안내 켜고 끄기'],
  bke_guide_act: ['c', '기장 거래처 이음챗 안내 보내기(고객에게 감)'],
  bke_import: ['w', '고객관리에서 거래처 관계자 가져오기'],
  bke_list: ['r', '기장 거래처 관계자·안내 목록'],
  bke_open: ['w', '거래처 관계자 이음챗 방 열기'],
  bke_save: ['w', '기장 거래처 관계자 저장'],
  bke_tpl_get: ['r', '기장 이음챗 안내 글 틀 읽기'],
  bke_tpl_set: ['w', '기장 이음챗 안내 글 틀 저장'],
  bkfee_add: ['w', '기장료 받음 적기'],
  bkfee_list: ['r', '기장료·조정료 미수 표'],
  bkfile_approve: ['c', '위하고 전자신고 승인 표(신고 제출로 이어짐)'],
  bkfile_card: ['r', '위하고 신고 점검 카드'],
  bkfile_check: ['r', '위하고 신고 점검(읽기만)'],
  bkfile_state: ['i', '위하고 신고상태 읽은 결과 받기(커넥터)'],
  bkpay_collect: ['r', '지급명세서·간이지급명세서 모음'],
  bkpay_wehago_pay: ['w', '위하고 급여 엑셀 만들기'],
  bkpay_wh: ['i', '위하고 일감 답 받기(커넥터)'],
  bktb_scan: ['i', '위하고 부가세신고서 읽은 칸 받기(커넥터)'],
  bkvat_load: ['r', '사업 세액계산 저장본 읽기'],
  bkvat_save: ['w', '사업 세액계산 저장(진행판 그 줄)'],
  bkvat_wh: ['i', '위하고 원천세 신고서 읽은 줄 받기(커넥터)'],
  bkwh_flow: ['r', '신고별 위하고 순서표'],
  bkwh_step: ['w', '위하고 순서표 단계 체크'],
  bkwht_wh: ['i', '위하고 종소세 신고서 읽은 칸 받기(커넥터)'],
  bkwt_adopt: ['w', '위하고에만 있는 수임처를 거래처 대장에 올리기'],
  bkwt_agent: ['i', '위하고 대시보드 읽은 결과 받기(커넥터)'],
  bkwt_done: ['i', '위하고 일감 끝 알림 받기(커넥터)'],
  bkwt_export: ['w', '위하고에서 읽은 표를 거래처 폴더에 CSV로'],
  bkwt_key: ['o', '커넥터에 심을 열쇠 받기 — 열쇠는 화면(세무사님 로그인)만'],
  bkwt_menu: ['i', '위하고 메뉴 읽은 결과 받기(커넥터)'],
  bkwt_note: ['i', '위하고 일감 기록(커넥터·넥스 창)'],
  bkwt_save: ['i', '위하고 수임처 읽은 결과 받기(커넥터)'],
  bkwt_status: ['r', '위하고 연결 상태'],
  bkx_add: ['w', '진행판 일 더하기(민원증명·입사·퇴사·창업·폐업·해산 등)'],
  bkx_judge: ['w', '진행판 줄 판정(창업감면·공익법인의무·종부 등) 돌리고 메모'],
  booking_case_candidates: ['r', '예약과 이을 사건 후보'],
  booking_dismiss_candidate: ['c', '예약-사건 후보 지우기'],
  case_proc: ['w', '사건처리 도구(서류 읽기·장부·질문·서식 대조 등 step별)'],
  checkBusinessNumber: ['r', '사업자등록번호 상태 확인'],
  client_apply_scanned_names: ['c', '사건 파일에서 찾은 고객 이름 고객관리에 한꺼번에 넣기'],
  client_audit_duplicates: ['r', '고객관리 같은 사람 찾기'],
  client_delete_numeric_name_clients: ['c', '이름이 숫자인 고객 줄 지우기'],
  client_get_clients: ['r', '고객 목록·찾기'],
  client_get_consult_logs: ['r', '상담기록 찾기'],
  client_get_rrn: ['o', '주민등록번호 전체 보기 — 바깥 AI로 보내지 않음(넥스는 앞 6자리·뒤 첫 자리까지 서식 미리 채우기로 씀)'],
  client_merge_clients: ['c', '고객 줄 합치기'],
  client_scan_case_files_for_names: ['r', '사건 파일에서 고객 이름 찾기(미리 보기)'],
  client_send_sms: ['c', '고객에게 문자 보내기'],
  client_undo_dedup_log: ['c', '수금 중복 정리 되돌리기'],
  comm_dev_answer: ['w', '개선요구에 답 적기'],
  comm_request_confirm: ['w', '개선요구 「잘 됨·내용 보태기」 적기'],
  comm_status: ['r', '개선요구·소통 상태'],
  consult_chunk: ['i', '상담 녹음 조각 올리기(녹음 화면이 저절로)'],
  consult_finish: ['i', '상담 녹음 끝내기(녹음 화면이 저절로)'],
  consult_inbox_list: ['r', '상담 녹음 받은함'],
  consult_inbox_move: ['w', '상담 녹음을 사건으로 옮기기'],
  consult_status: ['r', '상담 녹음 받아쓰기 상태'],
  corr_log: ['i', '자동 입력값 고친 기록(화면이 저절로)'],
  createBlankDoc: ['w', '빈 구글 문서 만들기'],
  createFolder: ['w', '드라이브 폴더 만들기'],
  create_advisory_slide_report: ['w', '자문 보고서 슬라이드 만들기'],
  deploy_check_last: ['r', '배포 직후 점검 결과'],
  deploy_job_start: ['o', '운영 수정 반영(배포) — 세무사님만'],
  deploy_job_status: ['r', '수정 반영 진행 상태'],
  doc_parse: ['r', '파일 글자 읽기'],
  doc_parse_image: ['r', '사진 글자 읽기'],
  doc_parse_multi: ['r', '여러 파일 글자 읽기'],
  doc_parse_text: ['r', '붙여 넣은 글 읽기'],
  ensure_case_folder: ['w', '사건 폴더 만들기·잇기'],
  eum_admin: ['c', '이음챗 관리(방 열기·글 보내기·서명 받기 등 op별 — 고객에게 감)'],
  export_user_manual: ['w', '사용 설명서 내보내기'],
  generate_report_content: ['w', '보고서 모음 글 만들기(블로그 등 바탕)'],
  getCaseTemplateContent: ['r', '의뢰서 양식 읽기'],
  getReportTemplate: ['r', '보고서·서식 양식 읽기(서식은 office_form이 채워 저장)'],
  get_calendar_events: ['r', '달력 일정'],
  get_tax_agent_settings: ['r', '세무대리인 정보'],
  gh_deploy_status: ['r', '깃허브 배포 상태'],
  gh_pr_close: ['o', '깃허브 수정안 닫기 — 세무사님만'],
  gh_pr_list: ['r', '깃허브 수정안 목록'],
  gh_pr_merge: ['o', '깃허브 수정안 합치기 — 세무사님만'],
  gh_set_token: ['o', '깃허브 열쇠 넣기 — 세무사님만'],
  google_biz_check_connected: ['r', '구글 비즈니스 연결 확인'],
  google_biz_get_auth_url: ['o', '구글 비즈니스 로그인 허락 — 세무사님만'],
  google_blog_check_connected: ['r', '구글 블로그 연결 확인'],
  google_blog_get_auth_url: ['o', '구글 블로그 로그인 허락 — 세무사님만'],
  import_hometax_receipts: ['c', '홈택스 매출내역 엑셀 → 수금내역'],
  improve_report_run: ['w', '개선 후보 보고서 지금 만들기'],
  improve_request_add: ['w', '개선요구 적기'],
  key_set: ['o', '바깥 서비스 열쇠 넣기 — 세무사님만'],
  knh_cls_run: ['w', '노하우 분류 지금 돌리기'],
  knh_decide: ['c', '노하우 정비 제안 결정(지침·템플릿을 바꿈)'],
  knh_index: ['r', '노하우·절세 아이템 찾기'],
  knh_judge_decide: ['c', '판정 줄 결정(바꾸지 않음·폐기)'],
  knh_law_confirm: ['w', '노하우 법령 확인 적기'],
  knh_proposal: ['r', '노하우 정비 제안 보기'],
  knh_run: ['w', '노하우 점검 지금 돌리기'],
  law_get_precedent_detail: ['r', '판례 원문'],
  link_booking_case: ['c', '예약을 사건에 잇기'],
  listFolder: ['r', '드라이브 폴더 보기'],
  list_all_reports: ['r', '모든 보고서 목록'],
  list_bookings: ['r', '상담 예약 목록'],
  lookupExchangeRate: ['r', '환율'],
  lookupLandInfo: ['r', '토지 정보'],
  lookupOfficialPrice: ['r', '공시가격'],
  migrate_case_template_names: ['c', '의뢰서 양식 이름 한꺼번에 바꾸기'],
  migrate_report_template_names: ['c', '보고서 양식 이름 한꺼번에 바꾸기'],
  naver_check_connected: ['r', '네이버 블로그 연결 확인'],
  naver_generate_title_card: ['w', '네이버 블로그 제목 그림 만들기'],
  naver_get_auth_url: ['o', '네이버 로그인 허락 — 세무사님만'],
  nr_run_case: ['w', '사건 하나 밤 검토서 갱신 지금 돌리기'],
  nts_ruling: ['r', '국세청 예규'],
  nx_cmd_folder_check: ['r', '넥스 명령 폴더 확인'],
  nx_cmd_get: ['r', '넥스 명령표 읽기'],
  nx_cmd_prefix_count: ['r', '넥스 명령 머리말 쓰임 세기'],
  nx_cmd_save: ['c', '넥스 명령표 저장(설정)'],
  nx_cmd_save_check: ['r', '넥스 명령 저장 확인'],
  nx_cmd_use: ['i', '넥스 명령 쓰임 세기(화면이 저절로)'],
  ocr_batch_run: ['w', '글자 읽기 묶음 지금 돌리기'],
  ocr_batch_status: ['r', '글자 읽기 묶음 상태'],
  ocr_batch_trigger: ['c', '글자 읽기 묶음 예약 켜고 끄기(설정)'],
  place_get: ['i', '이어 열기 자리 읽기(화면이 저절로)'],
  place_save: ['i', '이어 열기 자리 저장(화면이 저절로)'],
  poa_make: ['w', '세무조사 위임장·위임해지 만들기(넥스는 poa_form도 같음)'],
  poa_submitted: ['w', '위임장 제출했음 적기'],
  post_to_google_biz: ['c', '구글 비즈니스에 글 올리기(공개 글)'],
  post_to_google_blog: ['c', '구글 블로그에 글 올리기(공개 글)'],
  post_to_naver_blog: ['c', '네이버 블로그에 글 올리기(공개 글)'],
  readFile: ['r', '드라이브 파일 읽기'],
  readFileBinary: ['i', '파일 원본 바이트(보기 창이 그림·PDF 그리기에 씀 — 넥스는 readFile·doc_parse)'],
  receipt_sms_prepare: ['r', '현금영수증 사진 문자 미리 보기'],
  receipt_sms_send: ['c', '현금영수증 사진 문자 보내기(고객에게 감)'],
  receipt_sms_status: ['r', '현금영수증 문자 도착 결과'],
  reject: ['c', '상담 예약 거절(고객에게 문자)'],
  report_register: ['c', '보고서를 고객 열람에 등록(고객에게 보임)'],
  run_template_review_now: ['w', '템플릿 점검 지금 돌리기'],
  rw_case_doc_facts: ['r', '사건 서류에서 보고서 넣을 사실 찾기'],
  rw_statute_appendix: ['r', '보고서 붙임 법령 원문'],
  save_tax_agent_settings: ['c', '세무대리인 정보 저장(설정)'],
  save_times: ['r', '저장 걸린 시간 기록'],
  scan_cash_receipts: ['c', '사건 폴더 현금영수증 → 수금내역'],
  searchFiles: ['r', '드라이브 파일 찾기'],
  self_check_run: ['w', '자체 점검 지금 돌리기'],
  selfimp_get: ['r', '셀프개선 장부 읽기'],
  selfimp_set: ['w', '셀프개선 장부 상태 바꾸기'],
  sess_revoke_all: ['o', '모든 로그인 끊기 — 세무사님만'],
  sf_cal_delete: ['c', '달력 일정 지우기'],
  sf_copy_item: ['w', '파일 사본 만들기'],
  sf_ext_log: ['i', '밖으로 나간 횟수 세기(보기 창이 저절로)'],
  sf_mail_get: ['r', '메일 본문·첨부 읽기'],
  sf_mail_save: ['w', '메일 첨부를 사건 폴더에 넣기'],
  sf_unzip_to_folder: ['w', '압축 풀기(같은 폴더 「압축풀기_이름」)'],
  shareItem: ['c', '드라이브 파일·폴더 공유(바깥 사람이 볼 수 있음)'],
  shorts_create_episode: ['w', '짧은 영상 대본 회차 만들기'],
  syncGlobalLog: ['w', '작업 기록 맞추기'],
  sysadmin_new_bm: ['c', '새 업무관리자 지침 만들기(시스템 관리)'],
  sysaudit_ai_run: ['w', '규칙·AI 점검 지금 돌리기'],
  sysaudit_run: ['w', '시스템 점검 지금 돌리기'],
  system_audit_run: ['w', '밤 시스템 감사 지금 돌리기'],
  t6_direct_set: ['c', '직결 서비스 켜고 끄기(설정)'],
  t6_share_cleanup: ['c', '직결 시험 공유 거두기'],
  t6_share_status: ['r', '직결 시험 공유 상태'],
  tax_gap_from_case: ['w', '사건에서 건전세정 사례 만들기'],
  tax_gap_read: ['r', '건전세정 사례 읽기'],
  tax_gap_save: ['w', '건전세정 사례 저장'],
  taxpayer_bulk_fix: ['c', '납세자 칸 한꺼번에 고치기'],
  tc_rule_inheritance_facts: ['r', '상속 계산 칸 사실 찾기(규칙)'],
  tc_rule_transfer_facts: ['r', '양도 계산 칸 사실 찾기(규칙)'],
  uploadFile: ['w', '파일 올리기·덮어쓰기(글 파일은 save_file_to_folder가 같은 일)'],
  uw_set: ['c', '무료 몫 예산·한도 저장(설정)'],
  uw_status: ['r', '무료 몫 재기'],
  work_append_log: ['w', '사건 작업일지 한 줄'],
  work_apply_report_filename_cleanup: ['c', '보고서 이름 한꺼번에 바꾸기'],
  work_apply_report_folder_merge: ['c', '보고서 폴더 한꺼번에 합치기'],
  work_apply_std_subfolders: ['c', '사건 표준 하위폴더 한꺼번에 만들기'],
  work_backfill_receipt_case_links: ['c', '수금-사건 잇기 한꺼번에 채우기'],
  work_fix_completion_after_receipt: ['c', '수금 뒤 완료 처리 한꺼번에 고치기'],
  work_get_cases: ['r', '사건 목록'],
  work_plan_report_filename_cleanup: ['r', '보고서 이름 정리 미리 보기'],
  work_plan_std_subfolders: ['r', '표준 하위폴더 미리 보기'],
  work_resync_all_calendars: ['c', '사건 일정 달력 모두 다시 맞추기'],
  work_undo_report_cleanup: ['c', '보고서 이름 정리 되돌리기'],
  work_update_case: ['w', '사건 정보 고치기(작업관리 칸 — 넥스 값으로 기록)']
};
var NEX_SCREEN_KIND_WORD_ = { r: '조회', w: '넥스가 바로', c: '세무사님 [실행] 카드', i: '화면 안 일', o: '세무사님만' };

function nexScreenGen_() { return typeof NEX_SCREEN_GEN_ !== 'undefined' ? NEX_SCREEN_GEN_ : {}; }
// 찾기 — 낱말로 입구 고르기(넥스가 이름을 모를 때)
function nexScreenFind_(q) {
  var w = String(q || '').trim(), gen = nexScreenGen_();
  var rows = Object.keys(NEX_SCREEN_ACTS_).map(function (a) { var s = NEX_SCREEN_ACTS_[a], g = gen[a] || {}; return { 입구: a, 갈래: NEX_SCREEN_KIND_WORD_[s[0]], 하는일: s[1], 값: (g.k || []).join(','), 화면: (g.f || []).join(',') }; });
  if (w) { var ws = w.split(/\s+/); rows = rows.filter(function (r) { var t = r.입구 + ' ' + r.하는일 + ' ' + r.화면; return ws.every(function (x) { return t.indexOf(x) >= 0; }); }); }
  return { 찾은것: rows.length, 입구: rows.slice(0, 60), 안내: '하는일이 맞는 입구를 골라 screen_action{action, payload(값 — 화면이 보내는 값 이름 그대로)}로 부른다. 「세무사님 [실행] 카드」는 카드만 띄우고, 「화면 안 일」·「세무사님만」은 부르지 않는다.' };
}
// 화면과 같은 입구 — manageApp_call에서 로그인 표 검사만 빼고 똑같이(관리 열쇠 붙이기도 같게)
function nexScreenDispatch_(action, payload) {
  var body = Object.assign({}, payload || {}, { action: action });
  if (action === 'admin_list' && body.module === 'my') body.admin_code = PropertiesService.getScriptProperties().getProperty('ADMIN_CODE');
  else if (MANAGE_APP_RPT_ADMIN_ACTIONS_.indexOf(action) !== -1) body.admin_code = PropertiesService.getScriptProperties().getProperty('RPT_ADMIN_CODE');
  else if (MANAGE_APP_MY_ADMIN_ACTIONS_.indexOf(action) !== -1) body.admin_code = PropertiesService.getScriptProperties().getProperty('ADMIN_CODE');
  var out = dispatchClientAction_(body);
  if (!out) return { error: '알 수 없는 작업: ' + action };
  try { return JSON.parse(out.getContent()); } catch (e) { return { error: '응답을 읽지 못함: ' + e.message }; }
}
// 넥스 도구 — 돌려줌: { result } | { card } | { error }
function nexScreenRun_(input, caseId) {
  input = input || {};
  var action = String(input.action || '').trim();
  if (!action || action === '?' || input.find) return { result: nexScreenFind_(input.find || input.q || '') };
  var spec = NEX_SCREEN_ACTS_[action];
  if (!spec) return { error: '화면 입구 「' + action + '」가 표에 없습니다 — screen_action{find:"낱말"}로 찾으세요.' };
  var k = spec[0], what = spec[1];
  var payload = (input.payload && typeof input.payload === 'object') ? Object.assign({}, input.payload) : {};
  if (caseId && !payload.caseId && (nexScreenGen_()[action] || { k: [] }).k.indexOf('caseId') >= 0) payload.caseId = caseId;
  if (k === 'o') return { error: what + ' — 넥스가 하지 않는 일(보안). 세무사님께 화면에서 직접 하시도록 말씀드린다.' };
  if (k === 'i') return { error: what + ' — 사람이 하는 업무가 아니라 화면이 저절로 하는 연결이라 넥스가 부를 일이 아니다.' };
  // 이음챗 관리 — 읽기 op(방 목록·방 글·사건 방·서명 목록·미리 채우기·도장)는 바로, 나머지(보내기·방 열기·서명 요청 등)는 카드
  if (action === 'eum_admin' && /^(rooms|room|forCase|signList|signPrefill|seal|stats|findClient|caseCheck)$/.test(String(payload.op || ''))) k = 'r';
  if (k === 'c') {
    var sum = String(input.why || input.summary || '').trim().slice(0, 500);
    return { card: { type: 'confirm_action', label: what, summary: (sum ? sum + '\n' : '') + '화면의 같은 단추와 같은 일(' + action + ')을 합니다.', gasAction: action, payload: payload, kind: 'screen_action' } };
  }
  var r;
  try { r = nexScreenDispatch_(action, action === 'work_update_case' ? Object.assign({ _by: '넥스' }, payload) : payload); } catch (e) { return { error: '서버 처리 중 오류: ' + e.message }; }
  if (k === 'w' && payload.caseId && action !== 'work_append_log') { try { workAppendLog_({ caseId: payload.caseId, text: '넥스(화면 일 대행): ' + what }); } catch (e) {} }
  var txt = ''; try { txt = JSON.stringify(r); } catch (e) { txt = String(r); }
  return { result: txt.length > 12000 ? txt.slice(0, 12000) + '…(잘림 — 더 좁혀 부르세요)' : r };
}

// [2026-12-16] 화면에서만 하는 일(서버 입구 없이 화면이 그리거나 고르는 단추) ↔ 넥스 길 — 보고서 탭 「＋ 새 문서」·「내려받기」 단추.
//  tools/nex-parity-check.js가 보고서 탭의 add·dl 단추가 모두 여기 있는지 본다(새 단추를 만들고 넥스 길을 안 내면 올리기 전에 막힘).
var NEX_SCREEN_UI_ = {
  addReviewOpt: 'save_file_to_folder reportKind=종합검토서(report_parts do=template로 틀)',
  addReviewSpecificOpt: 'save_file_to_folder reportKind=개별검토서',
  addAdvisoryOpt: 'save_file_to_folder reportKind=자문보고서',
  addFilingOpt: 'save_file_to_folder reportKind=신고보고서',
  addProgressOpt: 'save_file_to_folder reportKind=진행보고서',
  addSummaryOpt: 'save_file_to_folder reportKind=요약보고서',
  addReferenceOpt: 'save_file_to_folder reportKind=검토조서',
  addAppealOpt: 'save_file_to_folder reportKind=불복청구서',
  addAuditOpinionOpt: 'save_file_to_folder reportKind=조사의견서',
  addExplanationOpt: 'save_file_to_folder reportKind=소명서',
  addRefundClaimOpt: 'save_file_to_folder reportKind=경정청구서',
  addTranslationOpt: 'save_file_to_folder reportKind=번역서',
  addBlankOpt: 'save_file_to_folder',
  addContractOpt: 'save_file_to_folder reportKind=수임계약서(양식 read_drive_file)',
  addProposalOpt: 'save_file_to_folder reportKind=용역제안서(양식 read_drive_file)',
  addPoaOpt: 'poa_form do=make',
  addPoaRevokeOpt: 'poa_form do=revoke',
  addSformOpt: 'office_form',
  addClientFormOpt: 'office_form',
  addFromFile: 'read_drive_file',
  addPopup: 'i 화면 차림표(단추 묶음)',
  dlPdf: 'job_propose_action doc_pdf',
  dlPrintPdf: 'job_propose_action doc_pdf print',
  dlSign: 'job_propose_action sign_req',
  dlDoc: 'export_to_google_doc',
  dlHtml: 'screen_action report_register',
  dlPrint: 'o 종이 인쇄 — 프린터 앞에서 세무사님(넥스는 doc_pdf로 인쇄용 PDF까지)',
  dlSignHere: 'o 마주 앉아 이 화면에 받는 서명 — 고객이 세무사님 기기에 직접(넥스는 sign_req로 이음챗 서명)'
};
