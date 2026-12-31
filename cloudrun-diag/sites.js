'use strict';
// 우리 화면과 홈페이지가 열리는지 밖에서 열어 본다(읽기만, 로그인·신청은 하지 않음). 진단 47-1·35-10의 재료.
//  우리 자리(netax.kr)가 안 열리면 「안 열림」, 남의 자리가 자동 조회를 막은 것(401·403·429·5xx·시간 초과)은 「못 봄」, 남의 자리에서 없어진 것(404·410)은 「안 열림」.
const SCREENS = [ // 주소, 그 글에 꼭 있어야 하는 것, 가장 작은 크기
  ['https://job.netax.kr/app/', /<title>NETAX/, 1000000], ['https://job.netax.kr/m/', /<title>NETAX/, 10000], ['https://my.netax.kr/', /<title>고객 창구/, 500],
  ['https://desk.netax.kr/', /<title>NETAX Desk/, 5000], ['https://card.netax.kr/', /<title>/, 500], ['https://rpt.netax.kr/', /<title>/, 500], ['https://netax.kr/', /<title>/, 5000]
];
const HOME = 'https://netax.kr/', SLOW = 8000, WAIT = 25000, MAX = 200;
const ours = u => /(^|\.)netax\.kr$/.test(new URL(u).hostname);
async function open(u, get) {
  const t0 = Date.now();
  try {
    const r = await get(u, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; site-check)' }, signal: AbortSignal.timeout(WAIT) });
    const t = /text|json|xml|javascript/.test(r.headers.get('content-type') || '') ? await r.text() : (r.body && r.body.cancel && await r.body.cancel(), '');
    return { c: r.status, t, ms: Date.now() - t0, u: r.url || u };
  } catch (e) { return { c: 0, t: '', ms: Date.now() - t0, u }; }
}
function verdict(u, x) {
  if (x.c >= 200 && x.c < 400) return x.ms > SLOW ? '느림' : '열림';
  return ours(u) || x.c === 404 || x.c === 410 ? '안 열림' : '못 봄';
}
async function twice(u, get, bad) { let x = await open(u, get); if (bad(x)) x = await open(u, get); return x; } // 헛경보를 거르게 한 번 더
async function screens(get = fetch) {
  const out = [];
  for (const [u, re, min] of SCREENS) {
    const bad = x => !(x.c >= 200 && x.c < 400) || !re.test(x.t) || Buffer.byteLength(x.t) < min, x = await twice(u, get, bad);
    out.push({ n: u, r: bad(x) ? '안 열림' : verdict(u, x), c: x.c, ms: x.ms });
  }
  return out;
}
// 숨겨 둔 칸(hidden) 안의 링크는 보는 사람이 누를 수 없으므로 뺀다 — 올린 글이 없을 때 통째로 숨는 「최근 글」 같은 자리
const shown = t => { let s = String(t), m; const re = /<(section|div|aside|nav|ul)\b(?=[^>]*\shidden(?:[\s>=]))[^>]*>/i; while ((m = re.exec(s))) { const tag = new RegExp('<(/?)' + m[1] + '\\b[^>]*>', 'gi'); tag.lastIndex = m.index; let d = 0, x, end = s.length; while ((x = tag.exec(s))) { d += x[1] ? -1 : 1; if (!d) { end = tag.lastIndex; break; } } s = s.slice(0, m.index) + s.slice(end); } return s; };
const refs = (t, base) => [...shown(t).replace(/<!--[\s\S]*?-->/g, '').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1').matchAll(/<(a|link|script|img|iframe|source)\b[^>]*?\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
  .filter(m => !/rel\s*=\s*["']?(preconnect|dns-prefetch)/i.test(m[0])).map(m => (m[2] || m[3] || '').replace(/&amp;/g, '&').trim())
  .filter(h => h && !/^(#|tel:|mailto:|sms:|javascript:|data:|kakao)/i.test(h)).map(h => { try { const u = new URL(h, base); u.hash = ''; return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }).filter(Boolean);
async function links(get = fetch) {
  const seen = new Set([HOME]), queue = [HOME], out = [];
  const sm = await open(HOME + 'sitemap.xml', get);
  for (const m of sm.t.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) { try { if (ours(m[1]) && !seen.has(m[1])) { seen.add(m[1]); queue.push(m[1]); } } catch (e) {} }
  let over = 0;
  while (queue.length) {
    await Promise.all(queue.splice(0, 5).map(async u => {
      const x = await twice(u, get, y => !(y.c >= 200 && y.c < 400)); out.push({ n: u, r: verdict(u, x), c: x.c, ms: x.ms });
      if (!(x.c >= 200 && x.c < 400) || new URL(u).hostname !== new URL(HOME).hostname || !/<html/i.test(x.t)) return;
      refs(x.t, x.u).forEach(h => { if (seen.has(h)) return; if (seen.size >= MAX) { over++; return; } seen.add(h); queue.push(h); });
    }));
  }
  if (over) out.push({ n: '한도를 넘어 안 본 주소 ' + over + '개', r: '못 봄', c: 0, ms: 0 });
  return out;
}
module.exports = { screens, links, refs, SCREENS };
