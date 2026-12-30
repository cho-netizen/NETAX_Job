'use strict';
// netax-stt — 상담 녹음 받아쓰기 Cloud Run 「작업」. job 서버(gs-backend/Consult.js)에서 할 일을 받아 받아쓰고, 구간마다 돌려준다.
//  녹음은 드라이브에서 그 파일 하나만 읽는다(job 서버가 이 계정에 보기 권한을 걸고, 끝나면 거둔다). 저장·요약은 job 서버가 한다.
//  기록(로그)에는 일감 번호·초·구간 수만 남긴다 — 받아쓴 글과 이름은 남기지 않는다.
const fs = require('fs'), os = require('os'), path = require('path');
const core = require('./core.js');
const GAS_URL = String(process.env.GAS_URL || '').trim(), AUD = String(process.env.ID_AUDIENCE || 'https://job.netax.kr/stt');
const EXEC = String(process.env.CLOUD_RUN_EXECUTION || 'local'), WAIT = Number(process.env.WAIT_MS || 5000);
const META = process.env.META_HOST || 'http://metadata.google.internal', DRIVE = process.env.DRIVE_HOST || 'https://www.googleapis.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const START = Date.now() - process.uptime() * 1000; let told = START;
const takeUse = () => { const n = Date.now(), s = Math.round((n - told) / 100) / 10; told = n; return s; };

async function meta(p) {
  const r = await fetch(META + '/computeMetadata/v1/instance/service-accounts/default/' + p, { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('서비스 계정 표를 못 받음 ' + r.status);
  return r.text();
}
let tok = { v: '', until: 0 };
async function idToken() {
  if (!tok.v || Date.now() > tok.until) tok = { v: (await meta('identity?format=full&audience=' + encodeURIComponent(AUD))).trim(), until: Date.now() + 45 * 60000 };
  return tok.v;
}
async function gas(action, body) {
  let last = null; const p = Object.assign({ action, exec: EXEC, use: takeUse() }, body || {});
  for (let i = 0; i < 5; i++) {
    if (i) await sleep(WAIT * i);
    try {
      p._idt = await idToken();
      const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p), redirect: 'follow' });
      let j; try { j = JSON.parse(await r.text()); } catch (e) { throw new Error('job 서버 답 해석 실패(' + r.status + ')'); }
      if (j && j.wait) { last = new Error('job 서버가 바쁨'); continue; }
      if (!j || j.error) { const e = new Error((j && j.error) || '빈 답'); e.final = true; throw e; }
      return j;
    } catch (e) { if (e.final) throw e; last = e; }
  }
  throw last;
}
async function download(fileId, to) {
  const t = JSON.parse(await meta('token?scopes=' + encodeURIComponent('https://www.googleapis.com/auth/drive.readonly'))).access_token;
  const r = await fetch(DRIVE + '/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + t } });
  if (!r.ok) throw new Error('녹음 파일을 못 읽음(' + r.status + ')');
  fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
  return fs.statSync(to).size;
}
async function one(t) {
  const f = path.join(os.tmpdir(), 'in_' + t.id), id = t.id;
  try {
    const size = await download(t.fileId, f);
    if (t.size && size !== t.size) throw new Error('녹음 파일 크기가 다름');
    const r = await core.transcribe({
      file: f, lang: 'ko', talk: true, parts: t.parts, segSec: t.segSec,
      onLength: async s => !(await gas('stt_len', { id, durationSec: s })).stop,
      onPart: async p => !(await gas('stt_seg', { id, part: p })).stop
    });
    if (!r.stopped) await gas('stt_done', { id, durationSec: r.durationSec });
    return { sec: r.durationSec, stopped: r.stopped };
  } catch (e) {
    if (e.final) throw e; // job 서버가 거절한 것은 되풀이하지 않는다
    await gas('stt_fail', { id, error: String(e.message || e).slice(0, 200) });
    return { failed: true };
  } finally { try { fs.unlinkSync(f); } catch (e) {} }
}
async function main() {
  const out = { done: 0, failed: 0, sec: 0, why: '' };
  for (let n = 0; n < 50; n++) {
    const t = await gas('stt_take');
    if (!t.id) { out.why = t.why || '끝'; break; }
    const r = await one(t);
    r.failed ? out.failed++ : out.done++; out.sec += r.sec || 0;
    console.log(JSON.stringify({ id: t.id, sec: r.sec, stopped: r.stopped, failed: r.failed }));
    if (r.stopped) { out.why = '멈춤'; break; }
  }
  const short = 60 - (Date.now() - START) / 1000; // 구글은 한 번에 적어도 1분을 셈한다
  if (short > 0) told -= short * 1000;
  await gas('stt_use');
  console.log(JSON.stringify(out)); return out;
}
module.exports = { main };
if (require.main === module) main().then(() => process.exit(0), e => { console.error(JSON.stringify({ error: String(e.message || e).slice(0, 200) })); process.exit(e.final ? 0 : 1); }); // 1이면 구글이 한 번 더 돌린다(끝낸 구간부터)
