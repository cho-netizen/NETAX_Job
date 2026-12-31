// Federation.js — AI 회의(2026-10-19 재편)·개발자↔사용자 소통·세액 2중 검증. 설명: docs/ai-federation.md
// =========================================================
// [2026.10.19] AI 연합체 → "AI 회의" 하나로 재편 — 세무사님 "이 방향으로 수정하자"(돌지 않는 것은 숨김이 아니라 삭제).
//  회의 틀 하나에 안건 두 종류: 법령 안건(판단 대기 — 회장 Claude=조정 세션), 시스템 안건(개선 후보 보고서·개정 감시 — 회장=주간 정비 루틴).
//  위원 = Gemini API(무료 등급 키, GEMINI_API_KEY). 키를 넣으면 위원이 늘어나는 자리 = OpenRouter 칸 하나.
//  지운 것: 무료 AI 3곳 다수결, AI 자문단 자동 수집·웹 AI 수동 붙여넣기(기록 파일 _AI자문.json은 남김), 웹 AI(B 등급) 명단, 키 없는 무료 칸·대기 항목.
//  고객 자료는 무료 등급(위원)으로 보내지 않는다 — aiFreeGate_로 기계적으로 막음.
// =========================================================
var AI_SPECIALTIES_ = ['세법판단', '전략', '문서작성', '요약', '분류추출', '번역', '일반지식', '코딩·기술', '웹검색', '긴문서', '이미지생성', '영상생성', '음성합성', '자막', '편집'];
// keyProp: 스크립트 속성 이름(세무사님이 설정 › 연결·열쇠 탭 「열쇠 관리」 카드로 직접 넣음 — Claude는 계정·키를 만들거나 넣지 않음)
// dailyFree: 무료 일일 요청 한도(보수적으로 잡음 — 실제 한도는 각 서비스 안내 확인), clientData: 고객 자료 허용
var AI_REGISTRY_ = [
  // ---- Claude API(유료 — 고객 자료 허용, 데이터 학습 미사용 약관). AI 탭·전략 검토·세액 2중 검증 등 기존 배차 ----
  { id: 'claude-sonnet', tier: 'C', name: 'Claude Sonnet(API)', provider: 'claude', modelVar: 'DEFAULT_MODEL', keyProp: 'ANTHROPIC_API_KEY', clientData: true, specialties: ['세법판단', '문서작성', '전략', '코딩·기술'], speed: '보통', cost: '중' },
  { id: 'claude-haiku', tier: 'C', name: 'Claude Haiku(API)', provider: 'claude', modelVar: 'LIGHT_MODEL', keyProp: 'ANTHROPIC_API_KEY', clientData: true, specialties: ['요약', '분류추출', '문서작성'], speed: '빠름', cost: '저' },
  { id: 'claude-opus', tier: 'C', name: 'Claude Opus(API)', provider: 'claude', modelVar: 'HIGH_MODEL', keyProp: 'ANTHROPIC_API_KEY', clientData: true, specialties: ['전략', '세법판단'], speed: '느림', cost: '고' },
  // ---- 위원(무료 등급 — 고객 자료 금지: 입력이 서비스 개선에 쓰일 수 있음) ----
  // id는 'gemini-paid' 그대로(회의 기록 _판단대기.json의 답 키·조정 세션 호출이 이 이름을 씀) — 표시만 바로잡음
  { id: 'gemini-paid', tier: 'A', name: 'Gemini API(무료 등급 — 고객 자료 금지)', provider: 'gemini', model: 'gemini-3.6-flash', keyProp: 'GEMINI_API_KEY', clientData: false, member: true, specialties: ['세법판단', '요약', '긴문서', '코딩·기술'], speed: '빠름', cost: '0', note: '세무사님이 Google AI Studio에서 무료로 받은 키 — 무료 등급은 구글이 입력을 서비스 개선에 쓰고 사람이 볼 수 있어 고객 자료는 보내지 않음' },
  { id: 'openrouter', tier: 'A', name: 'OpenRouter(키를 넣으면 위원 추가)', provider: 'openai', endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'deepseek/deepseek-chat-v3-0324:free', keyProp: 'OPENROUTER_API_KEY', clientData: false, member: true, dailyFree: 50, specialties: ['일반지식', '코딩·기술', '요약'], speed: '보통', cost: '0' }
];
// 배차표 — 작업 종류 → 쓰는 AI 순서(앞이 우선), 예산 상한(원, 한 번), 고객자료 여부. 설명·통제용(실제로 도는 줄만 — 2026-10-19 정리)
var AI_DISPATCH_TABLE_ = {
  meeting_law: { label: '⚖️ AI 회의 — 법령 안건(판단 대기)', order: ['gemini-paid', 'openrouter', '회장: Claude(조정 세션)'], maxKrw: 0, clientData: false },
  meeting_system: { label: '🛠 AI 회의 — 시스템 안건(개선 후보 보고서·개정 감시)', order: ['gemini-paid', 'openrouter', '회장: 주간 정비 루틴'], maxKrw: 0, clientData: false },
  tax_judgment: { label: '세무 쟁점 판단', order: ['rules', 'claude-sonnet'], maxKrw: 400, clientData: true },
  strategy: { label: '🧠 전략 검토(AI 작업반장)', order: ['claude-opus', 'claude-sonnet'], maxKrw: 4000, clientData: true, maxRounds: 12 },
  report_judgment: { label: '보고서 판단 문단', order: ['claude-sonnet'], maxKrw: 400, clientData: true },
  report_proofread: { label: '보고서 맞춤법·문장 검토', order: ['claude-haiku'], maxKrw: 60, clientData: true },
  cross_check: { label: '최종 세액 2중 검증', order: ['engine', 'claude-sonnet'], maxKrw: 80, clientData: true }
};
function aiModelOf_(e) { return e.modelVar === 'DEFAULT_MODEL' ? DEFAULT_MODEL : e.modelVar === 'LIGHT_MODEL' ? LIGHT_MODEL : e.modelVar === 'HIGH_MODEL' ? HIGH_MODEL : e.model; }
function aiHasKey_(e) { return !!(e.keyProp && PropertiesService.getScriptProperties().getProperty(e.keyProp)); }
function aiTodayKey_() { return 'AI_USE_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function aiUsage_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(aiTodayKey_()) || '{}'); } catch (e) { return {}; } }
function aiUsageAdd_(id, n) {
  var p = PropertiesService.getScriptProperties(), u = aiUsage_();
  u[id] = (u[id] || 0) + (n || 1);
  p.setProperty(aiTodayKey_(), JSON.stringify(u));
  // 지난 날짜 기록은 정리(속성 개수 한도 보호)
  var keys = p.getKeys().filter(function (k) { return /^AI_USE_\d{8}$/.test(k) && k !== aiTodayKey_(); });
  keys.sort().slice(0, Math.max(0, keys.length - 7)).forEach(function (k) { p.deleteProperty(k); });
}
function aiHealth_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('AI_HEALTH') || '{}'); } catch (e) { return {}; } }
// 명단 + 지금 상태(키·오늘 사용량·마지막 점검)
function aiRegistryList_() {
  var use = aiUsage_(), h = aiHealth_();
  return AI_REGISTRY_.map(function (e) {
    var st = aiHasKey_(e) ? (h[e.id] && h[e.id].ok === false ? '오류' : '사용 가능') : '키 없음';
    return { id: e.id, tier: e.tier, name: e.name, model: aiModelOf_(e) || '', specialties: e.specialties, clientData: e.clientData, dailyFree: e.dailyFree || null, usedToday: use[e.id] || 0, speed: e.speed || '', cost: e.cost || '', status: st, member: !!e.member, note: e.note || '', keyProp: e.keyProp || '', health: h[e.id] || null, price: (typeof MODEL_CONFIG !== 'undefined' && MODEL_CONFIG[aiModelOf_(e)]) ? { in: MODEL_CONFIG[aiModelOf_(e)].input, out: MODEL_CONFIG[aiModelOf_(e)].output } : null };
  });
}
// 오류 글에 주소째 실려 온 열쇠 값을 가린다
function aiNoKey_(s) { return String(s == null ? '' : s).replace(/([?&](?:key|serviceKey|apiKey|api_key|OC)=)[^&\s"']+/gi, '$1***').replace(/AIza[\w-]{20,}|AQ\.[\w-]{20,}|sk-ant-[\w-]{10,}/g, '***'); }
// 무료 API 요청 만들기(fetchAll용)
function aiBuildRequest_(e, prompt, maxTokens) {
  var key = PropertiesService.getScriptProperties().getProperty(e.keyProp);
  var model = aiModelOf_(e);
  if (e.provider === 'gemini') {
    return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, // [2026-12-31] 열쇠를 주소에 싣지 않는다 — 시간 초과 오류 글이 주소째 업무지시 장부·대화·봇에 적혔다
      payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens || 1200, temperature: 0.2 } }) };
  }
  if (e.provider === 'openai') {
    var h = { Authorization: 'Bearer ' + key };
    if (e.id === 'openrouter') { h['HTTP-Referer'] = 'https://job.netax.kr'; h['X-Title'] = 'NETAX job'; }
    return { url: e.endpoint, method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: h,
      payload: JSON.stringify({ model: model, messages: [{ role: 'user', content: prompt }], max_tokens: maxTokens || 1200, temperature: 0.2 }) };
  }
  if (e.provider === 'cloudflare') { // [2026-12-30] 무료 제미니가 다 막혔을 때의 예비 하나(FreeAi.js freeBackup_) — 위원 명단(AI_REGISTRY_)에는 넣지 않는다
    var acc = String(PropertiesService.getScriptProperties().getProperty(e.accountProp) || '').trim();
    if (!key || !/^[0-9a-f]{32}$/i.test(acc)) return null;
    return { url: 'https://api.cloudflare.com/client/v4/accounts/' + acc + '/ai/v1/chat/completions', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + key },
      payload: JSON.stringify({ model: model, messages: [{ role: 'user', content: prompt }], max_tokens: maxTokens || 1200, temperature: 0.2 }) };
  }
  if (e.provider === 'claude') {
    return { url: 'https://api.anthropic.com/v1/messages', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: model, max_tokens: maxTokens || 1200, messages: [{ role: 'user', content: prompt }] }) };
  }
  return null;
}
function aiParseResponse_(e, resp) {
  var code = resp.getResponseCode(), body = {};
  try { body = JSON.parse(resp.getContentText() || '{}'); } catch (x) { body = {}; }
  if (code !== 200 && e.provider === 'cloudflare') { var ce = [].concat(body.errors || body.error || [])[0] || {}; return { ok: false, code: code, error: 'HTTP ' + code + ' ' + String(ce.message || ce).slice(0, 160) }; }
  if (code !== 200) return { ok: false, code: code, error: (body.error && (body.error.message || body.error)) ? String(body.error.message || body.error).slice(0, 160) : 'HTTP ' + code };
  var text = '';
  if (e.provider === 'gemini') text = (((body.candidates || [])[0] || {}).content || {}).parts ? body.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('') : '';
  else if (e.provider === 'openai' || e.provider === 'cloudflare') text = (((body.choices || [])[0] || {}).message || {}).content || '';
  else if (e.provider === 'claude') { text = (body.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n'); try { ai_logDirect_(body, aiModelOf_(e), 'federation', '연합체 호출'); } catch (x) {} }
  // [2026.10.31] 제미니가 글 없이 끝나면 끝난 까닭(MAX_TOKENS 등)도 적는다 — "빈 응답"만으로는 원인을 몰랐다
  var why = e.provider === 'gemini' ? String((((body.candidates || [])[0] || {}).finishReason) || (body.promptFeedback && body.promptFeedback.blockReason) || '') : '';
  if (e.provider === 'cloudflare') why = String(((body.choices || [])[0] || {}).finish_reason || '');
  return text ? { ok: true, code: code, text: text, usage: body.usage || null, cut: why === 'length' || why === 'MAX_TOKENS' } : { ok: false, code: code, usage: body.usage || null, error: '빈 응답' + (why ? '(' + why + ')' : '') };
}
// 여러 AI에 동시에 묻기(fetchAll) — 실패·한도 초과는 그 AI만 빠진다
// [2026-12-24 가림 검사] 무료 위원(clientData === false)이 하나라도 있으면 글이 먼저 가림 검사(FreeGate.js)를 지나야 한다 — 걸리면 아무 데도 보내지 않는다.
//  opt: { mode: 'issue'(기본·가장 엄함) | 'guide'(지침 글), law: 글 끝에 그대로 붙인 공개 조문 }
function aiAskMany_(entries, prompt, maxTokens, opt) {
  var reqs = [], used = [];
  if (entries.some(function (e) { return e.clientData === false; })) {
    var g = aiFreeGate_(prompt, opt);
    if (!g.ok) return entries.map(function (e) { return { ai: e.id, name: e.name, ok: false, text: '', error: '가림 검사에서 막음 — ' + g.why, gate: true, ms: 0 }; });
  }
  entries.forEach(function (e) { var r = aiBuildRequest_(e, prompt, maxTokens); if (r) { reqs.push(r); used.push(e); } });
  if (!reqs.length) return [];
  var t0 = Date.now(), resps, h = aiHealth_();
  // [2026-12-31] 시간 초과는 예외로 와서 다시 묻기도 예비 AI도 못 타고 일이 멈췄다 — 「응답 없음」 답으로 바꿔 부른 쪽이 이어 하게
  try { resps = UrlFetchApp.fetchAll(reqs); } catch (e) { return used.map(function (x) { return { ai: x.id, name: x.name, ok: false, text: '', error: '응답 없음 — ' + aiNoKey_(e && e.message || e).replace(/https?:\/\/\S+/g, '').trim().slice(0, 120), ms: Date.now() - t0, code: 0, usage: null, cut: false }; }); }
  var out = used.map(function (e, i) {
    var r = aiParseResponse_(e, resps[i]);
    aiUsageAdd_(e.id, 1);
    if (!r.ok && e.clientData === false && typeof dg_noteFreeFail_ === 'function') dg_noteFreeFail_(); // [2026-12-31 진단 3차례]
    h[e.id] = { ok: r.ok, at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), error: r.ok ? '' : r.error };
    return { ai: e.id, name: e.name, ok: r.ok, text: r.text || '', error: r.error || '', ms: Date.now() - t0, code: r.code || 0, usage: r.usage || null, cut: !!r.cut };
  });
  PropertiesService.getScriptProperties().setProperty('AI_HEALTH', JSON.stringify(h));
  return out;
}
// 무료 위원에게 보낼 글의 가림 검사. 검사를 못 하면(묶음을 못 받음·고객 이름을 못 읽음·오류) 통과가 아니라 막음이다.
function aiFreeGate_(prompt, opt) {
  opt = opt || {};
  try {
    var body = String(prompt || ''), law = String(opt.law || ''), names = freeGateNames_();
    if (law && body.slice(-law.length) === law) {
      var l = freeGateCheck_(law, { mode: 'law', names: names });
      if (!l.ok) return { ok: false, why: l.why, words: l.words || [] };
      body = body.slice(0, body.length - law.length);
    }
    var r = freeGateCheck_(body, { mode: opt.mode || 'issue', names: names, fixed: opt.fixed });
    return { ok: r.ok === true, why: r.why || '', words: r.words || [] };
  } catch (e) { return { ok: false, why: '검사를 하지 못함(' + String(e && e.message || e).slice(0, 80) + ')', words: [] }; }
}
// 고객 자료로 보이는 글은 무료 등급으로 보내지 않는다(이름은 기계로 다 못 잡으므로 화면에서 "고객 정보 없음" 확인을 함께 받음)
// [2026.10.20] 정규식을 이름으로 뺐다(동작 같음) — 시스템 자기점검(SysAudit.js)이 지침 글을 무료 AI에 보내기 전 걸리는 부분만 [가림]으로 바꿀 때 같은 기준을 쓴다
var AI_CLIENT_DATA_RE_ = /\d{6}\s*-\s*[1-4]\d{6}|\d{6}\s*-\s*[1-4]\*{6}|01[016789]-?\d{3,4}-?\d{4}|\d{3,6}-\d{2,6}-\d{4,8}|[가-힣]+(동|로|길)\s*\d+(-\d+)?\s*(번지)?\s*\d*호?|사건번호|고객명|납세자명/;

// ---- [2026.10.19 멀티 AI 사이드바] 세무사님 "이 ai연합체를 시스템업그레이드와 법령검색 양쪽에 활용하자", "일단 api없이 해보고"
// 화면(질문지 만들기·복사·사이트 열기·답 붙여넣기·근거 실재 확인·비교표)은 앱 전용(app-only/multiai.html·judgewait.html). 서버는 판단 대기 파일 읽기·저장과 API 칸 묻기만.
var AI_JUDGE_FILE_ = '_판단대기.json'; // 드라이브 0 NETAX/업무관리자/법령/(시스템 전용 — 이름 앞 _). 만듦: netax-inventory/maps/법령도구/판단대기_만들기.js
function aiJudgeFile_() {
  var g = function (p, n) { var it = p && p.getFoldersByName(n); return it && it.hasNext() ? it.next() : null; };
  var d = g(g(getNetaxRootFolder_(), '업무관리자'), '법령'), it = d && d.getFilesByName(AI_JUDGE_FILE_);
  return it && it.hasNext() ? it.next() : null;
}
function aiJudgeGet_() {
  var f = aiJudgeFile_(); if (!f) return { error: '드라이브 업무관리자/법령/' + AI_JUDGE_FILE_ + '이 없습니다.' };
  try { return { success: true, doc: JSON.parse(f.getBlob().getDataAsString('UTF-8')) }; } catch (e) { return { error: '판단 대기 파일을 읽지 못했습니다: ' + e.message }; }
}
// [2026.10.21] 넥스가 읽는 AI 회의 법령 안건 — 세무사님 "ai회의 결론을 넥스가 보도록 하라". 결정된 것은 결론·메모·근거, 아직이면 "판단 대기"(넥스가 단정하지 않게).
//  q가 있으면 제목·설명·조문에 그 낱말이 든 쟁점만. 답(AI별 글)은 싣지 않는다(결정 전 AI 의견을 결론처럼 쓰지 않게).
function aiJudgeForNex_(q, 세목) {
  var r = aiJudgeGet_(); if (!r || !r.doc) return { 오류: (r && r.error) || '판단 대기 파일을 읽지 못함' };
  var words = String(q || '').split(/[\s,·]+/).filter(function (w) { return w.length >= 2; });
  var items = (r.doc.항목 || []).filter(function (x) {
    if (세목 && x.세목 && String(x.세목).indexOf(세목) < 0) return false;
    if (!words.length) return true;
    var hay = [x.제목, x.설명, JSON.stringify(x.조문 || '')].join(' ');
    return words.some(function (w) { return hay.indexOf(w) >= 0; });
  }).slice(0, 15).map(function (x) {
    var d = x.결정 || null, st = x.상태 || (d ? (d.선택 === '보류' ? '보류' : '결정') : '판단 대기');
    return { id: x.id, 세목: x.세목 || '', 제목: x.제목 || '', 상태: st, 결정: d && st === '결정' ? { 선택: d.선택, 내용: d.내용 || '', 메모: d.메모 || '', 근거: d.근거 || [], 때: d.때 || '' } : null };
  });
  return { 안내: '상태가 "결정"인 것만 세무사님 결론 — 그대로 따른다. "판단 대기"·"보류"는 결론이 아니다: 같은 쟁점을 답할 때 "세무사님 판단 대기 중인 쟁점"이라고 밝히고 단정하지 않는다.', 전체: (r.doc.항목 || []).length, 항목: items };
}
// 쟁점 하나에 답(AI별)·근거 확인·결정·첨부를 덧붙인다. 엔진은 고치지 않는다(결정 목록을 조정·서식 세션이 보고 고침).
function aiJudgeSave_(body) {
  var id = String(body && body.id || '');
  return withLock_(10000, function () {
    var f = aiJudgeFile_(); if (!f) return { error: '판단 대기 파일이 없습니다.' };
    var doc = JSON.parse(f.getBlob().getDataAsString('UTF-8')), x = (doc.항목 || []).filter(function (i) { return i.id === id; })[0];
    if (!x) return { error: '쟁점을 찾지 못했습니다: ' + id };
    var now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), log = function (s) { x.기록 = (x.기록 || []).concat([{ 때: now, 무엇: s }]).slice(-80); };
    var a = body.answer;
    if (a && a.ai) {
      x.답 = x.답 || {};
      if (a.text) { x.답[a.ai] = { 이름: a.name || a.ai, 글: String(a.text).slice(0, 12000), 결론: a.결론 || '', 근거: a.근거 || [], 방식: a.방식 || '붙여넣기', 때: now }; log((a.name || a.ai) + ' 답(' + (a.방식 || '붙여넣기') + ')' + (a.결론 ? ' 결론 ' + a.결론 : '')); }
      else if (x.답[a.ai]) { delete x.답[a.ai]; log((a.name || a.ai) + ' 답 지움'); }
    }
    if (body.check && x.답 && x.답[body.check.ai]) x.답[body.check.ai].근거 = body.check.근거 || [];
    var d = body.decision;
    if (d) {
      x.결정 = d.선택 ? { 선택: d.선택, 내용: d.내용 || '', 메모: String(d.메모 || '').slice(0, 2000), 다수: d.다수 || '', 근거: d.근거 || [], 누가: d.누가 || '세무사님', 때: now } : null;
      x.상태 = !d.선택 ? '판단 대기' : d.선택 === '보류' ? '보류' : '결정';
      log(d.선택 ? (d.누가 || '세무사님') + ' 결정 ' + d.선택 + (d.내용 ? ' — ' + d.내용 : '') : '결정 취소');
    }
    if (body.attach && body.attach.length) {
      var add = [].concat(body.attach);
      x.첨부 = (x.첨부 || []).filter(function (e) { return !add.some(function (n) { return n.category === e.category && n.id === e.id; }); }).concat(add);
      log('실재 확인된 근거 첨부 ' + add.length + '건');
    }
    doc.고친때 = now;
    f.setContent(JSON.stringify(doc, null, 1));
    return { success: true, item: x };
  });
}
// API 칸 묻기 — A 무료(키 있을 때)·C 유료(Claude·Gemini — 화면에서 켠 칸만, 기본 꺼짐). 웹 AI(B)는 약관상 자동 질의 금지라 여기서 다루지 않는다.
// head = 쟁점·질문(고객 자료 검사 그대로), law = 정비본 조문 원문(공개 법령이라 "…으로 1년" 같은 주소 꼴 오탐을 피해 주민번호·전화·계좌 꼴만 검사)
function aiAskSlots_(body) {
  var ids = [].concat(body && body.ids || []), head = String(body && body.head || ''), law = String(body && body.law || '');
  if (!ids.length || !head.trim()) return { error: '보낼 AI와 질문이 필요합니다.' };
  // [2026-12-24] 정규식만 보던 것 → 가림 검사(이름·주소·번호·회사·짐작되는 말). 유료 위원이 섞여도 예전처럼 모두 막는다. 걸린 낱말은 세무사님 화면에만.
  var g = aiFreeGate_(head + (law ? '\n\n' + law : ''), { mode: 'issue', law: law });
  if (!g.ok) return { error: '가림 검사에서 걸려 보내지 않았습니다 — ' + g.why + (g.words.length ? ' (걸린 말: ' + g.words.slice(0, 8).join(', ') + ')' : '') + '. 그 말을 빼거나 바꾸면 보낼 수 있습니다.' };
  var list = AI_REGISTRY_.filter(function (e) { return ids.indexOf(e.id) !== -1 && (e.tier === 'A' || (e.tier === 'C' && /^(claude|gemini)$/.test(e.provider))) && aiHasKey_(e); });
  if (!list.length) return { error: '보낼 수 있는 API 칸이 없습니다(키 없음).' };
  return { success: true, answers: aiAskMany_(list, head + (law ? '\n\n' + law : ''), Number(body.maxTokens) || 1500, { mode: 'issue', law: law }) };
}

// ---- 무료 API 상태 점검(매일 밤, 0원) — 키·모델 존재만(모델 목록 조회는 토큰 무과금). 유료 Claude·Gemini 모델 점검은 EnvWatch.js(envTechCheck_)가 한다. ----
function aiNightlyHealth_() {
  var p = PropertiesService.getScriptProperties(), h = aiHealth_(), at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var get = function (url, headers) { try { var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: headers || {} }); return { code: r.getResponseCode(), body: JSON.parse(r.getContentText() || '{}') }; } catch (e) { return { code: 0, body: {} }; } };
  AI_REGISTRY_.filter(function (e) { return e.tier === 'A' && e.keyProp && (e.provider === 'gemini' || e.provider === 'openai'); }).forEach(function (e) {
    var key = p.getProperty(e.keyProp); if (!key) return;
    var r = e.provider === 'gemini' ? get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key }) : get(e.endpoint.replace(/\/chat\/completions$/, '/models'), { Authorization: 'Bearer ' + key });
    var models = (r.body.models || r.body.data || []).map(function (m) { return String(m.name || m.id || '').replace(/^models\//, ''); });
    var ok = r.code === 200 && (!models.length || models.indexOf(e.model) !== -1);
    h[e.id] = { ok: ok, at: at, error: r.code !== 200 ? '키·연결 확인(' + r.code + ')' : ok ? '' : '모델 ' + e.model + ' 없음 — 명단 갱신 필요' };
  });
  p.setProperty('AI_HEALTH', JSON.stringify(h));
  return { at: at, health: h };
}


// ---- 개발자↔사용자 소통 ----
// ① 최근 바뀐 기능(「수정 반영」·PC 배포 때 기록) — job AI 지시문과 대시보드 "새 기능" 카드에 쓴다
function commRecordChanges_(fromSha, given) {
  try {
    var fresh;
    if (given && given.length) { // [2026.12.23 설정 탭 일소 B5] PC(mark-deployed)가 git에서 뽑은 정확한 목록 — 본문에 있는 표시도 읽음
      fresh = given.slice(0, 400).filter(function (x) { return x && /^[0-9a-f]{7,40}$/.test(String(x.sha || '')); }).map(function (x) { return { at: String(x.at || '').slice(0, 10), sha: String(x.sha).slice(0, 7), msg: String(x.msg || '').slice(0, 120), tag: String(x.msg || '') + ' ' + String(x.body || '').slice(0, 2000) }; });
    } else {
      var feed = gh_feed_(), idx = fromSha ? feed.map(function (x) { return x.sha; }).indexOf(fromSha) : -1;
      fresh = (idx === -1 ? feed.slice(0, 10) : feed.slice(0, idx)).map(function (x) { return { at: String(x.at).slice(0, 10), sha: x.sha.slice(0, 7), msg: x.msg }; });
    }
    if (!fresh.length) return;
    var p = PropertiesService.getScriptProperties(), cur = [];
    try { cur = JSON.parse(p.getProperty('NX_RECENT_CHANGES') || '[]'); } catch (e) { cur = []; }
    var have = {}; cur.forEach(function (c) { have[c.sha] = 1; });
    var limit = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
    cur = fresh.filter(function (c) { return !have[c.sha]; }).concat(cur).filter(function (c) { return c.at >= limit; }).slice(0, 40);
    p.setProperty('NX_RECENT_CHANGES', JSON.stringify(cur));
    // 반영된 커밋에 [요청#ID]가 있으면 그 요청을 "반영됨"으로
    var ids = {}; fresh.forEach(function (c) { (String(c.tag || c.msg).match(/요청#([A-Za-z0-9-]+)/g) || []).forEach(function (t) { ids[t.replace('요청#', '')] = c.sha; }); });
    if (Object.keys(ids).length) commSetRequestStatus_(ids, '반영됨');
    // [2026-12-03 셀프개선 장부] 커밋 제목 [개선#S-…]·장부 「고친 커밋」 칸과 같은 커밋 → 그 줄을 「반영됨」으로
    try { if (typeof si_markShipped_ === 'function') si_markShipped_(fresh.map(function (c) { return { sha: c.sha, msg: c.tag || c.msg }; })); } catch (e) {}
  } catch (e) { /* 기록 실패는 배포를 막지 않음 */ }
}
function commRecentChanges_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NX_RECENT_CHANGES') || '[]'); } catch (e) { return []; } }
// job AI 지시문 정적부에 넣을 짧은 글(최근 8건)
function commRecentChangesPrompt_() {
  var c = commRecentChanges_().slice(0, 8);
  if (!c.length) return '';
  return '\n\n[최근 바뀐 job 기능 — 사용자가 물으면 이 기능을 안내하라(코드 용어 없이)] ' + c.map(function (x) { return x.at.slice(5) + ' ' + String(x.msg).replace(/\s*Co-Authored-By.*$/i, '').slice(0, 90); }).join(' / ');
}
// ② 요청 상태 수명주기: 접수 → (PR) → 반영됨 → 확인완료 / 재오픈
function commRequestsLoad_() {
  var chief = getChiefManagerFolder_();
  if (!chief) return { folder: null, tracking: { entries: [] } };
  var tr = {};
  try { tr = JSON.parse(readFileIfExists_(chief, IMPROVEMENT_TRACKING_FILE) || '{}'); } catch (e) { tr = {}; }
  tr.entries = tr.entries || [];
  tr.entries.forEach(function (x) {
    if (!x.id) x.id = 'R' + String(x.at || '').replace(/\D/g, '').slice(2, 12);
    if (!x.status) x.status = '접수';
    if (x.urgent === undefined) x.urgent = /긴급|급함|급해|빨리|당장/.test(x.text || '');
  });
  return { folder: chief, tracking: tr };
}
// [2026.10.20] 세무사님 "개선요구사항을 언제 조치하고 지우나? 계속 누적관리하나?" — 원장(개선요구사항.md)은 덧붙이기만,
// 상태 기록(_개선요구사항_처리기록.json)은 끝나지 않은 요청(접수·재오픈·반영됨)을 날짜·개수와 상관없이 끝까지 남기고,
// 세무사님이 👍 확인한 오래된 것만 줄인다. 예전엔 기록을 30건만 남기고(.slice(-30)) 보고서는 8일 안 요청만 담아, 10-11 요청이 10-19부터 루틴에서 빠졌다.
var COMM_REQ_DONE_KEEP_ = 40;               // 👍 확인완료는 최근 40건만 남김(원장에는 그대로 있음)
var COMM_REQ_RESTORE_SINCE_ = '2026-10-09'; // 원장 대조로 되살리는 범위 — 이날부터 루틴이 요청을 직접 처리(그 전은 옛 AI 메모 방식)
function commTrimEntries_(entries) {
  var done = 0;
  entries.forEach(function (x) { if (x.status === '확인완료') done++; });
  var drop = Math.max(0, done - COMM_REQ_DONE_KEEP_);
  return entries.filter(function (x) { if (x.status === '확인완료' && drop > 0) { drop--; return false; } return true; });
}
// [2026-11-12] 비교 열쇠에서 머리말("🚨 긴급 — "·"(오늘)"·"(개요 · 사건: …)")을 뗀다 — 머리말이 앞 40자를 다 먹어 같은 글을 다른 요청으로 봄(11-01·11-03 요청 중복 사건)
function commReqNorm_(s) { return String(s || '').replace(/^\s*-\s*\[\d{4}-\d{2}-\d{2}[^\]]*\]\s*/gm, '').replace(/^\s*(?:🚨\s*긴급\s*[—-]+\s*)?(?:\((?:[^()]|\([^()]*\)){0,160}\)\s*)?/, '').replace(/\s+/g, ''); }
// 원장의 "- [yyyy-MM-dd HH:mm] 내용" 항목들
function commLedgerItems_(md) {
  return String(md || '').replace(/\r\n/g, '\n').split(/\n(?=-\s*\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\])/).map(function (b) {
    var m = b.match(/^-\s*\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})\]\s*([\s\S]*)$/);
    return m ? { at: m[1], text: m[2].replace(/\n  /g, '\n').trim() } : null;
  }).filter(function (x) { return x && x.text; });
}
// 상태 기록에서 빠진 원장 요청을 "접수"로 되살린다(30건 자르기로 잃은 것). 되살린 개수를 돌려준다.
// [2026-11-12] 같은 글인지 보는 잣대 셋: ① 원장 시각(at)이 같은 요청이 이미 있음 ② 머리말 뗀 글 앞 40자가 이미 있음 ③ 원장 시각으로 만든 번호(R…)가 이미 있음.
//  예전엔 ②만 봤고 머리말을 안 떼어 11-01·11-03 요청이 "-2" 번호로 다시 생겼다. 등록 길(Code.js processImprovementRequests)도 이제 이 함수로 더한다(isNew=true → restored 표시 없음).
function commReconcile_(st, ledgerMd, isNew) {
  if (!st.folder) return 0;
  var md = ledgerMd != null ? ledgerMd : (readFileIfExists_(st.folder, '개선요구사항.md') || '');
  var all = st.tracking.entries.map(function (x) { return commReqNorm_(x.text); }).join('|');
  var ids = {}, ats = {}; st.tracking.entries.forEach(function (x) { ids[x.id] = 1; ats[String(x.firstAt || x.at || '')] = 1; });
  var added = 0;
  commLedgerItems_(md).forEach(function (it) {
    if (it.at.slice(0, 10) < COMM_REQ_RESTORE_SINCE_) return;
    if (ats[it.at]) return;
    var key = commReqNorm_(it.text).slice(0, 40);
    if (!key || all.indexOf(key) >= 0) return;
    var id = 'R' + it.at.replace(/\D/g, '').slice(2, 12);
    if (ids[id]) return;
    ids[id] = 1; ats[it.at] = 1; all += '|' + key;
    var e = { id: id, at: it.at, text: it.text.slice(0, 4000), status: '접수', urgent: /긴급|급함|급해|빨리|당장/.test(it.text) };
    if (!isNew) e.restored = true;
    st.tracking.entries.push(e);
    added++;
  });
  return added;
}
function commReqDays_(x) { var t = improve_parseAt_(x.firstAt || x.at); return t ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : 0; }
// 끝나지 않은 요청 전부(오래된 순) + 최근 확인완료 15건. 되살린 것이 있으면 저장까지.
function commRequestsAll_() {
  var st = commRequestsLoad_();
  if (st.folder && commReconcile_(st)) { try { commRequestsSave_(st); } catch (e) {} }
  var pick = function (x) { return { id: x.id, at: x.firstAt || x.at, text: String(x.text || '').slice(0, 400), status: x.status, statusAt: x.statusAt || '', urgent: !!x.urgent, commit: x.commit || '', ver: x.ver || '', days: commReqDays_(x), reopenNote: x.reopenNote || '', restored: !!x.restored, history: (x.history || []).slice(-12) }; };
  var open = st.tracking.entries.filter(function (x) { return x.status !== '확인완료'; }).map(pick)
    .sort(function (a, b) { return improve_parseAt_(a.at) - improve_parseAt_(b.at); });
  var done = st.tracking.entries.filter(function (x) { return x.status === '확인완료'; }).slice(-15).reverse().map(pick);
  return { open: open, done: done };
}
function commRequestsSave_(st) { writeFileOverwrite_(st.folder, IMPROVEMENT_TRACKING_FILE, JSON.stringify(st.tracking), 'application/json'); }
// [2026.10.28] 처리 내역 — 세무사님 "처리가 되었으면서 거기에 남아있는것도 이해가 되지 않고, 각각 어떻게 처리되었는지 확인할 수도 없다".
//  요청마다 history[{at, who, what, commit, ver}]를 쌓아 화면(대시보드 「개선요구」 카드)에서 펼쳐 본다. 어느 길로 고쳐졌든 한 줄은 남는다:
//  ① 주간 루틴 수정안·커밋 제목 [요청#R…] → 「수정 반영」·PC 배포 때 commSetRequestStatus_  ② PC Claude가 대화에서 고침 → tools/request-done.js(comm_request_done)
//  ③ 배포(deployRecord_) 때 commAfterDeploy_가 "고침(배포 대기)"을 "반영됨"으로 바꾸고 운영 판 번호를 붙임  ④ 세무사님 👍 확인 / ↩ 다시 요구(commRequestConfirm_)
function commHistPush_(x, who, what, commit, ver) {
  x.history = (x.history || []).concat([{ at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), who: String(who || '').slice(0, 40), what: String(what || '').slice(0, 600), commit: String(commit || '').slice(0, 12), ver: ver ? String(ver) : '' }]).slice(-30);
}
function commSetRequestStatus_(idMap, status) {
  var st = commRequestsLoad_();
  if (!st.folder) return;
  var now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), hit = false;
  // [2026.12.23 B5] 이미 같은 상태면 다시 안 찍음(넓은 범위로 다시 읽어도 기록이 겹치지 않게)
  st.tracking.entries.forEach(function (x) { if (idMap[x.id] && x.status !== '확인완료' && x.status !== status) { x.status = status; x.statusAt = now; x.commit = idMap[x.id]; commHistPush_(x, '개발자 수정안', '커밋 제목에 [요청#' + x.id + '] — 「수정 반영」으로 반영됨', idMap[x.id], ''); hit = true; } });
  if (hit) commRequestsSave_(st);
}
// PC Claude(대화 세션)가 요청을 고쳤을 때 — tools/request-done.js. deployed=true면 이미 운영에 있는 것(소급 기록), 아니면 "고침(배포 대기)" → 다음 배포 때 반영됨
function commRequestDone_(body) {
  var id = String(body && body.id || '').trim(), what = String(body && body.what || '').trim();
  if (!id || !what) return { error: '요청 번호(id)와 고친 내용(what)이 필요합니다.' };
  return withLock_(10000, function () {
    var st = commRequestsLoad_(), x = st.tracking.entries.filter(function (e) { return e.id === id; })[0];
    if (!x) return { error: '요청 ' + id + '을(를) 찾지 못했습니다.' };
    var deployed = !!(body && body.deployed), ver = String(body && body.ver || '');
    x.status = deployed ? '반영됨' : '고침';
    x.statusAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    if (body && body.commit) x.commit = String(body.commit).slice(0, 12);
    if (ver) x.ver = ver;
    commHistPush_(x, String(body && body.who || 'PC Claude'), what + (deployed ? '' : ' (배포 대기)'), body && body.commit, ver);
    commRequestsSave_(st);
    improveReportRebuildLater_(); // [2026.11.03] 저장 잠금 안에서 보고서 전체를 다시 만들지 않음(Code.js improveReportRebuildLater_)
    return { success: true, status: x.status };
  });
}
// 배포(「수정 반영」·PC) 기록 때 — "고침(배포 대기)"은 "반영됨"으로, 운영 판 번호 없는 반영됨엔 판 번호를
function commAfterDeploy_(ver, sha) {
  var st = commRequestsLoad_();
  if (!st.folder) return;
  var hit = false, now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  st.tracking.entries.forEach(function (x) {
    if (x.status === '고침') { x.status = '반영됨'; x.statusAt = now; x.ver = ver ? String(ver) : x.ver || ''; commHistPush_(x, '배포', '운영 반영 — 확인해 주세요', String(sha || '').slice(0, 7), ver); hit = true; }
    else if (x.status === '반영됨' && !x.ver && ver) { x.ver = String(ver); hit = true; }
  });
  if (hit) commRequestsSave_(st);
}
// [2026-11-12] 세무사님 "대기라면서 무슨 잘됨, 부족함 버튼이 있나?" — 단추를 상태별로 가른다. mode: ok(👍 끝) · reopen(↩ 다시 요구) ·
//  close(✖ 필요 없음 — 대기 요청을 고치지 않고 닫음, 끝남으로) · note(✍ 내용 보태기 — 상태는 그대로, 글 끝에 보탬 줄과 처리 내역 한 줄). mode가 없으면 옛 ok 참/거짓대로.
function commRequestConfirm_(body) {
  var id = String(body && body.id || ''), note = String(body && body.note || '').trim();
  var mode = String(body && body.mode || '') || (body && body.ok ? 'ok' : 'reopen');
  var ok = mode === 'ok';
  return withLock_(10000, function () {
    var st = commRequestsLoad_(), x = st.tracking.entries.filter(function (e) { return e.id === id; })[0];
    if (!x) return { error: '요청을 찾지 못했습니다.' };
    var now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    if (mode === 'note') {
      if (!note) return { error: '보탤 내용을 적어 주세요.' };
      x.text = (String(x.text || '') + '\n✍ 보탬 [' + now + '] ' + note).slice(0, 4000);
      commHistPush_(x, '세무사님', '✍ 내용 보탬: ' + note, '', '');
      commRequestsSave_(st);
      return { success: true, status: x.status };
    }
    if (mode === 'close') {
      x.status = '확인완료'; x.statusAt = now; x.closedWithoutFix = true;
      commHistPush_(x, '세무사님', '✖ 필요 없음 — 고치지 않고 닫음' + (note ? ': ' + note : ''), '', '');
      commRequestsSave_(st);
      improveReportRebuildLater_();
      return { success: true, status: x.status };
    }
    if (!ok && !note) return { error: '무엇이 부족한지 적어 주세요.' };
    x.status = ok ? '확인완료' : '재오픈';
    x.statusAt = now;
    if (!ok) { x.reopenNote = note.slice(0, 1000); x.firstAt = x.firstAt || x.at; x.at = x.statusAt; } // 재오픈은 날짜를 새로 — 다음 보고서에 다시 실린다
    commHistPush_(x, '세무사님', ok ? '👍 확인 — 끝' : '↩ 다시 요구: ' + note, '', '');
    commRequestsSave_(st);
    improveReportRebuildLater_(); // [2026.11.03] 👍·↩ 단추가 몇 분 걸리던 것 — 보고서는 1분 뒤 뒤에서
    return { success: true, status: x.status };
  });
}
// ③ 기능 부족 신고(job AI 도구 report_capability_gap) — 고객 값 없이
var COMM_GAPS_FILE_ = '_기능부족신고.json';
function commGapsFile_() { var f = ai_convFolder_(), it = f.getFilesByName(COMM_GAPS_FILE_); return it.hasNext() ? it.next() : f.createFile(COMM_GAPS_FILE_, '[]', 'application/json'); }
function commReportGap_(input) {
  input = input || {};
  var clean = function (s, n) { s = String(s || '').replace(/\d{6}\s*-\s*\d{7}/g, '[주민번호]').replace(/01[016789]-?\d{3,4}-?\d{4}/g, '[전화]'); return s.slice(0, n); };
  var e = { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), want: clean(input.userWanted, 300), blocker: clean(input.whyBlocked, 300), needTool: clean(input.neededTool, 200), area: clean(input.area, 40) };
  if (!e.want) return { error: 'userWanted가 필요합니다.' };
  // [2026.10.22] 세무사님 "코드는 지금 고쳐 두고 … 다음 진행하자" — 세액·신고 결과가 틀리는 신고는 "급함": 개선요구사항에 🚨 긴급으로도 올려
  //  대시보드 맨 위·주간 보고서 맨 위·처리 상태(접수→반영됨→확인)를 기존 장치로 따라가게 한다(일반 신고처럼 한 주 줄 서지 않게).
  if (input.urgent === true) e.urgent = true;
  var res = withLock_(5000, function () {
    var f = commGapsFile_(), arr = [];
    try { arr = JSON.parse(f.getBlob().getDataAsString('UTF-8') || '[]'); } catch (x) { arr = []; }
    arr.push(e); f.setContent(JSON.stringify(arr.slice(-200)));
    // [2026.10.22] 전에 고친 신고와 같은 것이면 넥스에게 고친 내용을 알려 다시 시도하게(다시 신고로 표시돼 개발자가 먼저 봄)
    var before = null; try { before = commGapStatus_({ want: e.want, at: '9999' }, commGapsResolved_()).처리; } catch (x) { before = null; }
    if (before) return { success: true, message: '개발자에게 "고쳤는데 다시 막힘"으로 전달했습니다. 전에 이렇게 고쳤다고 기록돼 있습니다 — ' + String(before.처리 || '').slice(0, 300) + ' 그 방법대로 한 번 다시 해 보고, 그래도 안 되면 사용자에게 "개발자에게 알렸다"고 짧게 말하라.' };
    return { success: true, message: '개발자(주간 정비 루틴)에게 전달했습니다. 사용자에게 "기능 부족을 개발자에게 알렸다"고만 짧게 말하라.' };
  });
  if (e.urgent && res && res.success) { // 잠금 밖에서(개선요구사항 적기도 잠금을 씀)
    try {
      var add = improve_addRequest_({ text: '🚨 긴급 — 넥스 신고(세액·신고 결과 오류): ' + e.want + (e.blocker ? ' / 막힌 이유: ' + e.blocker : '') + (e.area ? ' / 분야: ' + e.area : '') });
      try { if (typeof notifyOwner_ === 'function') notifyOwner_('digest', '넥스 긴급 신고(세액·신고 결과 오류) — ' + e.want.slice(0, 80)); } catch (x) {} // [2026.10.22] 손목·휴대폰으로 바로 → [2026.10.31] 세무사님 "권장안대로": 개선요구 🚨 긴급(대시보드 오늘 줄)과 겹쳐 '답할 알림'에서 빼고 아침 묶음 문자 한 줄로 — 고칠 사람은 개발 쪽
      res.message += add && add.success ? ' 세액·신고 결과 오류라 개선요구사항에 🚨 긴급으로도 올렸다 — 사용자에게 "긴급으로 올렸다"고 알리고, 고쳐지기 전까지 그 결과는 손으로 검산하라고 말하라.' : ' (긴급 등록은 실패 — 사용자에게 오른쪽 아래 💬 단추(개선 건의 적기, Alt+Q)로 직접 적어 달라고 말하라.)';
    } catch (x) { res.message += ' (긴급 등록 실패: ' + String(x && x.message || x).slice(0, 80) + ')'; }
  }
  return res;
}
function commRecentGaps_(days) {
  var arr = [];
  try { arr = JSON.parse(commGapsFile_().getBlob().getDataAsString('UTF-8') || '[]'); } catch (x) { arr = []; }
  var since = Date.now() - days * 86400000;
  return arr.filter(function (g) { return improve_parseAt_(g.at) >= since; });
}
// [2026.10.22] 세무사님 "진행하고 다음으로 넘어가자" — 기능 부족 신고에 "처리됨" 표시가 없어 고친 신고가 매주 다시 실렸다.
//  처리 장부 = 저장소 docs/gaps-resolved.json([{want: 신고 앞부분, at: 고친 시각, 처리, 근거}]) — 고친 PR·커밋이 한 줄 더한다(웹 루틴·PC Claude 공통).
//  신고 want가 장부 want로 시작하면: 신고 시각 ≤ 고친 시각 → 처리됨(보고서·알림에서 뺌), 신고 시각 > 고친 시각 → 다시 신고(고쳤는데 또 막힘, 먼저 볼 것).
function commGapsResolved_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('gaps_resolved_json'), txt = hit;
  if (hit === null) {
    try { var r = UrlFetchApp.fetch('https://raw.githubusercontent.com/' + GH_REPO_ + '/main/docs/gaps-resolved.json?t=' + Date.now(), { muteHttpExceptions: true }); txt = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : '[]'; } catch (e) { txt = '[]'; }
    try { cache.put('gaps_resolved_json', txt, 1800); } catch (e) {}
  }
  try { var a = JSON.parse(txt || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function commGapNorm_(s) { return String(s || '').replace(/\s+/g, ''); }
// 신고 하나의 상태 — { 상태: '미처리' | '처리됨' | '다시 신고', 처리: 장부 줄 }
function commGapStatus_(g, resolved) {
  var w = commGapNorm_(g && (g.want || g.userWanted)), at = String(g && g.at || ''), hit = null;
  (resolved || []).forEach(function (r) { var k = commGapNorm_(r && r.want); if (k && w.indexOf(k) === 0 && (!hit || String(r.at) > String(hit.at))) hit = r; });
  if (!hit) return { 상태: '미처리', 처리: null };
  return { 상태: at && at > String(hit.at || '') ? '다시 신고' : '처리됨', 처리: hit };
}
// [2026-12-24] 최근 2주에 고친 넥스 신고 — 넥스가 다음 대화에서 알게(다섯까지)
function commGapsFixedLately_() {
  try {
    var R = commGapsResolved_(), since = Date.now() - 14 * 86400000, seen = {}, out = [];
    commRecentGaps_(120).forEach(function (g) { var s = commGapStatus_(g, R), k = s.처리 && s.처리.want; if (s.상태 !== '처리됨' || seen[k] || !(improve_parseAt_(s.처리.at) >= since)) return; seen[k] = 1; out.push({ 때: s.처리.at, 신고: String(g.want).slice(0, 80), 지금은: String(s.처리.처리 || '').slice(0, 220) }); });
    return out.sort(function (a, b) { return a.때 < b.때 ? 1 : -1; }).slice(0, 5);
  } catch (e) { return []; }
}
// 처리됨은 빼고, 남은 것에 상태를 붙인다(다시 신고가 앞). 처리된 건수도 함께.
function commGapsOpen_(gaps, resolved) {
  var open = [], done = 0;
  (gaps || []).forEach(function (g) {
    var s = commGapStatus_(g, resolved);
    if (s.상태 === '처리됨') { done++; return; }
    var x = {}; Object.keys(g).forEach(function (k) { x[k] = g[k]; }); x.상태 = s.상태;
    if (s.처리) x.전에고친것 = String(s.처리.처리 || '').slice(0, 200) + (s.처리.근거 ? ' — ' + s.처리.근거 : '');
    open.push(x);
  });
  open.sort(function (a, b) { return (a.상태 === '다시 신고' ? 0 : 1) - (b.상태 === '다시 신고' ? 0 : 1); });
  return { open: open, done: done };
}
// ④ 개발자 질문 큐 — 루틴이 저장소 docs/dev-questions.md에 "## Q-날짜-번호 제목" 블록으로 질문을 남기면 job이 보여 주고 답을 받는다
var COMM_ANSWERS_PROP_ = 'NX_DEV_ANSWERS';
function commDevQuestions_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('dev_questions_md'), md = hit;
  if (hit === null) {
    try { var r = UrlFetchApp.fetch('https://raw.githubusercontent.com/' + GH_REPO_ + '/main/docs/dev-questions.md?t=' + Date.now(), { muteHttpExceptions: true }); md = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : ''; } catch (e) { md = ''; }
    try { cache.put('dev_questions_md', md, 1800); } catch (e) {}
  }
  var answers = {};
  try { answers = JSON.parse(PropertiesService.getScriptProperties().getProperty(COMM_ANSWERS_PROP_) || '{}'); } catch (e) { answers = {}; }
  var qs = [], blocks = String(md || '').split(/\n(?=##\s+Q-)/);
  blocks.forEach(function (b) {
    var m = b.match(/^##\s+(Q-[\w-]+)\s*(.*)/);
    if (!m) return;
    if (/^질문 제목/.test(m[2].trim()) || /아래에 질문을 추가하세요/.test(b)) return; // [2026.10.31] 적는 법 견본 블록을 질문으로 세던 것 — 대시보드 '개발자 질문 1건' 헛숫자
    qs.push({ id: m[1], title: m[2].trim().slice(0, 120), body: b.split('\n').slice(1).join('\n').trim().slice(0, 1500), answer: answers[m[1]] ? answers[m[1]].text : '', answeredAt: answers[m[1]] ? answers[m[1]].at : '' });
  });
  return qs;
}
function commDevAnswer_(body) {
  var id = String(body && body.id || ''), text = String(body && body.text || '').trim();
  if (!/^Q-[\w-]+$/.test(id) || !text) return { error: '질문 번호와 답이 필요합니다.' };
  var p = PropertiesService.getScriptProperties(), a = {};
  try { a = JSON.parse(p.getProperty(COMM_ANSWERS_PROP_) || '{}'); } catch (e) { a = {}; }
  a[id] = { text: text.slice(0, 2000), at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') };
  var keys = Object.keys(a); if (keys.length > 60) keys.sort().slice(0, keys.length - 60).forEach(function (k) { delete a[k]; });
  p.setProperty(COMM_ANSWERS_PROP_, JSON.stringify(a));
  improveReportRebuildLater_(); // [2026.11.03] 답 저장이 몇 분 걸리던 것 — 보고서는 1분 뒤 뒤에서
  return { success: true };
}
// ⑥ [2026.10.22] 소통 이음매 점검 — 세무사님 "시스템 변경시 소통점검이 보안점검처럼 항상 이루지도록 하는 대책을 마련하라"
//  배포 직후 점검(Code.js deploySmoke_)이 배포마다(PC·「수정 반영」·「되돌리기」) 자동으로 부른다. 토큰 0 — AI를 부르지 않고 "말이 오가는 길"이 살아 있는지만 본다.
//  새 AI 경로·도구·소통 길을 만들면 여기 한 줄을 더한다(Claude작업원칙 L2_comm.md). 끊긴 길은 오류 기록 → 주간 개선 보고서·설정 › 운영·개발 탭 「오류 기록」 카드에 뜬다.
var COMM_SEAM_TEST_SAID_ = '소통점검시험말씀', COMM_SEAM_TEST_CHAT_ = '소통점검시험대화';
// [2026-12-17] opt.from·opt.deadline — 배포 직후 점검이 구글 6분 한도를 넘겨 끊기던 것(12-08부터 결과 안 남음, 이음매 줄 308개만 231초):
//  정한 때까지만 보고 멈추면 next(이어 볼 자리)를 돌려준다. 이어 보는 쪽(Code.js deploySeamCont_)이 next부터 다시 부른다.
function commSeamCheck_(opt) {
  opt = opt || {};
  var out = [], list = commSeamList_(), from = Math.max(0, opt.from || 0), next = -1;
  list.slice(from).forEach(function (s, k) {
    if (next >= 0) return;
    if (opt.deadline && Date.now() > opt.deadline) { next = from + k; return; }
    var msg = '';
    // [2026.11.04] 판정 묶음 이음매는 참/거짓으로 답한다 — 참은 정상, 거짓은 끊김으로 바꿔 센다(예전엔 참이 끊김·거짓이 정상으로 뒤집혀 셌음)
    try { msg = s.fn(); if (msg === true) msg = ''; else if (msg === false) msg = '판정 결과가 기대와 다름'; else msg = msg || ''; } catch (e) { msg = '오류: ' + String(e && e.message || e).slice(0, 120); }
    out.push({ 길: s.길, ok: !msg, msg: msg });
  });
  return { ok: out.every(function (x) { return x.ok; }), 길: out, 끊김: out.filter(function (x) { return !x.ok; }), next: next, total: list.length, from: from };
}
// ⑦ [2026.10.22] 카카오 봇 오류 기록 — 세무사님 "진행하고 일괄배포": 카카오 봇(NETAX_Kakao, 별도 서버)이 실패하면 사건 시트 "카카오오류" 탭에
//  한 줄씩(시각·종류·접속코드·내용) 남긴다. job은 그것을 읽어 대시보드·주간 개선 보고서에 띄운다(파일 저장 실패는 봇이 세무사님께 바로 문자도).
function kakaoErrorsRecent_(days) {
  const sh = SpreadsheetApp.openById(WORK_SHEET_ID).getSheetByName('카카오오류');
  if (!sh || sh.getLastRow() < 2) return [];
  const since = Date.now() - (days || 7) * 86400000, n = Math.min(200, sh.getLastRow() - 1);
  // 시각: 봇이 한국 시각 글자(yyyy-MM-dd HH:mm:ss)로 남긴다(시트 시간대 어긋남 방지). 예전 날짜 값 줄도 읽는다.
  const tsOf = function (v) { if (v instanceof Date) return v.getTime(); const m = String(v || '').match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?/); return m ? Date.parse(m[1] + 'T' + m[2] + (m[3] || ':00') + '+09:00') : 0; };
  return sh.getRange(sh.getLastRow() - n + 1, 1, n, 4).getValues().filter(function (r) { const t = tsOf(r[0]); return t && t >= since; })
    .reverse().slice(0, 30).map(function (r) { return { at: Utilities.formatDate(new Date(tsOf(r[0])), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), 종류: String(r[1] || ''), rid: String(r[2] || ''), 내용: String(r[3] || '').slice(0, 200) }; });
}
// ⑤ 대시보드·설정 카드용 한 번에 받기
function commStatus_() {
  // [2026.10.20] 끝나지 않은 요청은 개수 제한 없이 전부(오래된 순), 확인완료는 최근 15건 — 대시보드 「개선요구」 카드가 이 자료를 본다
  var ra = commRequestsAll_(), reqs = ra.open.concat(ra.done);
    return { success: true, changes: commRecentChanges_().slice(0, 12), requests: reqs, openRequests: ra.open, doneRequests: ra.done,
    oldestDays: ra.open.length ? ra.open[0].days : 0, urgent: ra.open.filter(function (r) { return r.urgent && /접수|재오픈/.test(r.status); }).length,
    toConfirm: ra.open.filter(function (r) { return r.status === '반영됨'; }).length, questions: commDevQuestions_(), registry: aiRegistryList_(), dispatch: AI_DISPATCH_TABLE_,
    routine: commRoutineLog_(), selfImp: (function () { try { return typeof si_summary_ === 'function' ? si_summary_() : null; } catch (e) { return null; } })(), /* [2026-12-03] 셀프개선 장부 요약(대시보드 한 줄) */ uploads: (function () { try { return typeof custUploadsRecent_ === 'function' ? custUploadsRecent_(7) : []; } catch (e) { return []; } })(), // [2026.10.22] 고객이 올린 서류(최근 7일)
    kakaoErrors: (function () { try { return kakaoErrorsRecent_(7); } catch (e) { return []; } })(), // [2026.10.22] 카카오 봇 오류(최근 7일)
    bgFailed: (function () { try { return bgqFailedList_(); } catch (e) { return []; } })(),
    autoNotices: (function () { try { return typeof awNoticeList_ === 'function' ? awNoticeList_() : []; } catch (e) { return []; } })(), autoNightly: (function () { try { return typeof awNightlyLast_ === 'function' ? awNightlyLast_() : null; } catch (e) { return null; } })() }; // [2026.11.04 혼자 도는] 법령 개정 영향·기한·미수·멈춘 사건·공유 정리 // [2026.11.03] 뒤에서 할 일(문자·달력 등) 세 번 실패한 것
}
// ⑧ [2026.10.21] 고객 카톡 글 — 세무사님 결정("진행하고 다음으로 넘어가자"): 고객이 카톡으로 쓴 글이 넥스·job에 전달되지 않던 문제.
//  카카오 봇(NETAX_Kakao, 별도 서버)은 이미 모든 수신 메시지를 사건 시트 "카카오웹훅로그" 탭에 남기고(시각·카카오ID·글·원본), 카카오ID↔접속코드는
//  고객창구 시트 "카카오사용자매핑" 탭에 있다. job이 그 둘을 읽어 이 사건(my_report_id) 고객의 글만 골라 보여 준다 — 카카오 봇은 고치지 않음(응답 시간 제한).
//  참고로만: 계산 칸에 넣지 않는다(공통원칙 — 원시증빙 우선). 넥스는 서류 값과 다르면 그 사실만 세무사님께 말씀드린다.
function kakaoCaseMessages_(c, max) {
  const rid = String((c && c.my_report_id) || '').trim().toUpperCase();
  if (!rid) return [];
  let ids = {};
  try {
    const ms = SpreadsheetApp.openById(MY_SHEET_ID).getSheetByName('카카오사용자매핑');
    if (!ms || ms.getLastRow() < 2) return [];
    ms.getRange(2, 1, ms.getLastRow() - 1, 2).getValues().forEach(function (r) { if (String(r[1]).trim().toUpperCase() === rid && r[0]) ids[String(r[0])] = 1; });
  } catch (e) { return []; }
  if (!Object.keys(ids).length) return [];
  const out = [];
  try {
    const ls = SpreadsheetApp.openById(WORK_SHEET_ID).getSheetByName('카카오웹훅로그');
    if (!ls || ls.getLastRow() < 2) return [];
    const n = Math.min(3000, ls.getLastRow() - 1), start = ls.getLastRow() - n + 1;
    ls.getRange(start, 1, n, 4).getValues().forEach(function (r) {
      const t = String(r[2] || '').trim();
      if (!ids[String(r[1])] || !t || t.toUpperCase() === rid) return; // 접속코드 입력 줄은 뺌
      if (/"media"\s*:\s*\{[^}]*"url"/.test(String(r[3] || ''))) return; // 사진·파일은 제출자료 폴더에 따로 저장됨
      const at = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : String(r[0]).slice(0, 16);
      out.push({ at: at, text: t.slice(0, 500), link: /^https?:\/\//i.test(t) });
    });
  } catch (e) { return []; }
  return out.slice(-(max || 30));
}

// ⑦ [2026.10.21] 주간 개발자 실행 기록 — 웹 Claude 루틴이 끝날 때 tools/routine-log.js로 깃허브 routine-log 가지 docs/routine-log.json에 남긴다.
//  세무사님 결정(2026-10-21 "진행하고 다음항목으로 넘어가자"): 10-12 실행이 주간 한도로 멈췄는데 "성공"으로 남아 아무도 몰랐고, 10-19 실행이 넘긴 38건의 사유가 수정안 글에만 있었다.
//  job은 읽기만 한다. 설정에서 고르신 일괄처리 날(기본 매주 월요일) 고르신 시각 두 시간 뒤가 지났는데 그날부터의 기록이 없으면 missing — 실행이 안 됐거나 기록 전에 멈춘 것.
function commRoutineLog_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('routine_log_json'), txt = hit;
  if (hit === null) {
    try { var r = UrlFetchApp.fetch('https://raw.githubusercontent.com/' + GH_REPO_ + '/routine-log/docs/routine-log.json?t=' + Date.now(), { muteHttpExceptions: true }); txt = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : ''; } catch (e) { txt = ''; }
    try { cache.put('routine_log_json', txt, 1800); } catch (e) {}
  }
  var arr = []; try { arr = JSON.parse(txt || '[]'); } catch (e) { arr = []; }
  if (!Array.isArray(arr)) arr = [];
  var last = arr.length ? arr[arr.length - 1] : null;
  var pcTodo = last ? (last.skipped || []).filter(function (s) { return s && s.pc; }) : [];
  // [2026-12-29 일괄처리 주기] 요일을 코드에 박지 않고 설정에서 고르신 주기(SelfImprove.js si_cycle_)로 본다. 「쉬기」를 고르셨을 때만 off.
  //  주기를 바꾸신 날과 그 전 날짜는 새 주기로 따지지 않는다.
  var cy = si_cycle_(), off = cy.mode === 'off' ? (cy.at || '-') : '';
  var due = cy.lastDue && (!cy.at || cy.lastDue > cy.at) ? cy.lastDue : '';
  var missing = !!due && !arr.some(function (e) { return e && String(e.date || '').slice(0, 10) >= due; });
  return { last: last, recent: arr.slice(-6).reverse(), missing: missing, pcTodo: off ? [] : pcTodo, off: off, cycle: cy.label, cycleSaved: cy.saved };
}
// OpenRouter 키 넣기(「위원 상태」 목록의 「넣기」 단추)(세무사님이 직접 입력 — 값은 되돌려 주지 않음)
var AI_KEY_NAMES_ = ['OPENROUTER_API_KEY'];
function aiSetKey_(body) {
  var name = String(body && body.name || ''), value = String(body && body.value || '').trim();
  if (AI_KEY_NAMES_.indexOf(name) === -1) return { error: '넣을 수 없는 키 이름입니다.' };
  var p = PropertiesService.getScriptProperties();
  if (!value) { p.deleteProperty(name); return { success: true, removed: true }; }
  if (value.length < 16 || /\s/.test(value)) return { error: '키 형식이 아닌 것 같습니다(공백 없이 통째로 붙여 넣어 주세요).' };
  p.setProperty(name, value);
  return { success: true };
}
// ⑥ 2중 검증 — 엔진 결과를 유료 AI(Sonnet — Haiku는 쉬운 사례도 틀려 오경보가 많았음, 2026-10-14 시험)가 입력값만 보고 독립 계산해 비교. 버튼을 누를 때만, 비용 표시.
function aiCrossCheck_(body) {
  var kind = String(body && body.kind || ''), input = body && body.input, engine = body && body.engine || {};
  if (!/^(transfer|gift|inheritance)$/.test(kind) || !input) return { error: '세목과 입력값이 필요합니다.' };
  var apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!apiKey) return { error: 'ANTHROPIC_API_KEY가 없습니다.' };
  // 이름·주소·주민번호 같은 항목은 지우고 숫자·날짜·구분값만 보낸다
  var strip = function (o) {
    if (Array.isArray(o)) return o.map(strip);
    if (!o || typeof o !== 'object') return o;
    var r = {};
    Object.keys(o).forEach(function (k) { if (/name|regNo|address|phone|TaxOffice|성명|주소|주민/i.test(k)) return; r[k] = strip(o[k]); });
    return r;
  };
  var label = { transfer: '양도소득세', gift: '증여세', inheritance: '상속세' }[kind];
  var keys = { transfer: ['과세표준', '산출세액', '납부세액_합계'], gift: ['과세표준', '산출세액', '납부세액'], inheritance: ['과세표준', '산출세액', '납부세액'] }[kind];
  var prompt = '너는 한국 세무 검산자다. 아래 ' + label + ' 계산 입력값(JSON)만 보고 현행 세법(' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd') + ' 기준)으로 독립적으로 계산하라. ' +
    '단계별 계산을 짧게 쓰고, 맨 끝에 다음 JSON만 코드블록으로: {"' + keys.join('": 숫자, "') + '": 숫자, "확신": "높음|보통|낮음", "주의": "입력만으로 판단 어려운 점"}\n\n입력값:\n' + JSON.stringify(strip(input)).slice(0, 12000);
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: DEFAULT_MODEL, max_tokens: 2500, output_config: { effort: 'high' }, messages: [{ role: 'user', content: prompt }] }) });
  var json = {}; try { json = JSON.parse(res.getContentText()); } catch (e) {}
  if (json.error) return { error: 'AI 호출 실패: ' + (json.error.message || '') };
  var text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n');
  var usage = null; try { usage = buildClaudeUsageInfo_(json, MODEL_CONFIG[DEFAULT_MODEL], DEFAULT_MODEL, null, Object.assign({}, (typeof AI_COST_CTX_ !== 'undefined' && AI_COST_CTX_) || {}, { kind: '세액 2중 검증', q: '세액 2중 검증(' + label + ')' })); } catch (e) {} // [2026.10.30 비용 기록]
  try { if (usage) ai_logPaid_({ entry: { kind: 'crosscheck', model: DEFAULT_MODEL, usd: usage.costUsd, q: '세액 2중 검증(' + label + ')' } }); } catch (e) {}
  var m = text.match(/```(?:json)?\s*([\s\S]*?)```/), ai = {};
  try { ai = JSON.parse(m ? m[1] : text.slice(text.lastIndexOf('{'))); } catch (e) { ai = {}; }
  var rows = keys.map(function (k) {
    var a = Number(ai[k]), g = Number(engine[k]);
    var same = isFinite(a) && isFinite(g) && Math.abs(a - g) <= Math.max(1000, Math.abs(g) * 0.001);
    return { 항목: k, 엔진: isFinite(g) ? g : null, AI: isFinite(a) ? a : null, 일치: same };
  });
  return { success: true, rows: rows, allSame: rows.every(function (r) { return r.일치; }), confidence: ai.확신 || '', caution: ai.주의 || '', steps: text.replace(/```[\s\S]*?```/g, '').trim().slice(0, 4000), krw: usage ? Math.round(usage.costUsd * 1400) : null };
}

// ---- 야간 실행(새벽 5시, 따로 도는 트리거) — 밤 묶음(runNightlyChiefManager, 6분 제한)을 늘리지 않으려고 분리 ----
// 위원 API 상태 점검(매일, 0원) → 개선 후보 보고서 다시 만들기. [2026.10.19] AI 자문단 자동 수집은 삭제(트리거 이름은 운영에 걸려 있어 그대로).
function aiFederationNightlyBody_() {
  try { aiNightlyHealth_(); } catch (e) { console.error('무료 AI 상태 점검 실패: ' + e.message); }
  try { buildImprovementReport_(); } catch (e) { console.error('개선 후보 보고서 실패: ' + e.message); }
}
function aiFedEnsureTrigger_() {
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'aiFederationNightly'; });
  if (!has) ScriptApp.newTrigger('aiFederationNightly').timeBased().everyDays(1).atHour(5).create();
}
