// =========================================================
// [2026.10.19 시제품 — ai-lead 가지 전용, 운영 반영 안 함] "이 사건 처리하자"를 최상위 AI가 GAS 도구를 부려 처리하는 구조
//  설계: netax-inventory/maps/설계_AI지휘_사건처리.md
//  세무사님: "최상위는 ai이다. ai는 나의 대리인이자 비서이자 분신의 자격이 되는 것이다"
//           "그래서 최상위ai가 필요한 도구가 부족하면 추가로 확보해야 하는 것이고, 도구가 호출하는 ai가 정형화되면 역시 도구를 보완해 나가는 것이다"
//           "그래서 끊임없이 적응하고 발전하는 시스템이 되어야 한다는 것이다"
//  이 파일은 지금 caseProc_ 단계를 고치지 않고 감싸기만 한다:
//   · CASEPROC_AI_TOOLS_ — 최상위 AI에게 줄 사건처리 도구 정의(이름은 영문만 가능 — 설명은 한국어)
//   · caseProcAiExec_(caseId, name, input) — 도구 실행. 결과는 AI가 읽기 좋게 짧게 줄이고(caseProcAiSum_*) 개인정보를 가린다(caseProcAiMask_)
//   · caseProcAiCheckBasis_ — 장부 값 넣기(case_ledger set — CaseLedger.js)의 근거 대조: 근거 서류 원문·조회 결과에 그 값이 없으면 거절(지어내기 막기)
//  [2026.10.31 정리] 지금은 넥스 사건 대화가 이 도구들을 쓴다(AiLeadLive.js caseProcAiLiveTools_·caseProcAiLiveExec_ → Code.js 넥스 채팅).
//  [2026.11.11 전면 재검토 ③] 걷어 낸 도구 정의(docs_read·doc_text·doc_view·value_set·tax_calc·ask_user·save_draft·report_tool_gap)는 코드에서 지웠다 — 서류 읽기 file_read·doc_facts, 값 넣기·질문·계산 case_ledger, 도구 부족 report_capability_gap 한 길(11-04 결정).
// =========================================================
var CASEPROC_AI_SUM_MAX_ = 1500; // 도구 결과 요약 한 번의 목표 글자 수(넘으면 줄을 줄인다)

var CASEPROC_AI_TOOLS_ = [
  { name: 'case_view', description: '사건 보기 — 사건 기본(세목·업무유형·납세자·기준일·법정기한·폴더), 사건파악 가설(출처별), 지난 결정 수, 질문. 처리를 시작할 때 맨 먼저 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'calc_fill', description: '세액계산기 칸 채우기 — 서류 규칙·사실·교차검증으로 계산기 칸을 채우고(공시가격·실거래가 조회 포함), 채운 칸(값·출처)·남은 칸(왜 필요)·미결 쟁점·되돌아갈 힌트·질문을 돌려준다. 새 사실이 생기면 다시 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'doc_facts', description: '서류 정리 결과 — 서류마다 GAS 규칙이 뽑은 값(등기 소유권 이력·가족관계 목록·계약 당사자·대금·통장 거래·공시가격 등)을 표로. 종류(type)·파일·낱말로 좁혀서 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, type: { type: 'string', description: 'registry·family·contract·bank·officialprice·realprice·appraisal·lease 등(비우면 종류별 개수만)' }, file: { type: 'string' }, find: { type: 'string' }, max: { type: 'number' } }, required: ['caseId'] } },
  { name: 'forms_check', description: '서식 대조 — 세액인쇄 서식 PDF 유무, 참고자료(기신고서)와 차이(참고만).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  // [2026.10.19 B-5 조견표 세션] 서식을 막는 빈 칸 — calc_fill 다음(질문 고르기·urgent 표시에)
  { name: 'form_needs', description: '필요 서식·빈 칸 — 이 사건 세목의 법정서식(본표·부표)마다 칸 수와 값 있음/빈 칸/화면 입력(확인 불가)/계산기에 없음, 서식을 막는 빈 칸 목록(계산기칸·질문id = calc_fill 질문 target과 같은 꼴, 20개까지). 토큰 0.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  // ---- [2026.10.19 빠진 도구 — 도구대조 문서 2절] 재료는 1번 cpFacts_(facts-fix)·2번 CrossCheck*.js(crosscheck) — 속 함수는 고치지 않고 감싸기만 ----
  { name: 'facts_find', description: '사실 찾기 — 사건 서류에서 뽑은 사실(1번 사실 목록)을 조건으로 좁혀 표로: 종류(kind 낱말)·자산·사람·날짜 범위·금액 범위. 출처 파일·위치·판독 확신도·사본 표시 포함.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, kind: { type: 'string' }, asset: { type: 'string' }, person: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, min: { type: 'number' }, max: { type: 'number' }, limit: { type: 'number' } }, required: ['caseId'] } },
  { name: 'owner_assets', description: '명의 자산 — 그 사람(기본 납세자)이 등기 권리자인 줄(자산·원인·접수일) + 증여·상속 원인이면 바로 앞 권리자. 1세대1주택·상속주택·이월과세 판단 재료(판정은 안 함).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, person: { type: 'string' } }, required: ['caseId'] } },
  { name: 'contract_list', description: '계약 목록 — 서류 속 매매계약서마다 자산·계약일·잔금일·매매대금·당사자(역할 판독 의심 표시). 이 사건 양도분인지 다른 집 취득인지(일시적 2주택·대체취득)는 판단 몫.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'money_links', description: '돈 맞대기 — 계약 대금 회차·영수증 ↔ 통장 줄을 금액·날짜로 짝짓기(같은 돈 한 판정), 짝 없는 돈·금액 불일치. 짝 없는 돈이 무슨 돈인지는 판단 몫.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'time_order', description: '시간 순서 — 같은 계약의 계약일≤중도금일≤잔금일, 등기 순위·접수일 순서 모순, 보유기간 경계(1·2·3·10년)를 넘나드는 날짜 후보.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'people_roster', description: '사람 명단 — 서류 속 사람(이름·관계·생년·사망·주소·출처)과 같은 사람 판정·어긋남, 상속이면 상속인·재산 명단 맞대기.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'law_checks', description: '법령 갈림길 재료 — 서류 사실로 본 특례·요건 확인 줄(판정 아님, 근거만).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'public_lookup', description: '공적 조회 — 조건을 정해 다시 조회: kind=official(공시가격, priceKind land/house/apartment, year) · real(매매사례, base 평가기준일, before/after 개월, area ㎡) · building(건축물대장) · adjusted(조정대상지역 — loc + dates[{label,date,purpose}]로 날짜별 판정·근거 공고, 토큰 0). 결과 전부와 근거키(확보자료 PDF와 같은 근거).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, kind: { type: 'string', enum: ['official', 'real', 'building', 'adjusted'] }, loc: { type: 'string' }, dates: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, date: { type: 'string' }, purpose: { type: 'string', enum: ['일반', '거주요건'] } } } }, priceKind: { type: 'string' }, year: { type: 'number' }, base: { type: 'string' }, before: { type: 'number' }, after: { type: 'number' }, area: { type: 'number' } }, required: ['caseId', 'kind', 'loc'] } },
  // [2026.11.12 2차 전면 재검토 ①] 서류 정리 — 세무사님 화면(aichat 📂 서류 정리)에만 있던 일(10-18 원문 "문서 나누기, 여러파일을 하나의 문서로 합치기, 적절한 파일명 부여하기 등등 끝도없이 많다")을 넥스도 같은 서버 함수로.
  //  나누기·묶음 PDF 만들기는 화면(pdf-lib)이 PDF를 다시 써야 해서 서버만으로는 못 한다 — 그 둘은 계획(보기)만 돌려주고 "화면 📂에서 저장"을 안내한다.
  { name: 'doc_organize', description: '서류 정리(토큰 0) — do=rename_plan: 뜻 없는 이름(스캔001·IMG_… 등) 파일마다 읽은 종류·사람·날짜로 새 이름 제안(고객 폴더 안 바뀜) / do=rename_apply{items:[{id,newName}]}: 제안대로(또는 세무사님이 고친 이름대로) 이름 바꾸기 — 되돌리기 기록 남음. 세무사님이 "이름 정리해라"고 하셨거나 제안을 보여 드려 좋다고 하신 뒤에만 / do=scan_cands: 여러 장 사진으로 나뉜 서류·원근 보정이 필요한 사진 후보(합치기·보정은 화면 📂 서류 정리에서) / do=submit_plan{ids,groups?}: 고른 PDF를 홈택스 첨부 기준(한 파일 MB·개수)에 맞춰 종류별 묶음·번호 계획(합쳐 저장은 화면 📂에서) / do=tidy_status: GAS 저절로 정리(사진→서류별 PDF·뜻 없는 이름 바꾸기·「제출자료」 묶음 나누기)가 이 사건에 한 일과 「합칠지 모름」·「나눌지 모름」 / do=tidy_undo{kind:rename|photo|split, id}: 세무사님이 되돌리라고 하신 것 되돌리기(id = 이름은 파일ID, 사진은 pdfId, 나누기는 원본 orig) / do=tidy_merge{pdfIds}: 저절로 따로 만든 사진 PDF 둘 이상을 한 PDF로 / do=tidy_keep{id}: 그대로 두기 / do=tidy_split{orig}: 「나눌지 모름」 묶음을 짐작한 자리대로 나누기. 저절로 정리의 되돌리기·합치기·나누기는 세무사님이 말씀하셨을 때만. 이름 바꾸기 외에는 고객 폴더를 바꾸지 않는다. / 묶음 PDF 분리선: do=split_list: 이 사건에서 나눈 묶음과 확인 안 받은 것 / do=split_view{orig}: 그 묶음이 지금 어디서 잘렸나(쪽·서류 이름·자신 없는 자리) / do=split_lines{orig, sections:[{pages:[1,2], name}], skip, why}: 원본 쪽 글을 읽고 바르게 정한 선 — 모든 쪽이 sections나 skip에 한 번씩 들어가야 한다. 세무사님 넥스 창이 원본에서 다시 나누고 마지막 확인은 세무사님(세무사님이 확인하신 묶음은 못 바꾼다). / GAS 서류 규칙표: do=rules_list / do=rules_preview{kind,word,to,scope}: 넣으면 이 사건에서 몇 줄이 바뀌나 / do=rules_save{kind,word,to,scope,why} / do=rules_off{id}. kind = title(이 낱말이 쪽 맨 위에 있으면 새 서류)·notTitle(제목이 아님)·doctype(이 낱말이면 to 종류), scope = case(이 사건만)·all(모든 사건). GAS가 서류를 같은 까닭으로 거듭 틀리면 미리 보고 규칙을 고친다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['rename_plan', 'rename_apply', 'scan_cands', 'submit_plan', 'tidy_status', 'tidy_undo', 'tidy_merge', 'tidy_keep', 'tidy_split', 'split_list', 'split_view', 'split_lines', 'rules_list', 'rules_preview', 'rules_save', 'rules_off'] }, orig: { type: 'string' }, id: { type: 'string' }, kind: { type: 'string' }, pdfIds: { type: 'array', items: { type: 'string' } }, sections: { type: 'array', items: { type: 'object', properties: { pages: { type: 'array', items: { type: 'integer' } }, name: { type: 'string' } } } }, skip: { type: 'array', items: { type: 'integer' } }, word: { type: 'string' }, to: { type: 'string' }, scope: { type: 'string', enum: ['case', 'all'] }, why: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, newName: { type: 'string' } } } }, ids: { type: 'array', items: { type: 'string' } }, groups: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, ids: { type: 'array', items: { type: 'string' } } } } } }, required: ['caseId', 'do'] } },
  // [2026.11.20] 금융거래 원시파일 한 파일로 합치기(1단계) — 세무사님 화면 💰 금융거래 합치기와 같은 서버(gs-fin)·같은 함수(FinProxy.js). 계획서 docs/_기록/금융거래_10년검토_계획서_20261120.html
  { name: 'bank_merge', description: '금융거래 합친 결과 읽기(토큰 0) — 사건 폴더의 은행 거래내역 원시파일(엑셀·PDF·사진·압축)은 GAS가 밤마다 한 번(0시~, 상속 사건과 금융분석을 의뢰한 사건) 저절로 사건 폴더의 구글 시트 하나(「금융거래_통합_…」 — 탭: 계좌 목록·거래·겹쳐서 한 번만 센 줄·확인할 것·칸 대응표·계좌별 원본)로 합쳐 둔다. 낮에 급하면 now=true — 그 자리에서 다시 합치고 셈한 뒤 결과를 준다(0원, 30초 안팎·파일이 많으면 뒤에서 이어 돌림). 이 도구는 그 결과를 읽는다: 시트 주소·합친 때·계좌마다 기간·줄·입출금 합계·끝 잔액, 확인할 것(잔액 검산 ⚠·암호·못 읽은 파일·처음 보는 서식), 합친 파일·안 넣은 파일과 까닭. 최신=false면 새 자료가 아직 안 들어간 것 — now=true로 다시 부른다. 세무사님이 시트 ✎ 칸을 방금 고치셨을 때도 now=true. 거래를 하나하나 볼 때는 시트를 file_read로 읽는다. 2단계(11-24): GAS가 같은 시트에 검토를 저절로 더한다(상속 사건은 사전증여·추정상속까지. 그 밖의 사건은 검토.상속아님=true — 증감·상대별·큰돈 같은 기초 자료만 나오니 의뢰 목적에 맞춘 분석은 ledger로 거래를 뽑아 한다) — 거래 탭 전체 잔액·안에서 옮김·상대(관련인)·성격 후보·짚임 칸, 탭 「짚을 곳」(A 자료 빈틈·B 추정상속 §15·C 사전증여 §13·D 큰돈 출처·행방)·「추정상속(§15)」·「사전증여(§13)」·「묶음」·「받을 자료」·「사건 기준」, [2026.11.25] 분석 차례대로 「증감분석」(전체 예금이 언제 얼마나 줄었나·크게 줄어든 구간 D3)·「분석대상자」(① 상속인·특수관계자 ② 주요 거래대상자 — 세입자·매수인 등, 사건 폴더 계약서에서 찾은 이름 포함 ③ 살펴볼 사람 ④ 일상 거래처)·「대상자별 거래」·「배운 것」(다른 사건에서 세무사님 판단으로 배운 짐작). 보고서: 사건 폴더 「보고서/개별검토서_금융거래.md」의 GAS 표시 사이 칸은 GAS가 저절로 채우고, 그 아래 「세무사님·넥스 의견」에 판단·소명 방향을 쓴다(GAS 칸은 고치지 않는다). 결과의 검토 칸이 그 요약. 노란 ✎ 칸(상대·성격·묶음·소명액·관련인 갈래·묶음 판단)은 세무사님 판단 — 그 값만 사실로 쓰고, GAS 후보(맞춘 까닭·짐작)는 후보로만 인용한다. 개별검토서_금융거래 검토서는 이 숫자를 인용해 쓴다. [2026.11.26] 조사·경정·불복 사건: GAS가 사건 폴더의 이미 낸 상속세 신고서(부표 1·2·3)·조사청 소명 안내·이미 낸 소명자료·조사관 지정 거래 엑셀을 읽어 탭 「신고와 맞대기」(신고 금융재산↔개시일 잔액·신고 사전증여·채무·장례비·추정상속·상속인)·「조사청 제출용」(조사관 엑셀과 같은 칸 차례 — 사용처는 거래 탭 「소명 ✎」, 근거서류는 「메모 ✎」)을 만들고, 짚을 곳 F(조사청이 묻는 곳)·E(신고와 다른 곳)를 맨 위에 둔다 — 검토.신고맞대기·검토.조사청·짚을곳.E·F. 조사청 지정 거래의 사용처를 넥스가 적을 때는 bank_note answers에 그 줄 열쇠(row:줄열쇠:소명·row:줄열쇠:메모)나 여쭐것목록의 ask:F… 열쇠로. 거래장 읽기는 ledger:{view 요약|상대별|일가|줄|흐름, who, why, text, big(이 금액 이상), from, to, limit, skip} — 줄마다 고칠 때 쓰는 열쇠가 온다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, now: { type: 'boolean', description: 'true면 밤을 기다리지 않고 지금 다시 합치고 셈한 뒤 결과를 준다' }, ledger: { type: 'object', properties: { view: { type: 'string', enum: ['요약', '상대별', '일가', '줄', '흐름'] }, who: { type: 'string' }, why: { type: 'string' }, text: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, big: { type: 'number' }, limit: { type: 'number' }, skip: { type: 'number' }, inside: { type: 'boolean' } } } }, required: ['caseId'] } },
  // [2026-11-27] 세무조사 위임장·위임해지 — 세무사님 「그래야 넥스가 위임,해임을 처리할 수 있다」(계획서 총괄관리자/_기록/세무조사_위임장_넥스구현_계획서_20261127.html)
  { name: 'poa_form', description: '세무조사 위임장·위임해지(토큰 0, 보고서 탭 「위임장 만들기」와 같은 GAS) — 조사사무처리규정 별지 제13호 위임장·제13-1호 위임해지를 칸만 채운 md로 사건 「보고서」 폴더에 저장한다(위임장.md·위임해지.md, 덮어쓰지 않음 — 이미 있으면 detail에 세목을 줘 따로). 세무대리인=설정 › 기본 › 세무대리인 정보, 위임자=고객관리(개인은 주민번호 앞 6자리와 뒤 첫 자리까지), 조사관서·기간·세목·제출처=사건 폴더 「세무조사 사전통지」 글자에서 GAS가 읽고, 못 채운 칸은 ⚠로 남겨 돌려준다(확인할칸 — 세무사님께 여쭐 것). 장부 「세무대리 위임」 줄(poa.*)에 위임일·해지일을 적어 지금 위임 중인지 안다. do: status(지금 위임 상태·할 일) | make(위임장) | revoke(위임해지 — 장부의 같은 조사·대리인을 이어 씀) | submitted(세무사님이 서명·날인해 냈다고 말씀하셨을 때만, revoke:true면 위임해지 제출). 세무조사 사건을 맡으면 status를 보고 위임장이 없으면 make, 수임이 끝나거나 대리인이 바뀌면 revoke. 세무서에 보내지 않는다 — 서명·날인·제출은 세무사님.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['status', 'make', 'revoke', 'submitted'] }, detail: { type: 'string', description: '같은 사건에 조사가 둘 이상일 때 세부명칭(예: 양도소득세) — 위임장_양도소득세.md' }, revoke: { type: 'boolean', description: 'submitted에서 위임해지 제출이면 true' }, date: { type: 'string', description: 'submitted 제출일(YYYY-MM-DD, 비우면 오늘)' } }, required: ['caseId', 'do'] } },
  // [2026-12-16] 관청·의뢰인 서식 142장(NexForm.js) — 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」와 같은 양식·같은 미리 채우기·같은 저장 자리
  { name: 'office_form', description: '관청·의뢰인 서식 채우기(토큰 0, 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」와 같은 GAS) — 연부연납허가신청서·납부기한등연장신청서·결정경정청구서·이의신청서·심사청구서·조세심판청구서·사전증여재산확인신청서·상속인금융거래조회위임장·사업자등록신청서·해명자료·상담확인서·증여계약서·표준근로계약서·4대보험 신고서 등 서식 142장을 원본 칸 그대로 채운다. '
    + '세무사님이 「○○신청서·○○청구서·○○신고서·위임장 작성(만들어)」라고 하시면 보고서 글로 짓지 말고 이것(국세 과세표준신고서 본체 — 증여세과세표준신고서(별지 제10호)·상속세과세표준신고서(제9호)·양도소득세과세표준신고서(제84호) — 도 md 서식: do=make{form, calcId}면 GAS가 저장된 계산으로 금액을 채워 바로 저장, 금액은 넥스가 짓지 않음). 목록에 없는 서식(예: 종합소득세·부가세·법인세 신고서 본체)은 「md 서식이 없습니다」라고 말씀드리고 멈춘다 — 보고서 글·PDF·비슷한 서식으로 대신하지 않는다(세무사님 12-17 「md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」). '
    + 'do: list{q}(서식 이름 찾기) | get{form}(원본 양식 — 고객 성명·주소·등록번호(앞 6자리·뒤 첫 자리)·세무대리인 칸은 GAS가 미리 채움, 남은칸 목록) | save{form, content, detail, overwrite} | make{form, calcId, which·who(신고인이 여럿), installment·split(연부연납·분납 금액), filing(신고구분)}(국세 신고서만 — GAS가 채워 저장, 계산 저장본이 여럿이면 목록이 돌아오니 calcId로 고름). '
    + 'get으로 받은 양식 글을 그대로 두고 값만 채운다 — 굵은 칸 이름·제목·인쇄 문장·표 「^」「<」·{서명}·숨은 작성 안내는 바꾸지 않는다(바뀌면 GAS가 저장을 거절). 값은 사건 장부·저장된 계산(case_ledger do=calc·calc_scenario)에서, 근거 없는 칸은 ⚠ 그대로 두고 세무사님께 여쭌다. 신청인이 여럿이면 사람마다 한 장(detail=신청인 이름). '
    + '저장은 사건 「보고서」에 서식 이름 정식 이름으로(같은 이름이 있으면 덮어쓰지 않음 — 세무사님이 고치라고 하셨을 때만 overwrite:true, 직전 판은 _이전판). 보고서 탭에서 원본 서식 모양으로 보이고 인쇄·PDF·이음챗 서명 받기가 된다. 세무서 제출·서명·날인은 세무사님.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['list', 'get', 'save', 'make'] }, calcId: { type: 'string', description: '국세 신고서 — 채울 계산 저장본 id(tc_…)' }, which: { type: 'number' }, who: { type: 'string' }, installment: { type: 'number', description: '국세 신고서 — 연부연납 신청 금액' }, split: { type: 'number', description: '국세 신고서 — 분납 금액' }, filing: { type: 'string', description: '국세 신고서 — 예정신고·확정신고·기한 내 신고·수정신고·기한 후 신고' }, q: { type: 'string', description: 'list — 서식 이름 낱말' }, form: { type: 'string', description: '서식 이름(list 결과 그대로, 예: 연부연납허가신청서)' }, content: { type: 'string', description: 'save — get 양식에 값을 채운 글 전체' }, detail: { type: 'string', description: '같은 서식이 둘 이상일 때 세부명칭(예: 신청인 이름)' }, overwrite: { type: 'boolean', description: '세무사님이 그 서식을 고치라고 하셨을 때만 true' } }, required: ['do'] } },
  // [2026.11.25] 넥스가 금융 시트에 쓰는 길 —세무사님이 넥스를 부르셨을 때만(밤·자동 넥스는 못 씀). 계획서 총괄관리자_기록금융거래_답안먼저_계획서_20261125.html D절
  { name: 'bank_note', description: '금융거래 시트에 넥스 답 적기(토큰 0, 세무사님이 넥스를 부르셨을 때만 — 「금융거래 여쭐 것 채워라」·/금융답·「💰 금융거래」 창 「🤖 넥스로 채우기」, 그리고 같은 뜻의 평소 말: 「금융거래_통합 파일(시트)에서 확인·결정할 사항을 네가 보완하라」·「노란 칸 채워라」·「정하실 것 답해 둬라」·「금융 분석 마저 해라」 같은 말씀도 이 일이다(11-27 세무사님 「넥스에게 말로 시키는 것을 보완하라」), 금융분석을 업무지시로 맡은 팀도 쓴다. 사건 담당자는 스스로 채우지 않고 그 팀에 맡긴다) — 먼저 bank_merge로 검토 요약을 읽고(검토.여쭐것목록: 열쇠·무엇·지금답·누가·근거·곳), 사건 폴더의 지난 보고서(보고서 폴더 전부)·서류(가족관계증명서·사망진단서·계약서·차용증 등)를 읽은 뒤, 여쭐것목록을 차례대로 따라가 항목마다 answers:[{key(여쭐것목록의 열쇠 그대로), value(답 — 상속개시일은 2026-04-06 꼴, 상속인 확정(ask:heirs)은 상속인 이름들을 「 · 」로, 갈래는 상속인·상속인 아닌 가족·친척·특수관계 법인·세입자·임대인·매수인·매도인·공사·용역 업체·그 밖 거래처 중 하나, 짚을 곳 상태는 확인 전·소명 됨·소명 안 됨·해당 없음, 묶음 판단은 대여(채권 남음)·사전증여·생계비·가족비·경조비·자기 돈 왕복·정상 거래·미소명, 통장 글자 성격은 세금·병원비·생활비·장례비·경조비·가족비 등 — 피상속인 본인의 다른 계좌(지명·지점 이름으로 찍힌 종합금융 등)와 오간 돈이면 「안에서 옮김」으로 적는다: 그 줄은 §15 1년·2년 순인출 셈에서 빠진다(12-23)), basis(근거 서류·글 — 짧게)}]. 모르는 것은 적지 말고 묶어서 세무사님께 여쭌다. 열쇠를 직접 써도 됨(row:줄열쇠:성격|소명|메모 · rel:이름:갈래|관계 · want:받을자료 열쇠). 적은 답은 시트 그 칸에 보라 「넥스 · 」로 보이고 잠정으로 셈한다 — 세무사님 값(검정)이 있으면 보이지도 셈하지도 않고, 세무사님이 「여쭐 것」 탭 「확정」으로 확정하신다. ★확정(12-29): 세무사님이 「그 답 맞다, 확정해라」·「여쭐 것 다 확정」처럼 말씀하시면 confirm:[{key(여쭐것목록 열쇠), value(고쳐 말씀하신 답 — 그대로면 생략)}]과 said:true로 보낸다(시트의 확정 네모와 같음). 말씀 없이 넥스 판단으로 확정하지 않는다. value를 비워 보내면 그 넥스 답을 거둔다. 옛 칸: natures[{text, nature}]·people[{name, lane, relation, basis}]·notes[{key, note}](거래 줄 메모 칸에 보라). 쓴 뒤 그 사건 분석을 바로 다시 셈한다. ★거래장 고치기(12-25) — 세무사님이 「○○은 지점 이름이다」·「그 돈은 병원비다」·「△△는 큰아들 아내다」처럼 바로잡으시면 answers가 아니라 fixes로 적는다: fixes:[{kind:branch(은행 지점 이름 — text)|self(피상속인 본인 — name)|person(사람 — name, lane, relation)|family(누구 일가 — name, of, of 비우면 뺌)|who_all(그 글자 거래 모두 누구 — text, who)|why_all(그 사람 거래 모두 왜 — name, why)|rows(몇 줄만 — keys, who, why)|base(field: deceased·death_date·big, value)|word(낱말표 — text, nature(비우면 기관 이름), dir, all:true면 모든 사건)|flow(돈 흐름 추정 — keys, who, why, because, meaning, check: 세무사님께 확인할 것 한 줄)}], said:true(세무사님이 말씀하신 것)/생략(넥스 판단 — 세무사님 고침이 이김). 되돌리기는 undo:[id]. 답에 바뀐 줄 수와 금액이 온다 — 그대로 전한다. 이미 고치신 목록은 bank_merge의 거래장고침.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, answers: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' }, basis: { type: 'string' } } } }, confirm: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' } } } }, natures: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, nature: { type: 'string' } } } }, people: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, lane: { type: 'string' }, relation: { type: 'string' }, basis: { type: 'string' } } } }, notes: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, note: { type: 'string' } } } }, fixes: { type: 'array', items: { type: 'object', properties: { kind: { type: 'string', enum: ['branch', 'self', 'person', 'family', 'who_all', 'why_all', 'rows', 'base', 'word', 'flow'] }, text: { type: 'string' }, name: { type: 'string' }, lane: { type: 'string' }, relation: { type: 'string' }, of: { type: 'string' }, who: { type: 'string' }, why: { type: 'string' }, field: { type: 'string' }, value: { type: 'string' }, keys: { type: 'array', items: { type: 'string' } }, nature: { type: 'string' }, dir: { type: 'string', enum: ['in', 'out'] }, all: { type: 'boolean' }, because: { type: 'string' }, meaning: { type: 'string' }, check: { type: 'string' } } } }, undo: { type: 'array', items: { type: 'string' } }, said: { type: 'boolean' } }, required: ['caseId'] } },
];
// [2026.10.19] 지침 초안(maps/작업지시AI_지침초안.md A절)을 그대로 — 블라인드 모의 3건으로 고친 판, 약 3,800자

// ---------- 개인정보 가리기 ----------
function caseProcAiMask_(s) {
  return String(s == null ? '' : s)
    .replace(/(\d{6})\s*-\s*([1-8])\d{6}/g, '$1-$2******')
    .replace(/(01[016789])\s*-?\s*\d{3,4}\s*-?\s*(\d{4})/g, '$1-****-$2')
    // 계좌번호: 하이픈으로 끊긴 숫자 묶음 중 숫자가 10자리 이상인 것(날짜 8자리·금액(하이픈 없음)은 그대로) — 끝 4자리만 남김
    .replace(/\b\d{2,6}(?:-\d{2,8}){2,3}\b/g, function (m) { const d = m.replace(/\D/g, ''); if (d.length < 10) return m; let k = 0; const keep = d.length - 4; return m.replace(/\d/g, function (x) { return (k++ < keep) ? '*' : x; }); });
}
// 질문의 후보·선택지 목록 — 배열이 아닌 모양(묶음 객체 등)으로 오는 질문이 있어 늘 배열로
function caseProcAiOpts_(a) { a = a || {}; return Array.isArray(a.cands) && a.cands.length ? a.cands : (Array.isArray(a.options) ? a.options : (Array.isArray(a.cands) ? a.cands : [])); }
function caseProcAiCut_(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

// ---------- 요약 ----------
function caseProcAiSumItems_(items, max) {
  return (items || []).slice(0, max || 20).map(function (it) {
    const a = it.ask || {};
    const o = { id: it.id, 종류: it.kind, 글: caseProcAiCut_(it.text, 110) };
    if (it.card) o.카드 = it.card; // 2번 cxAskOrder_ — 세액계산기 카드 순서
    if (a.mode) o.묻는방식 = a.mode;
    const cands = caseProcAiOpts_(a);
    if (cands.length) o.후보 = cands.slice(0, 3).map(function (x) { return caseProcAiCut_((x.v != null ? x.v : x.label) + (x.src ? ' ← ' + x.src : ''), 80); });
    if (cands.length > 3) o.후보수 = cands.length;
    return o;
  });
}
// [2026-12-17] 단추 줄({text, btn}) — 넥스에게 [object Object]로 가던 것 글로
function caseProcAiSumLines_(lines, max) { return (lines || []).slice(0, max || 10).map(function (l) { return caseProcAiCut_(l && typeof l === 'object' ? String(l.text || '') + (l.btn ? ' [' + l.btn + ']' : '') : l, 150); }).concat((lines || []).length > (max || 10) ? ['… 외 ' + ((lines || []).length - (max || 10)) + '줄'] : []); }
function caseProcAiSumCase_(c) {
  if (!c) return null;
  const ov = c.사건개요 || {};
  return { 사건: c.사건명, 세목: c.세목, 업무유형: c.업무유형, 납세자: c.납세자, 기준일: c.기준일 || '', [typeof work_deadlineLabel_ === 'function' ? work_deadlineLabel_(c.업무유형) : '법정일']: c.법정일 || '', 기한안내: c.법정일안내 || undefined, 처리개요칸수: Object.keys(ov).filter(function (k) { return ov[k] !== '' && ov[k] != null; }).length };
}
// 단계 결과 → AI가 받을 짧은 글(1,500자 안팎). 줄·질문 수를 줄여 가며 맞춘다.
// [지침 모의로 고침] 채운 칸의 값 — 판단(고가주택 여부 등)에 쓰는 값이 요약에 안 보였다. 처리개요 값 + 양도면 계산기 자산별 양도·취득 값
function caseProcAiFilled_(r) {
  const out = [];
  if (!r || !r.case) return out;
  const ov = r.case.사건개요 || {};
  Object.keys(ov).forEach(function (k) { const v = ov[k]; if (v === '' || v == null || typeof v === 'object') return; out.push(k + '=' + caseProcAiCut_(v, 40)); });
  try {
    const tc = (caseProcLoad_(r.case.id) || {}).trCalc;
    if (tc && tc.state && (tc.state.transferAssets || []).length) trcEngineInputs_(tc.state, r.case.기준일).forEach(function (t, i) {
      out.push('자산' + (i + 1) + ': 양도 ' + (t.transferDate || '?') + ' ' + Number(t.transferPrice || 0).toLocaleString('ko-KR') + '원 · 취득 ' + (t.acquisitionDate || '?') + ' ' + Number(t.acquisitionPrice || 0).toLocaleString('ko-KR') + '원 · 경비 ' + Number(t.necessaryExpenses || 0).toLocaleString('ko-KR') + '원 · ' + (t.assetType || ''));
    });
  } catch (e) {}
  return out;
}
function caseProcAiSummarize_(name, r) {
  const build = function (nl, ni) {
    const o = {};
    if (!r || r.error) return { 오류: r ? r.error : '응답 없음', 다시해도됨: true };
    if (r.case) o.사건 = caseProcAiSumCase_(r.case);
    if (r.more) { o.더있음 = true; if (r.progress) o.진행 = caseProcAiCut_(r.progress, 80); }
    if (r.needs) o.필요칸 = { 전체: r.needs.total, 채움: r.needs.filled, 남은칸: (r.needs.missing || []).slice(0, 15), 나중: r.needs.later || undefined };
    if (r.loop) o.되돌아갈힌트 = { 다시읽기: r.loop.again || undefined, 보정할사진: (r.loop.scan || []).length || undefined, 이유: r.loop.why || undefined };
    if (r.files) { const st = {}; r.files.forEach(function (f) { const k = f.status || f.st || (f.read === false ? '못읽음' : '읽음'); st[k] = (st[k] || 0) + 1; }); o.파일 = { 수: r.files.length, 상태별: st }; }
    if (r.docTypes) { const t = {}; r.docTypes.forEach(function (d) { const k = d.l || d.label || d.t || d.type || '미정'; t[k] = (t[k] || 0) + 1; }); o.서류종류 = t; }
    if (r.lines) o.줄 = caseProcAiSumLines_(r.lines, nl);
    if (name === 'calc_fill') { const fl = caseProcAiFilled_(r); if (fl.length) o.채운칸 = fl.slice(0, 16); }
    // [지침 모의로 고침] 질문은 줄여도 목록은 전부(id·종류·짧은 글·후보 수) — 판단 대상 질문이 잘려 안 보이던 문제
    if (r.items) { o.질문수 = r.items.length; o.질문목록 = r.items.map(function (it) { const n = caseProcAiOpts_(it.ask).length; return it.id + ' | ' + it.kind + ' | ' + caseProcAiCut_(it.text, 46) + (n ? ' | 후보 ' + n : ''); }); o.질문 = caseProcAiSumItems_(r.items, ni); }
    ['needCalc', 'needPdf', 'blocked', 'readOnly', 'ok'].forEach(function (k) { if (r[k] !== undefined) o[k] = r[k]; });
    return o;
  };
  // [2026-12-01] 사건처리 모양(case·needs·files·docTypes·lines·items·loop)이 아닌 결과는 그 칸을 그대로 줄여 넘긴다.
  //  세무사님 12-01 「넥스에게 위임장을 작성하라고 시켰는데, 왜 그리 오래 걸리고 토큰을 많이 사용하는가? 간단한 것 아닌가?」 → 「가는 고치고」
  //  — 위 build는 아는 칸만 남겨 poa_form(채운 칸·비운 칸·파일 이름)·bank_merge·bank_note 결과가 넥스에게 {"ok":true}로만 가서,
  //  넥스가 무엇이 됐는지 보러 파일 목록·파일 읽기로 두 번 더 오갔다(12-01 위임장 한 장 5번 왕복·약 1,390원).
  if (r && !r.error && typeof r === 'object' && !Array.isArray(r) && !['case', 'needs', 'files', 'docTypes', 'lines', 'items', 'loop', 'more'].some(function (k) { return r[k] !== undefined; })) {
    const capG = CASEPROC_AI_SUM_MAX_ * 2;
    const steps = [[8, 80, 3, 300], [5, 60, 3, 200], [3, 40, 2, 120], [2, 30, 2, 80]];
    let g = '';
    for (let i = 0; i < steps.length; i++) {
      g = caseProcAiMask_(JSON.stringify(caseProcAiTrimN_(r, 0, steps[i][0], steps[i][1], steps[i][2], steps[i][3])));
      if (g.length <= capG) break;
    }
    return g.length > capG ? g.slice(0, capG) + '…(잘림)' : g;
  }
  try { if (r && Array.isArray(r.items) && r.items.length && typeof cxAskOrder_ === 'function') r = Object.assign({}, r, { items: cxAskOrder_(r.items, (r.case && r.case.세목) || '') }); } catch (e) {}
  let nl = 10, ni = 20, s = '';
  const cap = name === 'calc_fill' ? CASEPROC_AI_SUM_MAX_ * 2 : CASEPROC_AI_SUM_MAX_; // 칸 채우기는 판단의 출발점이라 두 배까지
  for (let i = 0; i < 6; i++) {
    s = caseProcAiMask_(JSON.stringify(build(nl, ni)));
    if (s.length <= cap) break;
    nl = Math.max(2, Math.floor(nl * 0.6)); ni = Math.max(3, Math.floor(ni * 0.6));
  }
  return s;
}

// [2026-12-01] caseProcAiTrimObj_와 같은 줄이기를 크기 조절해 가며 — 맨 위 칸의 글(안내 등)은 topN자까지, 그 아래는 strN자
function caseProcAiTrimN_(v, d, arrN, strN, maxD, topN) {
  if (v == null || typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') return caseProcAiCut_(v, d <= 1 ? topN : strN);
  if (d >= maxD) return '…';
  if (Array.isArray(v)) { const a = v.slice(0, arrN).map(function (x) { return caseProcAiTrimN_(x, d + 1, arrN, strN, maxD, topN); }); if (v.length > arrN) a.push('… 외 ' + (v.length - arrN) + '줄'); return a; }
  const o = {}; Object.keys(v).slice(0, 30).forEach(function (k) { if (/^(raw|text|글자|원문|ocr|fileId|folderId)$/i.test(k)) return; if (v[k] === '' || v[k] === undefined) return; o[k] = caseProcAiTrimN_(v[k], d + 1, arrN, strN, maxD, topN); }); return o;
}

// 정리 결과 객체를 짧게 — 배열은 앞 8줄, 글은 80자, 깊이 3까지
function caseProcAiTrimObj_(v, d) {
  if (v == null || typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') return caseProcAiCut_(v, 80);
  if (d >= 3) return '…';
  if (Array.isArray(v)) { const a = v.slice(0, 8).map(function (x) { return caseProcAiTrimObj_(x, d + 1); }); if (v.length > 8) a.push('… 외 ' + (v.length - 8) + '줄'); return a; }
  const o = {}; Object.keys(v).slice(0, 25).forEach(function (k) { if (/^(raw|text|글자|원문|ocr)$/i.test(k)) return; o[k] = caseProcAiTrimObj_(v[k], d + 1); }); return o;
}

// ---------- 근거 대조(value_set) ----------
function caseProcAiNorm_(v) { return String(v == null ? '' : v).replace(/[\s,원]/g, '').replace(/[.\/]/g, '-'); }
function caseProcAiValueForms_(v) {
  const s = String(v == null ? '' : v).trim(), out = [s];
  const n = s.replace(/[,\s원]/g, '');
  if (/^\d{4,}$/.test(n)) { out.push(n, Number(n).toLocaleString('ko-KR')); }
  // [밤샘 5번-10] 날짜는 어떤 꼴로 와도(2015-3-2·2015.3.2·2015년 3월 2일) 연·월·일로 풀어, 서류에 흔한 꼴(0 붙임·안 붙임) 모두와 맞댄다
  const d = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*[.일]?$/.exec(s);
  if (d) {
    const y = d[1], m = Number(d[2]), dd = Number(d[3]), m2 = (m < 10 ? '0' : '') + m, d2 = (dd < 10 ? '0' : '') + dd;
    out.push(y + '-' + m2 + '-' + d2, y + '.' + m2 + '.' + d2, y + '.' + m + '.' + dd, y + '-' + m + '-' + dd, y + '년' + m + '월' + dd + '일', y + '년' + m2 + '월' + d2 + '일', y + m2 + d2, y + '/' + m2 + '/' + d2, y + '/' + m + '/' + dd);
  }
  return out.filter(String);
}
// [밤샘 5번-10] 원문에 그 값이 "있다"는 것은 앞뒤가 숫자가 아닌 온전한 값으로 있을 때 — 전엔 1,000,000이 11,000,000 안에서,
//  2015.3.2가 2015.3.21 안에서 맞았다(빈칸을 지운 글에서 찾으므로 앞뒤 한 글자로 판정)
function caseProcAiHasWhole_(flat, x) {
  const k = String(x).replace(/\s+/g, ''); if (!k) return false;
  for (let i = flat.indexOf(k); i !== -1; i = flat.indexOf(k, i + 1)) {
    const a = flat.charAt(i - 1), a2 = flat.charAt(i - 2), b = flat.charAt(i + k.length), b2 = flat.charAt(i + k.length + 1);
    // 앞이 숫자(또는 '숫자,'·'숫자.')면 더 큰 수의 일부, 뒤가 숫자(또는 ',숫자'·'.숫자')면 더 긴 수·날짜의 일부
    const prevBad = /\d/.test(k.charAt(0)) && (/\d/.test(a) || (/[,.]/.test(a) && /\d/.test(a2)));
    const nextBad = /\d/.test(k.charAt(k.length - 1)) && (/\d/.test(b) || (/[,.]/.test(b) && /\d/.test(b2)));
    if (!prevBad && !nextBad) return true;
  }
  return false;
}
function caseProcAiFindFile_(c, ref, filed) {
  // filed: 이미 낸 신고서(양도코리아 등) 폴더까지 — 해명·경정·불복 사건은 당초 신고서가 입력(지침 0)
  const files = caseProcFiles_(c, filed ? { includeFiled: true } : undefined).map(nfcFile_);
  // caseProcFiles_가 묶음 파일을 "… (묶음 2-8).pdf" 조각으로 이미 펼쳐 준다 — 이름 그대로 먼저 찾고,
  //  없으면(원래 이름으로 물었을 때 등) 조각 이름을 뗀 원래 이름으로 한 번 더 찾는다
  const find = function (r) { return files.filter(function (f) { return f.id === r || f.name === r || (f.dir ? f.dir + '/' + f.name : f.name) === r; })[0] || files.filter(function (f) { return r && f.name.indexOf(r) !== -1; })[0] || null; };
  const r0 = nfc_(ref).trim();
  const hit = find(r0) || find(r0.replace(/ \(묶음 \d+-\d+\)(\.[A-Za-z0-9]+)$/, '$1'));
  if (hit) return hit;
  // [2026.10.28 "gas속에 ai를 가두지 마라"] GAS 체크 목록·폴더 판정은 GAS 읽기에만 — 넥스(doc_view·근거 대조·저가 판단·doc_find)는 체크가 꺼진 파일·산출물·보관·이미 낸 신고서까지 사건 폴더 전체에서 찾는다
  if (typeof caseProcNexFindFile_ !== "function") return null;
  let w = null; try { w = caseProcNexFindFile_(c, r0); } catch (e) { w = null; }
  return w && !w.여러개 ? w : null;
}
// 마지막 칸 채우기(calc_fill)의 질문 — 근거 종류 'cand'(GAS가 낸 후보 중 하나인가) 대조에 쓴다
var CASEPROC_AI_LAST_ITEMS_ = {};
function caseProcAiCheckBasis_(c, value, basis, itemId, caseId) {
  basis = basis || {};
  // 합계·안분처럼 GAS가 계산해 낸 후보 값은 어느 서류에도 그대로 나오지 않는다 — 그 질문의 후보 중 하나일 때만 받는다(AI 몫은 '어느 후보인가'를 고르는 것)
  if (basis.kind === 'cand') {
    const it = (CASEPROC_AI_LAST_ITEMS_[caseId || (c && c.id)] || []).filter(function (x) { return x.id === itemId; })[0];
    if (!it) return { ok: false, why: '그 질문이 마지막 칸 채우기에 없음(' + itemId + ') — calc_fill을 먼저' };
    const cs = caseProcAiOpts_(it.ask).map(function (q) { return caseProcAiNorm_(q.v != null ? q.v : q.value != null ? q.value : q.amount); });
    return cs.indexOf(caseProcAiNorm_(value)) !== -1 ? { ok: true, why: 'GAS가 낸 후보 중 하나(계산값) — 고른 이유는 근거 줄로 남김' } : { ok: false, why: 'GAS가 낸 후보에 없는 값 — 지어낸 값일 수 있어 넣지 않음' };
  }
  if (basis.kind === 'user') return { ok: true, why: '세무사님 답' };
  // 추론 값(후보도 서류 글자도 없음 — 여러 사실로 추론): 근거 사실 목록이 있어야 받고, 잠정(질문 필수)으로 표시한다
  if (basis.kind === 'infer') return (Array.isArray(basis.facts) && basis.facts.length) ? { ok: true, why: '추론(잠정) — 근거 사실 ' + basis.facts.length + '개, 확인 질문 필요', provisional: true } : { ok: false, why: '추론 값은 근거 사실 목록(facts)이 필요' };
  if (basis.kind === 'lookup') {
    const hit = (CP_SECURED_LOG_ || []).filter(function (x) { return x.key === basis.id || x.name === basis.id; })[0];
    if (!hit) return { ok: false, why: '그 조회 결과가 이번 처리에 없음(' + basis.id + ')' };
    const forms = caseProcAiValueForms_(value).map(caseProcAiNorm_);
    const ok = hit.rows.some(function (row) { return row.some(function (cell) { return forms.indexOf(caseProcAiNorm_(cell)) !== -1; }); });
    return ok ? { ok: true, why: '조회 결과에 같은 값' } : { ok: false, why: '조회 결과에 그 값이 없음' };
  }
  if (basis.kind === 'doc') {
    const f = caseProcAiFindFile_(c, basis.file);
    if (!f) return { ok: false, why: '근거 서류를 사건 폴더에서 찾지 못함' };
    let t = String(tc_docText_(f) || '');
    try { if (typeof tcVisionText_ === 'function') t += ' ' + tcVisionText_(f); } catch (e) {}
    try { const pp = typeof tcPdfPageTexts_ === 'function' && /pdf/.test(String(f.mimeType || '')) ? tcPdfPageTexts_(f, 0) : null; if (pp && pp.pages) t += ' ' + Object.keys(pp.pages).map(function (k) { return pp.pages[k] || ''; }).join(' '); } catch (e) {}
    if (!t.trim()) return { ok: false, why: '근거 서류의 글자가 없음(아직 못 읽음)' };
    const flat = t.replace(/\s+/g, '');
    // 판단형(보기 고르기) 값은 서류에 그대로 안 나온다 — 근거 문구(quote)를 주면 그 문구가 원문에 있는지로 대조한다
    // [2026-11-16 주간 개선] 4자 미만 문구는 대조하지 않는다(짧은 낱말은 아무 글에서나 맞음) — 예전엔 「원문에 없음·지어낸 근거」로만 거절해 넥스가 같은 2자 문구(「임야」)로 12번 다시 냈다. 무엇을 고칠지 알려 준다
    if (basis.quote && String(basis.quote).replace(/\s+/g, '').length < 4) return { ok: false, file: f.name, why: '근거 문구 「' + String(basis.quote).trim().slice(0, 10) + '」가 4자 미만이라 대조하지 않음(짧은 낱말은 다른 글 속에서도 맞아 근거가 못 됨) — 원문에서 그 낱말이 든 앞뒤 문구를 4자 이상 그대로 quote로 붙여 다시' };
    if (basis.quote) { const q = String(basis.quote).replace(/\s+/g, ''); return q.length >= 4 && flat.indexOf(q) !== -1 ? { ok: true, why: '근거 서류 원문에 그 문구', file: f.name } : { ok: false, why: '근거 서류 원문에 그 문구가 없음 — 지어낸 근거일 수 있어 넣지 않음' }; }
    // [2026.10.22] 숫자 없는 짧은 값(Y·N·예·일반 — 4글자 미만)은 원문 글자 맞추기로 받지 않는다 — "Y"가 "PROPERTY" 안에서 맞아 근거 없이 통과하던 구멍(모의시험에서 발견).
    //  이런 판단 값은 위의 quote(원문 문구)로만 통과한다. 금액·날짜·이름·주소처럼 서류에 그대로 나오는 값은 그대로 원문 대조
    // [2026-12-23 GAS 전면 재검토] 배열·묶음 값(필요경비 여러 줄 등)은 「[object Object]」로 바뀌어 늘 「판단 값」으로 거절됐다(12-10·12-21 넥스 일감).
    //  안에 든 금액(1만원 이상)을 하나씩 원문과 맞대어 모두 있으면 받고, 없는 금액은 무엇인지 알려 준다
    if (value && typeof value === 'object') {
      const nums = [], walk = function (v) { if (v == null) return; if (typeof v === 'object') { Object.keys(v).forEach(function (k) { walk(v[k]); }); return; } const n = Number(String(v).replace(/[,\s원₩]/g, '')); if (isFinite(n) && Math.abs(n) >= 10000 && /^[\d,\s원₩.\-]+$/.test(String(v).trim())) nums.push(n); };
      walk(value);
      if (!nums.length) return { ok: false, retry: true, file: f.name, why: '여러 값 묶음에 원문과 맞댈 금액이 없음 — 칸마다 따로 넣거나 basis.quote(원문 문구 그대로)를 붙여라' };
      const miss = nums.filter(function (n) { return !caseProcAiValueForms_(n).some(function (x) { return x && caseProcAiHasWhole_(flat, x); }); });
      return miss.length ? { ok: false, file: f.name, why: '묶음 금액 ' + nums.length + '개 중 ' + miss.length + '개(' + miss.slice(0, 4).map(function (n) { return n.toLocaleString('ko-KR'); }).join('·') + ')가 이 서류 원문에 없음 — 그 금액의 서류를 따로 근거로' } : { ok: true, why: '근거 서류 원문에 묶음 금액 ' + nums.length + '개 모두', file: f.name };
    }
    const shortJudge = !/\d/.test(String(value)) && String(value).replace(/\s+/g, '').length < 4;
    const hit = !shortJudge && caseProcAiValueForms_(value).some(function (x) { return x && caseProcAiHasWhole_(flat, x); });
    if (hit) return { ok: true, why: '근거 서류 원문에 같은 값', file: f.name };
    // [2026.10.22] 판단 값(예/아니오·보기 — 숫자 없는 값)은 서류에 글자로 나오지 않는다 — 가상양도1에서 「국외자산 여부」=Y·「5년 이상 국내 거주」=Y가
    //  "원문에 그 값이 없음"으로만 거절되고 AI가 고칠 길을 몰라 넣은 값 0. 거절하되 무엇을 붙여 다시 낼지 알려 준다(값을 바꾼 재제출은 AiLeadLive가 막음)
    if (!/\d/.test(String(value))) return { ok: false, retry: true, file: f.name, why: '판단 값(' + (value && typeof value === 'object' ? JSON.stringify(value) : String(value)).slice(0, 40) + ')은 서류에 글자로 나오지 않음 — 값은 그대로 두고 basis.quote(그 판단을 받치는 원문 문구 그대로, 4자 이상)를 붙이거나, 여러 서류를 묶어 내린 판단이면 {kind:"infer", facts:[…]}로 한 번 더 내라' };
    return { ok: false, why: '근거 서류 원문에 그 값이 없음 — 지어낸 값일 수 있어 넣지 않음', file: f.name };
  }
  return { ok: false, why: '근거 종류가 없음(doc·lookup·user 중 하나)' };
}

// ---------- 상수(GAS)·변수(AI) 자리 — 넷째 원칙. 도구마다 안에서 GAS가 정하는 것과 AI(최상위 또는 도구 안 AI)가 정할 자리 ----------
var CASEPROC_AI_TOOL_ROLES_ = {
  case_view: { 상수: '사건 기본·법정기한·날짜 대조', 변수: '사건파악 가설이 서로 다를 때 어느 것이 맞나' },
  calc_fill: { 상수: '서류 규칙 값·검산·교차검증 일치·법령 정의·필요 칸 지도', 변수: '후보가 갈린 칸(어긋남)·판단 갈림길·빈 칸' },
  doc_facts: { 상수: '서류별 정리 결과', 변수: '—' },
  facts_find: { 상수: '사실 걸러 내기·사본 표시', 변수: '—(재료)' },
  owner_assets: { 상수: '납세자 명의 등기 줄·앞 권리자', 변수: '1세대1주택·상속주택·이월과세 해당(중간~고급)' },
  contract_list: { 상수: '계약서별 계약일·잔금일·대금·당사자', 변수: '이 사건 양도분인지 다른 집 취득인지, 역할 판독 의심(중간)' },
  money_links: { 상수: '금액·날짜 짝짓기, 같은 돈 한 판정', 변수: '짝 없는 돈이 무슨 돈인지(중간)' },
  time_order: { 상수: '날짜 순서 모순·보유기간 경계', 변수: '큰 날짜 모순이 판독인지 다른 거래인지(중간)' },
  people_roster: { 상수: '같은 사람 판정·명단 맞대기', 변수: '배우자 사망 여부·표기 다른 사람이 같은지(저가~중간)' },
  law_checks: { 상수: '특례 재료·보증금 합 검산', 변수: '특례 해당 판단(고급)' },
  public_lookup: { 상수: '공시가격·매매사례·건축물대장 조회', 변수: '유사사례 고르기·시가 판단(중간~고급)' },
  form_needs: { 상수: '서식 칸 해설 색인·칸 값 유무 대조', 변수: '—(재료)' },
  forms_check: { 상수: '서식 유무·기신고서 차이', 변수: '—' },
  doc_organize: { 상수: '이름 제안(읽은 종류·사람·날짜)·사진 묶음 후보·첨부 기준 묶음 계산', 변수: '제안 이름을 받을지·어느 서류를 낼지(최상위, 세무사님 확인)' }, // [2026.11.12 2차 ①]
  poa_form: { 상수: '칸 채우기(설정·고객관리·사전통지서 읽기)·보고서 폴더 저장(덮어쓰지 않음)·장부 「세무대리 위임」 기록', 변수: '언제 위임·해지할지·세무사님께 서명·제출 말씀드리기' }, // [2026-11-27]
  bank_note: { 상수: '넥스 답 저장(칸에 보라 「넥스 · 」)·그 사건 분석 다시 셈', 변수: '여쭐 것 차례대로 답·근거(넥스, 세무사님이 부르실 때만)' }, // [2026.11.25]
  bank_merge: { 상수: '저절로 합치기(서식 알아보기·칸 맞춤·같은 거래 한 번만·잔액 검산·시트 쓰기)·2단계 추려내기(전체 잔액·안에서 옮김·관련인 맞추기·짚을 곳 A~D·§15·§13 셈)·3단계(증감분석·분석대상자·계약서 대상자·자체 학습·보고서 GAS 칸)·결과 읽기', 변수: '짚을 곳을 읽어 검토서·질의서 쓰기·세무사님께 물을 것 묶기(판단은 세무사님 ✎ 칸)·처음 보는 서식은 세무사님 확인' },
};
// 도구 결과에서 "AI가 판단할 자리(변수)"를 센다 — 재현기가 그물 기록·AI 없이 끝날 수 있는지에 쓴다
// '못 읽은 서류'는 AI 자리가 아니다 — 사진 보정·OCR은 GAS(상수) 몫이라 AI 없이 끝날 수 있는지 셀 때 빼고 따로 센다
var CASEPROC_AI_GAS_SPOTS_ = { '못 읽은 서류': true, '재료 없음': true, '상수': true, 'GAS 표 필요': true, '이름으로 종류 앎': true, '참고자료': true };
// [2026.10.19 5번] 조정지역 이력표 스위치 — 처음엔 세무사님 확인 전이라 false(재현기 재기에서만 true)였다.
// [2026.10.20] 운영에서 켬 — 세무사님 "조정대상지역은 사용하려고 만든 것이니 ai가 사용하게 해야 한다". '확인 필요'는 판정하지 않고 빈 칸(질문)으로 남는다
var CASEPROC_AI_ADJ_TRIAL_ = true;
// 계산기 상태의 자산 소재지·취득일·양도일로 이력표를 찾는다 — { ok: 모두 가려졌나, text, noResidence: 거주요건이 없다고 볼 근거(없으면 '') }
function caseProcAiAdjSpot_(raw, caseId) {
  let s = null;
  try { s = ((caseProcLoad_(caseId) || {}).trCalc || {}).state; } catch (e) {}
  const assets = (s && s.transferAssets) || [], cts = (s && s.transferContracts) || [];
  if (!assets.length) return { ok: false, text: '계산기에 자산이 없어 못 찾음 — 소재지·날짜 확인', noResidence: '' };
  const base = String(((raw && raw.case) || {}).기준일 || '');
  const total = cts.reduce(function (t, x) { return t + (Number(x.totalPrice) || 0); }, 0);
  let ok = true, allNo = true;
  const parts = assets.map(function (a, i) {
    const loc = String(a.assetLocation || ''), acq = String(a.acquisitionDate || ''), tr = String((cts[i] || cts[0] || {}).transferDate || base || '');
    const r1 = caseProcAdjAreaAt_(loc, acq, '거주'), r2 = caseProcAdjAreaAt_(loc, tr);
    if (r1.판정 === '확인 필요' || r2.판정 === '확인 필요') ok = false;
    // 거주요건(소득세법 시행령 §154① 단서)은 2017-08-03 이후 취득하면서 취득 당시 조정대상지역이었던 주택에만 붙는다
    if (!(acq && acq < '2017-08-03') && r1.판정 !== '비조정') allNo = false;
    return '자산' + (i + 1) + '(' + (loc ? loc.split(/\s+/).slice(0, 3).join(' ') : '소재지 없음') + '): 취득 ' + (acq || '?') + ' ' + r1.판정 + ' · 양도 ' + (tr || '?') + ' ' + r2.판정 + (r2.판정 === '확인 필요' || r1.판정 === '확인 필요' ? ' [' + (r1.판정 === '확인 필요' ? r1.이유 : r2.이유) + ']' : '');
  });
  return { ok: ok, text: parts.join(' / '), noResidence: allNo && total > 0 && total <= 1200000000 ? '취득 당시 조정대상지역 아님(또는 2017-08-03 전 취득), 양도가액 12억 이하' : '' };
}
function caseProcAiVarSpots_(name, raw, caseId) {
  const out = [];
  if (!raw || raw.error) return out;
  (raw.items || []).forEach(function (it) {
    if (/^nex:/.test(String(it.id || ''))) return; // [2026.10.21] 넥스가 세무사님께 여쭌 질문 — 세무사님 답을 기다리는 것이라 AI 자리가 아님
    const a = it.ask || {}, n = caseProcAiOpts_(a).length;
    const why = /^cxt:|모순/.test(it.id + it.text) ? '판독 갈림' : it.kind === 'missing' ? '빈 칸' : (it.kind === 'judge' || a.mode === 'options') ? '판단 갈림길' : n >= 2 ? '어긋남' : it.kind === 'check' ? '어긋남' : '빈 칸';
    // [2026.10.19 시험33 조사] 납세의무자 칸(수증자·양도인)의 후보가 '사건 납세자' 하나뿐이고 서류에서 그 이름을 못 찾은 경우 — 대조할 서류가 없어
    //  AI가 판단할 재료도 없다. AI 자리가 아니라 서류 요청 질문(빈 칸)으로 센다(개발용 5건·시험 23건 되풀이). 이름 대조로 확실히 정하는 GAS 규칙은 아님
    // [2026.10.19 5번 사건분류 쪼개기] 양도 사건분류 질문은 통째로 AI 자리로 세지 않고, 남은 선택지가 기대는 작은 판단으로 나눠 센다:
    //  사용자 사실(세대 주택 수·관계 등 — 서류에 없어 질문) / 변수(오피스텔 실사용·재촌자경·정비사업 감면·상속주택 정황 — AI 해석) / 상수(GAS 몫 — 표·날짜)
    // 양도 사건에만(증여의 '부담부증여(양도 부분)' 같은 낱말에 걸려 증여 사건분류를 버리던 것 — 2026.10.19 재현기)
    const isTr = raw.case ? raw.case.세목 === 'transfer' : /1세대1주택|일시적|비사업용|중과/.test(JSON.stringify(caseProcAiOpts_(a)));
    if (it.id === 'ov:사건분류' && isTr && /주택|토지|양도|수용|이월과세/.test(JSON.stringify(caseProcAiOpts_(a)))) {
      const opts = caseProcAiOpts_(a).map(function (o) { return String(o.label || o.v || o.value || ''); }).join(' | '), det = (String(it.detail || '') + ' ' + String(it.text || '')).split('서류로 해당 없어 뺀 선택지')[0]; // 뺀 선택지 목록(재건축·재개발 등 낱말)을 신호로 읽지 않게
      const subs = [];
      if (/1세대1주택|일시적2주택|2주택 중과|3주택/.test(opts)) {
        // [연결 지점 — 2026.10.19부터 조정지역 판정의 주인은 조견표 세션(reftables 1부-01). 그쪽 판정 함수가 생기면 caseProcAiAdjSpot_의 caseProcAdjAreaAt_ 부름만 바꾼다]
        // [2026.10.19 5번 조정지역 이력표] CASEPROC_AI_ADJ_TRIAL_가 켜졌을 때 AdjArea.js 이력표로 취득·양도 당시 조정대상지역을 가른다(2026.10.20부터 운영에서 켬)
        const adj = (typeof CASEPROC_AI_ADJ_TRIAL_ !== 'undefined' && CASEPROC_AI_ADJ_TRIAL_ && typeof caseProcAdjAreaAt_ === 'function') ? caseProcAiAdjSpot_(raw, caseId) : null;
        subs.push({ 자리: 'cls:세대주택수', 이유: '빈 칸', 설명: '[사건분류 쪼개기 — 사용자 사실] 양도일 현재 세대 보유 주택 수(납세자 명의는 등기부로, 세대원·다른 집은 세무사님 확인)' });
        if (adj && adj.noResidence) subs.push({ 자리: 'cls:거주기간', 이유: '상수', 설명: '[조정지역 이력표] 거주요건 없음 — ' + adj.noResidence });
        else subs.push({ 자리: 'cls:거주기간', 이유: /초본/.test(det) ? '상수' : '빈 칸', 설명: '[사건분류 쪼개기] 거주기간 — 초본이 있으면 GAS, 없으면 사용자 사실' });
        if (adj) subs.push({ 자리: 'cls:조정대상지역', 이유: adj.ok ? '상수' : '빈 칸', 설명: '[조정지역 이력표] ' + adj.text });
        else subs.push({ 자리: 'cls:조정대상지역', 이유: 'GAS 표 필요', 설명: '[사건분류 쪼개기 — 상수, 아직 표 없음] 취득·양도 당시 조정대상지역(국토교통부 고시 이력)' });
      }
      if (/오피스텔/.test(det)) subs.push({ 자리: 'cls:오피스텔', 이유: '판단 갈림길', 설명: '[사건분류 쪼개기 — 변수] 오피스텔 실제 사용(주거·업무) — 서류 정황 해석' });
      if (/비사업용|자경/.test(opts) && /농지|자경|재촌|답|전 /.test(det)) subs.push({ 자리: 'cls:재촌자경', 이유: '판단 갈림길', 설명: '[사건분류 쪼개기 — 변수] 재촌·자경 정황' });
      if (/현금청산|정비사업|재건축|재개발|입주권/.test(det)) subs.push({ 자리: 'cls:정비사업', 이유: '판단 갈림길', 설명: '[사건분류 쪼개기 — 변수] 정비사업 현금청산·감면(§77) 해당 여부' });
      if (/상속주택|상속받은|피상속인/.test(det)) subs.push({ 자리: 'cls:상속주택', 이유: '판단 갈림길', 설명: '[사건분류 쪼개기 — 변수] 상속주택 특례 요건 정황' });
      if (/특수관계자/.test(opts)) subs.push({ 자리: 'cls:양수인관계', 이유: '빈 칸', 설명: '[사건분류 쪼개기 — 사용자 사실] 양수인과 특수관계인지' });
      if (/이월과세/.test(opts)) subs.push({ 자리: 'cls:이월과세관계', 이유: '빈 칸', 설명: '[사건분류 쪼개기 — 사용자 사실] 증여자와의 관계(기간 안 증여)' });
      if (/당초 신고|수용\(보상금/.test(det) && /수용/.test(opts)) subs.push({ 자리: 'cls:수용', 이유: '상수', 설명: '[사건분류 쪼개기 — 상수] 양도 원인 수용·당초 신고 근거' });
      if (/읽지 못했습니다/.test(det)) subs.length = 0, subs.push({ 자리: 'cls:서류없음', 이유: '빈 칸', 설명: '[사건분류 쪼개기] 사건분류를 가를 서류가 없음 — 사용자 사실(상담 내용)' });
      if (subs.length) { subs.forEach(function (x) { out.push(x); }); return; }
      // 쪼갤 작은 판단이 하나도 안 나오면 버리지 않고 아래 일반 규칙으로 센다(판단 갈림길)
    }
    const c0 = caseProcAiOpts_(a)[0] || {};
    const noDoc = n === 1 && /사건 납세자/.test(String(c0.src || '')) && (it.kind === 'missing' || /서류로는 확인 못|확인 못 함/.test(String(c0.src || '')));
    out.push({ 자리: it.id, 이유: noDoc ? '빈 칸' : why, 설명: (noDoc ? '[서류 없음 → 서류 요청 질문] ' : '') + caseProcAiMask_(caseProcAiCut_(it.text, 110)), 후보수: n, noDoc: noDoc || undefined });
  });
  // 필요 칸(needs.missing)은 대개 같은 칸의 질문(items)으로 이미 나온다 — 칸 이름 앞부분이 어느 질문 글에 있으면 같은 자리로 보고 세지 않는다
  const itemText = (raw.items || []).map(function (it) { return String(it.text || '') + ' ' + JSON.stringify((it.ask || {}).label || ''); }).join(' ');
  if (raw.needs && raw.needs.missing) raw.needs.missing.forEach(function (m) {
    const core = String(m).split(/[(·]/)[0].trim();
    if (core && itemText.indexOf(core) !== -1) return;
    // "자산2 취득가액"처럼 앞에 자산 번호가 붙은 이름: 번호와 칸 이름이 둘 다 같은 질문에 있으면 같은 자리
    const am = /^(자산[0-9]+)[ ]+(.+)$/.exec(core);
    if (am && (raw.items || []).some(function (it) { const t = String(it.text || ''); return t.indexOf(am[1]) !== -1 && t.indexOf(am[2]) !== -1; })) return;
    if (!out.some(function (x) { return x.자리 === 'need:' + m; })) out.push({ 자리: 'need:' + m, 이유: '빈 칸', 설명: '필요 칸 ' + m });
  });
  let cc = null;
  if (raw.docTypes) raw.docTypes.forEach(function (d) {
    var ty = d.t != null ? d.t : d.type; if (ty && !/미정|unknown|other/.test(String(ty) + String(d.l || d.label || ''))) return;
    // 종류를 못 정한 서류: 글자가 없으면 아직 못 읽은 것(GAS 몫), 글자가 있는데 종류를 모르면 처음 보는 서류(AI 몫)
    var txt = '';
    try { if (caseId) { cc = cc || akReadCase_(caseId); var f = caseProcAiFindFile_(cc, d.name || d.file || ''); txt = f ? String(tc_docText_(f) || '') : ''; } else txt = 'x'; } catch (e) { txt = 'x'; }
    const flat = txt.replace(/\s+/g, '');
    // [2026.10.20 밤샘 1바퀴 — 원시서류 종류별] 이름·첫머리 글로 종류가 분명한 서류는 GAS가 정한다(AI 자리 아님) — 값을 뽑는 규칙이 없으면 '입수 구멍'으로 따로
    const kn = flat.length >= 20 ? caseProcAiDocKind_(d.name || d.file || '', txt) : null;
    out.push({ 자리: 'doc:' + (d.name || d.file || ''), 이유: kn ? (kn.ref ? '참고자료' : '이름으로 종류 앎') : (flat.length >= 20 ? '처음 보는 서류' : '못 읽은 서류'), 종류: kn ? kn.kind : undefined, 설명: caseProcAiMask_(caseProcAiCut_(txt, 90)) });
  });
  if (name === 'money_links' && raw.짝없는돈 && raw.짝없는돈.length && raw.통장줄 === 0) out.push({ 자리: 'money:no-bank', 이유: '재료 없음', 설명: '통장 서류가 없어 계약 대금 ' + raw.짝없는돈.length + '회차의 흐름을 확인 못 함 — 필요하면 통장 요청 질문 하나' });
  else if (name === 'money_links' && raw.짝없는돈) raw.짝없는돈.forEach(function (u, i) { out.push({ 자리: 'money:' + i, 이유: '무슨 돈인가', 설명: caseProcAiMask_(caseProcAiCut_(typeof u === 'string' ? u : JSON.stringify(u), 140)) }); });
  if (name === 'contract_list' && /역할 판독 의심/.test(String(raw.목록 || ''))) out.push({ 자리: 'contract:role', 이유: '판독 갈림' });
  return out;
}
// 서류 이름·첫머리 글 → 종류(GAS 규칙). [세무사님 원칙 — 목표는 앞으로 처리할 사건] 낱말은 법정·발급기관 서식의 공식 명칭만(가족관계등록법·주민등록법 증명서, 등기사항증명서·대장, 토지보상법 재결서·손실보상, 금융기관 증명서, 세법 서식) — 이 사무소 파일 이름 버릇은 쓰지 않는다.
//  이름이 다르게 붙은 서류(예: 사진 파일 번호)는 안 맞아 그대로 '처음 보는 서류'(저비용 AI·질문)로 간다 — 잘못 정하지 않고 묻는 쪽으로 넘어감. 위에서부터 처음 맞는 것. ref=참고자료·발생문서(입력 아님). 이름만 맞고 첫머리 글에 그 종류 낱말이 없으면 '이름'으로만 표시
var CASEPROC_AI_DOC_KINDS_ = [
  ['수용·보상', /재결서|보상금|손실보상|협의취득|지장물/], ['계약서', /계약서/], ['가족·주민 서류', /가족관계|기본증명|혼인관계|제적|주민등록|등본|초본/],
  ['등기·대장', /등기|건축물대장|토지대장|공시지가|공시가격/], ['금융 서류', /거래내역|통장|입출금|납입증명|잔액증명|부채증명/],
  ['세금 서류', /세금계산서|합계표|부가가치세|부가세|신고서|납부서|고지서/], ['영수증·비용', /영수증|견적서|청구서|계산서/],
  // 참고자료는 법령·해석 문서의 공식 명칭만(이름으로만 — 본문에 나오는 낱말로는 안 정함). 사무소 파일 이름 버릇(요구자료·메모·상담·세무사님께 등)은 쓰지 않는다 —
  //  고객이 보낸 편지·상담 메모는 사실이 든 서류라 참고로 빼면 안 되고, 사무소가 만든 결과물은 기존 발생문서 판정(caseProcIsOutputDocFor_)이 맡는다
  ['참고(법령·해석)', /시행령|시행규칙|법률|예규|판례|해석례|질의회신|심판례|결정례/, 1]
];
// [밤샘 5번-6 — 2번 보고: 심판례 PDF가 공시가격 서류로 분류됨] 공개 판례·심판례·해석례 서식에만 있는 머리말(판시사항·판결요지·결정요지·질의요지·참조조문)이
//  첫머리에 있으면 참고 자료(사건 사실 아님). 고객 자신의 판결문(주문·이유)·경매 서류(사건번호)는 이 머리말이 없어 사실 서류로 남는다
var CASEPROC_AI_REF_HEAD_RE_ = /판시사항|판결요지|결정요지|질의요지|회신요지|참조조문|참조판례/;
function caseProcAiIsRefHead_(txt) { return CASEPROC_AI_REF_HEAD_RE_.test(String(txt || '').replace(/\s+/g, '').slice(0, 600)); }
function caseProcAiDocKind_(name, txt) {
  if (caseProcAiIsRefHead_(txt)) return { kind: '참고(판례·심판례·해석례)', ref: true, by: '첫머리 글' };
  // 2번 사실 목록과 같은 판별(제목 자리 사건번호·국세법령정보시스템 출력물·법제처 원문) — 2번이 참고자료로 뺀 서류가 여기서 '처음 보는 서류'로 남지 않게
  try { if (typeof docIsReferenceText_ === 'function') { const rk = docIsReferenceText_(txt); if (rk) return { kind: '참고(' + rk + ')', ref: true, by: '첫머리 글' }; } } catch (e) {}
  // [밤샘 5번-7] 백슬래시가 빠져 있던 것 바로잡음 — 전엔 첫머리 글의 빈칸을 안 지우고(글자 s를 지움) 파일 이름 끝 아무 글자+영숫자를 잘랐다
  const n = String(name || '').replace(/\.[A-Za-z0-9]+$/, ''), head = String(txt || '').replace(/\s+/g, '').slice(0, 300);
  for (let i = 0; i < CASEPROC_AI_DOC_KINDS_.length; i++) { const k = CASEPROC_AI_DOC_KINDS_[i]; if (k[1].test(n) || (!k[2] && k[1].test(head))) return { kind: k[0], ref: !!k[2], by: k[1].test(head) ? '첫머리 글' : '이름' }; }
  return null;
}
// 1번 사실 목록·2번 교차검증 재료 도구 — 결과는 짧게(근거 파일·위치 포함), 판정은 하지 않는다
function caseProcAiFactTool_(caseId, name, input) {
  const c = akReadCase_(caseId);
  if (typeof cxFacts_ !== 'function') return { error: '교차검증 재료(CrossCheck*.js)가 이 판에 없음' };
  const facts = cxFacts_(c) || [];
  const srcOf = function (f) { const s = f.src || {}; return caseProcAiCut_((s.file || '') + (s.where ? ' ' + s.where : ''), 70); };
  if (name === 'facts_find') {
    const q = input || {}, n = Math.min(Number(q.limit) || 12, 25);
    const num = function (f) { const v = typeof f.value === 'number' ? f.value : Number(String(f.value || '').replace(/[,원\s]/g, '')); return isNaN(v) ? null : v; };
    const hit = facts.filter(function (f) {
      if (q.kind && String(f.kind || '').indexOf(q.kind) === -1) return false;
      if (q.asset && JSON.stringify(f.keys || {}).indexOf(q.asset) === -1 && String(f.raw || '').indexOf(q.asset) === -1) return false;
      if (q.person && JSON.stringify(f.keys || {}).indexOf(q.person) === -1 && String(f.raw || '').indexOf(q.person) === -1) return false;
      const d = (f.keys && f.keys.date) || ''; if (q.from && (!d || d < q.from)) return false; if (q.to && (!d || d > q.to)) return false;
      const v = num(f); if (q.min != null && (v == null || v < q.min)) return false; if (q.max != null && (v == null || v > q.max)) return false;
      return true;
    });
    const kinds = {}; facts.forEach(function (f) { kinds[f.kind] = (kinds[f.kind] || 0) + 1; });
    return { ok: true, 전체사실: facts.length, 찾음: hit.length, 사실: hit.slice(0, n).map(function (f) { return { 종류: f.kind, 값: caseProcAiTrimObj_(f.value, 1), 역할: f.role || undefined, 출처: srcOf(f), 확신: (f.read && (f.read.conf || f.read.check)) || undefined, 사본: f._copy ? '사본' : undefined }; }), 종류별: q.kind ? undefined : Object.keys(kinds).slice(0, 30).reduce(function (o, k) { o[k] = kinds[k]; return o; }, {}) };
  }
  if (name === 'owner_assets') return { ok: true, 목록: cxOwnerAssets_(facts, input.person || c.납세자 || c.고객명) || '(명의 등기 줄 없음)' };
  if (name === 'contract_list') return { ok: true, 목록: cxContractList_(facts) || '(매매계약서 없음)' };
  if (name === 'money_links') {
    const m = cxMoneyLinks_(facts, { c: c }) || {};
    const row = function (x) { return caseProcAiCut_(typeof x === 'string' ? x : JSON.stringify(x), 140); };
    // 통장 줄 수 — 0이면 짝 없는 돈은 판단할 재료가 없는 것(AI 자리 아님, "통장 없음" 알림)
    let bankN = 0; try { bankN = (typeof cxmtBankLines_ === 'function' ? cxmtBankLines_(facts) : []).length; } catch (e) { bankN = -1; }
    return { ok: true, 통장줄: bankN, 묶음수: m.groups, 짝맞음: (m.linked || []).length, 금액불일치: (m.mismatch || []).slice(0, 6).map(row), 짝없는돈: (m.unlinked || []).slice(0, 8).map(row), 참고: (m.info || []).slice(0, 4).map(row) };
  }
  if (name === 'time_order') { const t = cxTimeOrder_(facts, { c: c }) || {}; return { ok: true, 줄: caseProcAiSumLines_(t.lines || [], 10), 질문수: (t.items || []).length, 질문: caseProcAiSumItems_(t.items || [], 6) }; }
  if (name === 'people_roster') {
    const p = cxPersonChecks_(c, facts) || {}, e = c.세목 === 'inheritance' ? (cxEstateRoster_(c, facts) || {}) : {};
    return { ok: true, 사람대조: { 확인: p.checks, 맞음: p.ok, 어긋남: (p.issues || []).slice(0, 6).map(function (x) { return caseProcAiCut_(typeof x === 'string' ? x : (x.text || JSON.stringify(x)), 140); }) }, 재산명단: caseProcAiSumLines_(e.lines || [], 6) };
  }
  if (name === 'law_checks') {
    const l = cxLawChecks_(c, facts) || {};
    // [지침 모의로 고침] 등기부 을구(소유권 이외 권리) — 말소 안 된 근저당·전세권·임차권은 부담부증여(인수 채무·보증금)·양도 대금 정산의 신호.
    //  말소됐는지는 GAS가 정하는 상수라, AI가 원문을 다시 읽지 않게 한 줄로 준다(판정은 하지 않음 — 채무를 넘겨받는지는 계약·질문으로)
    const liens = [];
    try {
      (caseProcParseAll_(c) || []).forEach(function (x) {
        const p0 = x.p || x; if (!p0 || p0.type !== 'registry' || !p0.result || !p0.result.docs) return;
        p0.result.docs.forEach(function (d) {
          const own = (d.소유권외 || []).filter(function (y) { return /설정$|근저당|전세권|임차권|질권|저당/.test(String(y.목적 || '')) && !/변경|말소/.test(String(y.목적 || '')); });
          if (!own.length) return;
          const live = own.filter(function (y) { return !y.말소; });
          const where = caseProcAiCut_(d.소재지 || (x.f && x.f.name) || '', 40);
          liens.push(live.length ? '을구 말소 안 된 권리 ' + live.length + '건 — ' + live.map(function (y) { return y.목적 + ' ' + (y.변경후금액 || y.금액 ? Number(y.변경후금액 || y.금액).toLocaleString('ko-KR') + '원' : '') + (y.채무자 ? ' 채무자 ' + y.채무자 : ''); }).join(' / ') + ' (' + where + ') → 인수 채무·보증금 여부 확인 거리'
            : '을구 권리 ' + own.length + '건 모두 말소 (' + where + ') → 인수할 채무·보증금 없음');
        });
      });
    } catch (e) { liens.push('을구 확인 오류: ' + caseProcAiCut_(e && e.message || e, 60)); }
    return { ok: true, 줄: caseProcAiSumLines_(l.lines || [], 10), 을구: liens.slice(0, 4), 메모: caseProcAiSumLines_(l.notes || [], 4) };
  }
  return { error: '모르는 도구' };
}

// ---------- 도구 실행 ----------
//  돌려주는 것: { name, text(AI가 받을 글), raw(원래 결과 — 기록용), chars(원래 결과 글자 수), more }
function caseProcAiExec_(caseId, name, input) {
  input = input || {};
  const step = function (k, extra) { return caseProc_(Object.assign({ caseId: caseId, step: k }, extra || {})); };
  let r;
  try {
    if (name === 'case_view') r = step('basic');
    else if (name === 'case_read') r = step('read', { budgetMs: 100000, by: '넥스' }); // 채팅 한 요청(약 4분) 안에 다른 도구와 함께 돌도록 100초씩 — 다 못 읽으면 more/partial, 다시 부르면 이어 감 // [2026.10.31 묶음 해체] 📖 서류 읽기 — 화면 단추와 같은 입구
    else if (name === 'calc_fill') { r = step('fill', { budgetMs: 100000, by: '넥스' }); if (r && r.items) CASEPROC_AI_LAST_ITEMS_[caseId] = r.items; if (r && !r.error && !r.case) { try { WORK_DATA_MEMO_ = null; const cf = akReadCase_(caseId); if (cf) r = Object.assign({}, r, { case: cf }); } catch (e) {} } } // [2026.10.31] 낱개 칸 채우기 입구는 사건을 돌려주지 않아 넥스 요약의 "채운 칸"이 늘 비었다(넥스 "칸이 안 채워졌다") — 채운 뒤 사건을 새로 읽어 붙인다 // 칸 채우기 — 화면 단추와 같은 입구(장부 적기·질문 판정까지)
    else if (name === 'forms_check') r = step('output');
    else if (name === 'doc_organize') { // [2026.11.12 2차 ①] 화면 📂 서류 정리와 같은 서버 함수(caseProc_ 단계 renamePlan·renameApply·scanCands·submitPlan)
      const d = String(input.do || '');
      if (d === 'rename_plan') { r = step('renamePlan', { by: '넥스' }); if (r && r.items) r.items = r.items.slice(0, 60); if (r && r.ok) r.안내 = '이름을 바꾸려면 do=rename_apply items(id·newName)로 — 세무사님이 시키셨거나 제안을 보여 드린 뒤에만. 고친 이름은 되돌릴 수 있다(기록 남음).'; }
      else if (d === 'rename_apply') { if (!Array.isArray(input.items) || !input.items.length) r = { error: 'items([{id,newName}])가 비었다 — 먼저 do=rename_plan' }; else r = step('renameApply', { items: input.items.slice(0, 60), by: '넥스' }); }
      else if (d === 'scan_cands') { r = step('scanCands', { by: '넥스' }); if (r && r.ok) r.안내 = '사진 합치기·원근 보정은 화면 📂 서류 정리에서만 저장된다(서버는 PDF를 다시 쓰지 못함) — 세무사님께 후보를 말씀드린다.'; }
      else if (d === 'submit_plan') { if (!Array.isArray(input.ids) || !input.ids.length) r = { error: 'ids(넣을 PDF 파일 ID, 순서대로)가 비었다 — case_files로 목록을 보고 고른다' }; else { r = step('submitPlan', { ids: input.ids.slice(0, 80), groups: Array.isArray(input.groups) ? input.groups : undefined, by: '넥스' }); if (r && r.ok) r.안내 = '합쳐서 _신고제출 폴더에 저장하는 것은 화면 📂 서류 정리 → 신고 제출 묶음에서만 된다 — 계획을 세무사님께 보여 드린다.'; } }
      // [2026.11.29 저절로 정리 넷째 판] 세무사님 「그거 되돌려」·「합쳐」를 넥스도 — 화면 오른쪽 사건 자료 칸 「🧹 저절로 정리」와 같은 서버(AutoTidy.js)
      else if (d === 'tidy_status') { const t = step('autoTidyStatus'); r = (!t || t.error) ? t : { ok: true, 요약: t.sum, 켜짐: t.switches, 한일: (t.items || []).slice(0, 30).map(function (x) { const id = x.kind === 'photo' ? x.pdfId : (x.kind === 'split' || x.kind === 'split-unsure') ? x.orig : x.id; const w = x.kind === 'photo' ? '사진 ' + (x.src || []).length + '장 → ' + x.name + (x.unsure && !x.unsureDone ? ' (합칠지 모름)' : '') : x.kind === 'rename' ? x.old + ' → ' + x.name : x.kind === 'split' ? x.name + ' → 서류 ' + (x.parts || []).length + '개' : x.name + ' — 나눌지 모름(' + (x.why || []).join('·') + ')'; return { kind: x.kind, id: id, 한일: w, 되돌림: !!x.undone }; }) }; }
      else if (d === 'tidy_undo') r = (input.kind && input.id) ? step('autoTidyUndo', { kind: String(input.kind), id: String(input.id) }) : { error: 'kind(rename·photo·split)·id 필요 — 먼저 do=tidy_status' };
      else if (d === 'tidy_merge') r = (Array.isArray(input.pdfIds) && input.pdfIds.length >= 2) ? step('autoTidyMerge', { pdfIds: input.pdfIds.slice(0, 20) }) : { error: 'pdfIds 둘 이상 필요' };
      else if (d === 'tidy_keep') r = input.id ? step('autoTidyMerge', { keep: true, recPdfId: String(input.id) }) : { error: 'id 필요' };
      else if (d === 'tidy_split') r = input.orig ? step('autoTidyMerge', { split: true, orig: String(input.orig) }) : { error: 'orig 필요' };
      else if (d === 'split_list') r = step('splitList', { deep: true });
      else if (d === 'split_view') { r = input.orig ? step('splitView', { fileId: String(input.orig) }) : { error: 'orig(원본 묶음 파일 ID) 필요 — 먼저 do=split_list' }; if (r && r.ok && !r.n) r.안내 = '쪽 글은 파일 읽기 도구로 원본을 읽어 확인한다.'; }
      else if (d === 'split_lines') r = input.orig ? slWant_({ id: caseId }, input) : { error: 'orig 필요' };
      else if (d === 'rules_list' || d === 'rules_preview' || d === 'rules_save' || d === 'rules_off') r = step('docRules', { do: d.slice(6), kind: input.kind, word: input.word, to: input.to, scope: input.scope, id: input.id, by: '넥스' });
      else r = { error: 'do는 rename_plan·rename_apply·scan_cands·submit_plan·tidy_status·tidy_undo·tidy_merge·tidy_keep·tidy_split·split_list·split_view·split_lines·rules_list·rules_preview·rules_save·rules_off 중 하나' };
    }
    else if (name === 'bank_merge') r = typeof finProxyNex_ === 'function' ? finProxyNex_(caseId, input) : { error: '금융거래 합치기 길이 이 판에 없음' };
    else if (name === 'poa_form') r = typeof poaNexTool_ === 'function' ? poaNexTool_(caseId, input) : { error: '위임장 길이 이 판에 없음' }; // [2026-11-27] 세무조사 위임장·위임해지(Poa.js — 화면 보고서 탭 단추와 같은 서버)
    else if (name === 'office_form') r = typeof nxfNexTool_ === 'function' ? nxfNexTool_(caseId, input) : { error: '서식 길이 이 판에 없음' }; // [2026-12-16] 관청·의뢰인 서식(NexForm.js — 화면 「관청 서식 만들기」와 같은 양식·저장 자리)
    else if (name === 'bank_note') r =typeof finProxyNexNote_ === 'function' ? finProxyNexNote_(caseId, input) : { error: '금융거래 넥스 쓰기 길이 이 판에 없음' }; // [2026.11.25] 세무사님이 부르신 넥스만 // [2026.11.20] 화면 「💰 금융거래」 창과 같은 서버
    else if (name === 'form_needs') r = typeof formNeeds_ === 'function' ? formNeeds_(caseId, input) : { error: '서식 도구가 이 판에 없음' }; // [2026.10.19 B-5]
    else if (name === 'doc_facts') {
      const c = akReadCase_(caseId);
      const parsed = caseProcParseAll_(c);
      if (!input.type && !input.file && !input.find) {
        const cnt = {}; parsed.forEach(function (x) { const k = x.p.type + (x.p.label ? '(' + x.p.label + ')' : ''); cnt[k] = (cnt[k] || 0) + 1; });
        r = { ok: true, 서류수: parsed.length, 종류별: cnt };
      } else {
        const hit = parsed.filter(function (x) {
          return (!input.type || x.p.type === input.type) && (!input.file || nfc_(x.f.name).indexOf(nfc_(input.file)) !== -1) && (!input.find || nfc_(JSON.stringify(x.p.result || {})).indexOf(nfc_(input.find)) !== -1);
        }).slice(0, Math.min(Number(input.max) || 4, 8));
        r = { ok: true, 찾은서류: hit.length, 서류: hit.map(function (x) { return { 파일: x.f.name, 종류: x.p.label || x.p.type, 값: caseProcAiTrimObj_(x.p.result || {}, 0) }; }) };
      }
    } else if (/^(facts_find|owner_assets|contract_list|money_links|time_order|people_roster|law_checks)$/.test(name)) {
      r = caseProcAiFactTool_(caseId, name, input);
    } else if (name === 'public_lookup' && input.kind === 'adjusted') {
      // [2026.10.20] 조정대상지역 이력표(AdjArea.js adjAreaLookupTool_, 주소 좌표 조회 없이) — 세무사님 "조정대상지역은 사용하려고 만든 것이니 ai가 사용하게 해야 한다"
      r = adjAreaLookupTool_({ address: input.loc, dates: input.dates || [] });
    } else if (name === 'public_lookup') {
      const geo = cpGeo_(input.loc);
      if (!geo || geo.error) r = { error: (geo && geo.error) || '주소를 찾지 못함' };
      else if (input.kind === 'official') { const o = cpOfficialPrice_(geo, input.priceKind || 'land', Number(input.year) || new Date().getFullYear() - 1); r = o.v ? { ok: true, 값: o.v, 출처: o.src, 근거키: ['NX확보', o.src.split(' ')[0], geo.pnu, geo.dong || '', geo.ho || '', o.year].join('|') } : { error: o.error }; }
      else if (input.kind === 'real') {
        const before = CP_SECURED_LOG_.length;
        const o = cpRealCases_(input.loc, Number(input.area) || 0, input.base, Number(input.before) || 6, Number(input.after) || 3);
        const rec = CP_SECURED_LOG_.slice(before).filter(function (x) { return /^매매사례/.test(x.kind); })[0];
        r = o.error ? { error: o.error } : { ok: true, 출처: o.src, 조건: rec ? rec.cond : '', 거래: rec ? rec.rows.slice(0, 15) : o.cases, 거래수: rec ? rec.rows.length : o.cases.length, 근거키: rec ? rec.key : '' };
      } else { const o = cpBuilding_(input.loc); r = o.error ? { error: o.error } : { ok: true, 주용도: o.purpose, 구조: o.structure, 사용승인: o.approval, 전유면적: o.area, 출처: o.src }; }
    } else r = { error: '모르는 도구: ' + name };
  } catch (e) { r = { error: '도구 실행 오류: ' + (e && e.message || e) }; }
  const raw = JSON.parse(JSON.stringify(r || {}));
  const text = /^(doc_facts|facts_find|owner_assets|contract_list|money_links|time_order|people_roster|law_checks|public_lookup|form_needs|doc_organize)$/.test(name) ? caseProcAiMask_(JSON.stringify(raw)).slice(0, CASEPROC_AI_SUM_MAX_ * 2) // 판단 재료 표 — 요약 두 배까지
    : name === 'office_form' ? caseProcAiMask_(JSON.stringify(raw)).slice(0, 26000) // [2026-12-16] 서식 양식은 줄이면 칸이 잘려 채울 수 없다 — 통째로(가장 긴 양식 약 8,700자)
    : caseProcAiSummarize_(name, raw);
  return { name: name, text: text, raw: raw, chars: JSON.stringify(raw).length, more: !!(raw && raw.more), roles: CASEPROC_AI_TOOL_ROLES_[name] || null, varSpots: caseProcAiVarSpots_(name, raw, caseId) };
}

