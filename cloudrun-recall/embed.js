'use strict';
// bge-m3로 글을 숫자 1,024개로 바꾼다. 모델은 이미지 안에 들어 있고(get-model.js), 돌 때 바깥에서 받지 않는다.
// MODEL_TAG는 gs-backend/NexTalk.js RCL_MODEL_와 같아야 한다 — 모델·앞글 방식을 바꾸면 둘 다 올린다.
const MODEL_TAG = 'bge-m3-q8-1';
const DIR = process.env.MODEL_DIR || '/models';
let pipe = null;
async function load() {
  if (!pipe) pipe = (async () => {
    const T = await import('@huggingface/transformers');
    T.env.allowRemoteModels = false; T.env.allowLocalModels = true; T.env.localModelPath = DIR;
    return T.pipeline('feature-extraction', 'bge-m3', { dtype: 'q8', session_options: { intraOpNumThreads: Number(process.env.THREADS || 2) } });
  })().catch((e) => { pipe = null; throw e; });
  return pipe;
}
// 소수 1,024개 → -127~127 정수(가장 큰 값에 맞춤) → base64. 견줄 때 길이로 나누므로 배율은 달라도 된다
function pack(v) {
  let m = 0; for (const x of v) { if (!Number.isFinite(x)) throw new Error('숫자가 아닌 값'); m = Math.max(m, Math.abs(x)); }
  if (v.length !== 1024 || !m) throw new Error('숫자 개수가 1024가 아님: ' + v.length);
  return Buffer.from(Int8Array.from(v, (x) => Math.round(x / m * 127)).buffer).toString('base64');
}
async function embed(text) {
  if (process.env.FAKE_EMBED) return require(process.env.FAKE_EMBED)(text); // 시험 때만
  const p = await load();
  const o = await p(String(text), { pooling: 'cls', normalize: true }); // 모델 설명서의 방식(맨 앞 토큰·길이 1), 물음 앞에 붙이는 말은 없음
  return pack(o.data);
}
module.exports = { MODEL_TAG, embed, pack };
