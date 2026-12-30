'use strict';
// 이미지 짓기 안에서만 도는 확인(고객 글 없음) — 비슷한 두 글이 다른 글보다 가까운지, 한 토막에 몇 초 걸리는지, 메모리를 얼마 쓰는지 찍는다
const { embed } = require('./embed.js');
const cos = (a, b) => { const x = new Int8Array(Buffer.from(a, 'base64')), y = new Int8Array(Buffer.from(b, 'base64')); let d = 0, p = 0, q = 0; for (let i = 0; i < x.length; i++) { d += x[i] * y[i]; p += x[i] * x[i]; q += y[i] * y[i]; } return d / Math.sqrt(p * q); };
(async () => {
  const a = await embed('부모님 집을 전세 낀 채로 물려받고 싶다'), b = await embed('임대보증금을 떠안는 조건으로 주택을 증여받는 상담'), c = await embed('직원 퇴직금 원천징수 신고 기한 문의');
  const t = Date.now(), long = '아버지가 보유한 아파트를 자녀에게 넘기면서 임대보증금 반환 의무도 함께 넘기려고 한다. '.repeat(11).slice(0, 500);
  for (let i = 0; i < 5; i++) await embed(long + i);
  const near = cos(a, b), far = cos(a, c);
  console.log(JSON.stringify({ near: +near.toFixed(3), far: +far.toFixed(3), secPerChunk: (Date.now() - t) / 5000, rssMB: Math.round(process.memoryUsage().rss / 1048576), peakMB: Math.round(process.resourceUsage().maxRSS / 1024) }));
  if (!(near > far + 0.05)) { console.error('비슷한 글을 가르지 못함'); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
