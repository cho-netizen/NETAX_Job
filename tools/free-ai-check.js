#!/usr/bin/env node
// [2026-12-24] 무료 제미니 밤일·넥스 gemini_ask(gs-backend/FreeAi.js)를 가짜 드라이브·가짜 제미니로 처음부터 끝까지. 계산기는 진짜 엔진. 이름·번호는 모두 지어낸 것.
//  node tools/free-ai-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const GS = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(GS, f), 'utf8');
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n + (x === undefined ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 400))); };
const win = {}; new Function('window', rd('manage/taxcalc-engine.html').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(win);
const ENG = { calculate_transfer_tax: 'calculateTransferTaxSingleJS', calculate_gift_tax: 'calculateGiftTaxJS', calculate_inheritance_tax: 'calculateInheritanceTaxJS' };
const LAW = { 조: [{ 조: '89', 제목: '비과세 양도소득', 내용: '제89조(비과세 양도소득)', 항: [{ 내용: '① 다음 각 호의 소득에 대해서는 양도소득에 대한 소득세를 과세하지 아니한다.', 호: [{ 내용: '3. 1세대가 1주택을 보유하는 경우로서 보유기간이 2년 이상인 주택' }] }] }]
  .concat(['55', '95', '103', '104'].map((n) => ({ 조: n, 내용: '제' + n + '조 시험 조문' }))) };
const SANG = { 조: ['18', '19', '20', '21', '22', '24', '25', '26', '47', '53', '55', '56', '57'].map((n) => ({ 조: n, 내용: '제' + n + '조 시험 조문' })) };
const GUIDE = '# 양도 지침\n1세대1주택은 보유기간이 3년 이상이어야 비과세된다(소득세법 제89조).\n보기: 증여재산 3억원을 아버지에게 받으면 과세표준은 2억 5천만원, 산출세액은 4,000만원이다.\n문의 010-0000-1234\n';
function mk(o) {
  o = o || {}; const store = {}, sent = [], props = Object.assign({ GEMINI_API_KEY: 'k' }, o.props), sheet = [];
  const file = (id, name, text) => ({ getId: () => id, getName: () => name, getLastUpdated: () => new Date(0), getBlob: () => ({ getDataAsString: () => text, setContentType() { return this; }, raw: text }) });
  const files = o.files || { g1: ['양도_지침.md', GUIDE] };
  const all = Object.assign({ L1: ['x', LAW], L2: ['x', SANG] }, files); const iter = (a) => ({ hasNext: () => a.length > 0, next: () => a.shift() });
  const sh = { getLastRow: () => sheet.length, appendRow: (r) => sheet.push(r.slice()), setFrozenRows() {}, getRange: (r, c, n) => ({ getDisplayValues: () => sheet.slice(r - 1, r - 1 + n).map((x) => x.map(String)) }) };
  const ctx = { console, sheet, store, sent, props,
    Utilities: { formatDate: (d, z, f) => f === 'yyyy-MM-dd' ? (o.today || '2026-12-24') : f === 'yyMMddHHmmss' ? '261224010203' : '12-24 01:00', sleep() { if (o.onSleep) o.onSleep(sheet); }, getUuid: () => 'id' + String(++mk.n).padStart(10, '0'), ungzip: (b) => ({ getDataAsString: () => JSON.stringify(b.raw) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; }, getKeys: () => Object.keys(props), getProperties: () => props, deleteProperty: (k) => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    DriveApp: { getFileById: (id) => file(id, all[id][0], all[id][1]) }, SpreadsheetApp: { openById: () => ({ getSheetByName: () => sh, insertSheet: () => sh }), flush() {} },
    UrlFetchApp: { fetch: () => { throw new Error('안 불려야 함'); }, fetchAll: (r) => { r.forEach((q) => sent.push(q)); return r.map(() => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: o.reply || '의견' }] } }] }) })); } },
    ai_logDirect_() {} };
  vm.createContext(ctx);
  const code = rd('Code.js'); for (const n of ['CPF_SURNAME_', 'CPF_SURNAME2_']) { const m = new RegExp('^(?:var|const) ' + n + '\\s*=[^\\n]*', 'm').exec(code); if (m) vm.runInContext(m[0].replace(/^const/, 'var'), ctx); }
  for (const f of ['NameWords.js', 'FreeGate.js', 'SysAudit.js', 'Federation.js', 'FreeAi.js']) vm.runInContext(rd(f), ctx, { filename: f });
  ctx.freeGateNames_ = () => ['구찬솔', '맹도윤'];
  ctx.sysAuditReportFolder_ = () => ({}); ctx.readFileIfExists_ = (d, n) => store[n] || null; ctx.writeFileOverwrite_ = (d, n, v) => { store[n] = v; };
  ctx.getBusinessManagerFolder_ = () => ({ getFiles: () => iter(Object.keys(files).map((k) => file(k, files[k][0], files[k][1]))), getFoldersByName: () => iter([]) });
  ctx.lawDbIdx_ = () => ({ 법령: { 소득세법: { 이름: '소득세법', 현행: 'a' }, 상속세및증여세법: { 이름: '상속세 및 증여세법', 현행: 'b' }, 상증법: { 이름: '상속세 및 증여세법', 현행: 'b' } } }); ctx.lawDbIds_ = (i, k) => ({ a: 'L1', b: 'L2' });
  ctx.nxEngineTool_ = (n, a) => win[ENG[n]](a); ctx.nxTalk_guard_ = () => ({ ok: true }); ctx.nxTalk_useAdd_ = () => {}; ctx.nxTalk_verify_ = (x) => x === '좋은표';
  ctx.turn = (kind) => { const T = vm.runInContext('FREE_TURN_', ctx), s = store['_무료AI밤일.json'] ? JSON.parse(store['_무료AI밤일.json']) : null; const base = s || JSON.parse(JSON.stringify(ctx.freeNight_blank_())); base.turn = T.indexOf(kind); store['_무료AI밤일.json'] = JSON.stringify(base); };
  ctx.take = () => ctx.freeAi_serve_({ action: 'free_take', _idt: '좋은표' }); ctx.give = (id, b) => ctx.freeAi_serve_(Object.assign({ action: 'free_give', _idt: '좋은표', id }, typeof b === 'string' ? { ok: true, text: b, tries: 1 } : b));
  ctx.view = () => ctx.freeNight_view_(); return ctx;
}
mk.n = 0;
{ // 입구
  const c = mk(); t('틀린 표는 거절', c.freeAi_serve_({ action: 'free_take', _idt: 'x' }).error === '인증 실패' && !Object.keys(c.store).length);
  t('열쇠가 없으면 멈춤', mk({ props: { GEMINI_API_KEY: '' } }).take().stop === true); }
{ // 지침 ↔ 법령·계산기
  const c = mk(); c.turn('guide'); const j = c.take(), body = String(j.payload || '');
  t('지침 물음이 나옴', !!j.id && /generativelanguage/.test(j.url), j); t('열쇠는 주소에서 뗌', !/key=/.test(j.url) && j.key === 'k');
  t('조문 원문이 붙음', /보유기간이 2년 이상인 주택/.test(body)); t('전화번호는 가려짐', !/0000-1234/.test(body));
  const g = win.calculateGiftTaxJS({ giftAmount: 300000000, relation: '직계존속' });
  const ans = { 어긋남: [
    { 문장: '1세대1주택은 보유기간이 3년 이상이어야 비과세된다', 조문: '소득세법 제89조', 원문: '1세대가 1주택을 보유하는 경우로서 보유기간이 2년 이상인 주택', 다른점: '3년이 아니라 2년' },
    { 문장: '지침에 없는 말을 지어낸 문장이다', 조문: '소득세법 제89조', 원문: '1세대가 1주택을 보유하는 경우로서 보유기간이 2년 이상인 주택' },
    { 문장: '1세대1주택은 보유기간이 3년 이상이어야 비과세된다', 원문: '원문에 없는 조문을 지어낸 글이다' }],
    계산예: [{ 도구: 'calculate_gift_tax', 입력: { giftAmount: 300000000, relation: '직계존속' }, 답: { 과세표준: 250000000, 산출세액: 39000000 }, 문장: '증여재산 3억원을 아버지에게 받으면' }] };
  t('엔진 값', g.과세표준 === 250000000 && (g.산출세액 || g.산출세액_할증후) === 40000000, [g.과세표준, g.산출세액, g.산출세액_할증후]);
  c.give(j.id, '```json\n' + JSON.stringify(ans) + '\n```'); let v = c.view();
  t('원문에 있는 것만 남김(어긋남 1·계산 1)', v.찾은것.length === 2 && v.찾은것.some((x) => x.종류 === '지침↔법령') && v.찾은것.some((x) => x.종류 === '지침↔계산기' && /계산기 40,000,000원/.test(x.차이)), v.찾은것);
  t('버린 수가 기록에 남음', /남김 2 .*버림 2/.test(v.기록[0].결과), v.기록[0]); t('두 번 돌려줘도 한 번만', c.give(j.id, JSON.stringify(ans)).again && c.view().찾은것.length === 2);
  c.turn('guide'); const j2 = c.take(); c.give(j2.id, JSON.stringify(ans)); t('같은 것은 다시 안 올림', c.view().찾은것.length === 2); }
{ // 가상사건 — 세 세목 모두 맞은 답·틀린 답
  const IN = { calculate_transfer_tax: { assetType: 'other', acquisitionDate: '2018-03-02', transferDate: '2026-05-06', transferPrice: 500000000, acquisitionPrice: 300000000, necessaryExpenses: 10000000 }, calculate_gift_tax: { giftAmount: 150000000, relation: '직계존속' }, calculate_inheritance_tax: { taxableEstateAmount: 1500000000, hasSpouse: true, childCount: 2 } };
  const c = mk(); for (let i = 0; i < 3; i++) { c.turn('case'); const j = c.take(); const st = JSON.parse(c.store['_무료AI밤일.json']), tool = (st.jobs[j.id] || {}).tool; if (!tool) { t('가상사건 물음이 나옴', false, [j, st.log]); break; } const r = win[ENG[tool]](IN[tool]), tax = r.산출세액 === undefined ? r.산출세액_할증후 : r.산출세액; const n0 = c.view().찾은것.length;
    t(tool + ' 물음', !!j.id && /시험 조문/.test(j.payload)); const ok = { 도구: tool, 입력: IN[tool], 답: { 과세표준: r.과세표준, 산출세액: tax } };
    c.give(j.id, JSON.stringify([ok, { ...ok, 답: { 산출세액: tax + 5000 }, 풀이: '손셈' }, { ...ok, 입력: { ...IN[tool], 없는칸: 1 } }, { ...ok, 도구: 'delete_all' }]));
    t(tool + ' 틀린 답 하나만 남김', c.view().찾은것.length === n0 + 1, c.view().기록[0]); } }
{ // 물음에 적은 칸 뜻이 계산기와 같은지 — 뜻이 어긋나면 맞는 답도 모두 「다름」으로 남는다(2026-12-24 상속 열 건·증여 한 건이 그랬음)
  const c = mk(), P = (T) => c.freeNight_casePrompt_(T, 0, '2026'), e = win.calculateInheritanceTaxJS({ taxableEstateAmount: 1500000000, hasSpouse: true, childCount: 2 });
  t('상속: 엔진이 장례비를 스스로 뺌', 1500000000 - 1000000000 - e.과세표준 === 5000000, e.과세표준);
  t('상속: 물음도 장례비를 빼기 전 금액이라 함', /장례비용은 아직 빼지 않은/.test(P('calculate_inheritance_tax')) && !/장례비용을 이미 뺀/.test(P('calculate_inheritance_tax')) && vm.runInContext('FREE_TOOLS_.calculate_inheritance_tax.조문', c).some((x) => /시행령 제9조/.test(x)));
  const G = (ok) => win.calculateGiftTaxJS({ giftAmount: 500000000, relation: '직계비속', debtAssumedAmount: 200000000, isDebtObjectivelyProven: ok }).과세표준;
  t('증여: 채무 확인 칸이 물음에 있고 계산기가 따름', /isDebtObjectivelyProven=/.test(P('calculate_gift_tax')) && G(true) === 250000000 && G(false) === 450000000, [G(true), G(false)]);
  const j = c.freeAi_joText_('법인세법 시행령', { 조: '111', 내용: '계산한 금액\n〔산식 그림 img161832761〕' }); t('법령 글의 그림 번호가 휴대전화로 안 걸림', c.aiFreeGate_(j, { mode: 'guide', law: j }).ok, j);
  t('법령 글이라도 진짜 번호 모양은 막음', !c.aiFreeGate_('물음\n\n문의 010-0000-1234', { mode: 'guide', law: '문의 010-0000-1234' }).ok); }
{ // 조문 뒤 항 번호가 붙어 다른 조문이 되지 않는지, 과세표준만 잘못 옮긴 답은 버리는지(2026-12-24 헛결과 둘)
  const c = mk(), M = (s) => c.sysAuditMaskClient_(s).text;
  t('항 번호가 조문 번호에 안 붙음', M('국세기본법 §5①은') === '국세기본법 §5(1)은' && M('종부세법 §9②⑥⑧') === '종부세법 §9(2)(6)(8)' && M('제59조의4①') === '제59조의4(1)' && M('① 결혼') === '1 결혼', [M('국세기본법 §5①은'), M('종부세법 §9②⑥⑧'), M('제59조의4①'), M('① 결혼')]);
  t('동그라미로 적은 휴대전화는 그대로 가림', !/①/.test(M('연락 010-①②③④-⑤⑥⑦⑧')) && /가림/.test(M('연락 010-①②③④-⑤⑥⑦⑧')), M('연락 010-①②③④-⑤⑥⑦⑧'));
  const T = 'calculate_transfer_tax', I = { assetType: 'presale_right', acquisitionDate: '2024-08-01', transferDate: '2026-01-15', transferPrice: 20000000000, acquisitionPrice: 12000000000, necessaryExpenses: 500000000 };
  const st = { found: [], files: {}, jobs: {}, log: [] };
  const r = c.freeNight_judge_(st, { kind: 'case', tool: T, name: '양도소득세' }, JSON.stringify([{ 도구: T, 입력: I, 답: { 과세표준: 749750000, 산출세액: 4498500000 } }, { 도구: T, 입력: I, 답: { 과세표준: 749750000, 산출세액: 449850000 } }]));
  t('과세표준만 잘못 옮긴 답은 버리고, 세액까지 다르면 남김', st.found.length === 1, r); }
{ // 고정 물음 글이 가림 검사에 스스로 걸리지 않는지(걸리면 밤일이 조용히 안 돈다)
  const c = mk(), bad = []; for (const T of vm.runInContext('Object.keys(FREE_TOOLS_)', c)) for (let n = 0; n < 15; n++) { const g = c.aiFreeGate_(c.freeNight_casePrompt_(T, n, '2026'), { mode: 'issue' }); if (!g.ok) bad.push(g.words); }
  const d = c.aiFreeGate_(c.freeNight_doc_().prompt, { mode: 'issue' }); if (!d.ok) bad.push(d.words); t('고정 물음 글 46가지가 검사를 지남', !bad.length, bad); }
{ // 고객관리에 보통 낱말과 같은 이름이 있어도 고정 물음은 나가고, 고객 글 자리에 든 이름은 막힌다
  const N = ['구찬솔', '맹도윤', '기타', '수증자', '증여재산', '배우자', '양도', '주택']; const c = mk({ files: {} }); c.freeGateNames_ = () => N; let n = 0; const kinds = {};
  for (let i = 0; i < 12; i++) { c.turn(i % 4 === 3 ? 'doc' : 'case'); const j = c.take(); if (!j.id) break; n++; const s = JSON.parse(c.store['_무료AI밤일.json']).jobs[j.id]; kinds[s.tool || s.kind] = 1; c.give(j.id, '[]'); }
  t('보통 낱말 이름이 있어도 가상사건 셋·가짜 서류가 나감', n === 12 && Object.keys(kinds).length === 4, [n, kinds, JSON.parse(c.store['_무료AI밤일.json']).log.slice(-3)]);
  const P = c.freeNight_casePrompt_('calculate_gift_tax', 0, '2026'), G = c.freeNight_guidePrompt_('');
  t('틀에 든 만큼만 뺌', c.aiFreeGate_(P, { mode: 'issue', fixed: P }).ok && !c.aiFreeGate_(P + ' 구찬솔이 받았다', { mode: 'issue', fixed: P }).ok && !c.aiFreeGate_(P + ' 기타가 받았다', { mode: 'issue', fixed: P }).ok);
  t('번호는 틀에 있어도 막음', !c.aiFreeGate_(P + ' 010-0000-1234', { mode: 'issue', fixed: P + ' 010-0000-1234' }).ok);
  t('지침 글 자리의 이름은 막음', c.aiFreeGate_(G + '지침 글이다', { mode: 'guide', fixed: G }).ok && !c.aiFreeGate_(G + '맹도윤 사례', { mode: 'guide', fixed: G }).ok); }
{ // 볼 수 없는 지침이 잇달아도 그 밤이 끝나지 않음
  const F = {}; for (let i = 0; i < 30; i++) F['h' + i] = ['없음' + i + '.md', '맞댈 조문이 없는 글']; const c = mk({ files: F }); c.lawDbIdx_ = () => ({ 법령: { 소득세법: { 이름: '소득세법', 현행: 'a' } } }); let n = 0, w = ''; // 증여·상속은 조문도 못 읽는 밤
  for (let i = 0; i < 30; i++) { const j = c.take(); if (j.stop) { w = j.why; break; } n++; c.give(j.id, '[]'); }
  t('지침과 가상사건이 연달아 막혀도 스무 번을 다 씀', n === 20, [n, w]); }
{ // 실패·한도
  const c = mk({ files: { g1: ['가.md', '소득세법 제89조 비과세를 본다.'] } }); const S = () => JSON.parse(c.store['_무료AI밤일.json']);
  c.turn('guide'); let j = c.take(); c.give(j.id, { ok: false, error: '503 붐빔', tries: 3 }); t('첫 실패는 다시 볼 것', S().files.g1.last === '다시 볼 것' && S().files.g1.at === '');
  c.turn('guide'); j = c.take(); c.give(j.id, { ok: false, error: '503 붐빔', tries: 3 }); t('두 번째 실패는 넘어감', /두 번 못 봄/.test(S().files.g1.last));
  c.turn('case'); j = c.take(); const g = c.give(j.id, { ok: false, error: '429 RESOURCE_EXHAUSTED GenerateRequestsPerDayPerProject' }); t('하루 한도면 멈춤', g.stop && c.take().stop); }
{ const c = mk(); let n = 0; for (let i = 0; i < 30; i++) { const j = c.take(); if (j.stop) break; n++; c.give(j.id, '[]'); } t('하룻밤 20번에서 멈춤', n === 20, n); }
{ const c = mk(); c.store['_무료AI밤일.json'] = '{깨짐'; const r = c.take(); t('기록이 깨졌으면 덮어쓰지 않음', r.error && c.store['_무료AI밤일.json'] === '{깨짐'); }
{ const c = mk(); c.turn('doc'); const j = c.take(); const w = '성 명\n도하람\n사망일시 2026년 1월 2일 03시 04분\n'.padEnd(100, '가'); c.give(j.id, JSON.stringify([{ 종류: '사망진단서', 글: w, 답: { 성명: '도하람' } }, { 종류: '사망진단서', 글: w, 답: { 성명: '없는이름' } }]));
  t('답이 글 안에 있는 가짜 서류만 더함', JSON.parse(c.store['_무료AI_가짜서류.json'] || '[]').length === 1); }
{ const c = mk(); c.turn('doc'); const j = c.take(); const w = '성 명\n도 하 람\n사망일시 2026년 1월 2일\n'.padEnd(100, '가'); c.give(j.id, JSON.stringify([{ 종류: '사망진단서', 글: w, 답: { 성명: '도하람' } }, { 종류: '사망진단서', 글: '짧음', 답: { 성명: '도하람' } }]));
  t('띄어 쓴 이름도 받고 버린 까닭을 남김', JSON.parse(c.store['_무료AI_가짜서류.json'] || '[]').length === 1 && /버림 1 \(글 짧음 1\)/.test(c.view().기록[0].결과), c.view().기록[0]); }
{ // 넥스 도구
  const c = mk({ reply: '2년입니다' }); let r = c.geminiAsk_({ do: 'issue', question: '의뢰인 구찬솔이 산 주택의 비과세가 되는지' }); t('이름이 들면 안 보내거나 가림', !c.sent.some((q) => /구찬솔/.test(q.payload)), r); c.sent.length = 0;
  r = c.geminiAsk_({ do: 'issue', question: '1세대 1주택자가 상속받은 주택을 먼저 팔 때 비과세를 받는지', laws: '소득세법 제89조' }); t('쟁점 물음이 나가고 답이 옴', r.ok && r.답 === '2년입니다' && c.sent.length === 1 && /2년 이상인 주택/.test(c.sent[0].payload), r); c.sent.length = 0;
  r = c.geminiAsk_({ do: 'rebut', issue: '1세대1주택 비과세 여부', conclusion: '보유기간 2년을 채워 비과세된다', laws: '소득세법 제89조' }); t('반박', r.ok && c.sent.length === 1, r); c.sent.length = 0;
  r = c.geminiAsk_({ do: 'issue', question: '연락처 010-0000-1234인 사람의 비과세 여부' }); t('번호가 나가지 않음', !c.sent.some((q) => /0000-1234/.test(q.payload)), r); c.sent.length = 0;
  t('빈 물음은 오류', !!c.geminiAsk_({ do: 'issue', question: '' }).error && !!c.geminiAsk_({ do: 'x' }).error); t('시트를 꺼 두었으면 알림', /시트/.test(mk({ props: { FREE_FLOW_SHEET_ID: '0' } }).geminiAsk_({ do: 'general', question: '최신 개정 소식' }).error)); }
{ const c = mk({ props: { FREE_FLOW_SHEET_ID: 's' }, onSleep: (s) => { const l = s[s.length - 1]; if (l && l[5] === '기다림') { l[4] = '흐름의 답'; l[5] = '됨'; } } }); c.sheet.push(['id', 'at', 'kind', 'ask', 'answer', 'state']);
  let r = c.geminiAsk_({ do: 'general', question: '=1+1 처럼 시작하는 2027년 개정 세법 소식' }); t('자동 흐름 답이 옴', r.ok && r.답 === '흐름의 답', r); t('수식으로 안 읽히게', c.sheet[1][3][0] === "'");
  r = c.geminiAsk_({ do: 'research', question: '2027년 상속세 개정 소식' }); t('조사는 번호만', r.번호 && r.상태 === '기다림', r); { const w = c.geminiAsk_({ do: 'result', id: r.번호 }); t('아직이면 아직', !!w && !w.답, w); }
  { const L = c.sheet[c.sheet.length - 1]; L[4] = 'https://docs.google.com/document/d/1abcdefghijklmnopqrstuvwxyz/edit'; c.DocumentApp = { openById: (id) => { if (id !== '1abcdefghijklmnopqrstuvwxyz') throw new Error('x'); return { getBody: () => ({ getText: () => '조사 본문' }) }; } };
    let w = c.geminiAsk_({ do: 'result', id: r.번호 }); t('조사 문서 본문을 읽어 줌', w.ok && w.답 === '조사 본문' && /docs/.test(w.문서), w); c.DocumentApp = { openById: () => { throw new Error('권한 없음'); } }; w = c.geminiAsk_({ do: 'result', id: r.번호 }); t('못 열면 못 열었다고', w.ok === false && /권한 없음/.test(w.why), w); }
  { const p = (d) => new Date(Date.now() + 9 * 3600000 - d).toISOString().replace(/\D/g, '').slice(2, 14), row = (d, a) => ['R' + p(d) + '11', '', '조사', '물음 글', a, a ? '됨' : '기다림'];
    const d = mk({ props: { FREE_FLOW_SHEET_ID: 's' } }); d.sheet.push(['id', 'at', 'kind', 'ask', 'answer', 'state'], row(20000, '')); let w = d.geminiAsk_({ do: 'research', question: '2027년 증여세 개정 소식' }); t('앞 조사가 답 전이면 새 줄 안 넣음', w.보냄 === false && d.sheet.length === 2, w);
    d.sheet[1] = row(400000, ''); w = d.geminiAsk_({ do: 'research', question: '2027년 증여세 개정 소식' }); t('조사는 7분 지나도 기다림', w.보냄 === false && d.sheet.length === 2, w); d.sheet[1] = row(1900000, ''); w = d.geminiAsk_({ do: 'research', question: '2027년 증여세 개정 소식' }); t('30분 넘게 답이 없으면 넣음', !!w.번호 && d.sheet.length === 3, w);
    d.sheet.splice(1, 2, row(20000, '답')); w = d.geminiAsk_({ do: 'research', question: '2027년 증여세 개정 소식' }); t('앞 답이 왔으면 넣음', !!w.번호 && d.sheet.length === 3, w); }
  { const d = mk({ props: { FREE_FLOW_SHEET_ID: 's' } }); d.sheet.push(['id', 'at', 'kind', 'ask', 'answer', 'state'], ['Q26122416000011', '', '물음', '가 물음', '가 답. 나 답.', ''], ['Q26122416000022', '', '물음', '나 물음', '가 답. 나 답.', ''], ['Q26122416000033', '', '물음', '다 물음', '다 답', '']);
    const a = d.geminiAsk_({ do: 'result', id: 'Q26122416000011' }), b = d.geminiAsk_({ do: 'result', id: 'Q26122416000033' }); t('섞인 답은 안 쓰고 제 답은 씀', a.ok === false && !a.답 && b.ok && b.답 === '다 답', [a, b]); }
  const n = c.sheet.length; r = c.geminiAsk_({ do: 'general', question: '의뢰인 구찬솔의 최신 소식' }); t('이름 든 물음은 시트에 안 적음', r.보냄 === false && c.sheet.length === n, r); }
{ const c = mk({}); const o = c.freeNight_read_({ 도구: 'calculate_gift_tax', 차이: [{ 칸: '산출세액', 답: 1000000, 계산기: 970000 }], 입력: { giftAmount: 100000000, relation: '직계존속', isMinor: false, giftDate: '2026-12-01' } });
  t('화면 글에 코드 이름이 안 남음', o.차이 === '산출세액: 제미니 1,000,000원 / 계산기 970,000원' && !/[a-zA-Z{"]/.test(o.입력) && /증여재산가액 100,000,000/.test(o.입력) && !o.도구, o); }
console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
