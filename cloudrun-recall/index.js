'use strict';
// netax-nex-recall-index — 밤에 한 번 도는 Cloud Run 「작업」. job 서버가 가려서 준 새것·바뀐 것만 숫자로 바꿔 돌려준다.
// 드라이브 권한이 없고, 글을 저장하거나 기록에 남기지 않는다. 새것이 없으면 모델을 열지 않고 끝낸다.
const { MODEL_TAG, embed } = require('./embed.js');
const GAS_URL = String(process.env.GAS_URL || '').trim();
const AUD = String(process.env.ID_AUDIENCE || 'https://job.netax.kr/recall');
const CPU = Number(process.env.CPU || 2);
const MAX_CHUNKS = Number(process.env.MAX_CHUNKS || 1500);        // 하룻밤 상한(무료 몫 지킴이) — 남으면 다음 밤에
const LIMIT_MS = Number(process.env.LIMIT_MS || 50 * 60000);
const WAIT = Number(process.env.WAIT_MS || 1000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tok = { v: '', until: 0 };
async function idToken() {
  if (process.env.FAKE_ID_TOKEN) return process.env.FAKE_ID_TOKEN; // 시험 때만
  if (tok.v && Date.now() < tok.until) return tok.v;
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=' + encodeURIComponent(AUD), { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('ID 토큰 못 받음 ' + r.status);
  tok = { v: (await r.text()).trim(), until: Date.now() + 45 * 60000 };
  return tok.v;
}
async function gas(action, body) {
  let last = null;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, _idt: await idToken() }, body)), redirect: 'follow' });
      const t = await r.text(); let j;
      try { j = JSON.parse(t); } catch (e) { throw new Error('job 서버 답 해석 실패(' + r.status + ')'); }
      if (j.wait) { last = new Error(j.error || '바쁨'); await sleep(WAIT * j.wait); continue; }
      if (j.error) { const e = new Error(j.error); e.fatal = true; throw e; }
      return j;
    } catch (e) { if (e.fatal) throw e; last = e; await sleep(WAIT * 3 * (i + 1)); }
  }
  throw last || new Error('job 서버에 닿지 못함');
}
async function run() {
  const t0 = Date.now(), out = { chunks: 0, docs: 0, dropped: 0, why: '끝' }, skip = [];
  try {
    for (;;) {
      if (out.chunks >= MAX_CHUNKS) { out.why = '하룻밤 상한'; break; }
      if (Date.now() - t0 > LIMIT_MS) { out.why = '시간 상한'; break; }
      const j = await gas('rcl_take', { skip });
      out.dropped += j.dropped || 0;
      if (j.stop) { out.why = j.why || '멈춤'; break; }
      if (j.model !== MODEL_TAG) throw new Error('모델 이름이 다름: ' + j.model);
      if (!j.docs.length) { if (j.left) { out.why = '남음 ' + j.left; if (skip.stuck === j.left) break; skip.stuck = j.left; continue; } break; }
      const docs = [];
      for (const d of j.docs) { const v = []; for (const t of d.t) { v.push(await embed(t)); out.chunks++; } docs.push({ k: d.k, h: d.h, v }); skip.push(d.k); } // 못 넣은 것도 오늘 밤은 다시 받지 않는다(끝없이 돌지 않게)
      out.docs += (await gas('rcl_put', { model: MODEL_TAG, docs })).saved || 0;
    }
  } catch (e) { out.why = String(e && e.message || e).slice(0, 200); out.fail = true; }
  const cpuSec = Math.max(60, (Date.now() - t0) / 1000) * CPU; // 작업은 한 번에 적어도 1분을 셈
  try { await gas('rcl_done', { use: { cpuSec, chunks: out.chunks }, note: out.why }); } catch (e) {}
  console.log(JSON.stringify(out));
  return out;
}
if (require.main === module) run().then((o) => process.exit(o.fail ? 1 : 0));
module.exports = { run };
