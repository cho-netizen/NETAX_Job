// [2026-12-05] 위하고 도우미 자료 만들기 — node tools/build-wehago-kb.js
// 위하고 T 고객센터(wehagothelp.zendesk.com)·위하고 고객센터(wehagohelp.zendesk.com)의 공개 도움말 API(로그인 없이 누구나 읽는 공개 글)에서
// 세무 업무에 쓰는 FAQ·이용가이드만 골라 app/wehago-kb.json 한 파일로 만든다(넥스 화면 「위하고 도우미」·순서표 단계 도움말·넥스 job_lookup wehago가 읽음).
//  · 글 본문은 질문(Q.)·답(A.)만 글자로 줄여 담고, 원문은 고객센터 주소로 연다. 그림은 담지 않는다.
//  · 위하고가 글을 고치면 이 도구를 다시 돌려 app/ 를 올린다(밤 감시가 새 공지·업데이트를 알려 줌 — gs-backend/WehagoKb.js envWatchWehago_).
//  · 고객 자료는 쓰지 않는다(공개 도움말만). 0원.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'app', 'wehago-kb.json');
// 담을 갈래(카테고리 › 섹션 이름) — 세무 업무에 쓰는 것만. 회사 메신저·메일·팩스 같은 그룹웨어 글은 뺌.
const KEEP = /급여관리 FAQ|부가가치세 FAQ|개인조정 FAQ|법인조정 FAQ|회계관리 FAQ|수임처관리 FAQ|Smart A 10 공통 FAQ|법인세무조정 FAQ|데이터 변환 및 Smart A 10 FAQ|전자세금계산서|Smart A 10 회계관리|종합소득세 신고관리|수임처|연말정산|간이지급|원천세|자동전표|결산재무제표|보조장부|주요장부|외상매출금 입금확인/;
const DROP = /메신저|메일|팩스|화상|마인드맵|노트|일정관리|게시판|WE CRM|WE PMS|연구노트|문자|결제관련|가입문의|법정의무교육|근태|전자결재|경비청구|매출채권팩토링|네트워크론|WE드라이브|ONEFFICE/;
const strip = h => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|li|div|h\d|tr)>/gi, ' ').replace(/<img[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/​/g, '').replace(/\s+/g, ' ').trim();
async function getAll(host) {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(host + ' ' + r.status); return r.json(); };
  const arts = [], secs = [];
  for (let u = 'https://' + host + '/api/v2/help_center/ko/articles.json?per_page=100'; u;) { const j = await get(u); arts.push(...j.articles); u = j.next_page; }
  for (let u = 'https://' + host + '/api/v2/help_center/ko/sections.json?per_page=100'; u;) { const j = await get(u); secs.push(...j.sections); u = j.next_page; }
  const cats = (await get('https://' + host + '/api/v2/help_center/ko/categories.json?per_page=100')).categories;
  return { arts, secs, cats };
}
(async () => {
  const out = [], seenT = new Set();
  for (const [host, hk] of [['wehagothelp.zendesk.com', 'T'], ['wehagohelp.zendesk.com', 'W']]) {
    const { arts, secs, cats } = await getAll(host);
    const sm = {}; secs.forEach(s => { sm[s.id] = s; }); const cm = {}; cats.forEach(c => { cm[c.id] = c.name; });
    for (const a of arts) {
      if (a.draft) continue;
      const s = sm[a.section_id]; if (!s) continue;
      const g = [cm[s.category_id], s.parent_section_id && sm[s.parent_section_id] ? sm[s.parent_section_id].name : '', s.name].filter(Boolean).join(' › ');
      if (!KEEP.test(g) || DROP.test(g)) continue;
      const t = strip(a.title); if (seenT.has(t)) continue; seenT.add(t); // T·W 두 곳에 같은 글이 있으면 하나만
      let b = strip(a.body); const m = /\bA\.\s*/.exec(b); let q = '';
      if (m && /^Q\./.test(b)) { q = b.slice(2, m.index).trim(); b = b.slice(m.index + m[0].length); }
      out.push({ i: String(a.id), h: hk, g: g.replace(/^자주 묻는 질문 › /, '').replace(/^이용가이드 › /, '가이드 › '), t, a: b.slice(0, 700) + (b.length > 700 ? '…' : ''), d: String(a.updated_at || '').slice(0, 10) });
    }
  }
  out.sort((x, y) => (y.d > x.d ? 1 : y.d < x.d ? -1 : 0));
  const kb = { 만든날: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), 출처: '위하고 T 고객센터·위하고 고객센터 공개 도움말(zendesk)', 주소: { T: 'https://wehagothelp.zendesk.com/hc/ko/articles/', W: 'https://wehagohelp.zendesk.com/hc/ko/articles/' }, 글: out };
  fs.writeFileSync(OUT, JSON.stringify(kb));
  const g = {}; out.forEach(x => { const k = x.g.split(' › ').slice(0, 2).join(' › '); g[k] = (g[k] || 0) + 1; });
  console.log('위하고 도우미 글', out.length, '개 ·', (fs.statSync(OUT).size / 1024 / 1024).toFixed(2) + 'MB');
  Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log('  ', v, k));
})().catch(e => { console.error('못 만듦:', e.message); process.exit(1); });
