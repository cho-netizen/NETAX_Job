'use strict';
// 이미지를 지을 때 한 번 — 모델을 정해 둔 판에서만 받고, 큰 파일은 지문을 맞대 본다. 다르면 짓기가 멈춘다.
// Xenova/bge-m3(MIT) = BAAI/bge-m3(MIT)를 CPU용으로 줄인 판. 값은 허깅페이스 API에서 2026-12-30에 읽음.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Readable } = require('stream'), { pipeline } = require('stream/promises');
const REV = '4de13258303883538bd53b696b452bf8099f0858', OUT = path.join(process.argv[2] || '/models', 'bge-m3');
const FILES = [
  ['config.json'], ['tokenizer_config.json'],
  ['tokenizer.json', '6710678b12670bc442b99edc952c4d996ae309a7020c1fa0096dd245c2faf790'],
  ['onnx/model_quantized.onnx', '0826f8c1ab9edf1801db86c61919d4d108e8bfc0b809ec823ad366882ff0b77d']
];
(async () => {
  for (const [f, sha] of FILES) {
    const to = path.join(OUT, f); fs.mkdirSync(path.dirname(to), { recursive: true });
    const r = await fetch('https://huggingface.co/Xenova/bge-m3/resolve/' + REV + '/' + f);
    if (!r.ok) throw new Error(f + ' 못 받음 ' + r.status);
    const h = crypto.createHash('sha256');
    await pipeline(Readable.fromWeb(r.body), async function* (s) { for await (const c of s) { h.update(c); yield c; } }, fs.createWriteStream(to));
    const got = h.digest('hex');
    if (sha && got !== sha) throw new Error(f + ' 지문이 다름: ' + got);
    console.log(f, fs.statSync(to).size, got);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
