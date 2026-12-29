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
const NXTALK_SIZE_ = { talk: { cpu: 0.25, mem: 0.5 }, reader: { cpu: 1, mem: 1 }, eum: { cpu: 1, mem: 0.25 }, free: { cpu: 0.25, mem: 0.25 } }; // ㉠ 넥스 대화 0.25 vCPU·512MiB · 사건 직결 1 vCPU·1GiB(cloudrun/README.md) · 이음챗 출입증 서버 1 vCPU·256MiB(12-02 파이어베이스 지킴이 때 더함)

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
  if (!d || !(who === 'talk' || who === 'reader' || who === 'eum' || who === 'free')) return;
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
  const P = NXTALK_PRICE_, S = NXTALK_SIZE_, t = u.talk || {}, r = u.reader || {}, eu = u.eum || {}, f = u.free || {};
  const cpuUsd = (+t.sec || 0) * S.talk.cpu * P.cpu + (+r.sec || 0) * S.reader.cpu * P.cpu + (+eu.sec || 0) * S.eum.cpu * P.cpu + (+f.sec || 0) * S.free.cpu * P.cpu;
  const memUsd = (+t.sec || 0) * S.talk.mem * P.mem + (+r.sec || 0) * S.reader.mem * P.mem + (+eu.sec || 0) * S.eum.mem * P.mem + (+f.sec || 0) * S.free.mem * P.mem;
  const egUsd = (+t.bytes || 0) / 1073741824 * P.egressGiB;
  const cpuPct = cpuUsd / P.freeCpuUsd * 100, memPct = memUsd / P.freeMemUsd * 100, egPct = egUsd / P.egressCapUsd * 100;
  const r1 = function (x) { return Math.round(x * 10) / 10; };
  return { cpuUsd: cpuUsd, memUsd: memUsd, egUsd: egUsd, cpuPct: r1(cpuPct), memPct: r1(memPct), egPct: r1(egPct), maxPct: r1(Math.max(cpuPct, memPct, egPct)),
    talkSec: Math.round(+t.sec || 0), readerSec: Math.round(+r.sec || 0), eumSec: Math.round(+eu.sec || 0), freeSec: Math.round(+f.sec || 0), talkN: +t.n || 0, bytes: +t.bytes || 0 };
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
// 설정 › 시스템 관리 탭 「📊 무료 몫」 카드 한 줄(UsageWatch.js)
function nxTalk_uwItem_() {
  const s = nxTalk_spend_(), g = nxTalk_guard_(), cfg = nxTalk_cfg_();
  const krw = function (usd) { return Math.round(usd * 1450).toLocaleString() + '원'; };
  return { id: 'cloudrun_free', group: '드라이브·클라우드', name: 'Cloud Run 무료 몫(넥스 대화·직결·이음챗 출입증·무료 밤일, 이번 달)', unit: '%', quota: 100, used: s.maxPct,
    stops: '90%에서 넥스 대화를 지금 길로 돌림(돈 안 나감) · 직결은 멈추지 않음',
    note: '넥스 대화 ' + Math.round(s.talkSec / 60) + '분·' + s.talkN + '번 · 직결 ' + Math.round(s.readerSec / 60) + '분 · 이음챗 출입증 ' + Math.round(s.eumSec / 60) + '분 · 무료 밤일 ' + Math.round((s.freeSec || 0) / 60) + '분 · 계산 ' + s.cpuPct + '%·메모리 ' + s.memPct + '% · 전송 ' + krw(s.egUsd) + '(상한 1달러의 ' + s.egPct + '%)' + (cfg.on ? '' : ' · 새 길 꺼짐') + (g.ok ? '' : ' · ' + g.why),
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
// 설정 › 시스템 관리 탭 「📊 무료 몫」 카드의 파이어베이스 줄(UsageWatch.js) — 받아 적은 값이 없으면 null(옛 고정값 줄)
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
