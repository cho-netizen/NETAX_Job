// ============================================================
// [2026.11.27] 넥스 일감 — 넥스가 단계를 밟는 일을 화면이 아니라 서버가 붙잡고 끝까지 한다.
//  세무사님 11-27 「어제 스마트폰에서 상당히 오랜시간 큰 작업을 하다가 토큰만 잔뜩 잡아먹고 나서 결국 허망하게 네트워크 오류라는 결과를 받았거든」
//  → 「잘난 네가 더이상 이런 일이 재발하지 하지 않도록 당장 수정하고 커푸배하라」 / 「스마트폰에서 넥스에게 일 시키고 계속 화면만 지켜보는 사람이 어디 있겠나?」
//  / 「이것은 휴대폰과 태블릿 만의 문제가 아니다. 노트북이나 pc에서도 마찬가지 아닌가?」
//  예전(2026.08~11-26): 화면이 단계마다 서버를 불렀다(Code.js callClaude 주석 — 서버 한 요청 6분 한도 때문에 옮김). 화면이 꺼지거나
//  통신이 끊기면 그때까지 한 일·질문·비용 기록이 모두 버려졌다(11-26 18:21~18:33 휴대폰 「추가자료가 들어왔다」).
//  지금: 화면은 일감(질문·화면 상태·설정)을 맡기고 진행을 묻기만 한다. 서버는 한 번에 약 2분 반까지 새 단계를 시작하며 돌리고
//  단계마다 일감 파일(_AI대화기록/_넥스일감/번호.json)에 저장한다. 화면이 다음 묶음을 부르지 못하면(꺼짐·창 닫음·통신 끊김) 1분 틱이 이어 간다.
//  끝난 답을 화면이 1분 안에 받아 가지 않으면 서버가 대화에 직접 넣는다 — 어느 기기에서 열어도 보인다. 모든 기기 한 길.
//  계획서: 총괄관리자/_기록/넥스_끊겨도_이어가기_계획서_20261127.html(정할 것은 권장안)
// ============================================================
const NXJOB_FOLDER_ = '_넥스일감';
const NXJOB_OPEN_PROP_ = 'NXJOB_OPEN';       // 끝나지 않았거나 아직 대화에 안 들어간 일감 번호 목록
const NXJOB_CHUNK_MS_ = 150000;             // 한 묶음 안에서 새 단계를 시작하는 한도(한 단계가 길어도 서버 6분 안)
const NXJOB_LEASE_MS_ = 380000;             // 쥔 실행이 이만큼 지나면 죽은 것으로 본다(구글 서버 한 실행 최대 6분)
const NXJOB_APPEND_AFTER_MS_ = 60000;       // 끝난 뒤 화면이 이만큼 안 받아 가면 서버가 대화에 넣는다
const NXJOB_MAX_ROUNDS_ = 80;
const NXJOB_USD_SOFT_ = 1.5, NXJOB_USD_CAP_ = 2; // [2026-12-31 돈 한도] 일 하나에 1.5달러를 쓰면 저장부터 하고 세 단계 안에, 2달러를 쓰면 한 단계 안에 마무리(말씀하시면 새 몫으로 이어 감)

function nxJob_folder_() { return my_getOrCreateSubfolder_(ai_convFolder_(), NXJOB_FOLDER_); }
function nxJob_cleanId_(id) { return String(id || '').replace(/[^\w-]/g, '').slice(0, 40); }
function nxJob_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }

function nxJob_file_(id) {
  const cache = CacheService.getScriptCache(), ck = 'nxjob_fid_' + id;
  const fid = cache.get(ck);
  if (fid) { try { return DriveApp.getFileById(fid); } catch (e) {} }
  const it = nxJob_folder_().getFilesByName(id + '.json');
  if (!it.hasNext()) return null;
  const f = it.next();
  try { cache.put(ck, f.getId(), 21600); } catch (e) {}
  return f;
}
function nxJob_load_(id) {
  const f = nxJob_file_(id);
  if (!f) return null;
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { return null; }
}
// 화면이 자주 묻는 진행 — 대화 내용 없이 작게(캐시 먼저)
function nxJob_snap_(job, extra) {
  const s = { id: job.id, caseId: job.caseId || '', c0: job.createdMs || 0, status: job.status, round: job.round || 0, toolN: job.toolN || 0, usage: job.usage || null, error: job.error || '', updated: job.updated || '',
    sec: job.createdMs ? Math.round((Date.now() - job.createdMs) / 1000) : 0, running: !!(job.lease && job.lease.until > Date.now()), doing: job.doing || '', tally: job.tally || null };
  if (job.status === 'done') { s.reply = job.reply || ''; s.actions = job.actions || []; s.appended = !!job.appended; if (job.gate) s.gate = job.gate; }
  return Object.assign(s, extra || {});
}
// [2026-12-02 세무사님 「토큰만 잡아먹고 확인하는 중이라고 하면서 멈춰버렸다」 → 「권장대로 고치고 커푸배하라」]
//  예전 화면은 「🔧 확인하는 중… (n단계 · 도구 n번)」과 초만 보여 넥스가 멈춘 것처럼 보였다(12-02 실사건: 10분 동안 도구 45번·장부 거절 10번을 하고 있었음).
//  단계마다 쓴 도구를 쉬운 이름으로 세고(거절 수 따로), 마지막에 쓴 도구를 「지금 하는 일」로 남긴다 — 화면 nxAiJobLabel_이 보인다.
var NXJOB_TOOL_LABEL_ = {
  case_ledger: '장부 적기', job_lookup: '자료 보기', case_status: '사건 보기', case_files: '서류 목록 보기', file_read: '서류 읽기', doc_view: '서류 보기', doc_facts: '서류 사실 보기', doc_find: '서류 찾기',
  law_lookup: '법령 찾기', lookup_statute_article: '법령 찾기', search_tax_precedent: '판례 찾기', lookup_nts_ruling: '예규 원문 보기', find_tax_cases: '예규·판례 찾기', gemini_ask: '제미나이에게 묻기', law_decisions: '판단 기록 보기', judge_tax_relief: '비과세·감면 판정',
  calc_scenario: '경우별 세액 계산', browse_tax_calculators: '계산기 찾기', calc_fill: '계산 칸 채우기', followup_note: '후속 할 일 적기', work_order: '업무지시', lookup_adjusted_area: '조정대상지역 조회',
  search_tax_items: '절세 자료 찾기', read_tax_item: '절세 자료 읽기', list_business_managers: '업무 지침 찾기', load_business_manager: '업무 지침 읽기', job_propose_action: '확인 카드 만들기',
  case_proc: '사건 처리', save_report: '보고서 저장', read_drive_file: '파일 읽기', bank_merge: '금융거래 보기', poa_form: '위임장', office_form: '서식 채우기', screen_action: '화면 일', wehago: '위하고 보기'
};
function nxJob_toolLabel_(b) {
  const nm = String(b && b.name || ''), inp = (b && b.input) || {};
  if (nm === 'job_lookup' && inp.kind === 'eumchat') return '이음챗 읽기';
  if (nm === 'case_ledger') return inp.do === 'advice' ? '자문 장부 적기' : inp.do === 'calc' ? '시험 계산' : inp.do === 'judge' ? '비과세·감면 판정' : inp.do === 'lookup' ? '공부 조회' : (inp.do === 'brief' || inp.do === 'facts' || inp.do === 'advice_view') ? '장부 보기' : '장부 적기';
  return NXJOB_TOOL_LABEL_[nm] || '도구 쓰기';
}
function nxJob_tally_(job, res) {
  const uses = (Array.isArray(res.assistantContent) ? res.assistantContent : []).filter(function (b) { return b && b.type === 'tool_use'; });
  if (!uses.length) return;
  const byId = {}; (Array.isArray(res.toolResults) ? res.toolResults : []).forEach(function (r) { if (r && r.tool_use_id) byId[r.tool_use_id] = r; });
  const t = job.tally || (job.tally = {});
  uses.forEach(function (b) {
    const lb = nxJob_toolLabel_(b), r = byId[b.id], txt = r ? (typeof r.content === 'string' ? r.content : JSON.stringify(r.content || '')) : '';
    const x = t[lb] || (t[lb] = { n: 0, no: 0 }); x.n++;
    const nm0 = String(b && b.name || ''); if (nm0) { const tn = job.toolNames || (job.toolNames = {}); tn[nm0] = (tn[nm0] || 0) + 1; if (nm0 === 'case_ledger' && b.input && b.input.do === 'calc') tn.case_ledger_calc = (tn.case_ledger_calc || 0) + 1; } // [2026-12-23 전수조사 ⑤⑥] 도구 이름 그대로 셈(되짚기·도구 쓰임 성적)
    if (r && (r.is_error || /"refused"\s*:\s*true|"ok"\s*:\s*false/.test(txt.slice(0, 400)))) x.no++;
  });
  job.doing = nxJob_toolLabel_(uses[uses.length - 1]);
}
function nxJob_save_(job) {
  job.updated = nxJob_now_();
  const text = JSON.stringify(job);
  let f = nxJob_file_(job.id);
  if (f) f.setContent(text);
  else { f = nxJob_folder_().createFile(job.id + '.json', text, 'application/json'); try { CacheService.getScriptCache().put('nxjob_fid_' + job.id, f.getId(), 21600); } catch (e) {} }
  try { const t = JSON.stringify(nxJob_snap_(job)); if (t.length < 90000) CacheService.getScriptCache().put('nxjob_st_' + job.id, t, 21600); } catch (e) {}
}
function nxJob_openList_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(NXJOB_OPEN_PROP_) || '[]'); } catch (e) { return []; } }
function nxJob_openSet_(id, on) {
  try { withLockStrict_(15000, function () {
    const p = PropertiesService.getScriptProperties();
    let a = []; try { a = JSON.parse(p.getProperty(NXJOB_OPEN_PROP_) || '[]'); } catch (e) { a = []; }
    a = a.filter(function (x) { return x !== id; });
    if (on) a.push(id);
    p.setProperty(NXJOB_OPEN_PROP_, JSON.stringify(a.slice(-40)));
  }); } catch (e) {} // 여기서 멈추면 답 전달까지 막힌다 — 실패 기록은 withLockStrict_가 남긴다
}

// 맡기기 — 같은 번호로 다시 오면(통신이 끊겨 화면이 다시 보냄) 새로 만들지 않고 이어 돌린다
function nxJob_start_(body) {
  const made = nxJob_create_(body);
  if (made && made.error) return made;
  return nxJob_run_(made.id, 'screen', NXJOB_CHUNK_MS_);
}
// [2026-11-29 텔레그램 봇 3단계] 만들기만(돌리지 않음) — 텔레그램 받는 길은 오래 붙잡으면 안 돼 일감만 만들고, 돌리기는 예약 실행·1분 틱이 한다(Telegram.js tg_nexAsk_)
function nxJob_create_(body) {
  const id = nxJob_cleanId_(body.jobId);
  if (!id) return { error: '일감 번호가 없습니다.' };
  if (!Array.isArray(body.messages) || !body.messages.length) return { error: '메시지가 비어 있습니다.' };
  // [2026-12-31 총괄실장 접수] 사건 없는 말씀의 첫 문(NexOrders.js or_desk_) — 넥스 창·봇·끊기지 않는 대화(Cloud Run)가 모두 여기로 온다. 장부를 쓰므로 아래 잠금 밖에서
  let dk = null; const deskBy = body.desk ? String(body.desk) : ''; // 'true' 자동 · 'lock' 넥스 창에서 모델 고정 — 접수가 왜 그 넥스로 갔는지 나중에 가리려고 일감에 남긴다
  if (body.desk) {
    try { if (!nxJob_file_(id)) dk = or_desk_(body); } catch (e) { console.error('접수 실패(예전대로 넥스가 받음): ' + (e && e.message || e)); }
    body = Object.assign({}, body, { desk: (dk && dk.desk) || undefined }); if (dk && dk.model) { body.model = dk.model; body.effort = dk.desk ? 'medium' : 'high'; }
  }
  const made = withLock_(10000, function () {
    if (nxJob_file_(id)) return { exists: true };
    const base = {};
    Object.keys(body).forEach(function (k) { if (body[k] !== undefined && !/^(_token|_key|action|jobId|messages|q|kind|convId|maxRounds|forceWrapUp|costMeta|dynLog|toolPick|jslip)$/.test(k)) base[k] = body[k]; });
    const job = { id: id, convId: String(body.convId || ''), caseId: String((body.context && body.context.linkedCase && body.context.linkedCase.id) || ''),
      q: String(body.q || '').slice(0, 2000), kind: String(body.kind || 'chat').slice(0, 20), status: 'run', created: nxJob_now_(), createdMs: Date.now(),
      round: 0, toolN: 0, usage: { usd: 0, model: '', rounds: 0 }, messages: body.messages, base: base, actions: [], reply: '', error: '',
      maxRounds: Math.max(1, Math.min(NXJOB_MAX_ROUNDS_, Number(body.maxRounds) || 14)), lease: null, acked: false, appended: false, paidUsd: 0 };
    if (dk && dk.reply) { job.status = 'done'; job.reply = dk.reply; job.endedMs = Date.now(); job.zero = 1; } // GAS가 바로 맡기거나 답함(0원)
    if (deskBy) job.deskBy = deskBy;
    if (dk && dk.desk) job.n0 = body.messages.length;
    nxJob_save_(job);
    return { made: true, done: job.status === 'done' };
  });
  if (made && made.error) return made;
  nxJob_openSet_(id, true);
  return { id: id, done: !!made.done };
}

// 이어 돌리기 — 다른 실행이 쥐고 있으면 기다리지 않고 진행만 돌려준다(busy)
// [2027-01-02] 쥔 실행이 말없이 죽으면(lease가 남은 채 시각이 지남) 같은 단계를 끝없이 되풀이하며 뒤 일감까지 막았다(지시-0061 — 74분 동안 0단계). 같은 자리에서 세 번 죽으면 멈추고 까닭을 남긴다
var NXJOB_DIE_MAX_ = 3, NXJOB_TOOLS_MS_ = 120000;
// [2027-01-02] 어느 자리에서 죽었는지 — 서버가 6분 한도로 끊으면 오류도 못 남기므로, 하기 직전에 캐시에 적어 둔다. 죽은 도구는 다음번에 건너뛰고, 한 단계의 도구가 2분을 넘기면 나머지는 다음 단계로 넘긴다
function nxJob_sig_(b) { const i = (b && b.input) || {}; return String((b && b.name) || '') + (i.kind || i.do ? ':' + String(i.kind || i.do).slice(0, 30) : ''); }
function nxJob_mark_(job) { // 돌려준 함수: 글 = 지금 하는 자리만 적음 · 도구 = 적고 '' 또는 하지 않을 까닭
  const key = 'nxjob_at_' + job.id; let t0 = 0;
  const put = function (o) { try { CacheService.getScriptCache().put(key, JSON.stringify(o), 21600); } catch (e) {} };
  put({ say: '지시문 꾸리기' });
  return function (b) {
    if (typeof b === 'string') { put({ say: b }); return ''; }
    const sig = nxJob_sig_(b), now = Date.now();
    if ((job.slow || []).indexOf(sig) >= 0) return '이 도구는 앞서 너무 오래 걸려 서버가 끊겼다(' + sig + '). 이 일에서는 쓰지 말고 다른 길로 하고, 못 본 것은 결과에 「읽지 못함」이라고 적는다';
    if (t0 && now - t0 > NXJOB_TOOLS_MS_) return '이번 단계의 시간이 차서 아직 하지 않았다. 꼭 필요하면 다음 단계에서 다시 부르고, 한 번에 적게 부른다';
    t0 = t0 || now; put({ say: nxJob_toolLabel_(b), sig: sig }); return '';
  };
}
function nxJob_died_(job) { // 새로 쥐기 앞에 부른다(잠금 안). true = 이제 그만
  if (!job.lease) return false; // 제대로 끝낸 묶음은 lease를 비운다
  const at = (job.round || 0) + ':' + (job.toolN || 0) + ':' + (job.messages || []).length;
  let m = {}; try { m = JSON.parse(CacheService.getScriptCache().get('nxjob_at_' + job.id) || '{}'); } catch (e) {}
  job.died = { at: at, n: job.died && job.died.at === at ? job.died.n + 1 : 1, where: m.say || '모름', sig: m.sig || '' };
  if (m.sig && (job.slow = job.slow || []).indexOf(m.sig) < 0) { job.slow.push(m.sig); console.error('넥스 일감 ' + job.id + ' — ' + m.sig + '에서 끊겨 이 일에서는 건너뜀'); }
  if (job.died.n < NXJOB_DIE_MAX_) return false;
  job.status = 'error'; job.error = '같은 단계에서 실행이 ' + job.died.n + '번 끊겨 멈췄습니다(' + ((job.round || 0) + 1) + '번째 단계, 마지막 자리: ' + job.died.where + ')'; return true;
}
function nxJob_run_(id, who, budgetMs) {
  id = nxJob_cleanId_(id);
  if (/^tg/.test(id) && typeof tg_waitPrev_ === 'function' && tg_waitPrev_(id)) return { id: id, status: 'run', busy: true }; // [2026-12-31] 같은 대화의 앞 말씀이 끝난 뒤에
  const got = withLock_(10000, function () {
    const job = nxJob_load_(id);
    if (!job) return { missing: true, id: id, status: '' };
    if (job.status !== 'run') return { snap: nxJob_snap_(job) };
    if (job.gd && gd_hold_(job)) return { snap: nxJob_snap_(job, { busy: true }) }; // [2027-01-01] 제미나이 답을 기다리는 중(GemDesk.js)
    if (job.lease && job.lease.until > Date.now()) return { snap: nxJob_snap_(job, { busy: true }) };
    nxJob_died_(job);
    job.lease = { by: who, at: nxJob_now_(), until: Date.now() + NXJOB_LEASE_MS_ };
    nxJob_save_(job);
    return { job: job };
  });
  if (!got || got.error) return { error: (got && got.error) || '일감을 열지 못했습니다.', id: id };
  if (got.missing) return got;
  if (!got.job) return got.snap;
  let job = got.job;
  const t0 = Date.now(), cache = CacheService.getScriptCache();
  let did = 0;
  try {
    while (job.status === 'run') {
      const stopBy = cache.get('nxjob_stop_' + id); if (stopBy) { job.status = 'stopped'; job.error = nxJob_stopWhy_(stopBy); break; }
      if (did > 0 && Date.now() - t0 > budgetMs) break; // 이 묶음은 여기까지 — 다음 묶음(화면 또는 1분 틱)이 이어 간다
      if (job.gd && !gd_fill_(job)) break;
      const body = nxJob_body_(job);
      let res;
      try { res = nxChatRound_(body); } catch (e) { res = { error: '서버 처리 중 오류: ' + (e && e.message || e) }; }
      did++;
      if (nxJob_applyRes_(job, res) === 'continue') { job.lease.until = Math.max(job.lease.until, Date.now() + 60000); if (typeof gd_park_ === 'function' && gd_park_(job)) break; nxJob_save_(job); continue; } // 단계마다 저장 — 어디서 끊겨도 이 단계까지는 남는다
    }
  } catch (e) {
    job.status = 'error'; job.error = '서버 처리 중 오류: ' + String(e && e.message || e).slice(0, 300);
  } finally {
    nxJob_end_(job);
  }
  return nxJob_snap_(job);
}
// 이번 단계 요청 몸 — 지금 길(nxJob_run_)과 Cloud Run 길(NexTalk.js)이 같은 것을 쓴다
function nxJob_body_(job) {
  return Object.assign({}, job.base, { mark: nxJob_mark_(job), solo: job.kind === 'follow', messages: job.messages, forceWrapUp: job.round >= job.maxRounds, dynLog: job.dynLog || (job.dynLog = []), toolPick: job.toolPick || (job.toolPick = {}), jslip: job.jslip || (job.jslip = {}), // 도구는 일감이 시작될 때 정해 끝까지(Code.js nxToolPick_)
    costMeta: { round: job.round + 1, convId: job.convId } });
}
// 총괄실장이 넘긴 물음 — 싼 넥스를 내려놓고 중간 넥스가 받는다. 도구도 다시 고른다
function nxJob_deskUp_(job) { job.base = Object.assign({}, job.base, { model: DEFAULT_MODEL, desk: undefined }); job.toolPick = {}; job.dynLog = []; }
// 한 단계 결과를 일감에 반영 — 'continue'(도구를 썼고 다음 단계로) · 'done' · 'error'. 저장은 부르는 쪽이
function nxJob_applyRes_(job, res) {
  if (!res || res.error) { job.status = 'error'; job.error = String((res && res.error) || '응답 없음').slice(0, 500); return 'error'; }
  if (res.usage) {
    const u = job.usage || (job.usage = { usd: 0, model: '', rounds: 0 });
    u.usd = Math.round(((+u.usd || 0) + (+res.usage.costUsd || 0)) * 1e6) / 1e6; u.model = res.usage.model || u.model; u.rounds = (u.rounds || 0) + 1;
    const up = res.usage.parts || null;
    if (up) { u.parts = u.parts || { in: 0, cw: 0, cr: 0, out: 0, etc: 0 }; ['in', 'cw', 'cr', 'out', 'etc'].forEach(function (k) { u.parts[k] += (+up[k] || 0); }); }
    u.tIn = (u.tIn || 0) + (+res.usage.inputTokens || 0); u.tCw = (u.tCw || 0) + (+res.usage.cacheWriteTokens || 0);
    u.tCr = (u.tCr || 0) + (+res.usage.cacheReadTokens || 0); u.tOut = (u.tOut || 0) + (+res.usage.outputTokens || 0);
  }
  job.actions = (job.actions || []).concat(res.clientActions || []);
  // [2026.12.30] 넥스가 case_link로 이은 사건을 다음 단계에도 넘긴다 — 안 넘기면 한 단계 만에 사건 도구(office_form·case_ledger 등)가 사라져 「도구가 없다」고 멈췄다
  (res.clientActions || []).forEach(function (a) {
    if (!a || a.type !== 'case_link') return;
    const c = Object.assign({}, job.base && job.base.context);
    if (a.case && a.case.id) c.linkedCase = { id: a.case.id, name: a.case.사건명 || a.case.고객명 || '' }; else delete c.linkedCase;
    job.base = Object.assign({}, job.base, { context: c }); job.caseId = String((c.linkedCase && c.linkedCase.id) || ''); // [2026-12-31] 일감의 사건도 함께 — 「그 사건을 하는 중」을 다른 길이 볼 수 있게
    if (job.base.desk && c.linkedCase) nxJob_deskUp_(job);
  });
  const up = job.base && job.base.desk && (res.clientActions || []).some(function (a) { return a && a.type === 'desk_up'; });
  if (up) { nxJob_deskUp_(job); job.actions = job.actions.filter(function (a) { return a.type !== 'desk_up'; }); job.messages = job.messages.slice(0, job.n0 || job.messages.length); job.round++; return 'continue'; } // 처음 말씀부터 중간 넥스가 다시
  if (res.done === false) {
    job.toolN = (job.toolN || 0) + (Array.isArray(res.assistantContent) ? res.assistantContent.filter(function (b) { return b && b.type === 'tool_use'; }).length : 0);
    try { nxJob_tally_(job, res); } catch (eT) {} // [2026-12-02] 화면에 「지금 하는 일·거절 수」를 쉬운 말로
    // [2026-12-08 넥스 답 검문 나] 이번 차례에 한 일(문서 저장·장부)을 적어 두고, 넥스가 다음 단계 맨 끝에서 볼 「채팅 답 되새김」 한 줄을 도구 결과 뒤에 붙인다(NexGate.js)
    let trNote = res.toolResults;
    try { const rem = typeof nxGateStep_ === 'function' ? nxGateStep_(job, res) : ''; if (rem && Array.isArray(trNote)) trNote = trNote.concat([{ type: 'text', text: rem }]); } catch (eG) {}
    nxJob_capUsd_(job);
    try { const pl = nxJob_planNote_(job); if (pl && Array.isArray(trNote)) trNote = trNote.concat([{ type: 'text', text: pl }]); } catch (eP) {}
    nxJob_dropSeenDocs_(job); // [2026-12-02] 앞 단계에서 이미 본 원본 첨부는 글 한 줄로 — 새 결과를 붙이기 전에
    job.messages = job.messages.concat([{ role: 'assistant', content: res.assistantContent }, { role: 'user', content: trNote }]);
    job.round++;
    return 'continue';
  }
  // [2026-12-23 넥스 앱 Claude 수준 C] 끝내기 전 되짚기 — 사건 일에서 답 속 세액 숫자가 이 사건 계산 저장본에 없으면(암산) 한 번만 돌려보낸다
  try {
    const ob = typeof or_back_ === 'function' ? or_back_(job, res) : ''; // [2026.12.30] 업무지시 — 보고 없이 끝내려 하면 한 번 돌려보냄
    const fc = ob ? '' : nxJob_finalCheck_(job, res);
    let rv = ''; if (!ob && !fc && res.reply && typeof cs_review_ === 'function') { try { rv = cs_review_(job); } catch (eR) { job.csr = { err: String(eR && eR.message || eR).slice(0, 80) }; } } // [2026-12-31 사건 담당자] 검토서는 심사를 거쳐야 끝난다
    let gr = ''; if (!ob && !fc && !rv && res.reply && job.csr && !job.csr.skip && !job.gdr && typeof gd_review_ === 'function') { try { gr = gd_review_(job); } catch (eG) { gd_note_(job, '검토서 반박을 청하지 못함(' + String(eG && eG.message || eG).slice(0, 80) + ')'); } } // [2027-01-01] 심사 뒤 제미나이 반박
    const back = ob || fc || rv || gr;
    if (back) {
      if (fc) job.recheck = (job.recheck || 0) + 1;
      job.messages = job.messages.concat([{ role: 'assistant', content: (Array.isArray(res.assistantContent) && res.assistantContent.length) ? res.assistantContent : [{ type: 'text', text: String(res.reply || '') }] }, { role: 'user', content: [{ type: 'text', text: back }] }]);
      job.round++;
      return 'continue';
    }
  } catch (eF) {}
  job.round++;
  job.reply = res.reply || '이번 요청에 답변을 받지 못했습니다. 다시 한 번 보내주세요.';
  if (job.kind === 'follow' && typeof nfTakeAlert_ === 'function') { try { nfTakeAlert_(job); } catch (eA) {} } // [2026-12-23] 「알림:」 한 줄을 답 검문이 줄이기 전에 떼어 둔다(텔레그램에는 이 줄만)
  if (res.reply && job.kind !== 'order' && typeof nxGateApply_ === 'function') nxGateApply_(job); // [2026-12-08 넥스 답 검문 다] 세무사님께 나가기 전에 GAS가 재고 거른다 — 원래 답은 job.gate.raw에 남는다
  job.status = 'done';
  return 'done';
}
// [2026-12-23 넥스 앱 Claude 수준 C — 세무사님 「권커푸배」(㉢ 되짚기는 사건 일·5단계 넘는 일)] 앱 Claude처럼 일 앞에 차례를 세우고, 끝내기 전에 한 번 되짚는다.
//  ① 사건 일 첫 도구 단계 뒤(또는 5단계를 넘는 순간) 「차례·되짚기」 한 줄을 도구 결과 뒤에 붙인다(넥스만 보는 줄, 0원 — 지시문 길이는 그대로).
//  ② 사건 일이 끝날 때 답 속 세액 숫자를 이 사건 계산 저장본과 GAS가 대조해(citeTaxFigures_, 보고서 저장 때와 같은 잣대) 없으면 한 번만 돌려보낸다.
//     넥스가 계산 도구로 다시 내거나, 저장본에 없는 숫자임을 답에 밝히면 끝난다. 두 번째는 돌려보내지 않는다(되풀이·비용 막음).
function nxJob_caseId_(job) {
  const lc = job && job.base && job.base.context && job.base.context.linkedCase;
  return String((lc && lc.id) || '').trim();
}
// 돈 한도 — 단계 한도를 앞당긴다. 뒤쪽 장치(되짚기·보고 재촉·심사)가 모두 단계 한도를 보므로 따로 고칠 것이 없다
function nxJob_capUsd_(job) {
  const usd = +(job.usage && job.usage.usd) || 0, r = job.round || 0;
  const lim = usd >= NXJOB_USD_CAP_ ? r + 2 : usd >= NXJOB_USD_SOFT_ ? r + 4 : 0;
  if (lim && lim < (job.maxRounds || 0)) { job.maxRounds = lim; job.capUsd = usd; job.capAt = r; }
}
function nxJob_planNote_(job) {
  if (job.capUsd && job.capAt === (job.round || 0)) return '[돈 한도 — 넥스만 보는 줄] 이 일에 쓸 몫이 거의 찼다. 앞으로 ' + (job.maxRounds - job.round - 1) + '단계만 도구를 쓸 수 있다. 더 읽지 말고, 확인된 것을 장부와 검토서에 먼저 저장한다. 업무지시면 보고까지 한다. 못 끝낸 것은 답에 적는다(말씀하시면 이어서 한다).';
  const isCase = !!nxJob_caseId_(job), r = job.round || 0;
  if (isCase && r === 0) return '[차례 — 넥스만 보는 줄] 여러 단계 일이면 먼저 이 말씀을 끝내는 데 할 일 차례(읽을 서류 → 장부 → 계산 도구 → 저장)를 세우고 그 차례대로 간다. 세액은 계산 도구로만, 모르는 값은 근거 있는 잠정치로. 서류가 2개 이상이면 file_read의 files에 이름을 모두 넣어 한 번에(따로 읽어 사실만 줌).';
  if (r === 5 && (job.maxRounds || 0) > 6) return '[되짚기 — 넥스만 보는 줄] 다섯 단계를 넘었다. 말씀하신 일 가운데 끝낸 것·남은 것을 스스로 짚고, 남은 것만 이어 간다. 이미 한 도구 호출을 되풀이하지 않는다.';
  if ((job.maxRounds || 0) >= 12 && r === job.maxRounds - 4) return '[남은 단계 — 넥스만 보는 줄] 세 단계 뒤면 도구를 못 쓴다. 더 읽지 말고, 지금까지 확인된 것을 장부와 검토서에 먼저 저장한다. 못 끝낸 것은 답에 적는다.';
  return '';
}
// [2026-12-23 넥스 GAS 도구 전수조사 ③ — 세무사님 「권커푸배」] 「완료하였나?·저장되었나?」에 넥스가 기억으로 답하지 않고 GAS 기록을 읽게.
//  전수조사(12-14 17:24·17:29, 12-18 14:05): 넥스가 도구를 하나도 부르지 않고 「저장 결과를 확인하지 못했다」고 답함 — 세무사님 「gas가 한 일을 넥스가 알지 못하는」 일.
//  job_lookup kind=recent_work: 이 사건 폴더에서 최근 고친 파일(수정 시각) + 최근 넥스 일감이 부른 저장·장부 도구와 그 결과(됨/막힘). 0원, 읽기만.
const NXJOB_SAVE_TOOLS_ = { save_file_to_folder: 'fileName', export_to_google_doc: 'title', edit_drive_file: 'fileId', office_form: 'form', poa_form: 'do', case_ledger: 'do', calc_scenario: 'name', apply_document_edit: 'fileName' };
function nxJob_recentWork_(caseId, hours) {
  const h = Math.max(1, Math.min(Number(hours) || 72, 24 * 14)), since = Date.now() - h * 3600000, out = { ok: true, 기간: '최근 ' + h + '시간', 고친파일: [], 넥스일: [] };
  const fmt = function (d) { return Utilities.formatDate(new Date(d), 'Asia/Seoul', 'MM-dd HH:mm'); };
  if (caseId && typeof akReadCase_ === 'function' && typeof caseProcNexAllFiles_ === 'function') {
    try {
      const cf = akReadCase_(caseId);
      if (cf) out.고친파일 = caseProcNexAllFiles_(cf).filter(function (f) { return f.modified && new Date(f.modified).getTime() >= since; })
        .sort(function (a, b) { return new Date(b.modified) - new Date(a.modified); }).slice(0, 25)
        .map(function (f) { return { 파일: f.name, 폴더: f.dir || '(사건 폴더 바로 아래)', 고친때: fmt(f.modified) }; });
      else out.사건 = '사건을 찾지 못함: ' + caseId;
    } catch (e) { out.파일오류 = String(e && e.message || e).slice(0, 120); }
  }
  try {
    const it = nxJob_folder_().getFiles(), fs = [];
    while (it.hasNext()) { const f = it.next(); if (f.getLastUpdated().getTime() >= since && f.getSize() < 3000000) fs.push(f); }
    fs.sort(function (a, b) { return b.getLastUpdated() - a.getLastUpdated(); });
    fs.slice(0, 12).forEach(function (f) {
      let j; try { j = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { return; }
      const lc = j && j.base && j.base.context && j.base.context.linkedCase;
      if (caseId && String((lc && lc.id) || '') !== String(caseId)) return;
      const res = {}; (j.messages || []).forEach(function (m) { if (m && m.role === 'user' && Array.isArray(m.content)) m.content.forEach(function (b) { if (b && b.type === 'tool_result') res[b.tool_use_id] = b; }); });
      const did = [];
      (j.messages || []).forEach(function (m) {
        if (!m || m.role !== 'assistant' || !Array.isArray(m.content)) return;
        m.content.forEach(function (b) {
          if (!b || b.type !== 'tool_use' || !NXJOB_SAVE_TOOLS_[b.name]) return;
          const r = res[b.id], txt = r ? (typeof r.content === 'string' ? r.content : JSON.stringify(r.content || '')).slice(0, 400) : '';
          const bad = !r ? '결과 없음' : (r.is_error || /"refused"\s*:\s*true|"ok"\s*:\s*false|"error"\s*:/.test(txt)) ? '막힘' : '됨';
          did.push(b.name + (b.input && b.input[NXJOB_SAVE_TOOLS_[b.name]] ? '(' + String(b.input[NXJOB_SAVE_TOOLS_[b.name]]).slice(0, 60) + ')' : '') + ' — ' + bad);
        });
      });
      out.넥스일.push({ 때: String(j.updated || '').slice(5, 16), 상태: j.status === 'done' ? '끝남' : j.status === 'error' ? '멈춤' : String(j.status || ''), 저장장부: did.slice(-12), 답앞: String(j.reply || '').replace(/\s+/g, ' ').slice(0, 80) });
    });
  } catch (e) { out.일감오류 = String(e && e.message || e).slice(0, 120); }
  out.안내 = '고친파일 = 드라이브에 실제로 저장된 때(이 시각이 넥스 저장 때와 맞으면 저장된 것). 넥스일 = 넥스 일감이 부른 저장·장부 도구와 결과. 둘 다 없으면 「저장 기록이 없다」고 사실대로 답한다.';
  return out;
}
// [2026-12-23 넥스 GAS 도구 전수조사 ⑥ — 세무사님 「권커푸배」] 도구 쓰임 성적 — 지난 며칠 넥스 일감이 부른 도구를 세어
//  설정 › 조직·지침 탭 「넥스 답 성적」 카드에 붙인다(0원, 일감 파일만 읽음). 늘 0번인 도구(화면 대행·위하고·홈택스·위택스·도구 찾기)와 계산기 쓴 수를 따로 보인다.
//  전수조사(12-10~12-23): 일감 258·도구 68/226·계산기 6/114 — 「쓸 수 있는데 안 쓰는」 것을 날마다 보게.
const NXJOB_WATCH_TOOLS_ = ['screen_action', 'wehago', 'yangdo_korea', 'hometax', 'wetax', 'tool_search_tool_bm25', 'case_ledger', 'calc_scenario', 'office_form', 'lookup_nts_ruling', 'find_tax_cases', 'gemini_ask', 'browse_tax_calculators'];
function nxJob_toolStats_(days) {
  const d = Math.max(1, Math.min(Number(days) || 7, 30)), since = Date.now() - d * 86400000, tn = {};
  let jobs = 0, calls = 0, skipped = 0;
  try {
    const it = nxJob_folder_().getFiles(), fs = [];
    while (it.hasNext()) { const f = it.next(); if (f.getLastUpdated().getTime() >= since) fs.push(f); }
    fs.sort(function (a, b) { return b.getLastUpdated() - a.getLastUpdated(); });
    fs.forEach(function (f, i) {
      if (i >= 80 || f.getSize() > 3000000) { skipped++; return; }
      let j; try { j = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { skipped++; return; }
      jobs++;
      (j.messages || []).forEach(function (m) {
        if (!m || m.role !== 'assistant' || !Array.isArray(m.content)) return;
        m.content.forEach(function (b) {
          if (!b || (b.type !== 'tool_use' && b.type !== 'server_tool_use')) return;
          const nm = String(b.name || ''); if (!nm) return;
          tn[nm] = (tn[nm] || 0) + 1; calls++;
        });
      });
    });
  } catch (e) { return { error: '넥스 일감을 읽지 못함: ' + String(e && e.message || e).slice(0, 100) }; }
  const calcAll = typeof TAX_TOOL_TO_CATEGORY_ !== 'undefined' ? Object.keys(TAX_TOOL_TO_CATEGORY_) : [];
  const calcUsed = calcAll.filter(function (k) { return tn[k]; });
  const totalTools = (typeof DRIVE_TOOLS !== 'undefined' && Array.isArray(DRIVE_TOOLS)) ? DRIVE_TOOLS.length : 0;
  return { success: true, days: d, jobs: jobs, calls: calls, skipped: skipped, kinds: Object.keys(tn).length, totalTools: totalTools,
    top: Object.keys(tn).sort(function (a, b) { return tn[b] - tn[a]; }).slice(0, 12).map(function (k) { return [k, tn[k]]; }),
    watch: NXJOB_WATCH_TOOLS_.map(function (k) { return [k, tn[k] || 0]; }),
    calc: { used: calcUsed.length, total: calcAll.length, names: calcUsed.slice(0, 12) } };
}
function nxJob_isStatusAsk_(t) {
  t = String(t || '').trim();
  return t.length <= 80 && /(완료|끝났|끝냈|마쳤|저장|반영|올렸|고쳤|만들었|보냈|됐|되었|했)/.test(t) && /(나|냐|니|는지|는가|었어|됐어|했어|어요|습니까|요)\s*\??\s*$|\?\s*$/.test(t);
}
function nxJob_lastAsk_(job) {
  const ms = job && job.messages || [];
  for (let i = ms.length - 1; i >= 0; i--) {
    const m = ms[i]; if (!m || m.role !== 'user') continue;
    if (typeof m.content === 'string') return m.content;
    if (Array.isArray(m.content)) { const t = m.content.filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text; }).join(' '); if (t) return t; if (m.content.some(function (b) { return b && b.type === 'tool_result'; })) return ''; }
  }
  return '';
}
// [2026-12-23 넥스 GAS 도구 전수조사 ⑤ — 세무사님 「권커푸배」] 세액 숫자만 되짚던 것을 안분·평가 숫자에도.
//  답이 안분(취득가액·필요경비·세액 나누기)·평가액(시가·보충적 평가·기준시가 환산)을 만 원 넘는 숫자로 내놓는데 이번 일에서 계산 도구를 하나도 안 썼으면(머리로 셈) 한 번만 돌려보낸다.
//  계산 도구 = calculate_*·allocate_*·case_ledger do=calc·calc_scenario·biz_*_calc. 넥스가 「계산 도구로 아직 못 냄」을 밝혔으면 넘어간다.
function nxJob_calcCheck_(job, res) {
  const t = String(res && res.reply || '');
  if (!/(안분|나눈\s*몫|평가액|시가\s*(는|로|를)|보충적\s*평가|기준시가\s*(로\s*)?환산|환산\s*취득가)/.test(t)) return '';
  if (!/\d{1,3}(,\d{3}){2,}|\d{7,}/.test(t)) return '';
  const tn = job.toolNames || {};
  const used = Object.keys(tn).some(function (k) { return /^(calculate_|allocate_|calc_scenario$|case_ledger_calc$|biz_.*_calc$|browse_tax_calculators$)/.test(k); });
  if (used) return '';
  if (/계산\s*도구로\s*(아직\s*)?(못|안)|어림|대략|잠정치/.test(t)) return '';
  return '[끝내기 전 되짚기 — GAS 자동, 넥스만 보는 줄] 방금 답에 안분·평가 숫자가 있는데 이번 일에서 계산 도구를 하나도 쓰지 않았다(머리로 셈). 세무사님께 나가기 전에 그 숫자를 계산 도구(안분은 calculate_proportional_allocation 등 — tool_search로 찾아 싣기, 평가는 calculate_land_value·calculate_house_value 등, 사건 세액은 case_ledger do=calc)로 다시 내어 고쳐 답하거나, 도구로 낸 값이 아니면 답에 「계산 도구로 아직 못 냄(어림)」이라고 밝힌다.';
}
function nxJob_finalCheck_(job, res) {
  if (!res || !res.reply || job.recheck) return '';
  if ((job.round || 0) + 1 >= (job.maxRounds || 0)) return ''; // 단계 한도에 닿았으면 돌려보내지 않는다
  // [2026-12-23 전수조사 ③] 「완료했나·저장됐나」를 도구 하나 없이 답하면 한 번 돌려보낸다 — GAS 기록(recent_work)을 읽고 답하게
  if (!(job.toolN > 0) && nxJob_isStatusAsk_(nxJob_lastAsk_(job))) return '[끝내기 전 되짚기 — GAS 자동, 넥스만 보는 줄] 세무사님이 일이 끝났는지·저장됐는지 물으셨는데 도구를 하나도 쓰지 않고 답했다. 기억으로 답하지 말고 job_lookup kind=recent_work(caseId — 최근 고친 파일 시각·넥스 일감의 저장·장부 결과)로 확인하고, 있으면 파일 이름·시각으로, 없으면 「저장 기록이 없다」고 사실대로 짧게 답한다.';
  const caseId = nxJob_caseId_(job);
  if (!caseId || typeof citeTaxFigures_ !== 'function' || typeof job_findCase_ !== 'function') return '';
  const c = job_findCase_(caseId);
  if (!c) return '';
  const tf = citeTaxFigures_(c, String(res.reply));
  if (!tf || !tf.없음 || !tf.없음.length) return nxJob_calcCheck_(job, res);
  if (/저장본에\s*없|계산\s*도구로\s*(아직\s*)?(못|안)|암산|예시\s*[—-]/.test(String(res.reply))) return ''; // 넥스가 이미 밝힘
  return '[끝내기 전 되짚기 — GAS 자동, 넥스만 보는 줄] 방금 답의 세액 숫자 ' + tf.없음.slice(0, 5).join(', ') + (tf.없음.length > 5 ? ' 외 ' + (tf.없음.length - 5) + '개' : '')
    + '가 이 사건 계산 저장본(' + (tf.저장본수 || 0) + '개)에 없다. 세무사님께 나가기 전에 계산 도구(calculate_*·case_ledger do=calc·calc_scenario)로 다시 내 저장본 숫자로 고쳐 답하거나, 계산 도구로 낸 값이 아니면 답에 「계산 도구로 아직 못 냄」이라고 밝혀 다시 답한다. 이 줄 이야기는 답에 쓰지 않는다.';
}
// [2026-12-02] 도구가 돌려준 원본 첨부(PDF·그림 통째 — read_drive_file raw 등)는 넥스가 한 단계 본 뒤 글 한 줄로 바꾼다.
//  실사건 12-02: 계약서 PDF 원본(약 1MB)이 6단계째에 들어와 남은 14단계 내내 실려 다녀 한 번 지시에 2.2달러(대부분 그 원본을 다시 싣는 값).
//  넥스는 그 단계에서 원본을 보고 읽은 것을 적어 두었으므로, 다시 필요하면 다시 부르면 된다. 세무사님이 붙이신 파일(도구 결과가 아닌 것)은 건드리지 않는다.
function nxJob_dropSeenDocs_(job) {
  let n = 0;
  (job.messages || []).forEach(function (m) {
    if (!m || m.role !== 'user' || !Array.isArray(m.content)) return;
    m.content.forEach(function (b) {
      if (!b || b.type !== 'tool_result' || !Array.isArray(b.content)) return;
      b.content = b.content.map(function (x) {
        if (!x || (x.type !== 'document' && x.type !== 'image') || !x.source || x.source.type !== 'base64') return x;
        n++; return { type: 'text', text: '(원본 첨부는 앞 단계에서 이미 보았다 — 비용 때문에 대화에서 뺐다. 그때 읽은 내용으로 이어 가고, 꼭 다시 봐야 하면 같은 도구로 다시 부른다.)' };
      });
    });
  });
  return n;
}
// 실행을 놓을 때 — 끝났으면 유료 기록·텔레그램 답, 그리고 저장
function nxJob_end_(job) {
  job.lease = null;
  if (job.status === 'done' && job.kind === 'order') nxCmpKeepIf_('team', function () { return { job: job, model: job.usage && job.usage.model, won: ((job.usage && job.usage.usd) || 0) * CASEPROC_AI_KRW_ }; }); // [2026-12-30 나-2]
  if (job.status !== 'run') { job.endedMs = Date.now(); nxJob_logPaid_(job); }
  if (job.status !== 'run' && job.kind === 'order' && typeof or_jobDone_ === 'function') { try { or_jobDone_(job); } catch (eOr) { console.error('업무지시 마무리 실패: ' + eOr.message); } } // [2026-12-25 업무지시] 맡은 팀 일이 끝나면 장부로
  if (typeof cs_log_ === 'function') { try { cs_log_(job); } catch (eCs) { console.error('사건 담당 일지 실패: ' + eCs.message); } } // [2026-12-31] 사건 담당 일지
  if (job.status !== 'run' && typeof tg_jobDone_ === 'function') { try { tg_jobDone_(job); } catch (eTg) { console.error('텔레그램 답 보내기 실패: ' + eTg.message); } } // [2026-11-29] 봇이 맡긴 일이면 봇으로 답(job.tgSent로 한 번만)
  try { nxJob_save_(job); } catch (e2) { console.error('넥스 일감 저장 실패: ' + e2.message); }
}

// 유료 질문 기록 — 끝났든 멈췄든 쓴 만큼 한 번(예전엔 화면이 답을 받아야만 적어 실패한 차례가 안 보였다)
//  이어서 하기로 다시 돌면 그 뒤에 더 쓴 만큼만 한 줄 더(같은 돈을 두 번 적지 않음). 잠금 밖에서 부른다(기록 함수가 따로 잠금)
function nxJob_logPaid_(job) {
  const usd = +(job.usage && job.usage.usd) || 0, delta = Math.round((usd - (+job.paidUsd || 0)) * 1e6) / 1e6;
  if (delta <= 0) return;
  job.paidUsd = usd;
  try { ai_logPaid_({ entry: { kind: job.kind || 'chat', model: (job.usage && job.usage.model) || '', usd: delta, q: (job.status === 'done' ? '' : '[멈춤] ') + job.q } }); } catch (e) {}
}

function nxJob_poll_(id) {
  id = nxJob_cleanId_(id);
  // [2026-12-08 위하고 도구] 넥스가 건 위하고 일감이 있으면 진행 답에 실어 보낸다 — 넥스 창이 커넥터로 하고 bkwt_done으로 돌려줌(WehagoTool.js)
  const wh = (function () { try { return typeof bkwt_pendingForScreen_ === 'function' ? bkwt_pendingForScreen_() : null; } catch (e) { return null; } })();
  try { const t = CacheService.getScriptCache().get('nxjob_st_' + id); if (t) { const s = JSON.parse(t); if (wh) s.wh = wh; return s; } } catch (e) {}
  const job = nxJob_load_(id);
  return job ? nxJob_snap_(job, wh ? { wh: wh } : null) : { missing: true, id: id, status: '' };
}
// [2026-12-29] 멈춘 까닭을 사실대로 — 누가 멈췄는지 모르면 「세무사님이」라고 쓰지 않는다
function nxJob_stopWhy_(by) {
  return { button: '화면의 멈춤 단추로 멈췄습니다', voice: '말씀으로 멈췄습니다', order: '업무지시를 거두어 멈췄습니다' }[String(by || '')] || '도중에 멈췄습니다';
}
function nxJob_stop_(id, by) {
  by = /^(button|voice|order)$/.test(String(by || '')) ? String(by) : '1';
  id = nxJob_cleanId_(id);
  try { CacheService.getScriptCache().put('nxjob_stop_' + id, by, 21600); } catch (e) {}
  let stoppedNow = null;
  const r = withLock_(10000, function () {
    const job = nxJob_load_(id);
    if (!job) return { missing: true };
    if (job.status === 'run' && !(job.lease && job.lease.until > Date.now())) { job.status = 'stopped'; job.error = nxJob_stopWhy_(by); job.endedMs = Date.now(); nxJob_save_(job); stoppedNow = job; }
    return nxJob_snap_(job);
  });
  if (stoppedNow) { nxJob_logPaid_(stoppedNow); try { nxJob_save_(stoppedNow); } catch (e) {} } // 도는 실행이 있으면 그 실행이 다음 단계 앞에서 멈추고 적는다
  return r;
}
// 이어서 하기 — 멈춘(오류·중단) 일감을 그 단계부터 다시. 이미 끝난 단계는 다시 돌지 않는다
function nxJob_resume_(id) {
  id = nxJob_cleanId_(id);
  try { CacheService.getScriptCache().remove('nxjob_stop_' + id); } catch (e) {}
  const r = withLock_(10000, function () {
    const job = nxJob_load_(id);
    if (!job) return { missing: true };
    if (job.status === 'error' || job.status === 'stopped') { job.status = 'run'; job.error = ''; job.endedMs = 0; job.acked = false; job.appended = false; nxJob_save_(job); }
    return { ok: true };
  });
  if (r && (r.missing || r.error)) return r;
  nxJob_openSet_(id, true);
  return nxJob_run_(id, 'screen', NXJOB_CHUNK_MS_);
}
// 화면이 답을 받아 갔음 — 서버가 대화에 따로 넣지 않는다(이미 넣었으면 appended로 알려 화면이 중복으로 넣지 않게)
function nxJob_ack_(id) {
  id = nxJob_cleanId_(id);
  const r = withLock_(10000, function () {
    const job = nxJob_load_(id);
    if (!job) return { missing: true };
    job.acked = true; nxJob_save_(job);
    return { ok: true, appended: !!job.appended };
  });
  nxJob_openSet_(id, false);
  return r;
}
// 이 대화에서 아직 도는(또는 끝났는데 대화에 안 들어간) 일감 — 화면이 대화를 열 때 이어 보기
function nxJob_listForConv_(convId) {
  convId = String(convId || '');
  if (!convId) return { jobs: [] };
  const out = [];
  nxJob_openList_().forEach(function (id) {
    const j = nxJob_load_(id);
    if (j && j.convId === convId && !j.acked && !j.appended) out.push(nxJob_snap_(j, { q: j.q }));
  });
  return { jobs: out };
}

// 화면이 받아 가지 않은 결과를 대화에 넣기(질문이 대화에 없으면 질문도) — 저장은 뒤 일 저장(bg)으로, 화면 쪽 저장은 합쳐짐(ai_convSave)
function nxJob_appendToConv_(job) {
  if (!job.convId) { job.appended = true; return; }
  const ld = ai_convLoad({ id: job.convId });
  const conv = ld && ld.conversation;
  if (!conv) { job.appended = true; return; }
  const msgs = (conv.messages || []).slice();
  const tail = msgs.slice(-12);
  const follow = job.kind === 'follow'; // [2026-12-02] 저절로 이어 하기(NexFollow.js) — 세무사님이 하신 말이 아니므로 물음을 세무사님 글로 넣지 않고, 답 머리에 무슨 일인지 적는다
  if (!follow && job.q && !tail.some(function (m) { return m && m.role === 'user' && m.content === job.q; })) msgs.push({ role: 'user', content: job.q, nxJob: job.id });
  let text;
  if (job.status === 'done') {
    text = job.reply || '';
    const screenOnly = (job.actions || []).filter(function (a) { return a && /^(edit_document|diagram_mermaid|navigate_to|open_view|confirm_action|preview_reload)$/.test(a.type); });
    if (screenOnly.length) text += '\n\n(화면에서 할 일 ' + screenOnly.length + '건은 그 화면이 닫혀 있어 넣지 못했습니다 — 필요하면 다시 시켜 주세요.)';
  } else {
    text = '⚠ 넥스가 일하다 멈췄습니다: ' + (job.error || job.status) + ' — 지금까지 ' + (job.round || 0) + '단계·도구 ' + (job.toolN || 0) + '번. 질문과 한 일은 서버에 남아 있습니다(일감 ' + job.id + ').';
  }
  if (follow) text = '📎 ' + String(job.q || '저절로 이어 하기').replace(/^\[저절로 이어 하기\]\s*/, '저절로 이어 하기 — ') + '\n\n' + text;
  const gateOn = job.status === 'done' && job.gate && typeof nxGateForMsg_ === 'function'; // [2026-12-08 넥스 답 검문] 회색 GAS 줄·원래 답도 대화에 남긴다
  msgs.push({ role: 'assistant', content: text, nxJob: job.id, nxJobState: job.status, stat: job.status === 'done' ? (gateOn ? nxGateStat_(nxReplyStat_(text), job.gate) : nxReplyStat_(text)) : undefined, gate: gateOn ? nxGateForMsg_(job.gate) : undefined }); // [2026.11.28 채팅 기조] 답 성적
  const saved = ai_convSave({ bg: true, conversation: Object.assign({}, conv, { messages: msgs, baseUpdatedAt: '' }) });
  if (saved && saved.error) throw new Error(saved.error);
  job.appended = true;
}

// 1분 틱 — 주인 없는 일감을 이어 돌리고, 끝났는데 화면이 안 받아 간 결과를 대화에 넣는다
function nxJob_tick_(budgetMs) {
  try { if (typeof gd_tick_ === 'function') gd_tick_(); } catch (e) { console.error('제미나이 차례 점검 실패: ' + e.message); }
  const t0 = Date.now(), ids = nxJob_openList_();
  if (!ids.length) return { n: 0 };
  let ran = 0;
  const got = {}; ids.forEach(function (id) { got[id] = nxJob_load_(id); });
  ids.sort(function (a, b) { const x = String((got[a] || {}).updated || ''), y = String((got[b] || {}).updated || ''); return x < y ? -1 : x > y ? 1 : 0; }); // [2027-01-02] 오래 못 돈 것부터 — 죽는 일감 하나가 뒤를 막지 않게
  ids.forEach(function (id) {
    if (Date.now() - t0 > budgetMs) return;
    let job = ran ? nxJob_load_(id) : got[id];
    if (!job) { nxJob_openSet_(id, false); return; }
    if (job.createdMs && Date.now() - job.createdMs > 2 * 86400000) { nxJob_openSet_(id, false); return; } // 이틀 지난 것은 목록에서만 뺌(파일은 남김)
    if (job.status === 'run') {
      if (job.gd && gd_hold_(job)) return;
      if (job.lease && job.lease.until > Date.now()) return; // 다른 실행(화면 묶음)이 돌리는 중
      try { nxJob_run_(id, 'tick', Math.max(30000, budgetMs - (Date.now() - t0) - 60000)); ran++; } catch (e) { console.error('넥스 일감 이어 돌리기 실패: ' + e.message); }
      job = nxJob_load_(id);
      if (!job || job.status === 'run') return;
    }
    if (job.acked || job.appended) { nxJob_openSet_(id, false); return; }
    if (!job.appended && job.endedMs && Date.now() - job.endedMs > NXJOB_APPEND_AFTER_MS_) {
      try {
        nxJob_appendToConv_(job); // 대화 저장이 안에서 잠근다(잠금을 겹쳐 쥐지 않음)
        try { withLockStrict_(10000, function () { const j2 = nxJob_load_(id); if (j2) { j2.appended = true; nxJob_save_(j2); } }); } catch (eL) {} // 대화에는 이미 넣었다 — 표시만 못 남긴 것(기록은 withLockStrict_)
        if (typeof tg_jobUnseen_ === 'function') { try { tg_jobUnseen_(job); } catch (eTg) {} } // [2026-11-29] 화면이 못 받아 간 넥스 일 — 봇으로 「끝났습니다」(봇이 맡긴 일은 이미 답함)
        nxJob_openSet_(id, false);
      } catch (e) { console.error('넥스 일감 대화 넣기 실패: ' + e.message); }
    }
  });
  return { n: ids.length, ran: ran };
}

// ── [2026-12-30 나-2] 두 답 견주기 — 늘 올라가 있는 작은 몫(스위치·막는 문·받아 적기·10분에 한 번 깨우기). 본체는 SelfImprove.js 끝(받아 쓰는 묶음)
//  스위치: 스크립트 속성 NX_COMPARE = 켬. 처음에는 꺼져 있다. 끄면 받아 적지도 보내지도 않는다
var NX_CMP_ = null; // 견주는 동안만 값이 있다(이 실행 안에서만). 있으면 사건 저장·장부·사건 고치기가 저장하지 않는다
function nxCmpSet_(v) { NX_CMP_ = v || null; }
function nxCmpHold_() { if (!NX_CMP_) return false; NX_CMP_.held = (NX_CMP_.held || 0) + 1; return true; }
function nxCmpGate_(block) { return nxCmpTool_(block.name, block.input || {}); } // 글이면 그 글이 도구 결과, null이면 읽기라서 그대로 실행
function nxCmpOn_() { try { return PropertiesService.getScriptProperties().getProperty('NX_COMPARE') === '켬'; } catch (e) { return false; } }
function nxCmpKeepIf_(kind, make) { try { if (!NX_CMP_ && nxCmpOn_()) nxCmpKeep_(kind, make()); } catch (e) { console.error('두 답 견주기 받아 적기 실패: ' + (e && e.message || e)); } } // 하던 일은 그대로 간다
function nxCmpSnapIf_(team, cid, jobId) { try { if (cid && nxCmpOn_()) nxCmpSnap_(team, cid, jobId); } catch (e) { console.error('판단 시험 사본 뜨기 실패: ' + (e && e.message || e)); } } // 하던 일은 그대로 간다
function nxCmpTickIf_() {
  const ch = CacheService.getScriptCache();
  if (ch.get('nx_cmp_gap')) return;
  ch.put('nx_cmp_gap', '1', 590);
  if (nxCmpOn_() && PropertiesService.getScriptProperties().getProperty('NX_CMP_DUE')) bgEnqueue_('nx_compare', {}, 'nx_compare', '두 답 견주기');
}
