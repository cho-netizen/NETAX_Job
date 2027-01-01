// ============================================================================
// [2026-12-24 무료 제미니로 하는 일] 세무사님 「권장대로 만들자」 — 계획서 총괄관리자/_기록/제미나이_활용극대화_전체계획서_20261224.html
//   무료2 쟁점만 떼어 묻기 · 무료3 검토 논리 반박 → 넥스 도구 gemini_ask(do=issue·rebut)
//   무료7 가짜 서류 글 · 무료8 지침을 법령 원문·계산기와 맞대기 · 무료9 가상사건 풀이와 계산기 맞대기 → 밤일(작은 서버 cloudrun-free가 부름)
//   흐름1 이름 뺀 물음 · 흐름2 최신 자료 조사(워크스페이스 자동 흐름) → gemini_ask(do=general·research), 물음과 답은 시트 한 장으로 오감
// 지키는 줄
//   · 고객 자료는 어느 길로도 나가지 않는다 — 보내기 전에 이름·주소·번호를 빼고(freeGateBlur_) 보내기 직전에 한 번 더 막는다(aiFreeGate_).
//   · 답은 모두 「의견」이다. 장부·세액·지침을 바꾸는 코드를 여기에 두지 않는다. 찾은 것은 목록에만 남긴다.
//   · 돈 드는 길로 저절로 넘어가지 않는다 — 무료 한도에 닿으면 밤일은 그날 멈추고, 낮에 묻는 것은 다른 무료 길로만 넘어간다(freeBackup_).
// 이 파일은 「⑦ 가림 검사」 묶음(tools/build-lazy.js gate)에 든다 — 최상위 선언은 줄 맨 앞에서 시작할 것.
// ============================================================================
const FREE_SA_ = 'nex-free@netax-job.iam.gserviceaccount.com'; // 작은 서버(cloudrun-free)의 구글 서비스 계정 — 이 계정의 표만 받는다
const FREE_AUD_ = 'https://job.netax.kr/free';
const FREE_STATE_FILE_ = '_무료AI밤일.json';     // 총괄관리자/_점검리포트
const FREE_DOCS_FILE_ = '_무료AI_가짜서류.json'; // 〃 — tools/fake-docs-check.js --more 로 GAS 읽기를 시험
const FREE_NIGHT_MAX_ = 20;                      // 하룻밤에 묻는 수
const FREE_PART_ = 24000;                        // 지침 한 조각 글자 수
const FREE_LAW_MAX_ = 60000;                     // 붙이는 조문 글자 수 합
const FREE_TOKENS_ = 16000;                      // 생각하는 모델이라 넉넉히(작으면 답이 끊긴다)
const FREE_DIFF_ = 10;                           // 이 금액(원) 넘게 다르면 어긋남
const FREE_KEEP_ = 200;                          // 찾은 것 목록에 남기는 수
const FREE_FLOW_SHEET_ = '1QHDCbhzcSBUOmyhxV3GMlfUWN9TY1FWVco3_BAo35dA'; // 자동 흐름 둘이 지켜보는 시트(스크립트 속성 FREE_FLOW_SHEET_ID가 있으면 그것, 0이면 끔)
const FREE_FLOW_TAB_ = '넥스물음';
const FREE_FLOW_HEAD_ = ['id', 'at', 'kind', 'ask', 'answer', 'state']; // 번호·때·종류·물음·답·상태 — 한글로 두면 자동 흐름이 칸을 서로 헷갈린다(2026-12-24 확인)
const FREE_FLOW_GAP_ = { '물음': 180000, '조사': 1800000 };                   // 앞 물음의 답이 안 왔으면 이만큼은 새 줄을 넣지 않는다 — 두 줄이 함께 바뀌면 흐름이 답을 섞는다(〃)
// 밤일 차례 — 한 바퀴 열 번에 지침 다섯·가상사건 넷·가짜 서류 하나
const FREE_TURN_ = ['guide', 'case', 'guide', 'case', 'guide', 'doc', 'guide', 'case', 'guide', 'case'];
// 가상사건을 풀릴 계산기 셋 — 칸은 자주 쓰는 것만(설명은 짧게). 세법 값은 적지 않는다: 조문 원문을 붙여 준다.
const FREE_TOOLS_ = {
  calculate_transfer_tax: { 이름: '양도소득세', 조문: ['소득세법 제55조', '소득세법 제95조', '소득세법 제103조', '소득세법 제104조'],
    칸: { assetType: 'house(주택)·presale_right(분양권)·other(그 밖 부동산)', acquisitionDate: '취득일 YYYY-MM-DD', transferDate: '양도일 YYYY-MM-DD', transferPrice: '양도가액(원)', acquisitionPrice: '취득가액(원)', necessaryExpenses: '필요경비(원)', isUnregisteredTransfer: '미등기양도면 true' },
    필수: ['assetType', 'acquisitionDate', 'transferDate', 'transferPrice', 'acquisitionPrice', 'necessaryExpenses'], 산출: ['산출세액'],
    조건: '1세대1주택·다주택·조정대상지역·비사업용토지·감면은 없는 보통 물건으로 하고, 양도일은 올해로 하라.' },
  calculate_gift_tax: { 이름: '증여세', 조문: ['상속세및증여세법 제26조', '상속세및증여세법 제47조', '상속세및증여세법 제53조', '상속세및증여세법 제55조', '상속세및증여세법 제56조', '상속세및증여세법 제57조'],
    칸: { giftAmount: '증여재산가액(원)', relation: '배우자·직계존속·직계비속·기타친족·기타(수증자에게 증여자가 누구인가)', isMinor: '수증자가 미성년자면 true', debtAssumedAmount: '수증자가 떠안은 채무(원)', isDebtObjectivelyProven: '그 채무가 증빙으로 객관적으로 확인되면 true, 아니면 false', priorGiftAmount: '10년 안 같은 사람에게 받은 증여(원)', giftDate: '증여일 YYYY-MM-DD' },
    필수: ['giftAmount', 'relation'], 산출: ['산출세액', '산출세액_할증후'], 조건: '혼인·출산 공제와 세대생략은 넣지 말라. 채무를 넣으면 채무 확인 여부도 꼭 넣고, 배우자·직계존비속 사이면 제47조 제3항에 따라 뺄지는 그 조문대로 하라.' },
  calculate_inheritance_tax: { 이름: '상속세', 조문: ['상속세및증여세법 제14조', '상속세및증여세법시행령 제9조', '상속세및증여세법 제18조', '상속세및증여세법 제19조', '상속세및증여세법 제20조', '상속세및증여세법 제21조', '상속세및증여세법 제22조', '상속세및증여세법 제24조', '상속세및증여세법 제25조', '상속세및증여세법 제26조'],
    칸: { taxableEstateAmount: '상속재산에서 공과금과 채무만 뺀 금액(원, 장례비용은 아직 빼지 않은 금액)', hasSpouse: '배우자가 있으면 true', childCount: '자녀 수', elderlyHeirCount: '65세 이상 상속인 수(배우자 뺌)', netFinancialAssets: '순금융재산(원)' },
    필수: ['taxableEstateAmount', 'hasSpouse', 'childCount'], 산출: ['산출세액'], 조건: '장례비용은 증빙이 없는 것으로 보고 시행령 제9조가 정한 가장 적은 금액을 먼저 빼고 셈하라. 배우자가 있으면 배우자가 실제 받은 재산은 없는 것으로 하라(최소 공제만). 감정평가수수료·가업·영농·동거주택은 없다.' },
};

// ── 무료 제미니 하나 ─────────────────────────────────────────────
function freeAi_entry_() {
  return (typeof AI_REGISTRY_ !== 'undefined' ? AI_REGISTRY_ : []).filter(function (e) { return e.provider === 'gemini' && e.clientData === false; })[0] || null;
}
function freeAi_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function freeAi_quota_(err) { return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(String(err || '')) && /day|daily|PerDay|하루/i.test(String(err || '')); }

// ── [2026-12-30] 막힐 때의 예비 AI(넥스 AI 활용 계획서 라-2) ─────────────────────────
//  차례: 늘 쓰는 무료 제미니 → 다른 무료 제미니 모델(한도는 모델마다 따로) → Cloudflare Workers AI 하나. 회사를 더 늘리지 않는다.
//  · Cloudflare로는 팀 일(team — 사건이 걸린 지시는 NexOrderWays.js가 미리 넥스로 돌림)만 간다. 쟁점·반박은 고객 사건에서 떼어 낸 글이라 구글 안에서만 돈다.
//  · 보낼 때마다 aiAskMany_의 가림 검사를 다시 지난다. 검사에 걸리면 거기서 끝 — 다음 AI로도 넘기지 않는다.
//  · Cloudflare 열쇠 둘(CF_ACCOUNT_ID·CF_AI_TOKEN) 가운데 하나라도 없으면 그 길은 없는 것과 같다. 끄기: 스크립트 속성 FREE_BACKUP=0(예비 모두), 열쇠 지우기(Cloudflare만).
const FREE_BACKUP_GEMINI_ = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']; // 공식 값표에서 무료 등급이 있는 것(2026-12-30 확인)
// 값: 공식 값표 100만 토큰에 뉴런 9,091(넣는 글)·27,273(나오는 글). Cloudflare는 넣은 글을 학습에 쓰지 않고 남기지 않는다(공식 「Data usage」, 〃 확인)
const FREE_CF_ = { id: 'cloudflare', name: 'Cloudflare Workers AI', provider: 'cloudflare', model: '@cf/google/gemma-4-26b-a4b-it', keyProp: 'CF_AI_TOKEN', accountProp: 'CF_ACCOUNT_ID', clientData: false, inN: 9091, outN: 27273 };
const FREE_CF_STOP_ = 9000;    // 하루 무료 1만 뉴런 앞에서 멈춘다(세계시 0시 = 우리 아침 9시에 새로 셈)
const FREE_CF_TOKENS_ = 8000;  // 생각하는 모델이라 답 자리를 넉넉히
const FREE_CF_PROP_ = 'FREE_CF_USE'; // 쓴 양 {d, n(뉴런), c(번), stop, past:[지난 14일]}
const FREE_BACKUP_MS_ = 150000; // 여기까지 걸렸으면 다음 AI로 넘기지 않는다(예약 실행 6분 안에 끝나게)

function freeBackup_on_() { return String(PropertiesService.getScriptProperties().getProperty('FREE_BACKUP') || '').trim() !== '0'; }
// 막힌 것인가 — 한도(429)·붐빔·모델 없음(404). 열쇠가 틀린 것(400·401·403)은 막힌 게 아니라 고칠 일이라 넘기지 않고 그대로 알린다
function freeBackup_stuck_(r) { return !!r && !r.ok && !r.gate && (r.code === 429 || r.code === 404 || r.code >= 500 || /quota|exhaust|RESOURCE_EXHAUSTED/i.test(r.error) || sysAuditAiTransient_(r.error)); }
function freeCf_ready_() { const p = PropertiesService.getScriptProperties(); return !!p.getProperty(FREE_CF_.keyProp) && /^[0-9a-f]{32}$/i.test(String(p.getProperty(FREE_CF_.accountProp) || '').trim()); }
function freeCf_day_() { return new Date().toISOString().slice(0, 10); }
function freeCf_neurons_(inTok, outTok) { return Math.ceil((inTok * FREE_CF_.inN + outTok * FREE_CF_.outN) / 1e6); }
// 쓴 양 기록을 잠그고 고친다. 잠금을 못 얻거나 기록이 깨졌으면 예외 — 부른 쪽은 보내지 않는다(셀 수 없으면 쓰지 않는다)
function freeCf_use_(fn) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) throw new Error('쓴 양 기록이 바쁨');
  try {
    const p = PropertiesService.getScriptProperties(), raw = p.getProperty(FREE_CF_PROP_), today = freeCf_day_();
    let u = raw ? JSON.parse(raw) : { d: today, n: 0, c: 0, past: [] };
    if (!u || typeof u.n !== 'number' || !isFinite(u.n)) throw new Error('쓴 양 기록이 깨짐');
    if (u.d !== today) u = { d: today, n: 0, c: 0, past: [{ d: u.d, n: u.n, c: u.c }].concat(u.past || []).slice(0, 14) };
    const out = fn(u); p.setProperty(FREE_CF_PROP_, JSON.stringify(u)); return out;
  } finally { lock.releaseLock(); }
}
// 보내기 전에 가장 많이 들 만큼(한 글자 2토큰·답 자리 끝까지)을 먼저 적고, 답이 오면 실제 쓴 만큼으로 고친다. 쓴 양을 모르면 먼저 적은 대로 둔다
function freeCf_ask_(prompt, opt) {
  const no = function (why) { return { ai: FREE_CF_.id, name: FREE_CF_.name, ok: false, text: '', error: why }; }, hold = freeCf_neurons_(prompt.length * 2, FREE_CF_TOKENS_);
  let day = '', full = '';
  const g = aiFreeGate_(prompt, opt); if (!g.ok) return Object.assign(no('가림 검사에서 막음 — ' + g.why), { gate: true }); // 막힐 글로 몫을 잡아 두지 않게 먼저 본다(aiAskMany_가 보내기 직전 또 봄)
  try { full = freeCf_use_(function (u) { if (u.stop) return u.stop; if (u.n + hold > FREE_CF_STOP_) return '오늘 무료 몫(' + FREE_CF_STOP_ + '뉴런)에 닿음'; u.n += hold; u.c++; day = u.d; return ''; }); }
  catch (e) { return no('Cloudflare에 보내지 않음 — ' + String(e && e.message || e).slice(0, 80)); }
  if (full) return no('Cloudflare에 보내지 않음 — ' + full);
  let r; try { r = aiAskMany_([FREE_CF_], prompt, FREE_CF_TOKENS_, opt)[0] || Object.assign(no('Cloudflare 열쇠를 읽지 못함'), { code: 400 }); } catch (e) { r = no('Cloudflare 연결 실패: ' + String(e && e.message || e).replace(/accounts\/\w+/g, 'accounts/…').slice(0, 100)); }
  const U = r.usage || {}, a = Number(U.prompt_tokens), b = Number(U.completion_tokens), refused = r.gate || (r.code >= 400 && r.code < 500 && r.code !== 408);
  const real = refused ? 0 : a > 0 && b >= 0 ? freeCf_neurons_(a, b) : hold;
  try { freeCf_use_(function (u) { if (u.d === day) u.n = Math.max(0, u.n - hold + real); if (r.code === 429 && /daily free|10,?000 neurons/i.test(r.error)) u.stop = 'Cloudflare가 하루 무료 몫을 다 썼다고 답함'; }); } catch (e) { console.error('Cloudflare 쓴 양을 고쳐 적지 못함(많이 잡힌 채 둠): ' + (e && e.message || e)); }
  return r;
}
// 막힌 첫 답을 받아 다음 길로. 되는 답이 있으면 그것, 없으면 첫 답을 그대로 돌려준다(오류 글이 예전과 같게)
function freeBackup_(first, base, prompt, opt, team, t0) {
  if (!freeBackup_stuck_(first) || !freeBackup_on_()) return first;
  for (let i = 0; i < FREE_BACKUP_GEMINI_.length; i++) {
    const m = FREE_BACKUP_GEMINI_[i]; if (m === base.model) continue;
    if (Date.now() - t0 > FREE_BACKUP_MS_) return first;
    let r = null; try { r = aiAskMany_([Object.assign({}, base, { id: m, name: '무료 제미니(' + m + ')', model: m })], prompt, FREE_TOKENS_, opt)[0]; } catch (e) { console.error('예비 제미니 연결 실패: ' + m); }
    if (r && (r.ok || r.gate)) return r;
  }
  if (!team || !freeCf_ready_() || Date.now() - t0 > FREE_BACKUP_MS_) return first;
  const c = freeCf_ask_(prompt, opt);
  if (c.ok || c.gate) return c;
  console.error('예비 AI도 못 함: ' + c.error);
  return first;
}

// ── 조문 원문(정비본) — 「소득세법 제55조」 같은 글을 받아 원문을 이어 붙인다. 못 찾은 것은 missing으로 돌려준다 ─────
function freeAi_law_(text, max) {
  const cites = [], seen = {}, out = [], missing = [];
  String(text || '').split('\n').forEach(function (l) { sysAuditCitations_(l).forEach(function (c) { const k = c.key + '|' + c.jo; if (!seen[k]) { seen[k] = 1; cites.push(c); } }); });
  if (!cites.length) return { text: '', used: [], missing: [], left: 0 };
  const idx = lawDbIdx_(), docs = {}; let size = 0, left = 0; const used = [];
  if (!idx || !idx.법령) return { text: '', used: [], missing: cites.map(function (c) { return c.label || c.raw; }), left: 0 };
  cites.forEach(function (c) {
    const name = String(c.label || c.raw || (c.key + ' 제' + c.jo + '조'));
    if (size >= (max || FREE_LAW_MAX_)) { left++; return; }
    try {
      if (!(c.key in docs)) {
        const L = idx.법령[c.key], fid = L && lawDbIds_(idx, c.key)[L.현행];
        docs[c.key] = fid ? JSON.parse(Utilities.ungzip(DriveApp.getFileById(fid).getBlob().setContentType('application/x-gzip')).getDataAsString('UTF-8')) : null;
      }
      const d = docs[c.key], a = d && (d.조 || []).filter(function (x) { return String(x.조) === String(c.jo); })[0];
      if (!a) { missing.push(name); return; }
      const t = freeAi_joText_((idx.법령[c.key].이름 || c.key), a);
      if (size + t.length > (max || FREE_LAW_MAX_)) { left++; return; }
      size += t.length; out.push(t); used.push(name);
    } catch (e) { missing.push(name); }
  });
  return { text: out.length ? '\n\n=== 법령 원문(지금 시행판) ===\n' + out.join('\n\n') : '', used: used, missing: missing, left: left };
}
function freeAi_joText_(law, a) {
  const L = ['【' + law + ' 제' + String(a.조).replace(/의(\d+)$/, '조의$1').replace(/^(\d+)$/, '$1조') + (a.제목 ? '(' + a.제목 + ')' : '') + '】'];
  if (a.내용) L.push(a.내용);
  (a.항 || []).forEach(function (h) {
    if (h.내용) L.push(h.내용);
    (h.호 || []).forEach(function (o) { if (o.내용) L.push('  ' + o.내용); (o.목 || []).forEach(function (m) { L.push('    ' + (typeof m === 'string' ? m : (m.내용 || ''))); }); });
  });
  return L.join('\n').replace(/〔산식 그림[^〕]*〕/g, '〔산식 그림〕'); // 그림 번호(img161832761)가 휴대전화 번호 모양이라 가림 검사에 걸려 그 지침을 못 묻던 것
}

// ── 답 꺼내기 ───────────────────────────────────────────────────
function freeAi_json_(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, '');
  const s = t.search(/[\[{]/); if (s < 0) return null;
  const close = t.charAt(s) === '[' ? ']' : '}', e = t.lastIndexOf(close); if (e < s) return null;
  try { return JSON.parse(t.slice(s, e + 1)); } catch (x) { return null; }
}
function freeAi_flat_(s) { return String(s || '').replace(/[\s"'「」『』“”‘’*_`#>|]/g, ''); }
// 원문에 그 글이 정말 있나(띄어쓰기·꾸밈 빼고) — 없으면 지어낸 것으로 보고 버린다
function freeAi_has_(whole, part) { const p = freeAi_flat_(part); return p.length >= 8 && freeAi_flat_(whole).indexOf(p) >= 0; }
function freeAi_num_(v) { if (typeof v === 'number') return isFinite(v) ? v : null; const m = String(v == null ? '' : v).replace(/[,\s원]/g, ''); return /^-?\d+(\.\d+)?$/.test(m) ? Number(m) : null; }

// 계산기로 셈해 견준다 — {ok:false,why} 견주지 못함 / {ok:true,same,diff:[{칸,답,계산기}]}
function freeAi_engine_(tool, input, answer) {
  const T = FREE_TOOLS_[tool]; if (!T) return { ok: false, why: '모르는 계산기 ' + String(tool).slice(0, 40) };
  if (!input || typeof input !== 'object') return { ok: false, why: '넣을 값 없음' };
  const extra = Object.keys(input).filter(function (k) { return !(k in T.칸); });
  if (extra.length) return { ok: false, why: '안 준 칸을 씀: ' + extra.slice(0, 3).join(', ') };
  const lack = T.필수.filter(function (k) { return input[k] === undefined || input[k] === null || input[k] === ''; });
  if (lack.length) return { ok: false, why: '빠진 칸: ' + lack.join(', ') };
  const r = nxEngineTool_(tool, input);
  if (!r || r.error) return { ok: false, why: '계산기: ' + String(r && r.error || '결과 없음').slice(0, 120) };
  const diff = []; let n = 0;
  [['과세표준', ['과세표준']], ['산출세액', T.산출]].forEach(function (p) {
    const a = freeAi_num_(answer && answer[p[0]]); if (a === null) return;
    const vals = p[1].map(function (k) { return freeAi_num_(r[k]); }).filter(function (x) { return x !== null; });
    if (!vals.length) return;
    n++;
    if (!vals.some(function (v) { return Math.abs(v - a) <= FREE_DIFF_; })) diff.push({ 칸: p[0], 답: a, 계산기: vals[vals.length - 1] });
  });
  return n ? { ok: true, same: !diff.length, diff: diff } : { ok: false, why: '견줄 숫자 없음' };
}

// ── 밤일: 물음 만들기 ────────────────────────────────────────────
function freeNight_blank_() { return { files: {}, jobs: {}, found: [], log: [], turn: 0, caseTurn: 0, day: { date: '', n: 0, stop: '' } }; }
function freeNight_load_() {
  const folder = sysAuditReportFolder_(); if (!folder) throw new Error('총괄관리자/_점검리포트 폴더를 찾지 못함');
  const raw = readFileIfExists_(folder, FREE_STATE_FILE_);
  if (!raw) return { folder: folder, st: freeNight_blank_() };
  let j; try { j = JSON.parse(raw); } catch (e) { throw new Error(FREE_STATE_FILE_ + ' 읽기 실패 — 덮어쓰지 않고 멈춤'); } // 깨진 채 빈 것으로 덮으면 기록이 사라진다
  return { folder: folder, st: Object.assign(freeNight_blank_(), j) };
}
function freeNight_save_(folder, st) {
  st.found = st.found.slice(-FREE_KEEP_); st.log = st.log.slice(-120);
  writeFileOverwrite_(folder, FREE_STATE_FILE_, JSON.stringify(st), 'application/json');
}
function freeNight_log_(st, kind, what, result) { st.log.push({ at: sysAuditNow_(), 일: kind, 대상: String(what || '').slice(0, 80), 결과: String(result || '').slice(0, 160) }); }

// 볼 지침 목록 — 업무관리자 맨 위의 지침과 의뢰서템플릿(시스템 전용 「_」 파일은 뺌)
function freeNight_files_() {
  const bm = getBusinessManagerFolder_(), out = []; if (!bm) return out;
  const add = function (folder, pre) {
    const it = folder.getFiles();
    while (it.hasNext()) { const f = it.next(), n = f.getName(); if (/\.(md|txt)$/i.test(n) && n.charAt(0) !== '_') out.push({ id: f.getId(), name: pre + n, mod: f.getLastUpdated().getTime() }); }
  };
  add(bm, '');
  const t = bm.getFoldersByName('의뢰서템플릿'); if (t.hasNext()) add(t.next(), '의뢰서템플릿/');
  return out;
}
// 가장 오래 안 본 것부터. 보던 파일의 다음 조각이 남았으면 그것 먼저
function freeNight_pick_(files, seen) {
  const half = files.filter(function (f) { return seen[f.id] && seen[f.id].next > 0; });
  if (half.length) return half[0];
  return files.slice().sort(function (a, b) { return ((seen[a.id] || {}).at || '').localeCompare((seen[b.id] || {}).at || '') || a.name.localeCompare(b.name); })[0] || null;
}
function freeNight_guide_(st) {
  const files = freeNight_files_();
  for (let tries = 0; tries < 4; tries++) {
    const f = freeNight_pick_(files, st.files); if (!f) return null;
    const rec = st.files[f.id] = Object.assign({ name: f.name, next: 0 }, st.files[f.id] || {}); rec.name = f.name;
    const raw = DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, '');
    const start = rec.next * FREE_PART_, piece = raw.slice(start, start + FREE_PART_), more = raw.length > start + FREE_PART_;
    rec.at = new Date().toISOString();
    const law = freeAi_law_(piece), m = sysAuditMaskClient_(piece);
    rec.next = more ? rec.next + 1 : 0;
    if (!law.used.length || m.blocked) { // 맞댈 조문이 없거나 가려도 남는 글이 있으면 묻지 않고 넘어간다
      if (!more) rec.last = m.blocked ? '보내지 않음(가림 검사)' : '맞댈 조문 없음';
      freeNight_log_(st, '지침', f.name, m.blocked ? '보내지 않음 — 가림 검사' : '맞댈 조문 없음'); continue;
    }
    return { kind: 'guide', file: f.id, part: Math.floor(start / FREE_PART_), name: f.name, text: m.text, law: law.text, mode: 'guide', prompt: freeNight_guidePrompt_(m.text) };
  }
  return null;
}
function freeNight_guidePrompt_(text) {
  const cal = Object.keys(FREE_TOOLS_).map(function (t) { const T = FREE_TOOLS_[t]; return '- ' + t + '(' + T.이름 + '): ' + Object.keys(T.칸).map(function (k) { return k + '=' + T.칸[k]; }).join(' / '); }).join('\n');
  return '아래 「지침 글」을 맨 끝에 붙인 「법령 원문」과 한 문장씩 맞대어, 원문과 어긋나는 문장만 찾아라.\n'
    + '규칙: ① 원문에 없는 내용이라는 까닭만으로는 적지 말고, 원문과 반대이거나 숫자·기한·요건이 다를 때만 적어라. ② 예전 연도·경과조치를 설명하는 문장은 빼라. ③ 「문장」은 지침 글에서, 「원문」은 법령 원문에서 글자 그대로 베껴라. ④ 자신이 없으면 적지 마라.\n'
    + '그리고 지침 글에 금액으로 끝까지 계산한 보기가 있으면, 아래 계산기 칸으로 옮길 수 있는 것만 「계산예」에 적어라(지침이 적은 과세표준·산출세액을 답으로).\n' + cal + '\n'
    + '답은 JSON 하나만: {"어긋남":[{"문장":"","조문":"","원문":"","다른점":""}],"계산예":[{"도구":"","입력":{},"답":{"과세표준":0,"산출세액":0},"문장":""}]} — 없으면 빈 배열.\n\n=== 지침 글 ===\n' + text;
}
function freeNight_case_(st) {
  const names = Object.keys(FREE_TOOLS_), tool = names[st.caseTurn % names.length], T = FREE_TOOLS_[tool], turn = st.caseTurn; st.caseTurn++;
  const law = freeAi_law_(T.조문.join('\n'));
  if (!law.used.length) { freeNight_log_(st, '가상사건', T.이름, '조문 원문을 못 읽음'); return null; }
  return { kind: 'case', tool: tool, name: T.이름, law: law.text, mode: 'issue', prompt: freeNight_casePrompt_(tool, turn, freeAi_today_().slice(0, 4)) };
}
function freeNight_casePrompt_(tool, turn, year) {
  const T = FREE_TOOLS_[tool];
  const hard = ['공제 또는 세율 구간의 경계에 바로 걸리는 금액', '흔한 금액', '아주 큰 금액', '공제하고 나면 과세표준이 아주 작은 금액', '기간 또는 나이의 경계에 걸리는 경우'][Math.floor(turn / 3) % 5];
  return T.이름 + ' 연습 문제 다섯을 가상으로 만들고 풀어라. 실제 사람이나 물건이 아니라 가상의 값만 쓰고, 이름이나 주소는 적지 마라. 이번에는 「' + hard + '」 중심으로 만들어라. 올해는 ' + year + '년이다.\n'
    + '맨 끝에 붙인 「법령 원문」만 근거로 과세표준과 산출세액(세액공제·가산세 전)을 원 단위까지 손으로 셈하라. ' + T.조건 + '\n'
    + '입력 칸은 이것만 쓴다: ' + Object.keys(T.칸).map(function (k) { return k + '=' + T.칸[k]; }).join(' / ') + '\n꼭 넣을 칸: ' + T.필수.join(', ') + '\n'
    + '답은 JSON 배열 하나만: [{"도구":"' + tool + '","입력":{},"답":{"과세표준":0,"산출세액":0},"풀이":"조문과 함께 두세 줄"}]';
}
// 가짜 서류 글 — 고객 서류가 아니라 지어낸 글. GAS 읽기 시험(tools/fake-docs-check.js --more)의 재료
function freeNight_doc_() {
  return { kind: 'doc', name: '가짜 서류', law: '', mode: 'issue', prompt: '우리나라 관청·병원·중개업소 서류를 스캔해서 글자로 뽑은 것처럼 보이는 시험 재료로 쓸 글을 네 개 만들어라. 종류는 「사망진단서」 둘과 「매매계약서」 둘이다.\n'
    + '기관마다 칸 차례와 띄어쓰기가 다른 것을 살려, 칸 이름과 값이 다른 줄로 갈라지거나 순서가 뒤섞이게 하라. 글은 하나마다 200자 넘게 쓰고, 「답」의 이름은 그 글에 적은 이름과 똑같이 적어라. 사람 이름은 모두 가상의 이름으로 하고, 주민등록번호·전화번호·계좌번호·번지수는 「(지움)」이라고만 적어라.\n'
    + '답은 JSON 배열 하나만: [{"종류":"사망진단서","글":"","답":{"성명":""}},{"종류":"매매계약서","글":"","답":{"매도인":"","매수인":""}}]' };
}
function freeNight_make_(st) {
  // 막히거나 맞댈 것이 없으면 다음 차례로 — 한 번 막혔다고 그 밤을 끝내지 않는다(차례 네 바퀴 또는 100초까지)
  const t0 = Date.now();
  for (let i = 0; i < FREE_TURN_.length * 4 && Date.now() - t0 < 100000; i++) {
    const k = FREE_TURN_[st.turn % FREE_TURN_.length]; st.turn++;
    if (typeof gm_nightOn_ === 'function' && !gm_nightOn_(k)) continue; // [2027-01-01] 설정 「제미나이 자문」에서 끄신 밤일
    const j = k === 'guide' ? freeNight_guide_(st) : k === 'case' ? freeNight_case_(st) : freeNight_doc_();
    if (!j) continue;
    const g = aiFreeGate_(j.prompt + j.law, { mode: j.mode, law: j.law, fixed: j.kind === 'guide' ? freeNight_guidePrompt_('') : j.prompt }); // 가상사건·가짜 서류 물음은 통째로 코드가 지은 글
    if (!g.ok) { freeNight_log_(st, j.kind, j.name, '보내지 않음 — ' + g.why); if (j.file && st.files[j.file]) st.files[j.file].last = '보내지 않음(가림 검사)'; continue; }
    return j;
  }
  return null;
}

// ── 밤일: 답 맞대기 — 어긋난 것만 남긴다(지침·계산기는 안 고침) ────────────────────────
function freeNight_judge_(st, job, text) {
  const j = freeAi_json_(text), at = sysAuditNow_(); let kept = 0, dropped = 0, same = 0;
  if (!j) return '답을 읽지 못함(JSON 아님)';
  const keep = function (o) {
    const key = [o.종류, o.대상, freeAi_flat_(o.문장 || JSON.stringify(o.입력 || '')).slice(0, 80)].join('|');
    if (st.found.some(function (x) { return x.key === key; })) { same++; return; } // 이미 올린 것은 다시 안 올림
    st.found.push(Object.assign({ key: key, at: at }, o)); kept++;
  };
  const calc = function (c, kind, target) {
    const r = freeAi_engine_(c && c.도구, c && c.입력, c && c.답);
    if (!r.ok) { dropped++; return; }
    if (r.same) { same++; return; }
    // 산출세액은 같은데 과세표준만 다르면 답이 스스로 어긋난 것(옮겨 적다 자릿수를 빠뜨림) — 계산기 의심거리가 아니다
    if (c.답 && +c.답.산출세액 > 0 && !r.diff.some(function (d) { return d.칸 === '산출세액'; })) { dropped++; return; }
    keep({ 종류: kind, 대상: target, 도구: c.도구, 입력: c.입력, 차이: r.diff, 문장: String(c.문장 || '').slice(0, 300), 풀이: String(c.풀이 || '').slice(0, 600) });
  };
  if (job.kind === 'guide') {
    ([].concat(j.어긋남 || [])).forEach(function (x) {
      if (!x || !freeAi_has_(job.text, x.문장) || !freeAi_has_(job.law, x.원문)) { dropped++; return; }
      keep({ 종류: '지침↔법령', 대상: job.name, 문장: String(x.문장).slice(0, 400), 조문: String(x.조문 || '').slice(0, 80), 원문: String(x.원문).slice(0, 500), 다른점: String(x.다른점 || '').slice(0, 300) });
    });
    ([].concat(j.계산예 || [])).forEach(function (c) { if (c && freeAi_has_(job.text, c.문장)) calc(c, '지침↔계산기', job.name); else dropped++; });
    if (st.files[job.file]) st.files[job.file].fail = 0;
    if (st.files[job.file]) st.files[job.file].last = kept ? '어긋남 의견 ' + kept : '어긋남 없음';
  } else if (job.kind === 'case') {
    ([].concat(j || [])).forEach(function (c) { if (c && c.도구 === job.tool) calc(c, '가상사건↔계산기', job.name); else dropped++; });
  } else return '';
  return '남김 ' + kept + ' · 같음 ' + same + ' · 버림 ' + dropped;
}
function freeNight_docs_(folder, text) {
  const j = freeAi_json_(text); if (!Array.isArray(j)) return '답을 읽지 못함(JSON 아님)';
  const raw = readFileIfExists_(folder, FREE_DOCS_FILE_); let old = [];
  if (raw) { try { old = JSON.parse(raw); } catch (e) { return FREE_DOCS_FILE_ + ' 읽기 실패 — 덮어쓰지 않음'; } }
  const why = {}, no = function (w) { why[w] = (why[w] || 0) + 1; return false; };
  const ok = j.filter(function (d) {
    if (!d || !/^(사망진단서|매매계약서)$/.test(d.종류)) return no('종류 다름');
    if (String(d.글 || '').length < 80) return no('글 짧음');
    if (!d.답 || typeof d.답 !== 'object') return no('답 없음');
    const v = Object.keys(d.답).map(function (k) { return String(d.답[k] || ''); }).filter(Boolean);
    const flat = freeAi_flat_(d.글); // 서류처럼 「홍 길 동」으로 띄어 쓴 이름도 같은 이름이다
    return v.length > 0 && v.every(function (x) { const p = freeAi_flat_(x); return p && flat.indexOf(p) >= 0; }) ? true : no('답이 글에 없음'); // 시험 재료가 못 됨
  }).map(function (d) { return { 종류: d.종류, 글: String(d.글).slice(0, 4000), 답: d.답 }; });
  if (ok.length) writeFileOverwrite_(folder, FREE_DOCS_FILE_, JSON.stringify(old.concat(ok).slice(-300)), 'application/json');
  return '가짜 서류 ' + ok.length + '장 더함 · 버림 ' + (j.length - ok.length) + (Object.keys(why).length ? ' (' + Object.keys(why).map(function (k) { return k + ' ' + why[k]; }).join(', ') + ')' : '');
}

// ── 작은 서버가 부르는 입구(Code.js doPost → free_take·free_give). 그 서비스 계정의 구글 표가 있어야만 열린다 ──────────
function freeAi_serve_(body) {
  if (!nxTalk_verify_(body && body._idt, FREE_SA_, FREE_AUD_)) return { error: '인증 실패' };
  if (body.use) nxTalk_useAdd_('free', body.use);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { error: '잠금 바쁨', wait: 20 };
  try { return body.action === 'free_take' ? freeNight_take_() : freeNight_give_(body); }
  catch (e) { return { error: '밤일 오류: ' + String(e && e.message || e).slice(0, 200) }; }
  finally { lock.releaseLock(); }
}
function freeNight_take_() {
  const g = nxTalk_guard_(); if (!g.ok) return { stop: true, why: g.why };
  const e = freeAi_entry_(); if (!e || !aiHasKey_(e)) return { stop: true, why: '무료 제미니 열쇠가 없음' };
  const L = freeNight_load_(), st = L.st, today = freeAi_today_();
  if (st.day.date !== today) st.day = { date: today, n: 0, stop: '' };
  Object.keys(st.jobs).forEach(function (k) { if (Date.now() - (st.jobs[k].t || 0) > 6 * 3600000) delete st.jobs[k]; });
  const stop = st.day.stop || (st.day.n >= FREE_NIGHT_MAX_ ? '오늘 몫 ' + FREE_NIGHT_MAX_ + '번을 다 씀' : '');
  if (stop) return { stop: true, why: stop };
  const j = freeNight_make_(st);
  if (!j) { freeNight_save_(L.folder, st); return { stop: true, why: (typeof gm_nightOn_ === 'function' && !FREE_TURN_.some(gm_nightOn_) ? '설정 「제미나이 자문」에서 밤일을 모두 끔' : '보낼 수 있는 물음을 찾지 못함') }; }
  const id = Utilities.getUuid().slice(0, 12), prompt = j.prompt + j.law, req = aiBuildRequest_(e, prompt, FREE_TOKENS_);
  delete j.prompt; j.t = Date.now(); st.jobs[id] = j; st.day.n++;
  freeNight_save_(L.folder, st);
  return { id: id, url: req.url, key: String((req.headers || {})['x-goog-api-key'] || ''), payload: req.payload, left: FREE_NIGHT_MAX_ - st.day.n };
}
function freeNight_give_(b) {
  const L = freeNight_load_(), st = L.st, id = String(b.id || '').slice(0, 20), job = st.jobs[id];
  if (!job) return { ok: true, again: true };
  delete st.jobs[id];
  const e = freeAi_entry_(); if (e) aiUsageAdd_(e.id, Math.max(1, Math.min(5, +b.tries || 1)));
  let res;
  if (b.ok) res = job.kind === 'doc' ? freeNight_docs_(L.folder, b.text) : freeNight_judge_(st, job, b.text);
  else {
    res = '못 함 — ' + String(b.error || '').slice(0, 120);
    if (freeAi_quota_(b.error)) st.day.stop = '무료 한도에 닿아 오늘은 멈춤';
    if (job.file && st.files[job.file]) { // 같은 조각을 한 번만 더 보고, 또 못 하면 넘어간다(한 파일에 밤마다 걸려 있지 않게)
      const F = st.files[job.file]; F.fail = (F.fail || 0) + 1;
      if (F.fail < 2) { F.next = job.part || 0; if (!F.next) F.at = ''; F.last = '다시 볼 것'; } else { F.fail = 0; F.last = '두 번 못 봄 — ' + String(b.error || '').slice(0, 60); }
    }
  }
  freeNight_log_(st, { guide: '지침', case: '가상사건', doc: '가짜 서류' }[job.kind], job.name, res);
  freeNight_save_(L.folder, st);
  return { ok: true, stop: st.day.stop || '' };
}
// 화면 카드·넥스가 보는 결과
// 화면·넥스가 읽는 글로 — 칸 이름은 한글, 금액은 쉼표
function freeNight_read_(o) {
  const T = FREE_TOOLS_[o.도구], num = function (v) { return typeof v === 'number' ? Math.round(v).toLocaleString('ko-KR') : v === true ? '예' : v === false ? '아니오' : String(v); };
  if (Array.isArray(o.차이)) o.차이 = o.차이.map(function (d) { return d.칸 + ': 제미니 ' + num(d.답) + '원 / 계산기 ' + num(d.계산기) + '원'; }).join(' · ');
  if (o.입력 && typeof o.입력 === 'object') o.입력 = Object.keys(o.입력).map(function (k) { const n = T && T.칸[k] ? T.칸[k].replace(/\(.*$/, '').replace(/ YYYY-MM-DD$/, '').replace(/(이?면|으면) true$/, '') : k; return (k === 'assetType' ? '물건' : k === 'relation' ? '관계' : n) + ' ' + num(o.입력[k]); }).join(' · ');
  delete o.도구;
  return o;
}
function freeNight_view_() {
  const st = freeNight_load_().st, F = st.files, ids = Object.keys(F);
  return { 하룻밤몫: FREE_NIGHT_MAX_, 오늘: st.day, 본지침: ids.filter(function (k) { return F[k].at; }).length, 찾은것: st.found.slice().reverse().map(function (x) { const o = Object.assign({}, x); delete o.key; return freeNight_read_(o); }), 기록: st.log.slice(-20).reverse(),
    알림: '무료 제미니의 의견입니다. 지침·계산기는 바뀌지 않았고, 어느 쪽이 맞는지는 원문으로 확인해야 합니다.' };
}

// ── 넥스 도구 gemini_ask ─────────────────────────────────────────
function geminiAsk_(input) {
  const q = input || {}, what = String(q.do || '');
  if (what === 'issue' || what === 'rebut') return geminiAsk_free_(what, q);
  if (what === 'general' || what === 'research') return geminiAsk_flow_(what, q);
  if (what === 'result') return geminiAsk_result_(q.id);
  if (what === 'night') { const v = freeNight_view_(); v.찾은것 = v.찾은것.slice(0, 15); v.기록 = v.기록.slice(0, 6); return v; }
  return { error: 'do는 issue·rebut·general·research·result·night 가운데 하나' };
}
// 이름·주소·번호를 빼고 금액·날짜를 바꾼 글. 그래도 걸리면 보내지 않고 걸린 낱말을 돌려준다(넥스가 고쳐 다시 물음)
function geminiAsk_clean_(text, law) {
  const r = freeGateBlur_(String(text || ''), { names: freeGateNames_(), law: law });
  return r.ok ? { ok: true, text: r.text } : { ok: false, out: { ok: false, 보냄: false, why: '보내지 않음 — ' + r.why, 걸린것: (r.words || []).slice(0, 10), 할것: '누구인지 알 수 있는 말을 빼고 쟁점만 다시 적어 물으세요.' } };
}
// 묻는 글을 짓는다 — { prompt, text, law } 또는 { out }. safe = 이름을 가리는 다른 법(사건 이름표, GemMask.js)
function geminiAsk_make_(what, q, safe) {
  const team = what === 'team', one = what === 'issue' || team; // team = 업무지시 장부의 팀 일(NexOrderWays.js만 부름, 넥스 도구에는 내놓지 않음)
  const body = one ? String(q.question || '') : ['쟁점: ' + String(q.issue || ''), '결론: ' + String(q.conclusion || ''), '근거 조문: ' + String(q.laws || '')].join('\n');
  if (one ? body.trim().length < 10 : !(q.issue && q.conclusion)) return { out: { error: team ? '팀에 시킬 글이 없음' : one ? 'question에 쟁점을 적으세요' : 'issue(쟁점)와 conclusion(결론)이 있어야 합니다' } };
  if (body.length > 6000) return { out: { error: '6,000자까지 — 쟁점만 떼어 적으세요' } };
  const law = team ? { text: '', used: [], missing: [] } : freeAi_law_(body + '\n' + String(q.laws || '')); // 가리기 전에 — 법에 정해진 날짜는 옮기지 않는다
  const c = (safe || geminiAsk_clean_)(body, law.text); if (!c.ok) return { out: c.out };
  const head = team
    ? '아래 팀 매뉴얼과 지시대로 일하고 결과만 적어라. 모르는 것은 지어내지 말고 「확인 필요」라고 적어라.\n\n'
    : what === 'issue'
    ? '너는 우리나라 세법을 잘 아는 검토자다. 아래 쟁점에 답하라. 결론을 먼저, 그다음 근거 조문과 다르게 볼 여지를 짧게 적어라. 조문이나 판례 번호가 확실하지 않으면 「확인 필요」라고 적고 지어내지 마라.\n\n'
    : '너는 반대쪽에서 따지는 검토자다. 아래 결론이 틀릴 수 있는 까닭을 가장 센 것부터 셋까지 적어라. 요건을 빠뜨린 것, 단서와 예외, 뒤집힐 수 있는 사실을 보라. 반박할 것이 없으면 없다고 하라. 조문이나 판례 번호를 지어내지 마라.\n\n';
  return { prompt: head + c.text + law.text, text: c.text, law: law };
}
function geminiAsk_free_(what, q) {
  const team = what === 'team', made = geminiAsk_make_(what, q); if (made.out) return made.out;
  const e = freeAi_entry_(); if (!e || !aiHasKey_(e)) return { error: '무료 제미니 열쇠가 없음(설정 › 연결·열쇠 › 열쇠 관리)' };
  const law = made.law, prompt = made.prompt, c = made;
  const t0 = Date.now(); let r = aiAskMany_([e], prompt, FREE_TOKENS_, { mode: 'issue', law: law.text })[0];
  if (r && !r.ok && !r.gate && sysAuditAiTransient_(r.error)) { Utilities.sleep(20000); r = aiAskMany_([e], prompt, FREE_TOKENS_, { mode: 'issue', law: law.text })[0]; }
  if (!r) return { error: '무료 제미니에 보내지 못함' };
  r = freeBackup_(r, e, prompt, { mode: 'issue', law: law.text }, team, t0);
  const who = r.ai === e.id ? '무료 제미니' : r.name;
  if (!r.ok) return { ok: false, 보냄: !r.gate, why: r.error };
  return { ok: true, 누가: who, 보낸글: c.text, 답: r.text + (r.cut && r.ai !== e.id ? '\n(답이 길어 여기서 끊김)' : ''), 붙인조문: law.used, 못찾은조문: law.missing, 알림: who + '의 의견입니다. 금액·날짜는 바꿔 보냈으니 답 속 숫자를 쓰지 말고, 답에 나온 조문은 lookup_statute_article로 원문을 확인한 뒤에만 근거로 쓰세요.' };
}
// 워크스페이스 자동 흐름 — 시트 한 줄에 물음을 적으면 흐름이 「답」 칸을 채운다
function freeFlow_sheet_() {
  const id = String(PropertiesService.getScriptProperties().getProperty('FREE_FLOW_SHEET_ID') || FREE_FLOW_SHEET_).trim(); if (id === '0') return null;
  const ss = SpreadsheetApp.openById(id); let sh = ss.getSheetByName(FREE_FLOW_TAB_);
  if (!sh) { sh = ss.insertSheet(FREE_FLOW_TAB_); sh.appendRow(FREE_FLOW_HEAD_); sh.setFrozenRows(1); }
  return sh;
}
function geminiAsk_flow_(what, q) {
  const body = String(q.question || '').trim(); if (body.length < 5) return { error: 'question에 물음을 적으세요' };
  if (body.length > 6000) return { error: '6,000자까지' };
  const g = aiFreeGate_(body, { mode: 'issue' }); // 최신 자료 물음은 날짜·금액을 바꾸면 뜻이 달라지므로 바꾸지 않고, 고객을 알아볼 말이 있으면 막는다
  if (!g.ok) return { ok: false, 보냄: false, why: '보내지 않음 — ' + g.why, 걸린것: (g.words || []).slice(0, 10), 할것: '누구인지 알 수 있는 말을 빼고 다시 물으세요.' };
  const sh = freeFlow_sheet_(); if (!sh) return { error: '자동 흐름 시트를 꺼 둠(FREE_FLOW_SHEET_ID=0)' };
  const id = (what === 'general' ? 'Q' : 'R') + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  const kind = what === 'general' ? '물음' : '조사';
  let put = false;
  for (let i = 0; i < (q.nowait ? 1 : 5) && !put; i++) { if (i) Utilities.sleep(6000);
    const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) continue;
    try { if (!freeFlow_busy_(sh, kind)) { sh.appendRow([id, sysAuditNow_(), kind, /^[=+\-@]/.test(body) ? "'" + body : body, '', '기다림']); SpreadsheetApp.flush(); put = true; } } finally { lock.releaseLock(); } }
  if (!put) return { ok: false, 보냄: false, why: '앞 물음의 답을 기다리는 중 — 함께 넣으면 답이 섞여서 한 번에 하나씩만 넣습니다', 할것: (what === 'general' ? '1~3분' : '10~30분') + ' 뒤 다시 물으세요.' };
  const until = Date.now() + (what === 'general' && !q.nowait ? 75000 : 0); // 보통 1분 안에 온다. 조사는 기다리지 않는다
  while (Date.now() < until) { Utilities.sleep(6000); const r = freeFlow_read_(sh, id); if (r && r.답) return geminiAsk_answer_(r); }
  return { ok: true, 번호: id, 상태: '기다림', 할것: '조금 뒤 gemini_ask{do:"result", id:"' + id + '"}로 답을 보세요.' };
}
function freeFlow_read_(sh, id) {
  const last = sh.getLastRow(); if (last < 2) return null;
  const from = Math.max(2, last - 299), v = sh.getRange(from, 1, last - from + 1, FREE_FLOW_HEAD_.length).getDisplayValues();
  for (let i = v.length - 1; i >= 0; i--) if (v[i][0] === id) return { 번호: id, 때: v[i][1], 종류: v[i][2], 물음: v[i][3], 답: String(v[i][4] || '').trim(), 상태: v[i][5], row: from + i, 섞임: v.some((w, k) => k !== i && w[3] !== v[i][3] && !!String(v[i][4] || '').trim() && w[4] === v[i][4]) }; // 두 줄이 함께 바뀌면 흐름이 같은 답을 두 줄에 적는다
  return null;
}
// 같은 종류의 마지막 줄이 아직 답을 기다리는지(번호 속 시각으로 셈)
function freeFlow_busy_(sh, kind) {
  const last = sh.getLastRow(); if (last < 2) return false;
  const from = Math.max(2, last - 29), v = sh.getRange(from, 1, last - from + 1, FREE_FLOW_HEAD_.length).getDisplayValues();
  for (let i = v.length - 1; i >= 0; i--) { if (v[i][2] !== kind) continue;
    if (String(v[i][4] || '').trim()) return false;
    const m = /^[QR](\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/.exec(v[i][0]); if (!m) return false;
    return Date.now() - Date.parse('20' + m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + '+09:00') < FREE_FLOW_GAP_[kind]; }
  return false;
}
function geminiAsk_answer_(r) {
  if (r.섞임) return { ok: false, 번호: r.번호, why: '다른 물음의 답과 섞여 쓰지 않음(두 줄에 같은 답이 적힘)', 할것: '같은 물음을 다시 물으세요.' };
  const doc = /docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]{20,})/.exec(r.답); // 조사는 답 칸에 보고서 문서 주소가 온다 — 본문까지 읽어 준다
  if (doc) { let body = '';
    try { body = DocumentApp.openById(doc[1]).getBody().getText(); } catch (e) { return { ok: false, 번호: r.번호, 문서: r.답, why: '보고서 문서를 열지 못함 — ' + String(e && e.message || e).slice(0, 200) }; }
    return { ok: true, 번호: r.번호, 문서: r.답, 답: body.slice(0, 20000), 잘림: body.length > 20000 ? '전체 ' + body.length + '자 중 앞 20,000자 — 나머지는 문서에' : '', 알림: '제미나이의 조사입니다. 조문·판례·날짜는 원문으로 확인한 뒤에만 근거로 쓰세요.' }; }
  return { ok: true, 번호: r.번호, 답: r.답.slice(0, 20000), 알림: '제미나이의 의견입니다. 조문·판례·날짜는 원문으로 확인한 뒤에만 근거로 쓰세요.' };
}
function geminiAsk_result_(id) {
  id = String(id || '').trim(); if (!/^[QR]\d{14}$/.test(id)) return { error: 'id(번호)를 적으세요' };
  const sh = freeFlow_sheet_(); if (!sh) return { error: '자동 흐름 시트를 꺼 둠(FREE_FLOW_SHEET_ID=0)' };
  const r = freeFlow_read_(sh, id); if (!r) return { error: '그 번호의 물음이 없음' };
  return r.답 ? geminiAsk_answer_(r) : { ok: true, 번호: id, 상태: '아직 답이 안 옴', 때: r.때 };
}
