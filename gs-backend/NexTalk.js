// ============================================================
// [2026-12-02] 넥스 대화 Cloud Run — 세무사님 「클로드 런이 비용이 문제다」 → 「나로 하자」 → 「권장대로 만들고 커푸배하라」
//  계획서: 총괄관리자/_기록/넥스대화_CloudRun_계획서_20261202.html (정할 것 ㉠~㉤ 권장안)
//  넥스 창 대화(nxAiRunTurn_)만 Claude 부르기를 Cloud Run(netax-nex-talk)이 맡는다 — 답이 흘러나오고, 6분 한도·2분 반 쪼개기가 없다.
//  job 서버는 그대로: 짐 꾸리기(callClaude __remotePrep) · 도구 실행·단계마다 저장(callClaude __remoteResult → nxJob_applyRes_) · 마무리(nxJob_end_).
//  Cloud Run은 고객 서류·장부를 직접 열지 않는다 — Claude 열쇠만 이 입구에서 받아 쓴다(자기 서비스 계정 ID 토큰을 보여야 줌).
//  무료 몫 지킴이: 넥스 대화·사건 직결이 쓴 시간·보낸 데이터를 그달 칸에 더하고, 무료 몫의 90%(전송은 1달러)에 닿으면 새 길을 닫는다 → 화면은 지금 길(넥스 일감).
//  구글 예산 알림은 알리기만 하고 멈추지 않으므로 여기서 지킨다. 텔레그램·밤 넥스·1분 틱은 지금 길 그대로(㉣).
// ============================================================
const NXTALK_URL_DEFAULT_ = 'https://netax-nex-talk-721297467805.asia-northeast3.run.app';
const NXTALK_SA_ = 'nex-talk@netax-job.iam.gserviceaccount.com';  // Cloud Run 서비스 계정 — 이 계정의 ID 토큰만 받는다
const NXTALK_AUD_ = 'https://job.netax.kr/nxtalk';                // ID 토큰의 받는 이
const NXTALK_LEASE_MS_ = 12 * 60000;                              // Cloud Run이 쥔 일감 — 단계마다 늘림. 죽으면 이만큼 뒤 1분 틱이 이어 감
// 서울(2등급) 값 — cloud.google.com/run/pricing 12-02 읽음(요청할 때만 셈하는 방식, 일하는 시간). 무료 몫은 1등급 값으로 친 금액만큼 깎아 줌
const NXTALK_PRICE_ = { cpu: 0.0000336, mem: 0.0000035, egressGiB: 0.19, freeCpuUsd: 180000 * 0.000024, freeMemUsd: 360000 * 0.0000025, egressCapUsd: 1, guard: 0.9 };
const NXTALK_SIZE_ = { talk: { cpu: 0.25, mem: 0.5 }, reader: { cpu: 1, mem: 1 }, eum: { cpu: 1, mem: 0.25 }, free: { cpu: 0.25, mem: 0.25 }, recall: { cpu: 2, mem: 4 } }; // ㉠ 넥스 대화 0.25 vCPU·512MiB · 사건 직결 1 vCPU·1GiB(cloudrun/README.md) · 이음챗 출입증 서버 1 vCPU·256MiB(12-02 파이어베이스 지킴이 때 더함)

function nxTalk_cfg_() {
  const p = PropertiesService.getScriptProperties();
  const off = /^(0|false|off|끔)$/i.test(String(p.getProperty('NXTALK_ON') || '').trim());
  const url = String(p.getProperty('NXTALK_URL') || NXTALK_URL_DEFAULT_).trim().replace(/\/+$/, '');
  return { on: !off && !!url, url: url };
}
function nxTalk_ym_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMM'); }
function nxTalk_useGet_(ym) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NXTALK_USE_' + (ym || nxTalk_ym_())) || 'null') || { talk: { sec: 0, n: 0, bytes: 0 }, reader: { sec: 0, n: 0 } }; }
  catch (e) { return { talk: { sec: 0, n: 0, bytes: 0 }, reader: { sec: 0, n: 0 } }; }
}
// 쓴 몫 더하기 — who: 'talk' | 'reader', d: { sec, n, bytes } (서비스가 지난번 알린 뒤 쓴 만큼)
function nxTalk_useAdd_(who, d) {
  if (!d || !(who === 'talk' || who === 'reader' || who === 'eum' || who === 'free' || who === 'recall')) return;
  const sec = Math.max(0, Math.min(86400, Number(d.sec) || 0)), n = Math.max(0, Math.min(1e6, Number(d.n) || 0)), bytes = Math.max(0, Math.min(5e9, Number(d.bytes) || 0));
  if (!sec && !n && !bytes) return;
  const ym = nxTalk_ym_();
  try { withLockStrict_(15000, function () {
    const u = nxTalk_useGet_(ym), x = u[who] || (u[who] = { sec: 0, n: 0, bytes: 0 });
    x.sec = Math.round(((+x.sec || 0) + sec) * 10) / 10; x.n = (+x.n || 0) + n; x.bytes = (+x.bytes || 0) + bytes;
    PropertiesService.getScriptProperties().setProperty('NXTALK_USE_' + ym, JSON.stringify(u));
  }); } catch (e) {} // 여기서 멈추면 답 전달까지 막힌다 — 실패 기록은 withLockStrict_가 남긴다
}
// 그달 쓴 몫을 돈으로 — 무료 몫 대비 몇 %
function nxTalk_spend_(u) {
  u = u || nxTalk_useGet_();
  const P = NXTALK_PRICE_, S = NXTALK_SIZE_, t = u.talk || {}, r = u.reader || {}, eu = u.eum || {}, f = u.free || {}, rc = u.recall || {};
  const cpuUsd = (+t.sec || 0) * S.talk.cpu * P.cpu + (+r.sec || 0) * S.reader.cpu * P.cpu + (+eu.sec || 0) * S.eum.cpu * P.cpu + (+f.sec || 0) * S.free.cpu * P.cpu + (+rc.sec || 0) * S.recall.cpu * P.cpu;
  const memUsd = (+t.sec || 0) * S.talk.mem * P.mem + (+r.sec || 0) * S.reader.mem * P.mem + (+eu.sec || 0) * S.eum.mem * P.mem + (+f.sec || 0) * S.free.mem * P.mem + (+rc.sec || 0) * S.recall.mem * P.mem;
  const egUsd = (+t.bytes || 0) / 1073741824 * P.egressGiB;
  const cpuPct = cpuUsd / P.freeCpuUsd * 100, memPct = memUsd / P.freeMemUsd * 100, egPct = egUsd / P.egressCapUsd * 100;
  const r1 = function (x) { return Math.round(x * 10) / 10; };
  return { cpuUsd: cpuUsd, memUsd: memUsd, egUsd: egUsd, cpuPct: r1(cpuPct), memPct: r1(memPct), egPct: r1(egPct), maxPct: r1(Math.max(cpuPct, memPct, egPct)),
    talkSec: Math.round(+t.sec || 0), readerSec: Math.round(+r.sec || 0), eumSec: Math.round(+eu.sec || 0), freeSec: Math.round(+f.sec || 0), recallSec: Math.round(+rc.sec || 0), talkN: +t.n || 0, bytes: +t.bytes || 0 };
}
function nxTalk_guard_() {
  const s = nxTalk_spend_();
  if (s.cpuPct >= NXTALK_PRICE_.guard * 100 || s.memPct >= NXTALK_PRICE_.guard * 100) return { ok: false, why: '이번 달 Cloud Run 무료 몫 ' + Math.max(s.cpuPct, s.memPct) + '% — 다음 달 1일까지 지금 길로', s: s };
  if (s.egPct >= 100) return { ok: false, why: '이번 달 데이터 전송 상한(1달러) — 다음 달 1일까지 지금 길로', s: s };
  return { ok: true, s: s };
}

// 화면(넥스 창)이 맡길 때 — 일감을 만들고(돌리지 않음) 새 길이 열려 있으면 표를 준다. 닫혀 있으면 화면이 지금 길(nexjob_run)로 돌린다
function nxTalk_start_(body) {
  const made = nxJob_create_(body);
  if (made && made.error) return made;
  const id = made.id, cfg = nxTalk_cfg_();
  const no = function (why) { return { id: id, talk: null, why: why }; };
  if (made.done) return no('GAS가 바로 답함');
  if (!cfg.on) return no('새 길 꺼짐');
  const m = (typeof MODEL_CONFIG !== 'undefined' && MODEL_CONFIG[body.model]) || null;
  if (m && m.provider === 'gemini') return no('제미니 모델은 지금 길로');
  const g = nxTalk_guard_();
  if (!g.ok) {
    try { // 이번 달 처음 닫힐 때 한 번만 텔레그램(시스템 주제)
      const p = PropertiesService.getScriptProperties(), k = 'NXTALK_CLOSED_' + nxTalk_ym_();
      if (!p.getProperty(k)) { p.setProperty(k, '1'); if (typeof tg_sys_ === 'function') tg_sys_('넥스 대화 새 길(Cloud Run)을 닫았습니다 — ' + g.why + '. 넥스는 지금 길로 그대로 답합니다(돈 안 나감).'); }
    } catch (e) {}
    return no(g.why);
  }
  const ticket = Utilities.getUuid().replace(/-/g, '');
  try { CacheService.getScriptCache().put('nxtalk_tk_' + id, ticket, 21600); } catch (e) { return no('표를 만들지 못함'); }
  return { id: id, talk: { url: cfg.url, ticket: ticket } };
}

// Cloud Run 서비스 계정의 ID 토큰 확인 — 구글 tokeninfo로 서명·만료를 보고, 받는 이·계정을 맞댄다(맞은 토큰은 만료 전까지 캐시)
function nxTalk_verify_(idt, sa, aud) { // [2026-12-24] sa·aud를 주면 그 계정의 표만(무료 밤일 서버) — 안 주면 넥스 대화 서버
  sa = sa || NXTALK_SA_; aud = aud || NXTALK_AUD_;
  idt = String(idt || '');
  if (idt.length < 100 || idt.length > 4096) return false;
  const cache = CacheService.getScriptCache();
  let key = '';
  try { key = 'nxtalk_idt_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idt + (sa === NXTALK_SA_ && aud === NXTALK_AUD_ ? '' : '|' + sa + '|' + aud))).slice(0, 40); if (cache.get(key)) return true; } catch (e) {}
  let info = null;
  try {
    const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idt), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return false;
    info = JSON.parse(r.getContentText());
  } catch (e) { return false; }
  const exp = Number(info.exp) * 1000;
  const ok = info && /^(https:\/\/)?accounts\.google\.com$/.test(String(info.iss || '')) && info.aud === aud && info.email === sa && String(info.email_verified) === 'true' && exp > Date.now();
  if (ok && key) { try { cache.put(key, '1', Math.max(1, Math.min(3000, Math.floor((exp - Date.now()) / 1000) - 60))); } catch (e) {} }
  return !!ok;
}
function nxTalk_ticketOk_(id, ticket) {
  try { const t = CacheService.getScriptCache().get('nxtalk_tk_' + id); return !!t && String(ticket || '') === t; } catch (e) { return false; }
}
// 짐 꾸리기 — 이번 단계 요청(부르지 않음)
function nxTalk_prep_(job) {
  let r; try { r = nxChatRound_(Object.assign(nxJob_body_(job), { __remotePrep: true })); } catch (e) { r = { error: '짐 꾸리기 오류: ' + (e && e.message || e) }; }
  return r || { error: '짐 꾸리기 결과 없음' };
}
function nxTalk_release_(job) {
  if (job && job.lease && job.lease.by === 'talk') { job.lease = null; nxJob_save_(job); }
}

// Cloud Run → job 서버 입구(로그인 없는 입구 — 서비스 계정 ID 토큰 + 일감 표를 본다)
//  nxtalk_begin: 일감을 쥐고 첫 짐과 Claude 열쇠를 준다 · nxtalk_step: 받은 답 처리(도구 실행·저장) → 다음 짐 또는 끝 · nxtalk_release: 놓기(화면·1분 틱이 이어 감)
function nxTalk_entry_(body) {
  if (!nxTalk_verify_(body._idt)) return { error: '인증 실패' };
  if (body.use) { try { nxTalk_useAdd_('talk', body.use); } catch (e) {} }
  if (body.action === 'nxtalk_use') return { ok: true };
  const id = nxJob_cleanId_(body.id);
  if (!id || !nxTalk_ticketOk_(id, body.ticket)) return { error: '표가 맞지 않습니다', fallback: true };
  if (body.action === 'nxtalk_release') {
    const job = nxJob_load_(id);
    nxTalk_release_(job);
    return { ok: true, snap: job ? nxJob_snap_(job) : null };
  }
  if (body.action === 'nxtalk_begin') {
    const got = withLock_(10000, function () {
      const job = nxJob_load_(id);
      if (!job) return { missing: true };
      if (job.status !== 'run') return { snap: nxJob_snap_(job) };
      if (job.lease && job.lease.until > Date.now() && job.lease.by !== 'talk') return { busy: true, snap: nxJob_snap_(job) };
      job.lease = { by: 'talk', at: nxJob_now_(), until: Date.now() + NXTALK_LEASE_MS_ };
      nxJob_save_(job);
      return { job: job };
    });
    if (!got || got.error) return { fallback: true, why: (got && got.error) || '일감을 열지 못함' };
    if (got.missing) return { fallback: true, why: '일감 없음' };
    if (!got.job) return got.snap && got.snap.status && got.snap.status !== 'run' ? { done: true, snap: got.snap } : { fallback: true, why: '다른 실행이 돌리는 중', snap: got.snap };
    const job = got.job;
    const g = nxTalk_guard_();
    if (!g.ok) { nxTalk_release_(job); return { fallback: true, why: g.why }; }
    const pr = nxTalk_prep_(job);
    if (!pr.remotePayload) { nxTalk_release_(job); return { fallback: true, why: String(pr.error || '짐을 꾸리지 못함').slice(0, 200) }; }
    const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
    if (!key) { nxTalk_release_(job); return { fallback: true, why: 'Claude 열쇠 없음' }; }
    return { ok: true, payload: pr.remotePayload, beta: pr.remoteBeta || '', key: key, snap: nxJob_snap_(job) };
  }
  if (body.action === 'nxtalk_step') {
    const job = nxJob_load_(id);
    if (!job) return { fallback: true, why: '일감 없음' };
    if (job.status !== 'run') return { done: true, snap: nxJob_snap_(job) };
    if (!(job.lease && job.lease.by === 'talk')) return { fallback: true, why: '다른 실행이 맡음', snap: nxJob_snap_(job) };
    let stopped = ''; try { stopped = CacheService.getScriptCache().get('nxjob_stop_' + id) || ''; } catch (e) {}
    if (stopped) { job.status = 'stopped'; job.error = nxJob_stopWhy_(stopped); nxJob_end_(job); return { done: true, snap: nxJob_snap_(job) }; }
    let res;
    try { res = nxChatRound_(Object.assign(nxJob_body_(job), { __remoteResult: body.result || null })); } catch (e) { res = { error: '서버 처리 중 오류: ' + (e && e.message || e) }; }
    if (res && res.remotePayload) { job.lease.until = Date.now() + NXTALK_LEASE_MS_; nxJob_save_(job); return { payload: res.remotePayload, beta: res.remoteBeta || '', again: true, snap: nxJob_snap_(job) }; }
    const st = nxJob_applyRes_(job, res);
    if (st === 'continue') {
      const pr = nxTalk_prep_(job);
      if (pr.remotePayload) { job.lease.until = Date.now() + NXTALK_LEASE_MS_; nxJob_save_(job); return { payload: pr.remotePayload, beta: pr.remoteBeta || '', snap: nxJob_snap_(job) }; }
      job.lease = null; nxJob_save_(job); // 이 단계까지는 저장됨 — 지금 길이 이어 간다
      return { fallback: true, why: String(pr.error || '다음 짐을 꾸리지 못함').slice(0, 200), snap: nxJob_snap_(job) };
    }
    nxJob_end_(job);
    return { done: true, snap: nxJob_snap_(job) };
  }
  return { error: '모르는 동작' };
}

// 1분 틱 — 근무 시간(아침 8시~밤 10시, ㉡)에 넥스 대화를 깨워 두고, 지난번 뒤 쓴 몫을 받아 적는다. 직결 몫은 직결 깨우기(cpPrereadTick)가 같은 칸에
function nxTalk_tick_() {
  const cfg = nxTalk_cfg_();
  if (!cfg.on) return { skip: '꺼짐' };
  const h = Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'H'));
  if (h < 8 || h >= 22) return { skip: '근무 시간 밖' };
  const t0 = Date.now();
  try {
    const r = UrlFetchApp.fetch(cfg.url + '/health', { method: 'get', muteHttpExceptions: true });
    let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
    if (j && j.use) nxTalk_useAdd_('talk', j.use);
    return { ok: r.getResponseCode() === 200, ms: Date.now() - t0 };
  } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 80) }; }
}
// 직결 /health 답에 실린 쓴 몫(직결 cloudrun/server.js)
function nxTalk_readerUse_(text) {
  try { const j = JSON.parse(text); if (j && j.use) nxTalk_useAdd_('reader', j.use); } catch (e) {}
}
// 설정 › 점검·쓰임 탭 「무료 몫」 카드 한 줄(UsageWatch.js)
function nxTalk_uwItem_() {
  const s = nxTalk_spend_(), g = nxTalk_guard_(), cfg = nxTalk_cfg_();
  const krw = function (usd) { return Math.round(usd * 1450).toLocaleString() + '원'; };
  return { id: 'cloudrun_free', group: '드라이브·클라우드', name: 'Cloud Run 무료 몫(넥스 대화·직결·이음챗 출입증·무료 밤일, 이번 달)', unit: '%', quota: 100, used: s.maxPct,
    stops: '90%에서 넥스 대화를 지금 길로 돌림(돈 안 나감) · 직결은 멈추지 않음',
    note: '넥스 대화 ' + Math.round(s.talkSec / 60) + '분·' + s.talkN + '번 · 직결 ' + Math.round(s.readerSec / 60) + '분 · 이음챗 출입증 ' + Math.round(s.eumSec / 60) + '분 · 무료 밤일 ' + Math.round((s.freeSec || 0) / 60) + '분 · 지난 상담 찾기 ' + Math.round((s.recallSec || 0) / 60) + '분 · 계산 ' + s.cpuPct + '%·메모리 ' + s.memPct + '% · 전송 ' + krw(s.egUsd) + '(상한 1달러의 ' + s.egPct + '%)' + (cfg.on ? '' : ' · 새 길 꺼짐') + (g.ok ? '' : ' · ' + g.why),
    more: function (l) { return l == null ? '' : '넥스 대화 약 ' + Math.floor(l / 100 * NXTALK_PRICE_.freeCpuUsd / (NXTALK_SIZE_.talk.cpu * NXTALK_PRICE_.cpu) / 3600) + '시간 더(직결이 안 쓴다면)'; } };
}

// ── [2026-12-02 파이어베이스 무료 몫 지킴이] 세무사님 「권장대로 만들고 커푸배」(검토 ㉠ 만든다 ㉡ 하루 90% ㉢ 열린 화면도 옮김) ──
//  파이어베이스 읽기는 고객 휴대폰이 구글에 직접 하므로 여기서 셀 수 없다 — 이음챗 출입증 서버(cloudrun-eum)가 구글 사용량 기록을 읽고
//  90%면 스위치(ctl/fb)를 스스로 끈다(새 출입증 fb:0·열린 화면 듣기 멈춤 → 지금 길). 여기는 10분마다 그 숫자를 받아 적고(무료 몫 카드)
//  닫힌 날 한 번 텔레그램, 출입증 서버가 Cloud Run에서 쓴 시간을 넥스 대화 지킴이 칸(eum)에 더한다.
const EUMFS_URL_DEFAULT_ = 'https://netax-eum-token-721297467805.asia-northeast3.run.app';
const EUMFS_PROP_ = 'EUMFS_USE';
function eumFs_tick_(force) {
  const p = PropertiesService.getScriptProperties();
  if (!force && Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'm')) % 10 !== 0) return { skip: '10분마다' };
  const url = String(p.getProperty('EUMFS_URL') || EUMFS_URL_DEFAULT_).trim().replace(/\/+$/, '');
  let j = null;
  try { j = JSON.parse(UrlFetchApp.fetch(url + '/fsuse', { method: 'get', muteHttpExceptions: true }).getContentText()); }
  catch (e) { j = { ok: false, error: String(e && e.message || e).slice(0, 100) }; }
  if (j && j.use) nxTalk_useAdd_('eum', j.use);
  const prev = eumFs_get_(), now = Date.now(), cloud = j && j.cloud || prev && prev.cloud || null; // [2026.12.24] 이달 Cloud Run 요청 수(출입증 서버가 6시간마다 잼)
  const rec = j && j.ok ? { at: now, day: j.day, reads: +j.reads || 0, writes: +j.writes || 0, deletes: +j.deletes || 0, pct: +j.pct || 0, off: !!j.off }
    : Object.assign({}, prev || {}, { errAt: now, error: String(j && j.error || '답 없음').slice(0, 120) });
  if (cloud) rec.cloud = cloud;
  p.setProperty(EUMFS_PROP_, JSON.stringify(rec));
  if (j && j.ok && j.off) { // 닫힌 날 한 번만 알림(시스템 주제)
    const k = 'EUMFS_CLOSED_' + j.day;
    if (!p.getProperty(k)) { p.setProperty(k, '1'); if (typeof tg_sys_ === 'function') tg_sys_('이음챗 실시간 길(파이어베이스)을 닫았습니다 — 하루 무료 몫 ' + j.pct + '%(읽기 ' + j.reads + '·쓰기 ' + j.writes + '·지우기 ' + j.deletes + '). 고객·넥스 화면은 지금 길로 그대로 주고받고, 서울 저녁 5시쯤 몫이 다시 채워지면 저절로 다시 엽니다(돈 안 나감).'); }
  }
  return rec;
}
function eumFs_get_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(EUMFS_PROP_) || 'null'); } catch (e) { return null; } }
// 설정 › 점검·쓰임 탭 「무료 몫」 카드의 파이어베이스 줄(UsageWatch.js) — 받아 적은 값이 없으면 null(옛 고정값 줄)
function eumFs_uwItem_() {
  const r = eumFs_get_(); if (!r) return null;
  const fresh = r.at && Date.now() - r.at < 3 * 3600000;
  const t = function (ms) { return ms ? Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'MM-dd HH:mm') : '-'; };
  return { id: 'firestore', group: '드라이브·클라우드', name: '파이어베이스 저장소(이음챗 실시간, 오늘 몫)', unit: '%', quota: 100, used: r.at ? r.pct : null,
    level: !r.at ? '모름' : (r.off ? '경고' : null),
    stops: '90%에서 이음챗 실시간 길을 닫음 — 화면은 지금 길로(돈 안 나감) · 서울 저녁 5시쯤 다시 엶',
    note: (r.at ? '미국 서부 날짜 ' + r.day + ' · 읽기 ' + r.reads.toLocaleString() + '/50,000 · 쓰기 ' + r.writes.toLocaleString() + '/20,000 · 지우기 ' + r.deletes.toLocaleString() + '/20,000 · 잰 때 ' + t(r.at) : '아직 못 잼')
      + (r.off ? ' · 지금 닫힘' : '') + (r.error ?' · 마지막으로 못 잼(' + t(r.errAt) + '): ' + r.error : '') + (r.at && !fresh ? ' · 3시간 넘게 못 잼' : ''),
    more: function (l) { return l == null || !r.at ? '' : '오늘 읽기 약 ' + Math.max(0, Math.floor((50000 * 0.9) - r.reads)).toLocaleString() + '번 더(닫히는 선까지)'; } };
}

// ============================================================
// [2026-12-30 다-2] 지난 상담·메모를 뜻으로 찾기 — 세무사님 「계획서대로 진행하라」(넥스 AI 활용 계획서 5절 다-2, 9절 ㉤ 「상담내용과 메모부터」)
//  넥스는 job_lookup kind=past_talk 하나로 찾는다(새 도구 없음). 글자로 찾는 길(search_drive_text)·고객 이름으로 보는 길(consult_logs)은 그대로다.
//  색인 만들기: 밤에 Cloud Run 작업(cloudrun-recall/index.js)이 rcl_take로 가린 글을 받아 bge-m3로 숫자를 만들고 rcl_put으로 돌려준다.
//   가리기·드라이브 읽기·저장은 모두 여기서 한다 — Cloud Run에는 드라이브 권한도 사건 이름도 없다.
//  색인 자리: 드라이브 「_AI대화기록/_지난상담색인.json」. 찾을 때: 물음 한 줄만 Cloud Run 서비스가 숫자로 바꾸고, 견주기는 여기서 한다.
//  넣는 것: 상담내용_….md · 의뢰서의 「상담 메모」「상담기록」 자리 · 사건 개요 · 상담 기록(돈·문자 줄은 뺌) · 일반메모. 검토서·답변서는 넣지 않는다.
//  끄기: 스크립트 속성 RECALL_ON = 끄기. 주소: 아래 기본값, 바꾸려면 RECALL_URL(서버에 못 닿으면 낱말로만 찾음).
// ============================================================
const RCL_FILE_ = '_지난상담색인.json';
const RCL_SA_ = 'nex-recall@netax-job.iam.gserviceaccount.com';
const RCL_URL_DEFAULT_ = 'https://netax-nex-recall-721297467805.asia-northeast3.run.app';
const RCL_AUD_ = 'https://job.netax.kr/recall';
const RCL_MODEL_ = 'bge-m3-q8-1'; // cloudrun-recall/embed.js의 MODEL_TAG와 같아야 한다 — 모델을 바꾸면 둘 다 올린다(다음 밤에 모두 다시 만듦)
const RCL_CUT_ = 500;             // 한 토막 글자 수
const RCL_TAKE_ = 40;             // 한 번에 넘기는 토막 수
const RCL_MASK_ = ['주민·외국인등록번호', '휴대전화', '전화', '전화(한글)', '이메일', '법인·생년 번호', '카드번호', '계좌번호', '이름표 붙은 번호', '여권번호', '긴 번호'];

function rclOn_() { return !/^(0|false|off|끔|끄기)$/i.test(String(PropertiesService.getScriptProperties().getProperty('RECALL_ON') || '').trim()); }
function rclHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)).slice(0, 22); }
// 번호 가리기 — 규칙은 가림 검사(FreeGate.js) 것을 그대로 쓴다. 못 받으면 예외가 나서 색인을 만들지 않는다. 날짜는 계좌로 보지 않는다
function rclMask_(text) {
  let t = freeGateTight_(freeGateNorm_(text));
  freeGateNumRules_().forEach(function (r) {
    if (RCL_MASK_.indexOf(r[0]) === -1) return;
    r[1].lastIndex = 0;
    t = t.replace(r[1], function (m) {
      if (r[3] && !r[3](m)) return m;
      const lead = /^[^\d]*[가-힣][^\d]*/.exec(m), head = lead && !/한글/.test(r[0]) ? lead[0] : '';
      if (/^(?:19|20)\d{2}[-. ]+\d{1,2}[-. ]+\d{1,2}(?!\d)/.test(m.slice(head.length))) return m;
      return head + '[가림]';
    });
  });
  return t;
}
// 토막 내기 — 꾸밈 글자를 걷고 줄·문장에서 끊는다. 이름표만 있는 빈 양식 줄은 뺀다
function rclChunks_(text) {
  const out = []; let cur = '';
  const flush = function () { const s = cur.trim(); if (s.replace(/[^가-힣A-Za-z0-9]/g, '').length >= 12) out.push(s); cur = ''; };
  String(text || '').split(/\r?\n/).forEach(function (raw) {
    const l = raw.replace(/<!--.*?-->/g, '').replace(/^[\s>#*•|-]+|[\s|]+$/g, '').replace(/\*\*|`/g, '').replace(/^\[[ xX]\]\s*/, '').trim();
    if (!l || /^[^:：]{1,24}[:：]\s*$/.test(l) || /^(?:원본 음성|녹음 길이|정리|녹취 전문|상담 일시|원문)\s*:/.test(l)) return;
    if (/^#{1,6}\s/.test(raw.trim())) { if (cur.length > RCL_CUT_ / 2) flush(); return; } // 제목 줄은 글로 치지 않는다(빈 양식이 걸리지 않게)
    const parts = l.length > RCL_CUT_ ? (l.match(/[^.?!。]{1,480}(?:[.?!。]+\s*|$)|[^.?!。]{480}/g) || [l]) : [l];
    parts.forEach(function (p) { if (cur && cur.length + p.length > RCL_CUT_) flush(); cur += (cur ? '\n' : '') + p.trim(); });
  });
  flush();
  return out;
}
// 의뢰서에서 상담 자리만 — 녹음 상담기록은 상담내용 파일에 있으므로 뺀다. 상담기록은 구분선까지, 상담 메모는 다음 제목까지
function rclRequestText_(md) {
  const L = String(md || '').split(/\r?\n/), out = []; let on = '';
  L.forEach(function (l) {
    const h = /^##\s*상담\s*(메모|기록)(.*)$/.exec(l);
    if (h) { on = h[1] === '기록' && /녹음\)/.test(h[2]) ? '' : h[1]; return; }
    if (/^---\s*$/.test(l) || (on === '메모' && /^#{1,2}\s/.test(l))) { on = ''; return; }
    if (on) out.push(l);
  });
  return out.join('\n');
}
function rclMoney_(g) { return (g.금액 !== '' && g.금액 != null && Number(g.금액)) || g.승인번호 || g.중복정리 || /수금|입금|영수증|문자/.test(String(g.유형 || '')) || /\[삭제된 사건:/.test(String(g.내용 || '')); }
function rclCases_() {
  const cs = ((work_getCases({}) || {}).cases || []).filter(function (c) { return c && c.id; });
  if (!cs.length) throw new Error('사건 목록을 읽지 못함'); // 빈 목록으로 색인을 다 지우지 않게
  return cs;
}
// 드라이브 목록을 한 번에(1,000개씩) — [2026-12-31] 파일마다 상위 폴더를 따로 물으니 첫 색인이 5분을 넘겨 끊겼다
function rclList_(q) {
  const out = []; let tok = null;
  do {
    const r = Drive.Files.list({ q: q + ' and trashed = false', fields: 'nextPageToken, files(id,name,mimeType,modifiedTime,parents)', pageSize: 1000, pageToken: tok || undefined });
    (r.files || []).forEach(function (f) { out.push({ id: f.id, name: String(f.name || ''), dir: f.mimeType === 'application/vnd.google-apps.folder', at: new Date(f.modifiedTime), pid: (f.parents || [])[0] || '' }); });
    tok = r.nextPageToken;
  } while (tok);
  return out;
}
function rclText_(id) { return DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'); }
// 넣을 것 목록 — { k 열쇠, src 갈래, caseId, head 세목(사건 이름은 넣지 않음), when, sig 바뀜 표시, read 글 }
function rclSources_() {
  const cases = rclCases_(), byFolder = {}, byId = {}, out = [];
  const ymd = function (d) { return Utilities.formatDate(new Date(d), 'Asia/Seoul', 'yyyy-MM-dd'); };
  const headOf = function (c) { return c ? [c.세목, c.업무유형].filter(Boolean).join(' ') : ''; };
  cases.forEach(function (c) {
    byId[c.id] = c; if (c.폴더ID) byFolder[c.폴더ID] = c;
    const t = String(c.개요 || '').trim();
    if (t) out.push({ k: 'c:' + c.id, src: '사건 개요', caseId: String(c.id), head: headOf(c), when: String(c.의뢰일 || ''), sig: rclHash_(t), read: function () { return t; } });
  });
  const ib = getDefaultFolder().getFoldersByName('_상담녹음보관함'), inbox = ib.hasNext() ? ib.next().getId() : '';
  ['상담내용_', '의뢰서_'].forEach(function (pre) {
    rclList_("name contains '" + pre + "'").forEach(function (f) {
      const n = f.name, talk = /^상담내용_.*\.md$/i.test(n);
      if (f.dir || (!talk && !/^의뢰서_.*\.md$/i.test(n))) return;
      const pid = f.pid, c = byFolder[pid];
      if (!c && !(talk && pid && pid === inbox)) return; // 지운 사건 폴더·양식 폴더의 파일은 넣지 않는다
      const u = f.at, d = /(\d{4})(\d{2})(\d{2})/.exec(n);
      out.push({ k: 'f:' + f.id, src: talk ? '상담내용' : '상담 메모', caseId: c ? String(c.id) : '', head: headOf(c), when: talk && d ? d[1] + '-' + d[2] + '-' + d[3] : ymd(u), sig: String(u.getTime()), fileId: f.id,
        read: function () { const s = rclText_(f.id); return talk ? s.replace(/^# .*$/m, '') : rclRequestText_(s); } });
    });
  });
  ((client_getConsultLogs({}) || {}).logs || []).forEach(function (g) {
    const t = String(g.내용 || '').trim(), cid = String(g.사건ID || '').trim();
    if (!g.id || !t || rclMoney_(g) || (cid && !byId[cid])) return;
    out.push({ k: 'l:' + g.id, src: '상담 기록', caseId: cid, who: cid ? '' : String(g.고객명 || ''), head: headOf(byId[cid]), when: String(g.날짜 || ''), sig: rclHash_(t), read: function () { return t; } });
  });
  const walk = function (id) {
    rclList_("'" + id + "' in parents").forEach(function (f) {
      if (f.dir) { if (f.name.charAt(0) !== '_') walk(f.id); return; }
      if (/\.(md|txt)$/i.test(f.name)) out.push({ k: 'f:' + f.id, src: '일반메모', caseId: '', title: f.name.replace(/\.\w+$/, ''), head: '', when: ymd(f.at), sig: String(f.at.getTime()), fileId: f.id, read: function () { return rclText_(f.id); } });
    });
  };
  const root = getNetaxRootFolder_(), mf = root ? root.getFoldersByName('일반메모') : null;
  if (mf && mf.hasNext()) walk(mf.next().getId());
  return out;
}

function rclFile_() { const it = ai_convFolder_().getFilesByName(RCL_FILE_); return it.hasNext() ? it.next() : null; }
function rclLoad_() {
  const f = rclFile_(); if (!f) return { model: RCL_MODEL_, docs: {}, at: '' };
  const x = JSON.parse(f.getBlob().getDataAsString('UTF-8')); // 깨졌으면 예외 — 빈 것으로 덮지 않는다
  return x && x.docs ? x : { model: RCL_MODEL_, docs: {}, at: '' };
}
function rclSave_(x) { const s = JSON.stringify(x), f = rclFile_(); if (f) f.setContent(s); else ai_convFolder_().createFile(RCL_FILE_, s, 'application/json'); }
function rclMake_(s) { // 읽고 가리고 토막 — 토막마다 앞에 세목을 붙여 숫자로 바꾼다
  const ch = rclChunks_(rclMask_(s.read()));
  return { ch: ch, h: rclHash_(RCL_MODEL_ + '\n' + s.head + '\n' + ch.join('\n\n')) };
}
function rclMeta_(s, m) { const d = { src: s.src, caseId: s.caseId, when: s.when, sig: s.sig, h: m.h, head: s.head }; ['who', 'title', 'fileId'].forEach(function (k) { if (s[k]) d[k] = s[k]; }); return d; }

// 밤 작업이 부르는 입구(doPost — 그 서비스 계정의 구글 표만 받는다)
//  rcl_take{skip}: 없어진 것을 빼고, 새것·바뀐 것을 토막으로 준다 · rcl_put{docs:[{k,h,v}]}: 숫자를 받아 저장 · rcl_done{use}: 쓴 몫 적기
function rclServe_(body) {
  if (!nxTalk_verify_(body && body._idt, RCL_SA_, RCL_AUD_)) return { error: '인증 실패' };
  if (body.action === 'rcl_done') { rclUseAdd_(body.use, body.note); return { ok: true }; }
  if (!rclOn_()) return { stop: true, why: '꺼짐(RECALL_ON)' };
  const lease = runLease_('rcl_running', 360);
  if (!lease.ok) return { error: '다른 실행이 색인을 고치는 중', wait: 30 };
  try { return body.action === 'rcl_take' ? rclTake_(body) : rclPut_(body); }
  catch (e) { return { error: '색인 오류: ' + String(e && e.message || e).slice(0, 200) }; }
  finally { lease.release(); }
}
function rclTake_(body) {
  const t0 = Date.now(), S = rclSources_(), x = rclLoad_(), live = {}, skip = body.skip || [], out = []; let n = 0, left = 0, dirty = false, dropped = 0;
  if (x.model !== RCL_MODEL_) { x.model = RCL_MODEL_; x.docs = {}; dirty = true; }
  S.forEach(function (s) { live[s.k] = 1; });
  Object.keys(x.docs).forEach(function (k) { if (!live[k]) { delete x.docs[k]; dropped++; dirty = true; } });
  S.forEach(function (s) {
    const d = x.docs[s.k];
    if (d && d.sig === s.sig && d.head === s.head && d.caseId === s.caseId) return;
    if (skip.indexOf(s.k) !== -1) return;
    if (n >= RCL_TAKE_ || Date.now() - t0 > 150000) { left++; return; }
    const m = rclMake_(s);
    if (!m.ch.length || (d && d.h === m.h)) { x.docs[s.k] = Object.assign(rclMeta_(s, m), { c: m.ch.length ? d.c : [] }); dirty = true; return; } // 빈 양식·내용은 그대로 — 다시 계산하지 않는다
    if (d) { delete x.docs[s.k]; dirty = true; } // 바뀐 글의 옛 대목은 바로 뺀다
    out.push({ k: s.k, h: m.h, t: m.ch.map(function (c) { return (s.head ? s.head + ' 상담\n' : '') + c; }) }); n += m.ch.length;
  });
  if (dirty || !x.at) { x.at = nxJob_now_(); rclSave_(x); }
  return { ok: true, model: RCL_MODEL_, docs: out, left: left, dropped: dropped, total: S.length };
}
function rclPut_(body) {
  if (body.model !== RCL_MODEL_) return { error: '모델이 다름: ' + String(body.model || '').slice(0, 40), stop: true };
  const want = {}; (body.docs || []).forEach(function (d) { want[d.k] = d; });
  const S = rclSources_().filter(function (s) { return want[s.k]; }), x = rclLoad_(); let saved = 0;
  S.forEach(function (s) {
    const w = want[s.k], m = rclMake_(s);
    if (m.h !== w.h || !Array.isArray(w.v) || w.v.length !== m.ch.length || w.v.some(function (b) { return !/^[A-Za-z0-9+\/]{1366}==$/.test(String(b)); })) return; // 그새 바뀌었으면 다음 번에
    x.docs[s.k] = Object.assign(rclMeta_(s, m), { c: m.ch.map(function (t, i) { return { t: t, v: w.v[i] }; }) }); saved++;
  });
  x.at = nxJob_now_(); rclSave_(x);
  return { ok: true, saved: saved };
}
// 지운 사건은 그 자리에서도 뺀다(BgQueue.js case_deleted) — 못 빼도 찾을 때 지금 사건 목록과 맞대고, 다음 밤 작업이 다시 뺀다
function rclDropCase_(caseId) {
  if (!rclFile_()) return 0;
  const x = rclLoad_(); let n = 0;
  Object.keys(x.docs).forEach(function (k) { if (x.docs[k].caseId === String(caseId)) { delete x.docs[k]; n++; } });
  if (n) rclSave_(x);
  return n;
}
// 밤 작업이 쓴 몫 — 「작업」 무료 몫은 넥스 대화(요청형) 몫과 다른 칸이라 따로 적는다
function rclUseAdd_(u, note) {
  const p = PropertiesService.getScriptProperties(), k = 'RECALL_USE_' + nxTalk_ym_(); let o = {}; try { o = JSON.parse(p.getProperty(k) || '{}'); } catch (e) {}
  o.cpuSec = Math.round((+o.cpuSec || 0) + Math.max(0, Math.min(1e6, Number(u && u.cpuSec) || 0))); o.runs = (+o.runs || 0) + 1; o.chunks = (+o.chunks || 0) + Math.max(0, Number(u && u.chunks) || 0); o.at = nxJob_now_(); o.note = String(note || '').slice(0, 160);
  p.setProperty(k, JSON.stringify(o));
}

// 물음 한 줄 → 숫자(Cloud Run 서비스). 못 받으면 null → 낱말로 찾는다
function rclVec_(q) {
  const url = String(PropertiesService.getScriptProperties().getProperty('RECALL_URL') || RCL_URL_DEFAULT_).trim().replace(/\/+$/, '');
  if (!url) return { why: '뜻 찾기 서버 주소가 없음' };
  const g = nxTalk_guard_(); if (!g.ok) return { why: g.why };
  const t0 = Date.now(); let r;
  try {
    r = UrlFetchApp.fetch(url + '/embed', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getIdentityToken() }, payload: JSON.stringify({ q: q }) });
  } catch (e) { return { why: '뜻 찾기 서버에 닿지 못함' }; }
  finally { nxTalk_useAdd_('recall', { sec: (Date.now() - t0) / 1000, n: 1 }); }
  let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200 || !j || !j.v) return { why: '뜻 찾기 서버 답 ' + r.getResponseCode() };
  if (j.model !== RCL_MODEL_) return { why: '뜻 찾기 서버의 모델이 색인과 다름' };
  return { v: j.v };
}
function rclCos_(a, b) { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? d / Math.sqrt(x * y) : 0; }
function rclWords_(q) { return String(q).split(/[^가-힣A-Za-z0-9]+/).map(function (w) { return w.length > 2 ? w.replace(/(?:에서|에게|으로|이랑|하고|했던|하는|은|는|이|가|을|를|의|에|도|로|와|과)$/, '') : w; }).filter(function (w) { return w.length >= 2 && !/^(?:예전|지난|비슷한|상담|사건|메모|찾아|있었|어떤)/.test(w); }); }

// job_lookup kind=past_talk — ctx: { caseId 지금 이은 사건, convId 대화 번호 }
function rclFind_(input, ctx) {
  ctx = ctx || {};
  if (!rclOn_()) return { error: '지난 상담 찾기가 꺼져 있다(RECALL_ON)' };
  const q = String(input.search || '').trim().slice(0, 600);
  if (q.length < 4) return { error: 'past_talk는 search에 찾을 상담의 상황을 한두 문장으로 적어야 한다(고객 이름 말고 사실관계)' };
  const x = rclLoad_(), keys = Object.keys(x.docs).filter(function (k) { return x.docs[k].c.length; });
  if (!keys.length) return { 찾은것: [], 안내: '색인에 든 상담·메모가 없다(밤 작업이 아직 안 돌았거나 넣을 글이 없음). 고객 이름을 알면 consult_logs, 글자를 알면 search_drive_text로 찾아라.' };
  const byId = {}; rclCases_().forEach(function (c) { byId[c.id] = c; });
  const vec = x.model === RCL_MODEL_ ? rclVec_(rclMask_(q)) : { why: '색인을 새 모델로 다시 만드는 중' };
  const qv = vec.v ? Utilities.base64Decode(vec.v) : null, ws = qv ? [] : rclWords_(q), best = {};
  keys.forEach(function (k) {
    const d = x.docs[k], c = d.caseId ? byId[d.caseId] : null;
    if (d.caseId && !c) return;                                  // 그새 지운 사건
    if (ctx.caseId && d.caseId === String(ctx.caseId)) return;   // 지금 사건 자신
    let s = -1, at = 0;
    d.c.forEach(function (e, i) { const v = qv ? rclCos_(qv, Utilities.base64Decode(e.v)) : ws.filter(function (w) { return e.t.indexOf(w) !== -1; }).length / Math.max(1, ws.length); if (v > s) { s = v; at = i; } });
    if (!qv && s <= 0) return;
    const g = d.caseId ? 'case:' + d.caseId : k;                 // 한 사건은 가장 닮은 대목 하나
    if (!best[g] || s > best[g].s) best[g] = { s: s, d: d, c: c, t: d.c[at].t };
  });
  const top = Object.keys(best).map(function (g) { return best[g]; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 5);
  if (top.length) { try { CacheService.getScriptCache().put(rclUsedKey_(ctx), '1', 21600); } catch (e) {} }
  return {
    찾은것: top.map(function (b) { return { 사건: b.c ? String(b.c.사건명 || b.c.고객명 || '') : (b.d.title ? '일반메모 「' + b.d.title + '」' : (b.d.who ? b.d.who + '(사건 없음)' : '사건 없는 상담')), caseId: b.d.caseId || '', 갈래: b.d.src, 때: b.d.when, 대목: b.t.slice(0, 500), 닮은정도: Math.round(b.s * 100) / 100, fileId: b.d.fileId || '' }; }),
    방법: qv ? '뜻으로 찾음' : '낱말로만 찾음 — ' + vec.why, 색인: x.at,
    안내: '세무사님께는 사건 이름과 그 대목을 보여 드린다. 순서는 닮은 차례일 뿐이니 상황이 정말 같은지 대목을 읽고 말하고, 안 비슷하면 없다고 한다. 다른 고객의 상담이다 — 이름·금액·사정을 고객에게 나가는 글(보고서·문자·메일·이음챗·블로그)에 옮기지 않는다. 옮기면 GAS가 저장을 막는다.'
  };
}

// ── 다른 고객의 상담이 나가는 글에 섞이지 않게 막는 문(Code.js 도구 실행 바로 앞) ──
//  이 대화에서 past_talk를 쓴 적이 있을 때만 본다. 색인 속 다른 고객 글과 스물네 글자 넘게 같거나, 다른 고객 이름·사건 이름·네 자리 넘는 금액이 그대로 있으면 저장·보내기 전에 돌려보낸다
const RCL_OUT_ = ' save_file_to_folder export_to_google_doc edit_drive_file apply_document_edit apply_diagram_edit send_email office_form screen_action ';
const RCL_OUT_ACT_ = ' client_sms receipt_sms eum_draft eum_summary blog_naver blog_google sign_req booking_approve booking_reject booking_cancel booking_result doc_pdf print_pdf ';
function rclUsedKey_(ctx) { return 'rcl_used_' + String(ctx.convId || ctx.caseId || 'none').replace(/[^\w-]/g, '').slice(0, 80); }
function rclFlat_(s) { return String(s || '').replace(/\[가림\]/g, '').replace(/[^가-힣A-Za-z0-9]/g, ''); }
function rclNums_(s) { const o = {}; (String(s || '').match(/\d{1,3}(?:,\d{3})+|\d{6,}/g) || []).forEach(function (n) { n = n.replace(/,/g, ''); if (n.replace(/0+$/, '').length >= 4) o[n] = 1; }); return o; }
function rclStrings_(v, k, out) { if (typeof v === 'string') { if (!/^(?:fileId|old_text|find|caseId|id|pid|고객ID|action)$/.test(k || '')) out.push(v); } else if (v && typeof v === 'object') Object.keys(v).forEach(function (x) { rclStrings_(v[x], Array.isArray(v) ? k : x, out); }); return out; }
function rclGate_(block, ctx, messages) {
  const n = String(block && block.name || ''), inp = block && block.input || {};
  if (!(RCL_OUT_.indexOf(' ' + n + ' ') !== -1 || (n === 'job_propose_action' && RCL_OUT_ACT_.indexOf(' ' + inp.action + ' ') !== -1))) return '';
  let used = (messages || []).some(function (m) { return m && Array.isArray(m.content) && m.content.some(function (b) { return b && b.type === 'tool_use' && b.name === 'job_lookup' && b.input && b.input.kind === 'past_talk'; }); });
  if (!used) { try { used = !!CacheService.getScriptCache().get(rclUsedKey_(ctx)); } catch (e) {} }
  if (!used) return '';
  const text = rclStrings_(inp, '', []).join('\n'), flat = rclFlat_(text); if (!flat) return '';
  let hit = '';
  try {
    const x = rclLoad_(), byId = {}, cs = rclCases_(), pr = inp.params || inp.payload || {};
    cs.forEach(function (c) { byId[c.id] = c; });
    const me = byId[String(ctx.caseId || pr.caseId || pr.id || inp.caseId || '')] || null, myId = me ? String(me.고객ID || '') : String(pr.고객ID || ''), myName = me ? String(me.고객명 || '') : '';
    const mine = function (c) { return !!c && ((me && c.id === me.id) || (myId && String(c.고객ID || '') === myId) || (myName && c.고객명 === myName)); };
    const said = (messages || []).filter(function (m) { return m && m.role === 'user'; }).map(function (m) { return typeof m.content === 'string' ? m.content : (m.content || []).filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text; }).join('\n'); }).join('\n');
    const nums = rclNums_(text), okText = [said], others = [];
    Object.keys(x.docs).forEach(function (k) { const d = x.docs[k], c = byId[d.caseId], t = d.c.map(function (e) { return e.t; }).join('\n'); if (!t || d.src === '일반메모') return; if (mine(c)) okText.push(t); else others.push({ t: t, c: c, who: d.who || '' }); });
    if (me) okText.push(JSON.stringify(me));
    const okAll = okText.join('\n'), okFlat = rclFlat_(okAll), okNum = rclNums_(okAll), win = {};
    for (let i = 0; i + 24 <= flat.length; i++) win[flat.substr(i, 24)] = 1;
    others.some(function (o) {
      const names = [o.who, o.c && o.c.고객명, o.c && o.c.납세자, o.c && o.c.사건명].map(function (s) { return rclFlat_(s); });
      if (names.some(function (w) { return w.length >= 3 && flat.indexOf(w) !== -1 && okFlat.indexOf(w) === -1; })) { hit = '다른 고객의 이름'; return true; }
      const f = rclFlat_(o.t);
      for (let i = 0; i + 24 <= f.length; i++) { const w = f.substr(i, 24); if (win[w] && okFlat.indexOf(w) === -1) { hit = '다른 고객 상담의 글'; return true; } }
      const on = rclNums_(o.t); if (Object.keys(nums).some(function (v) { return on[v] && !okNum[v]; })) { hit = '다른 고객 상담의 금액'; return true; }
      return false;
    });
  } catch (e) { hit = '확인하지 못함(' + String(e && e.message || e).slice(0, 60) + ')'; } // 모르면 막는다
  return hit ? '하지 않았다 — 이 대화에서 찾은 지난 상담과 맞대니 이 글에 섞여 있다: ' + hit + '. 다른 고객의 이름·사정·금액을 빼고 이 사건의 사실만으로 다시 써라(맞대지 못했으면 잠시 뒤 다시).' : '';
}
