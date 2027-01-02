// [2026-12-16] 넥스 화면 일 대행(screen_action) — 화면 단추가 부르는 서버 입구를 넥스도 같은 입구로 부른다.
//  세무사님 원문(12-16): 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다고 대체 몇번을 말해야 알아듣냐?」
//   (10-27 「ai는 내가 직접 작업하는 것을 완전히 대행할 수 있어야 한다」 — 공통원칙 1절)
//  전수조사(12-16): 화면 원본이 부르는 서버 입구 212개 중 넥스가 닿는 길이 없던 것 159개(기장대행 진행판·노하우·고객관리 정리·
//   상담 녹음·서식 양식·파일 복사/공유·보고서 모음·설정 등). 하나씩 넥스 도구를 따로 만들지 않고, 화면과 같은 입구(dispatchClientAction_)를
//   넥스가 부르는 길 하나로 잇는다. [12-16 「권커푸배」] 이 표는 다듬기일 뿐 — 표에 없는 새 입구도 넥스에게 저절로 열린다(조회 이름이면 바로,
//   그 밖은 세무사님 [실행] 카드). 화면에서만 하는 일(단추)은 화면 조립 때 저절로 만드는 단추 대장(app/nex-buttons.json)으로 누른다.
//  갈래(세무사님 공통원칙 1절·L2 — 위험한 일 전 허락):
//   r 조회 — 넥스가 바로 / w 넥스가 바로 함(시스템 안 기록·저장·만들기, 작업일지에 「넥스」로 남김) /
//   c 세무사님 [실행] 카드 — 바깥으로 나가는 일(문자·글 게시·고객에게 감)·지우기·합치기·한꺼번에 바꾸기·되돌리기 어려운 일 /
//   i 화면 안 일 — 화면이 저절로 하는 연결·자리 기억·커넥터(위하고·녹음) 결과 받기라 사람이 하는 업무가 아님(넥스는 wehago·대화 도구로 같은 일을 한다) /
//   o 세무사님만 — 열쇠·비밀번호·로그인 허락·배포·깃허브 병합(넥스가 하면 안 되는 보안 일, 까닭을 돌려준다)
//  값 이름(k)은 tools/build-nex-screen.js가 화면 원본에서 뽑은 NEX_SCREEN_GEN_(NexScreenGen.js)을 쓴다.
var NEX_SCREEN_ACTS_ = {
  env_watch_get: ['r', '환경 감시 — 마지막 결과 보기'],
  env_watch_run: ['w', '환경 감시 지금 돌리기'],
  doc_regress_run: ['w', '서류 정리 회귀시험 지금 돌리기'],
  booking_link_review: ['w', '예약 연결 후보 다시 찾기'],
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
  key_status: ['r', '바깥 서비스 열쇠 상태·문자 잔액 보기(열쇠 값은 안 보임)'],
  key_recheck: ['w', '넣어 둔 열쇠로 그 서비스를 바로 한 번 불러 보기(조회만 — 2026.12.23)'],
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
  nr_run_case: ['w', '사건 받은함에 쌓인 것을 담당자에게 지금 맡기기'],
  nts_ruling: ['r', '국세청 예규'],
  nts_find: ['r', '예규·판례 찾기'],
  doc_para_lock: ['c', '보고서 문단 잠그기·풀기(잠근 문단은 넥스가 못 바꿈 — 풀기는 세무사님)'],
  nts_find_doc: ['r', '예규·판례 원문'],
  htx_clients: ['r', '홈택스 기장대리 수임납세자 목록(읽기만)'],
  tax_office_lookup: ['r', '주소로 관할 세무서·세무서코드 찾기'],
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
  sform_fill: ['w', 'md 서식을 사건 정보(고객관리·세무대리인·사건·장부)로 채움 — 못 받은 칸은 장부 물어볼 것으로 청함(넥스는 office_form do=get이 같은 함수)'],
  taxret_make: ['w', '국세 신고서 본체(증여·상속·양도) md 서식을 저장된 계산으로 채워 저장(넥스는 office_form do=make와 같음)'],
  fin_now: ['w', '금융거래 지금 돌리기(어느 사건이나) — caseId, run:true(넥스는 bank_merge now=true도 같음)'],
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
  sf_cal_add: ['c', '달력 일정 넣기 — title 내용·date YYYY-MM-DD·start/end HH:mm·desc 메모(시각 없으면 종일·allDay true)'],
  sf_cal_delete: ['c', '달력 일정 지우기'],
  sf_cal_update: ['c', '달력 일정 고치기 — id·title·date·start·end·allDay·desc'],
  sf_copy_item: ['w', '파일 사본 만들기'],
  sf_ext_log: ['i', '밖으로 나간 횟수 세기(보기 창이 저절로)'],
  sf_fp_info: ['r', '파일 창 — 고른 파일의 자리(사건·하위폴더)·사건 후보'],
  sf_fp_subs: ['r', '파일 창 — 사건 폴더의 하위폴더 목록'],
  sf_fp_move: ['c', '파일 옮기기(사건 안 하위폴더·다른 사건·사건 밖·사건으로 가져오기)'],
  sf_fp_undo: ['w', '파일 옮기기 되돌리기'],
  sf_fp_log: ['w', '파일 창 처리일지 한 줄'],
  sf_fp_text: ['r', '파일 글자 뽑기(무료 글자 읽기)'],
  renameItem: ['c', '드라이브 파일·폴더 이름 바꾸기(넥스 파일 창)'],
  deleteItem: ['c', '드라이브 파일·폴더 휴지통으로(넥스 파일 창)'],
  restoreItem: ['w', '휴지통에서 되살리기(넥스 파일 창 되돌리기)'],
  sf_mail_get: ['r', '메일 본문·첨부 읽기'],
  sf_mail_save: ['w', '메일 첨부를 사건 폴더에 넣기'],
  sf_unzip_to_folder: ['w', '압축 풀기(같은 폴더 「압축풀기_이름」)'],
  shareItem: ['c', '드라이브 파일·폴더 공유(바깥 사람이 볼 수 있음)'],
  shorts_create_episode: ['w', '짧은 영상 대본 회차 만들기'],
  syncGlobalLog: ['w', '작업 기록 맞추기'],
  sysadmin_new_bm: ['c', '새 업무관리자 지침 만들기(지침 파일)'],
  sysaudit_ai_run: ['w', '규칙·AI 점검 지금 돌리기'],
  sysaudit_run: ['w', '시스템 점검 지금 돌리기'],
  system_audit_run: ['w', '밤 시스템 감사 지금 돌리기'],
  t6_direct_set: ['c', '직결 서비스 켜고 끄기(설정)'],
  t6_share_cleanup: ['c', '직결 시험 공유 거두기'],
  t6_share_status: ['r', '직결 시험 공유 상태'],
  hpost_list: ['r', '홈페이지 글 목록 + 쓰는법(홈페이지 글 쓰기 전에 먼저)'],
  topic_list: ['r', '글감 창고 보기 + 쓰는법(글감 고르기 전에 먼저) — state·field·good·q로 거름, 보완할 것도 함께'],
  topic_add: ['w', '글감 담기(책·기고문·블로그 — 제목·주소·글쓴이·날짜)'],
  topic_mark: ['w', '글감에 상태(우수·보통·버림·썼음)·요지·쓸곳 적기'],
  topic_fix: ['w', '조견표·절세 아이템·지침에서 보완할 것 올리기·근거 확인 적기'],
  topic_source: ['w', '글감 구독 주소(신문·블로그) 더하기·끄기'],
  hpost_get: ['r', '홈페이지 글 하나 읽기'],
  hpost_save: ['w', '홈페이지 글 저장(새 글·고침 — 홈페이지에는 안 올라감)'],
  hpost_check: ['r', '홈페이지 글 올리기 전 검문(글귀·고객 이름·근거)'],
  hpost_live: ['r', '올린 글이 주소에 보이는지 확인'],
  hpost_publish: ['c', '홈페이지 글 올리기(누구나 볼 수 있게 됨)'],
  hpost_unpublish: ['c', '홈페이지 글 내리기'],
  hpost_out_write: ['w', '홈페이지 글을 네이버 블로그·지식iN 등에 맞게 다시 쓰기'],
  hpost_out_save: ['w', '바깥에 올릴 판 저장'],
  hpost_out_mark: ['w', '바깥에 올린 곳 적기'],
  hpost_key: ['o', '홈페이지 저장소 열쇠 넣기 — 열쇠(비밀값)는 세무사님만'],
  tax_gap_from_case: ['w', '사건에서 건전세정 사례 만들기'],
  tax_gap_read: ['r', '건전세정 사례 읽기'],
  tax_gap_save: ['w', '건전세정 사례 저장'],
  taxpayer_bulk_fix: ['c', '납세자 칸 한꺼번에 고치기'],
  tc_rule_inheritance_facts: ['r', '상속 계산 칸 사실 찾기(규칙)'],
  tc_rule_transfer_facts: ['r', '양도 계산 칸 사실 찾기(규칙)'],
  uploadFile: ['w', '파일 올리기·덮어쓰기(글 파일은 save_file_to_folder가 같은 일)'],
  uw_set: ['c', '무료 몫 예산·한도 저장(설정)'],
  uw_status: ['r', '무료 몫 재기'],
  uw_budget: ['r', '예산 보고 — 요금제·지출·월말 전망'],
  uw_budget_set: ['c', '예산 — 요금제·크레딧 잔액·구독 사용량·결제일·재기 시작한 날·지켜보기 적기'],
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
  work_update_case: ['w', '사건 정보 고치기(작업관리 칸 — 넥스 값으로 기록. 상태를 취소로 바꾸는 것만 세무사님 [실행] 카드)'],
  // [2026-12-23] 감싼 호출로 부르던 입구 — 대장 밖에 있어 넥스 길이 없거나 저절로 카드로만 열리던 것(전수조사서 2-2절, 세무사님 「권커푸배」)
  ai_conv_delete: ['c', '넥스 대화 지우기'],
  ai_conv_rename: ['w', '넥스 대화 이름 바꾸기(값 id·title)'],
  ai_judge_get: ['r', '오늘 화면 AI 판정 결과'],
  ai_list_bugs: ['r', '넥스 오류 기록 목록'],
  ai_log_bug: ['i', '화면 오류 기록 — 화면이 저절로 남긴다'],
  ai_reply_stats: ['r', '넥스 답 성적'],
  nx_compare: ['o', '두 답 견주기 — 돈이 들고, 어느 AI의 답인지 모르는 채 세무사님이 고르시는 일이라 세무사님만'],
  ai_usage_month: ['r', '넥스 이번 달 쓴 돈'],
  ai_work_histories: ['r', '옛 work 대화 목록'],
  aw_notice_seen: ['w', '「답하실 것」 알림 확인(지움 — 값 id 또는 all)'],
  bg_failed_act: ['w', '뒤에서 하다 실패한 일 다시 하기·지우기(값 id·act retry/dismiss)'],
  bk_list: ['r', '기장 거래처 목록'],
  bkcal_list: ['r', '기장 신고 진행판'],
  bkwt_dash: ['r', '위하고 신고현황 받아 둔 것'],
  booking_set_result: ['c', '상담 예약 결과 적기(값 rowIndex·result·memo, sms면 고객에게 문자)'],
  client_add_consult_log: ['w', '고객 상담기록 한 줄'],
  client_create_client: ['w', '고객 새로 만들기'],
  client_delete_client: ['c', '고객 지우기'],
  client_update_client: ['w', '고객 정보 고치기'],
  delete_report_file: ['c', '보고서 파일 지우기(휴지통 — 값 fileId)'],
  followup_add: ['w', '후속 할 일 더하기(값 section·text)'],
  followup_answer: ['w', '후속 할 일에 답 적기(값 line·text)'],
  followup_get: ['r', '후속 할 일 목록'],
  getNetaxRootPath: ['r', '기본 폴더 자리'],
  getNightlyStatus: ['r', '밤 점검 결과'],
  get_case_subfolders: ['r', '사건 하위 폴더 목록(값 caseId)'],
  get_google_tasks: ['r', '구글 할 일 목록'],
  get_latest_template_review: ['r', '지침·템플릿 정비 판정 결과'],
  knh_status: ['r', '노하우 정리 상태'],
  law_search_precedent: ['r', '판례 찾기(값 query·category)'],
  listCaseTemplates: ['r', '의뢰서·메모 서식 목록'],
  listGeneralMemos: ['r', '일반 메모 목록'],
  listTrash: ['r', '휴지통 목록(값 folderId)'],
  lookupRealPrice: ['r', '실거래가 조회(값 lawdCd·dealYm)'],
  mark_email_read: ['w', '메일 읽음 표시(값 id 또는 threadId)'],
  moveItem: ['c', '드라이브 파일·폴더 옮기기(값 id·type·destFolderId)'],
  nexjob_ack: ['i', '넥스 일감 받음 표시 — 넥스 자신의 일감이라 화면이 저절로'],
  nexjob_poll: ['i', '넥스 일감 진행 묻기 — 화면이 저절로'],
  nexjob_resume: ['i', '넥스 일감 이어 하기 — 세무사님이 화면에서(넥스가 자기 일감을 다시 부르지 않음)'],
  nexjob_run: ['i', '넥스 일감 한 묶음 돌리기 — 화면·1분 틱이 저절로'],
  nexjob_start: ['i', '넥스 일감 맡기기 — 화면이 말씀을 넥스에게 넘길 때(넥스 자신이 부르지 않음)'],
  nexjob_stop: ['i', '넥스 일감 멈추기 — 세무사님이 화면에서'],
  nexjob_talk: ['i', '넥스 대화 흘려 받기 — 화면이 저절로'],
  nr_status: ['r', '사건 받은함·밤 모으기 상태'],
  nx_cmd_stats: ['r', '넥스 명령 쓰임'],
  nx_ping: ['i', '서버 연결 확인 — 화면이 저절로'],
  receipt_sms_list: ['r', '영수증 문자 목록'],
  reftable_judgment_get: ['r', '조견표 판정 기록'],
  reftable_judgment_set: ['w', '조견표 판정 사건에 적기'],
  reftable_review_get: ['r', '법령 참고표 검토 기록'],
  reftable_review_set: ['w', '법령 참고표 검토 표시 적기'],
  rename_report_file: ['w', '보고서 파일 이름 바꾸기(값 fileId·newName)'],
  rw_list_paragraphs: ['r', '보고서 문단 목록'],
  searchAddress: ['r', '주소 찾기(값 keyword)'],
  searchAddressHo: ['r', '주소 동·호 찾기'],
  search_emails: ['r', '메일 찾기(값 query·maxResults)'],
  sf_ext_stats: ['r', '밖으로 나간 일 횟수'],
  shorts_list: ['r', '쇼츠 목록'],
  shorts_set_posted: ['w', '쇼츠 올림 표시'],
  shorts_script_confirm: ['c', '쇼츠 대본 확인(세무사님이 대본을 보고 확인)'],
  shorts_voice_get: ['r', '쇼츠 대본·목소리 보기'],
  shorts_voice_make: ['w', '쇼츠 목소리·자막 만들기(확인받은 대본만)'],
  shorts_voice_try: ['i', '쇼츠 목소리 들어보기(화면에서 듣는 것)'],
  sysadmin_list: ['r', '지침 파일 목록'],
  sysadmin_org_get: ['r', '조직도(업무분장표) 읽기'],
  gk_ready: ['i', '검토서를 가려 제미나이 전용창에 넣을 글 마련(대표가 읽고 보내는 창)'],
  gk_ask: ['i', '가린 검토서를 제미나이에 보내기(대표가 읽고 누르심)'],
  gk_save: ['i', '제미나이 답을 되돌려 사건에 저장(커넥터가 받은 답)'],
  gm_list: ['r', '제미나이 자문 목록(설정 › 조직·지침)'],
  gm_set: ['c', '제미나이 자문 켜고 끄기·방법 — {id, on, way}(way: op 의견·rb 반박·rs 조사·df·dp 초안·hd 전용창·nt 노트북)'],
  gm_add: ['c', '제미나이 자문 더하기 — {seat, text, way}'],
  gm_drop: ['c', '제미나이 자문에 더한 일 지우기 — {id}'],
  gm_mode: ['c', '제미나이 자문 모드와 5시간 한도 — {mode, cap:{C,N,H}}(mode: 빈칸 보통·up 능력 우선·save 비용 우선)'],
  gm_reset: ['c', '제미나이 자문을 권장대로 되돌리기'],
  sysaudit_result: ['r', '시스템 점검 결과'],
  lr_status: ['r', '오래 쓰기 점검·시트 사본·지운 사건 보관함'],
  lr_restore_case: ['c', '지운 사건 되살리기 — {id}'],
  lr_run_now: ['w', '시트 사본·오래 쓰기 점검 지금 하기'],
  lr_screen_report: ['o', '화면이 스스로 알리는 헛돌기 — 사람이 부르지 않음'],
  free_night_result: ['r', '무료 제미니 밤일 결과'],
  tax_gap_list: ['r', '건전세정 목록'],
  gl_status: ['r', '구글 잇기 상태(할 일·달력·메일 첨부 — 켜짐·마지막으로 맞춘 때)'],
  gl_preview: ['r', '구글 잇기를 켜면 올라갈 목록 — {kind: task|cal}'],
  gl_set: ['c', '구글 잇기 켜고 끄기 — {kind: task|cal|mail, on: true|false}'],
  // [2026-12-25 업무지시] 넥스는 work_order 도구로도 같은 일 · 「봤음」은 세무사님 몫
  order_list: ['r', '업무지시 장부 — 열린 지시·최근 끝난 것·장부로 일하는 팀'],
  order_week: ['r', '주간 업무보고 — 요약과 팀장·부장 원본 보고(지난주 또는 보관한 주) {from?: 그 주 월요일}'],
  order_add: ['w', '업무지시 맡기기 {text, team?, due?, urgent?, caseId?}'],
  order_again: ['w', '업무지시 다시 시키기 {id, text?}'],
  order_answer: ['w', '업무지시 답 전하기 — 여쭌 것에 대한 세무사님 답 {id, text}'],
  order_move: ['w', '업무지시 다른 팀으로 {id, team}'],
  order_drop: ['w', '업무지시 거두기 {id}'],
  order_paste: ['w', '업무지시 답 올리기 — 세무사님이 바깥 AI에서 받아 오신 답 {id, text}'],
  order_seen: ['o', '업무지시 「봤음」 — 세무사님이 보셨다는 표시라 넥스가 대신하지 않음'],
  sc_list: ['r', '바로가기 목록(바깥 사이트 이름·주소·묶음·「오늘」에 올린 것·보관)'],
  sc_save: ['w', '바로가기 고치기 — op: add{name,url,group}·edit{id,name,url,group}·off{id} 보관·on{id} 되살리기·today{id,on}·move{id,dir}'],
  sc_use: ['i', '바로가기 누른 횟수(화면이 저절로)'],
  tg_connect: ['o', '텔레그램 넥스 봇 잇기 — 봇 열쇠·대화방은 세무사님만'],
  tg_disconnect: ['o', '텔레그램 넥스 봇 끊기 — 세무사님만'],
  tg_hook: ['o', '텔레그램 받는 길 다시 걸기 — 세무사님만'],
  tg_status: ['r', '텔레그램 봇 상태'],
  tg_test: ['o', '텔레그램 시험 알림 — 세무사님 설정 화면에서만'],
  tge_connect: ['o', '이음챗 봇 잇기 — 봇 열쇠는 세무사님만'],
  tge_disconnect: ['o', '이음챗 봇 끊기 — 세무사님만'],
  tge_test: ['o', '이음챗 봇 시험 알림 — 세무사님만'],
  todo_list: ['r', '오늘 할 일 목록'],
  uw_run: ['w', '무료 몫 지금 재기'],
  work_add_subtask: ['w', '하위업무 더하기'],
  work_create_case: ['w', '사건 만들기'],
  work_delete_case: ['c', '사건 지우기'],
  work_delete_subtask: ['c', '하위업무 지우기'],
  work_update_subtask: ['w', '하위업무 고치기(상태 등)']
};
var NEX_SCREEN_KIND_WORD_ = { r: '조회', w: '넥스가 바로', c: '세무사님 [실행] 카드', i: '화면 안 일', o: '세무사님만' };

function nexScreenGen_() { return typeof NEX_SCREEN_GEN_ !== 'undefined' ? NEX_SCREEN_GEN_ : {}; }
// 입구 갈래 — 표에 있으면 표대로, 없으면 저절로(세무사님 12-16 「모든 기능이나 도구를 만들면 자동으로 넥스가 사용할 수 있도록」 → 권장 ㉠ 조회만 바로)
var NEX_SCREEN_READ_RE_ = /(^|_)(get|list|lists|read|load|search|find|status|stats|view|peek|preview|lookup|query|count|check|info|detail|history|log|logs|summary|overview|fetch)(_|$)/i;
function nexScreenSpec_(action) {
  if (NEX_SCREEN_ACTS_[action]) return NEX_SCREEN_ACTS_[action];
  var g = nexScreenGen_()[action];
  if (!g) return null;
  var where = '화면 「' + (g.f || []).join('·') + '」의 단추가 부르는 일(' + action + ')';
  return [NEX_SCREEN_READ_RE_.test(action) ? 'r' : 'c', where, 1]; // 셋째 칸 1 = 저절로 연 길(표에 없음)
}
// 화면 단추 대장 — 화면 조립 때 저절로 만든 app/nex-buttons.json(tools/build-nex-buttons.js). 서버 용량을 쓰지 않으려고 화면 쪽에 두고 읽어 6시간 기억한다.
var NEX_BTN_URL_ = 'https://job.netax.kr/app/nex-buttons.json';
function nexScreenButtons_(fresh) {
  var cache = CacheService.getScriptCache(), n = fresh ? null : cache.get('nxbtn_n');
  if (n) {
    var parts = cache.getAll(Array.apply(null, { length: +n }).map(function (_, i) { return 'nxbtn_' + i; }));
    var txt = ''; for (var i = 0; i < +n; i++) { if (parts['nxbtn_' + i] == null) { txt = ''; break; } txt += parts['nxbtn_' + i]; }
    if (txt) { try { return JSON.parse(txt).b || []; } catch (e) {} }
  }
  var res = UrlFetchApp.fetch(NEX_BTN_URL_ + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('화면 단추 대장을 읽지 못함(HTTP ' + res.getResponseCode() + ')');
  var body = res.getContentText(), list = JSON.parse(body).b || [];
  try { var put = {}, k = 0; for (var p = 0; p < body.length; p += 90000) put['nxbtn_' + (k++)] = body.slice(p, p + 90000); put.nxbtn_n = String(k); cache.putAll(put, 21600); } catch (e) {}
  return list;
}
// 찾기 — 낱말로 서버 입구와 화면 단추를 함께 고르기(넥스가 이름을 모를 때). 「못 한다」고 하기 전에 반드시 여기서 찾는다.
function nexScreenFind_(q) {
  var w = String(q || '').trim(), gen = nexScreenGen_(), ws = w ? w.split(/\s+/) : [];
  var hit = function (t) { return ws.every(function (x) { return t.indexOf(x) >= 0; }); };
  var names = {}; Object.keys(NEX_SCREEN_ACTS_).forEach(function (a) { names[a] = 1; }); Object.keys(gen).forEach(function (a) { names[a] = 1; });
  var rows = Object.keys(names).map(function (a) { var s = nexScreenSpec_(a), g = gen[a] || {}; return { 입구: a, 갈래: NEX_SCREEN_KIND_WORD_[s[0]], 하는일: s[1], 값: (g.k || []).join(','), 화면: (g.f || []).join(',') }; });
  var part = false;
  if (ws.length) {
    var txt = function (r) { return r.입구 + ' ' + r.하는일 + ' ' + r.화면; }, all = rows.filter(function (r) { return hit(txt(r)); });
    if (!all.length && ws.length > 1) { // [2026-12-30] 낱말이 모두 맞는 것이 없으면 많이 맞는 차례로 — 「홈페이지 글 바깥에 올리기」가 0건이라 팀이 「도구 없음」으로 멈췄다
      var cnt = function (r) { var s = txt(r); return ws.filter(function (x) { return x.length > 1 && s.indexOf(x) >= 0; }).length; };
      all = rows.map(function (r) { return { r: r, n: cnt(r) }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 15).map(function (x) { return x.r; });
      part = all.length > 0;
    }
    rows = all;
  }
  var btns = [], berr = '';
  try {
    btns = nexScreenButtons_().filter(function (b) { return !ws.length || hit(b[0] + ' ' + b[1] + ' ' + b[2] + ' ' + b[3]); })
      .map(function (b) { return { 단추: 'btn:' + b[0], 화면: b[1], 글자: b[2], 풀이: b[3], 갈래: b[7] === 'o' ? '세무사님만' : '세무사님 [실행] 카드(화면을 열고 그 단추를 누름)' }; });
  } catch (e) { berr = e.message; }
  return {
    찾은입구: rows.length, 알림: part ? '낱말이 모두 맞는 입구는 없어 일부만 맞는 것을 보였다' : undefined, 입구: rows.slice(0, 40), 찾은단추: btns.length, 단추: btns.slice(0, 40), 단추오류: berr || undefined, 고친신고: (function () { var x = typeof commGapsFixedLately_ === 'function' ? commGapsFixedLately_() : []; return x.length ? x : undefined; })(),
    안내: '입구는 screen_action{action:입구, payload(화면이 보내는 값 이름 그대로)}, 화면 단추는 screen_action{action:"btn:…", payload:{caseId, fill:{칸 id 또는 안내 글자: 값}}}로 부른다. 「세무사님 [실행] 카드」는 카드만 띄우고, 「화면 안 일」·「세무사님만」은 부르지 않는다. 너무 많으면 낱말을 더 붙여 좁힌다.'
  };
}
// 화면과 같은 입구 — manageApp_call에서 로그인 표 검사만 빼고 똑같이(관리 열쇠 붙이기도 같게)
function nexScreenDispatch_(action, payload) {
  var body = Object.assign({}, payload || {}, { action: action });
  if (MANAGE_APP_MY_ADMIN_ACTIONS_.indexOf(action) !== -1) body.admin_code = PropertiesService.getScriptProperties().getProperty('ADMIN_CODE');
  var out = dispatchClientAction_(body);
  if (!out) return { error: '알 수 없는 작업: ' + action };
  try { return JSON.parse(out.getContent()); } catch (e) { return { error: '응답을 읽지 못함: ' + e.message }; }
}
// 화면 단추 누르기 — 늘 [실행] 카드(세무사님이 누르시면 화면이 그 화면을 열고 사건을 고르고 칸을 채운 뒤 그 단추를 누름: aichat.html client:press)
function nexScreenPress_(key, input, caseId) {
  var list; try { list = nexScreenButtons_(); } catch (e) { return { error: e.message }; }
  var b = null; for (var i = 0; i < list.length; i++) { if (list[i][0] === key) { b = list[i]; break; } }
  if (!b) { try { list = nexScreenButtons_(true); for (var j = 0; j < list.length; j++) { if (list[j][0] === key) { b = list[j]; break; } } } catch (e) {} }
  if (!b) return { error: '화면 단추 「' + key + '」가 대장에 없습니다 — screen_action{find:"낱말"}로 다시 찾으세요.' };
  var label = b[2] || b[3];
  if (b[7] === 'o') return { error: '「' + label + '」 — 열쇠·비밀번호·로그인·배포 같은 보안 일이라 넥스가 하지 않음. 세무사님께 화면에서 직접 하시도록 말씀드린다.' };
  var p = (input.payload && typeof input.payload === 'object') ? input.payload : {};
  var sum = String(input.why || input.summary || '').trim().slice(0, 500);
  return { card: { type: 'confirm_action', label: '화면 단추 누르기 — 「' + label + '」', summary: (sum ? sum + '\n' : '') + (b[1] ? '「' + b[1] + '」 화면을 열고 ' : '') + '「' + label + '」 단추를 누릅니다(세무사님이 누르시는 것과 같음).',
    gasAction: 'client:press', payload: { k: b[0], v: b[1], l: b[2], t: b[3], id: b[4], a: b[5], d: b[6], caseId: p.caseId || caseId || '', fill: p.fill || null }, kind: 'screen_press' } };
}
// [2026.12.30] 사건 고치기에 상태 「취소」가 들어오면 — 바로 저장하지 않고 update_work_case_status와 같은 [실행] 카드로.
//  카드에는 취소와 사유만 싣는다(카드 글에 없는 칸이 함께 바뀌지 않게). 이미 취소인 사건이면 나머지 칸만 지금처럼 고친다. 세무사님 화면 저장은 이 길을 지나지 않는다.
//  돌려줌: null(카드가 아님) | { card, note } | { result } | { error } | { payload(취소를 뺀 나머지) }
function nexScreenCaseCancel_(payload) {
  if (String(payload.상태 == null ? '' : payload.상태).trim() !== '취소') return null;
  var id = String(payload.id || payload.caseId || '').trim();
  if (!id) return { error: '어느 사건인지 알 수 없습니다 — payload에 id(사건 번호)를 주세요.' };
  var cc = aiCaseCancelCard_({ caseId: id, cancelReason: payload.취소사유 }, []);
  if (cc.error) return { error: cc.error };
  var rest = Object.assign({}, payload); delete rest.상태; delete rest.취소사유;
  var more = Object.keys(rest).filter(function (k) { return !/^(id|caseId|action|기대수정일|_.*)$/.test(k); });
  if (cc.already) return more.length ? { payload: rest } : { result: { success: true, note: '이미 취소 상태인 사건이다.' } };
  return {
    card: { type: 'confirm_action', label: '사건 취소', summary: cc.summary, gasAction: 'work_update_case', payload: cc.payload, kind: 'case_cancel' },
    note: '아직 실행하지 않았다 — 화면에 [실행] 확인 카드를 띄웠다. 세무사님이 내용을 보고 눌러야 취소된다. 이미 했다고 말하지 마라.'
      + (more.length ? ' 함께 보낸 다른 칸(' + more.join(', ') + ')은 카드에 싣지 않았고 저장하지도 않았다 — 필요하면 상태를 빼고 따로 고쳐라.' : '')
  };
}
// 넥스 도구 — 돌려줌: { result } | { card, note? } | { error }
function nexScreenRun_(input, caseId) {
  input = input || {};
  var action = String(input.action || '').trim();
  if (!action || action === '?' || input.find) return { result: nexScreenFind_(input.find || input.q || '') };
  if (/^btn:/.test(action)) return nexScreenPress_(action.slice(4), input, caseId);
  var spec = nexScreenSpec_(action);
  if (!spec) return { error: '화면 입구 「' + action + '」가 없습니다 — screen_action{find:"낱말"}로 찾으세요.' };
  var k = spec[0], what = spec[1];
  var payload = (input.payload && typeof input.payload === 'object') ? Object.assign({}, input.payload) : {};
  if (caseId && !payload.caseId && (nexScreenGen_()[action] || { k: [] }).k.indexOf('caseId') >= 0) payload.caseId = caseId;
  if (k === 'o') return { error: what + ' — 넥스가 하지 않는 일(보안). 세무사님께 화면에서 직접 하시도록 말씀드린다.' };
  if (k === 'i') return { error: what + ' — 사람이 하는 업무가 아니라 화면이 저절로 하는 연결이라 넥스가 부를 일이 아니다.' };
  // 이음챗 관리 — 읽기 op(방 목록·방 글·사건 방·서명 목록·미리 채우기·도장)는 바로, 나머지(보내기·방 열기·서명 요청 등)는 카드
  if (action === 'eum_admin' && /^(rooms|room|forCase|signList|signPrefill|seal|stats|findClient|caseCheck|deskReceipts|deskSlots)$/.test(String(payload.op || ''))) k = 'r';
  if (action === 'eum_admin' && String(payload.op || '') === 'deskDepKey') return { error: '입금 알림 열쇠 — 넥스가 하지 않는 일(보안). 설정 화면에서 세무사님이 직접 하시도록 말씀드린다.' }; // [2026-12-23 차례 3]
  if (k === 'c') {
    var sum = String(input.why || input.summary || '').trim().slice(0, 500);
    return { card: { type: 'confirm_action', label: what, summary: (sum ? sum + '\n' : '') + '화면의 같은 단추와 같은 일(' + action + ')을 합니다.', gasAction: action, payload: payload, kind: 'screen_action' } };
  }
  if (action === 'work_update_case') {
    var cx = nexScreenCaseCancel_(payload);
    if (cx && !cx.payload) return cx;
    if (cx) payload = cx.payload;
  }
  var r;
  try { r = nexScreenDispatch_(action, action === 'work_update_case' ? Object.assign({ _by: '넥스' }, payload) : (action === 'bkcal_set' || action === 'tax_gap_save' || (action === 'case_proc' && /^ledgerFam/.test(String(payload.step || '')))) ? Object.assign({}, payload, { by: '넥스' }) : payload); } catch (e) { return { error: '서버 처리 중 오류: ' + e.message }; }
  if (k === 'w' && payload.caseId && action !== 'work_append_log') { try { workAppendLog_({ caseId: payload.caseId, text: '넥스(화면 일 대행): ' + what }); } catch (e) {} }
  var txt = ''; try { txt = JSON.stringify(r); } catch (e) { txt = String(r); }
  return { result: txt.length > 12000 ? txt.slice(0, 12000) + '…(잘림 — 더 좁혀 부르세요)' : r };
}
