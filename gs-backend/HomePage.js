// ============================================================
// [2026-12-23 차례 8] 홈페이지 글 — 글(md) 읽기·쪽 만들기·올리기 전 글귀 검문 (구글 서비스를 안 쓰는 순수 함수만)
//  세무사님 원문(12-23): 「넥스시스템에서 홈페이지안에 작성하는 것으로 계획서에 반영하자」 / 계획서 이음챗_자문예약_자료창구 2-타.
//  이 파일 한 벌을 서버(HomePost.js가 올릴 때)와 화면(manage/homepost.html이 미리 볼 때)이 같이 쓴다 — 미리 본 모양 = 올라간 모양.
//  글 한 편 = md 한 장: 맨 위 「- 칸: 값」 줄들(주소·갈래·종류·요약·상태·올린 날·고친 날·이름 아님·바깥) + 「# 제목」 + 본문.
// ============================================================
var HP_SITE_ = 'https://netax.kr';
var HP_FIELDS_ = ['상속', '증여', '양도', '세무조사', '불복·경정', '가족법인'];
var HP_KINDS_ = ['칼럼', '문답', '소식'];
var HP_WRITER_ = '조종호 세무사';
// 곳마다 맞춘 판 — 글자 수 어림(넘으면 알림). [확인 필요: 곳마다 글자 한도는 각 서비스 화면에서] 바뀌면 여기만 고친다.
var HP_OUTS_ = {
  naver: { name: '네이버 블로그', max: 3000, how: '그대로 옮기지 않고 다시 쓴 글. 제목 한 줄 + 본문 800~1,200자, 소제목 두세 개, 존댓말.' },
  place: { name: '스마트플레이스 소식', max: 500, how: '제목 없이 200~350자. 무엇이 궁금한 분께 도움이 되는지 한 줄, 핵심 두세 줄.' },
  gbiz: { name: '구글 비즈니스 게시물', max: 1500, how: '제목 없이 150~300자. 핵심만 간결하게.' },
  kakao: { name: '카카오톡 채널 소식', max: 1000, how: '제목 한 줄 + 150~300자. 짧은 문장, 존댓말.' },
  kin: { name: '지식iN 답', max: 1500, how: '묻는 분께 답하는 말투로 300~600자. 결론 먼저, 그다음 까닭과 확인할 것.' }
};

function hpEsc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

// 제목 → 주소 낱말(한글 그대로, 빈칸은 -)
function hpSlug_(s) {
  return String(s || '').replace(/[^0-9A-Za-z가-힣\s\-]/g, ' ').trim().replace(/[\s\-]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');
}
function hpPath_(slug) { return '/글/' + slug + '/'; }
function hpUrl_(slug) { return HP_SITE_ + encodeURI(hpPath_(slug)); }

// ---------- md ↔ 칸 ----------
var HP_META_ = { '주소': 'slug', '갈래': 'field', '종류': 'kind', '요약': 'summary', '상태': 'state', '올린 날': 'posted', '고친 날': 'edited', '이름 아님': 'notNames', '바깥': 'outs' };
function hpParse_(md) {
  var p = { title: '', slug: '', field: '', kind: '', summary: '', state: '초안', posted: '', edited: '', notNames: '', outs: [], body: '' };
  var ln = String(md || '').replace(/\r\n?/g, '\n').split('\n'), i = 0;
  for (; i < ln.length; i++) {
    var s = ln[i], h = /^#\s+(.+)$/.exec(s), m = /^-\s*([가-힣 ]{2,6})\s*:\s*(.*)$/.exec(s);
    if (h) { p.title = h[1].trim(); i++; break; }
    if (m && HP_META_[m[1].trim()]) {
      var k = HP_META_[m[1].trim()], v = m[2].trim();
      if (k === 'outs') { var x = v.split(' | '); if (x[0]) p.outs.push({ where: x[0], date: x[1] || '', url: x[2] || '' }); } else p[k] = v;
      continue;
    }
    if (s.trim()) break; // 제목 줄 없는 글
  }
  p.body = ln.slice(i).join('\n').replace(/^\n+|\s+$/g, '');
  return p;
}
function hpBuild_(p) {
  var one = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }, out = [];
  Object.keys(HP_META_).forEach(function (k) {
    var f = HP_META_[k];
    if (f === 'outs') (p.outs || []).forEach(function (o) { out.push('- 바깥: ' + [one(o.where), one(o.date), one(o.url)].join(' | ')); });
    else if (one(p[f]) || f === 'state') out.push('- ' + k + ': ' + (one(p[f]) || '초안'));
  });
  return out.join('\n') + '\n\n# ' + (one(p.title) || '제목 없음') + '\n\n' + String(p.body || '').replace(/\r\n?/g, '\n').replace(/\s+$/, '') + '\n';
}

// ---------- 본문 md → 쪽 ----------
function hpInline_(s) {
  var t = hpEsc_(s);
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, function (_, a, u) { return '<a href="' + u + '"' + (/^http/.test(u) && u.indexOf(HP_SITE_) !== 0 ? ' target="_blank" rel="noopener"' : '') + '>' + a + '</a>'; });
  return t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}
function hpBody_(md) {
  var ln = String(md || '').replace(/\r\n?/g, '\n').split('\n'), out = [], i = 0, m;
  var cells = function (s) { return s.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); };
  while (i < ln.length) {
    var s = ln[i];
    if (!s.trim()) { i++; continue; }
    if ((m = /^(#{1,4})\s+(.+)$/.exec(s))) { var lv = m[1].length <= 2 ? 2 : 3; out.push('<h' + lv + '>' + hpInline_(m[2]) + '</h' + lv + '>'); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(s)) { out.push('<hr>'); i++; continue; }
    if (/^\s*\|/.test(s) && /^\s*\|[\s:|\-]+\|?\s*$/.test(ln[i + 1] || '')) {
      var hd = cells(s), rows = []; i += 2;
      while (i < ln.length && /^\s*\|/.test(ln[i])) rows.push(cells(ln[i++]));
      out.push('<div class="tw"><table><thead><tr>' + hd.map(function (c) { return '<th>' + hpInline_(c) + '</th>'; }).join('') + '</tr></thead><tbody>'
        + rows.map(function (r) { return '<tr>' + hd.map(function (_, k) { var v = r[k] || ''; return '<td' + (/^[\d,.\s%~\-+]+(원|억원|만원|년|개월|일)?$/.test(v) && v ? ' class="n"' : '') + '>' + hpInline_(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>');
      continue;
    }
    if (/^\s*>/.test(s)) { var q = []; while (i < ln.length && /^\s*>/.test(ln[i])) q.push(ln[i++].replace(/^\s*>\s?/, '')); out.push('<blockquote>' + q.map(hpInline_).join('<br>') + '</blockquote>'); continue; }
    var ul = /^\s*[-*·]\s+/, ol = /^\s*\d{1,2}[.)]\s+/;
    if (ul.test(s) || ol.test(s)) {
      var re = ul.test(s) ? ul : ol, tag = re === ul ? 'ul' : 'ol', li = [];
      while (i < ln.length && re.test(ln[i])) li.push('<li>' + hpInline_(ln[i++].replace(re, '')) + '</li>');
      out.push('<' + tag + '>' + li.join('') + '</' + tag + '>'); continue;
    }
    var p = [];
    while (i < ln.length && ln[i].trim() && !/^(#{1,4}\s|\s*>|\s*\||\s*[-*·]\s|\s*\d{1,2}[.)]\s)/.test(ln[i])) p.push(ln[i++]);
    if (!p.length) p.push(ln[i++]);
    out.push('<p>' + p.map(hpInline_).join('<br>') + '</p>');
  }
  return out.join('\n');
}
// 글자만(셈·바깥 판 바탕·검색 요약)
function hpPlain_(md) {
  return String(md || '').replace(/^\s*\|[\s:|\-]+\|?\s*$/gm, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').replace(/^#{1,4}\s+/gm, '').replace(/^\s*>\s?/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- 쪽 한 장 ----------
function hpShell_(o) { // o: title, desc, url, ld, main, noindex, stamp, base(미리 보기 때 꾸밈을 받을 주소)
  var b = o.base || '';
  return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
    + '<title>' + hpEsc_(o.title) + ' | 이음세무컨설팅</title>\n<meta name="description" content="' + hpEsc_(o.desc) + '">\n'
    + (o.stamp ? '<meta name="nx-post" content="' + hpEsc_(o.stamp) + '">\n' : '')
    + '<link rel="canonical" href="' + o.url + '">\n<meta property="og:type" content="article">\n<meta property="og:site_name" content="이음세무컨설팅 NETAX">\n'
    + '<meta property="og:title" content="' + hpEsc_(o.title) + '">\n<meta property="og:description" content="' + hpEsc_(o.desc) + '">\n<meta property="og:url" content="' + o.url + '">\n'
    + '<meta property="og:image" content="' + HP_SITE_ + '/card/assets/og-image.png">\n<link rel="icon" type="image/png" sizes="192x192" href="' + b + '/assets/icon/favicon-192.png">\n<meta name="theme-color" content="#ECDAB8">\n'
    + (o.ld ? '<script type="application/ld+json">' + JSON.stringify(o.ld).replace(/</g, '\\u003c') + '</scr' + 'ipt>\n' : '')
    + '<link rel="stylesheet" href="' + b + '/shared/post.css">\n'
    + (b ? '' : '<script src="/shared/post.js"></scr' + 'ipt>\n') // 방문 세기·어두운 화면·거르기 — 미리 보기에서는 안 돌린다
    + '</head>\n<body>\n<header><div class="wrap"><a class="brand" href="/" title="이음세무컨설팅 홈페이지"><img class="lg-l" src="' + b + '/assets/logo/netax-logo-light.png" alt="NETAX"><img class="lg-d" src="' + b + '/assets/logo/netax-logo-dark.png" alt=""><span>이음세무컨설팅</span></a><a class="all" href="/글/">글 모두 보기</a></div></header>\n<main class="wrap">\n'
    + o.main + '\n</main>\n<footer><div class="wrap"><p>이음세무컨설팅 · 세무사 조종호</p><p><a href="/">홈페이지</a> · <a href="/글/">글 모두 보기</a></p></div></footer>\n</body>\n</html>\n';
}
function hpPage_(p, opt) {
  opt = opt || {};
  var url = hpUrl_(p.slug || hpSlug_(p.title)), desc = String(p.summary || hpPlain_(p.body)).replace(/\s+/g, ' ').slice(0, 150);
  var posted = p.posted || opt.today || '', edited = p.edited && p.edited !== posted ? p.edited : '';
  var who = { '@type': 'Person', name: '조종호', jobTitle: '세무사', url: HP_SITE_ + '/' };
  var ld = { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: desc, datePublished: posted, dateModified: edited || posted, author: who, publisher: { '@type': 'Organization', name: '이음세무컨설팅', url: HP_SITE_ + '/' }, mainEntityOfPage: url };
  if (p.kind === '문답') ld = [ld, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: p.title, acceptedAnswer: { '@type': 'Answer', text: hpPlain_(p.body).slice(0, 3000) } }] }];
  return hpShell_({ title: p.title, desc: desc, url: url, ld: ld, base: opt.base, stamp: opt.stamp,
    main: '<article>\n<p class="tag">' + hpEsc_([p.field, p.kind].filter(Boolean).join(' · ')) + '</p>\n<h1>' + hpEsc_(p.title) + '</h1>\n<p class="by">' + HP_WRITER_ + (posted ? ' · ' + hpEsc_(posted) : '') + (edited ? ' (고침 ' + hpEsc_(edited) + ')' : '') + '</p>\n'
      + (p.summary ? '<p class="sum">' + hpEsc_(p.summary) + '</p>\n' : '') + '<div class="txt">\n' + hpBody_(p.body) + '\n</div>\n'
      + '<p class="note">이 글은 ' + (edited || posted ? hpEsc_(edited || posted) + ' 기준의 ' : '') + '일반 설명입니다. 사실관계에 따라 결론이 달라질 수 있습니다.</p>\n'
      + '<div class="ask"><p>내 경우는 어떤지 검토가 필요하시면 의뢰 내용을 남겨 주세요.</p><a class="btn" href="/#ask">자문 의뢰</a></div>\n</article>' });
}
// 목록 쪽 — 갈래·종류로 거르기, 문답은 「자주 묻는 질문」으로도 모아 보임
function hpIndex_(items) {
  var li = function (x) { return '<li data-f="' + hpEsc_(x.field) + '" data-k="' + hpEsc_(x.kind) + '"><a href="' + hpPath_(x.slug) + '"><span class="tag">' + hpEsc_([x.field, x.kind].filter(Boolean).join(' · ')) + '</span><b>' + hpEsc_(x.title) + '</b><span class="s">' + hpEsc_(x.summary) + '</span><span class="d">' + hpEsc_(x.posted) + '</span></a></li>'; };
  var on = HP_FIELDS_.filter(function (f) { return items.some(function (x) { return x.field === f; }); }), qa = items.some(function (x) { return x.kind === '문답'; });
  var chip = function (k, v, t, sel) { return '<button type="button" data-' + k + '="' + hpEsc_(v) + '"' + (sel ? ' class="on"' : '') + '>' + hpEsc_(t) + '</button>'; };
  return hpShell_({ title: '글 모두 보기', desc: '상속·증여·양도·세무조사·불복·가족법인 — 세무사 조종호가 쓴 글과 자주 묻는 질문.', url: hpUrl_('').replace(/\/\/$/, '/'),
    main: '<h1>글 모두 보기</h1>\n' + (items.length ? '<div class="chips">' + chip('f', '', '전체', true) + on.map(function (f) { return chip('f', f, f); }).join('') + (qa ? chip('k', '문답', '자주 묻는 질문') : '') + '</div>\n<ul class="list">\n' + items.map(li).join('\n') + '\n</ul>' : '<p class="note">아직 올린 글이 없습니다.</p>')
      + '\n<div class="ask"><p>찾으시는 내용이 없으면 의뢰 내용을 남겨 주세요.</p><a class="btn" href="/#ask">자문 의뢰</a></div>' });
}
function hpSitemap_(items, today) {
  var u = function (loc, d, pr) { return '  <url>\n    <loc>' + loc + '</loc>\n    <lastmod>' + d + '</lastmod>\n    <priority>' + pr + '</priority>\n  </url>'; };
  var last = items.map(function (x) { return x.edited || x.posted; }).sort().pop() || today;
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [u(HP_SITE_ + '/', last, '1.0')].concat(items.length ? [u(HP_SITE_ + encodeURI('/글/'), last, '0.6')] : [], items.map(function (x) { return u(hpUrl_(x.slug), x.edited || x.posted, '0.8'); })).join('\n') + '\n</urlset>\n';
}

// ---------- 올리기 전 글귀 검문 ----------
// 광고 금지 근거: 세무사법 제12조의7②(2025.12.23 신설, 업무관리자/법령 원문 확인) · 같은 법 시행령 제33조② · 국세청 고시 「세무사 등에게 금지되는 광고에 관한 규정」 제3조①(2026-10-12 시행)
//  — 시행령·고시는 한국세정신문이 실은 글(기사 275450·277232)로 확인했고 국가법령정보센터 원문은 못 열어 봄 [확인 필요: 원문 대조].
// lv 막음 = 올리지 않음 / 봄 = 세무사님이 보고 정하심
var HP_RULES_ = [
  { lv: '막음', re: /\d{6}\s?-\s?[1-8](?:\d{6}|\*{3,})|(^|\D)\d{6}[1-4]\d{6}(?!\d)/, why: '주민등록번호 모양' },
  { lv: '막음', re: /\[(확인\s*필요|미확인[^\]]*|판단\s*대기[^\]]*)\]|⚠|❓|○○|□□|TODO/, why: '아직 정하지 않은 자리(확인 필요·○○)가 남아 있음' },
  { lv: '막음', re: /(양도|매매|팔기|파시기|잔금)[^.\n]{0,8}전[^.\n]{0,30}비과세[^.\n]{0,25}(자문|상담|확인|판단|검토)[^.\n]{0,8}(드립|드리|해\s*드|가능합|맡)/, why: '양도 전 비과세 자문을 약속하는 말 — 받지 않기로 정하심(12-18)' },
  { lv: '막음', re: /비과세(를|가|는|임을)?\s*(보장|확정해|장담)/, why: '비과세를 보장하는 말' },
  { lv: '막음', re: /(국내|업계|전국|지역|안양)\s*(최고|최대|최다|유일|제일|1\s*위)|(환급|절세|성공|승소|인용|상담)[^.\n]{0,8}1\s*위|최저가|가장\s*(싼|저렴한)\s*(수임료|수수료|비용)/, why: '우월·최저가를 내세우는 말', law: '국세청 고시 제3조①4호 · 시행령 제33조②' },
  { lv: '막음', re: /(환급률|절세율|성공률|승소율|인용률|평균\s*환급액|평균\s*절세액)[^.\n]{0,25}\d/, why: '업무 결과를 숫자로 내세움(셈한 기간·대상·방법을 밝혀야 함)', law: '국세청 고시 제3조①5호 · 시행령 제33조②' },
  { lv: '막음', re: /(100\s*%|무조건|반드시|확실하게|틀림없이)\s*(환급|승소|이깁|이길|성공|절세|인용|해결해)|(환급|승소|절세|성공)(을|를)?\s*(보장|약속|장담)/, why: '결과를 기대하게 하는 말', law: '세무사법 제12조의7②4호' },
  { lv: '막음', re: /(수임료|수수료|상담료|기장료|착수금)[^.\n]{0,15}(할인|깎아|면제해|무료)|(상품권|사은품|경품|기프티콘|캐시백|페이백)[^.\n]{0,20}(드립|드려|제공|증정|지급)/, why: '금전·이익을 주겠다는 말', law: '국세청 고시 제3조①2호' },
  { lv: '막음', re: /(세무서|국세청|조사관|세무공무원|조사팀|담당자)[^.\n]{0,20}(인맥|연줄|친분|아는\s*사이|통합니다|영향력|부탁)|전관\s*(예우|출신|세무사)|수임\s*제한[^.\n]{0,8}(해제|풀렸|끝났)/, why: '세무공무원과의 연고·수임제한 해제를 내세우는 말', law: '세무사법 제14조의2 · 국세청 고시 제3조①3호' },
  { lv: '막음', re: /(다른|타|여느|일반)\s*(세무사|세무법인|사무소)[^.\n]{0,25}(보다|못\s*하|모르|비싸|실수|달리)/, why: '다른 세무사와 견주거나 깎아내리는 말', law: '세무사법 제12조의7②5호 · 국세청 고시 제3조①1호' },
  { lv: '막음', re: /(심판원|법원|세무서|국세청|재판부)[^.\n]{0,25}(인용할|취소할|이길|승소할|받아들일)\s*(것입니다|것이\s*확실|겁니다)/, why: '처분·판결을 미리 말함', law: '시행령 제33조②' },
  { lv: '봄', re: /무료/, why: '「무료」 — 근거 없이 쓰면 안 됨(무료 설명회 안내는 됨)', law: '시행령 제33조② · 국세청 고시 제3조①2호 단서' },
  { lv: '봄', re: /(최고의|유일한|독보적|전문가\s*중)/, why: '우월하게 들릴 수 있는 말', law: '국세청 고시 제3조①4호' },
  { lv: '봄', re: /(저희|당)\s*(사무소|사무실)[^.\n]{0,30}(고객|의뢰인|사건)[^.\n]{0,30}(\d|환급|승소|절세)/, why: '실제 사건으로 읽힐 수 있음(사례 글은 보류하심)' }
];
function hpWords_(p) { // 글귀만 본다(이름·근거는 서버가 이어 봄) → [{lv, why, law, hit}]
  var out = [], own = /031\s*[)\-.]?\s*342\s*[-.]?\s*935\d/g;
  var txt = [p.title, p.summary, p.body].join('\n'), seen = {};
  HP_RULES_.forEach(function (r) {
    txt.split('\n').forEach(function (l) { var m = r.re.exec(l); if (!m) return; var k = r.why + m[0]; if (seen[k]) return; seen[k] = 1; out.push({ lv: r.lv, why: r.why, law: r.law || '', hit: l.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12).replace(/^[\s.,|·)]+/, "").trim() }); });
  });
  var tel = txt.replace(own, '').match(/(^|\D)(01[016789]\s?[-.)]?\s?\d{3,4}\s?[-.]?\s?\d{4}|0\d{1,2}\s?[-.)]\s?\d{3,4}\s?[-.]\s?\d{4})(?!\d)/);
  if (tel) out.push({ lv: '막음', why: '전화번호', law: '', hit: tel[2] });
  if (!p.title) out.push({ lv: '막음', why: '제목이 없음', law: '', hit: '' });
  if (HP_FIELDS_.indexOf(p.field) < 0) out.push({ lv: '막음', why: '갈래를 고르지 않음', law: '', hit: '' });
  if (HP_KINDS_.indexOf(p.kind) < 0) out.push({ lv: '막음', why: '종류를 고르지 않음', law: '', hit: '' });
  if (hpPlain_(p.body).length < 200) out.push({ lv: '막음', why: '본문이 너무 짧음(200자 아래)', law: '', hit: '' });
  if (!p.summary) out.push({ lv: '봄', why: '요약이 없음 — 목록과 검색에 본문 첫머리가 나옴', law: '', hit: '' });
  // 세금 숫자가 있는데 그 절에 근거 조문이 하나도 없으면 보여 드림
  if (p.kind !== '소식') p.body.split(/^#{1,4}\s+/m).forEach(function (sec) {
    var n = /[^\n.]*(\d[\d,.]*\s*(%|퍼센트|억\s*원|만\s*원|억|년\s*이[내상]|개월))[^\n.]*/.exec(sec);
    if (n && !/제\s?\d+\s?조|§\s?\d+|(서면|사전|조심|대법원)/.test(sec)) out.push({ lv: '봄', why: '숫자가 있는데 근거 조문이 없음', law: '', hit: n[0].trim().slice(0, 60) });
  });
  return out;
}
// 바깥에 올릴 판 끝에 붙는 두 줄
function hpTail_(slug) { return '\n\n원문: ' + HP_SITE_ + hpPath_(slug) + '\n자문 의뢰: ' + HP_SITE_; }
// 0원 판 — 넥스가 다시 쓰기 전에도 쓸 수 있는 짧은 판(요약 + 소제목)
function hpShort_(p, k) {
  var heads = (String(p.body || '').match(/^#{1,4}\s+.+$/gm) || []).slice(0, 4).map(function (h) { return '· ' + hpPlain_(h); });
  var t = (k === 'place' || k === 'gbiz' ? '' : p.title + '\n\n') + (p.summary || hpPlain_(p.body).slice(0, 180)) + (heads.length ? '\n\n' + heads.join('\n') : '');
  return t + hpTail_(p.slug || hpSlug_(p.title));
}
