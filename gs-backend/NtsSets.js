// [2026.12.25 예규·판례 검색 잘하는 법] 여러 벌 찾기 — 계획서: 총괄관리자/_기록/예규판례_검색방법_계획서_20261225.html(확정판)
// 세무사님 「검색어 조합을 어떻게 하느냐가 결과를 좌우한다」 · 「너는 정보검색사보다 더 잘 해야 한다」 · 「원문 전문을 모두 읽나?」
// 하는 일: 같은 뜻 말을 한 묶음으로(묶음 안은 「또는」, 묶음끼리는 「그리고」) · 조문으로 거르기 · 벌마다 앞 100건 모아 다시 줄 세우기 · 고른 글 전문 읽기 · 전문을 안 읽은 번호 가려내기
// 고르고 판단하는 것은 넥스(또는 화면에서 세무사님) — GAS는 모으고 줄 세우기만 한다. AI 0원.
var NTX_PAGE_ = 100;           // 한 벌에서 보는 앞 건수
var NTX_SETS_MAX_ = 6;         // 한 번에 받는 벌 수
var NTX_READ_KEY_ = 'NTX_READ';
// 조문 거르기 번호(국세법령정보시스템 법령번호 끝 6자리) — 원문 글의 「관련 법령」 칸에서 확인한 것만. 없는 법은 읽은 글에서 배워 채운다(NTX_LAW_LEARN)
var NTX_LAW_ = { '소득세법': '001565', '소득세법시행령': '003956', '상속세및증여세법': '001561', '조세특례제한법': '001584', '국세기본법': '001586' };
var NTX_LAW_ALIAS_ = { '소법': '소득세법', '소령': '소득세법시행령', '소득령': '소득세법시행령', '상증법': '상속세및증여세법', '상증령': '상속세및증여세법시행령', '상증법시행령': '상속세및증여세법시행령', '조특법': '조세특례제한법', '조특령': '조세특례제한법시행령', '조특법시행령': '조세특례제한법시행령', '국기법': '국세기본법', '국기령': '국세기본법시행령', '법법': '법인세법', '법령': '법인세법시행령', '부가령': '부가가치세법시행령', '부가법': '부가가치세법', '종부세법': '종합부동산세법', '종부세법시행령': '종합부동산세법시행령' };
// 바꿔 쓰는 말 — 세무사님·넥스가 쓰는 말 ↔ 회신·결정문에 적히는 말
var NTX_SYN_ = [
  ['이사', '주거이전', '거주이전'], ['사망', '상속개시', '상속이 개시'], ['증여받은', '증여로 취득', '수증'], ['물려받은', '상속받은', '상속으로 취득'],
  ['공동명의', '공동소유', '공유', '공동으로 소유'], ['집', '주택'], ['같이 산', '동일세대', '동거', '세대를 같이'], ['농사', '경작', '자경'],
  ['팔았', '양도'], ['산 가격', '취득가액'], ['실거래가', '실지거래가액', '실가'], ['시세', '시가'], ['매매사례', '매매사례가액', '유사매매사례가액'],
  ['일시적', '대체취득', '새로운 주택을 취득', '다른 주택을 취득'], ['세금 폭탄', '중과'], ['가짜 계약서', '허위계약서', '거짓계약서', '다운계약'], ['용도 모름', '용도가 불분명', '용도불분명', '사용처'],
  ['차명', '명의신탁', '명의수탁'], ['세대생략', '세대를 건너뛴', '할증과세'], ['빌려준 돈', '금전소비대차', '대여금'], ['무상사용', '무상 임대', '무상으로 사용']
];
// 넥스에게 주는 찾는 차례 — 대화창 도구 설명(NexTools.html)과 같은 뜻의 짧은 판
var NTX_HOW_ = '쟁점을 「회신에 적힌 말」로 바꿔 갈래 둘(예: 어떤 재산·어떤 요건)로 나누고, 갈래마다 같은 뜻 말을 묶어 sets로 네 벌(판례도 보면 다섯 벌) 찾는다 → 첫 답의 「첫벌에많이나온조문」으로 시행령 조문까지 law에 넣어 다시 → 가까운 것 예규 10·판례 20건쯤을 ids로 전문까지 읽고 「된다/안 된다/다른 사안」으로 가른다 → 새 말이 나오면 한 바퀴 더(많아야 두 바퀴) → 지금 조문과 맞댄다. 전문을 읽은 번호만 근거로 쓰고, 못 찾았으면 못 찾았다고 적는다.';

function ntxClean_(w) { return ntfSafe_(String(w || '').replace(/["'()|\[\]{}*?~^\\]/g, ' ')); }
// 묶음 하나 다듬기 — ['이사'] → { 말:['이사','주거이전','거주이전'], 더한말:[…], 찾기:'(이사|주거이전|거주이전)' }
function ntxGroup_(g, noSyn) {
  const words = (Array.isArray(g) ? g : String(g || '').split(/[|,\/]/)).map(ntxClean_).filter(function (w) { return w.length >= 2 || w === '집'; });
  const mine = words.filter(function (w, i) { return words.indexOf(w) === i; }).slice(0, 10), add = [];
  if (!noSyn) mine.forEach(function (w) {
    NTX_SYN_.forEach(function (row) { if (row.indexOf(w) === -1) return; row.forEach(function (x) { if (x.length >= 2 && mine.indexOf(x) === -1 && add.indexOf(x) === -1) add.push(x); }); });
  });
  const all = mine.concat(add).slice(0, 12);
  if (!all.length) return null;
  return { 말: all, 더한말: add, 찾기: '(' + all.map(function (w) { return /\s/.test(w) ? '"' + w + '"' : w; }).join('|') + ')' };
}
// 벌 하나 다듬기 — 묶음은 배열의 배열이나 「일시적|대체취득 ; 증여|수증」 글로 받는다
function ntxSet_(s, i, top) {
  s = typeof s === 'string' ? { groups: s } : (s || {});
  const raw = Array.isArray(s.groups) ? s.groups : String(s.groups || '').split(/[;\n+]+/);
  const groups = raw.map(function (g) { return ntxGroup_(g, s.syn === false); }).filter(Boolean).slice(0, 5);
  const taxKey = Object.keys(NTF_TAX_).filter(function (k) { return String(s.tax || top.tax || '').indexOf(k) !== -1; })[0];
  const k = String(s.kind || top.kind || ''), law = String(s.law || '').trim();
  return {
    이름: ntsClean_(s.name || '').slice(0, 40) || (i + 1) + '벌', groups: groups, law: law, lawCd: law ? ntxLawCode_(law) : '', 세목: taxKey || '', taxCd: taxKey ? NTF_TAX_[taxKey] : '',
    kinds: /예규|해석/.test(k) ? ['ruling'] : /판례|심판|결정/.test(k) ? ['case'] : ['ruling', 'case'],
    sorts: /날짜|최신/.test(s.sort || '') ? ['DCM_RGT_DTM/DESC'] : /둘|모두/.test(s.sort || '') || (!s.sort && i === 0) ? ['SCORE/DESC', 'DCM_RGT_DTM/DESC'] : ['SCORE/DESC']
  };
}

// ---------- 조문 ↔ 거르기 번호 ----------
function ntxLawName_(n) { const k = String(n || '').replace(/[\s·ㆍ「」]/g, ''); return NTX_LAW_ALIAS_[k] || k.replace(/^상증세법/, '상속세및증여세법'); }
function ntxLearned_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NTX_LAW_LEARN') || '{}'); } catch (e) { return {}; } }
// 「소득세법 시행령 제155조의2」 → '100000000000003956_0155025_' · 모르는 법이면 ''
function ntxLawCode_(t) {
  const m = String(t || '').match(/^(.*?)\s*(?:제|§)?\s*(\d{1,4})\s*조?(?:\s*의\s*(\d{1,2}))?/);
  if (!m || !m[1].trim()) return '';
  const name = ntxLawName_(m[1].replace(/(제|§)\s*$/, '')), no = NTX_LAW_[name] || ntxLearned_()[name];
  return no ? '100000000000' + no + '_' + ('000' + m[2]).slice(-4) + ('0' + (m[3] || 0)).slice(-2) + '5_' : '';
}
function ntxLawText_(cd) {
  const m = String(cd || '').match(/^\d{12}(\d{6})_(\d{4})(\d{2})\d_/);
  if (!m) return '';
  const L = ntxLearned_(), find = function (o) { return Object.keys(o).filter(function (k) { return o[k] === m[1]; })[0]; }, name = find(NTX_LAW_) || find(L);
  return name ? name.replace(/시행(령|규칙)$/, ' 시행$1') + ' 제' + Number(m[2]) + '조' + (Number(m[3]) ? '의' + Number(m[3]) : '') : '';
}
// 읽은 글의 관련 법령에서 모르는 법의 번호를 배운다
function ntxLearn_(d) {
  try {
    const L = ntxLearned_(); let n = 0;
    (d.dcmRltnStttList || []).forEach(function (x) {
      const m = ntsClean_(x.ntstTextNm || '').replace(/\s+/g, '').match(/^(.+?(?:법|령|규칙))제?\d+조/), no = String(x.bsafRfkNo1 || '').match(/^\d{12}(\d{6})$/);
      if (!m || !no) return; const name = ntxLawName_(m[1]);
      if (name.length > 30 || NTX_LAW_[name] || L[name]) return; L[name] = no[1]; n++;
    });
    if (n && Object.keys(L).length <= 120) PropertiesService.getScriptProperties().setProperty('NTX_LAW_LEARN', JSON.stringify(L));
  } catch (e) { }
}

// ---------- 여러 벌 찾기 ----------
// 다시 줄 세우기 — 쟁점 묶음마다 제목·요지·몸에 하나라도 있나(드문 묶음일수록 무겁게) + 여러 벌에 걸렸나 + 벌 안 차례
function ntxRank_(pool, groups) {
  const N = Math.max(1, pool.length), flat = function (s) { return String(s || '').replace(/\s+/g, ''); };
  const G = groups.map(function (g) { return g.말.map(flat); });
  pool.forEach(function (x) { x._t = flat(x.제목); x._g = flat(x.요지); x._b = flat(x.몸); });
  const has = function (s, g) { return g.some(function (w) { return s.indexOf(w) !== -1; }); };
  const w = G.map(function (g) { const df = pool.filter(function (x) { return has(x._t + x._g, g); }).length; return Math.log(1.5 + N / (1 + df)); });
  const full = w.reduce(function (a, b) { return a + b; }, 0) || 1;
  pool.forEach(function (x) {
    let v = 0; G.forEach(function (g, i) { v += w[i] * (has(x._t, g) ? 1 : has(x._g, g) ? 0.8 : has(x._b, g) ? 0.4 : 0); });
    x.점 = Math.round(100 * (0.65 * v / full + 0.2 * Math.min(1, x.벌.length / 3) + 0.15 * (1 - Math.min(99, x.차례) / 100)));
  });
  pool.forEach(function (x) { delete x._t; delete x._g; delete x._b; });
  return pool.sort(function (a, b) { return b.점 - a.점 || (b.날짜 > a.날짜 ? 1 : -1); });
}
function ntxLine_(x, gist, view) {
  const h = ntsMntcHit_(x.번호), o = { 번호: x.번호, 날짜: ntsYmd_(x.날짜), 종류: x.종류, 제목: x.제목.slice(0, 140), 요지: (x.요지 || x.몸).slice(0, gist), 벌: x.벌.join('·'), 점: x.점, id: x.id };
  if (x.결과) o.결과 = x.결과;
  if (view && x.결과) o.쪽 = ntfSide_(x.결과);
  if (h) o[h.같은번호가능 ? '주의' : '지워짐'] = h.같은번호가능 ? '같은 번호의 지워진 글이 있음 — 제목·날짜로 가릴 것' : ntsMntcText_(h);
  return o;
}
// a: { sets:[{ name, groups:[['일시적','대체취득'],['증여','수증']], law:'소득세법 시행령 제155조', kind, tax, sort }], kind, tax, result, from, to, limit }
function ntsSets_(a) {
  a = a || {};
  const t0 = Date.now(), day = function (s, end) { const t = String(s || '').replace(/\D/g, ''); return t.length >= 8 ? t.slice(0, 8) : t.length === 4 ? t + (end ? '1231' : '0101') : ''; };
  const sets = (Array.isArray(a.sets) ? a.sets : [a.sets]).filter(Boolean).slice(0, NTX_SETS_MAX_).map(function (s, i) { return ntxSet_(s, i, a); }).filter(function (s) { return s.groups.length; });
  if (!sets.length) return { ok: false, error: '벌마다 묶음을 하나 이상 주세요 — 예: {groups:[["일시적","대체취득"],["증여","수증"]], law:"소득세법 시행령 제155조"}' };
  const from = day(a.from), to = day(a.to, true), need = sets.reduce(function (n, s) { return n + s.kinds.length * s.sorts.length; }, 0);
  if (ntsDayCount_(0) + need > NTS_DAY_MAX_ - 40) return { ok: false, error: '오늘 국세법령정보시스템 찾기 몫을 거의 다 썼습니다(이번에 ' + need + '번 필요) — 벌을 줄이거나 내일 다시 찾아 주세요' };
  const limit = a.view ? 100 : Math.min(60, Math.max(5, Number(a.limit) || (sets.some(function (s) { return s.kinds.length > 1; }) ? 30 : 60))), gist = Math.min(500, Math.max(80, Number(a.gist) || 200));
  const ck = 'ntx1|' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([sets, from, to, a.result || '', limit, gist, a.view ? 1 : 0]), Utilities.Charset.UTF_8)), cache = CacheService.getScriptCache();
  try { const hit = cache.get(ck); if (hit) return JSON.parse(hit); } catch (e) { }
  const pool = { ruling: {}, case: {} }, used = [], errs = [], lawN = {};
  sets.forEach(function (s, si) {
    const row = { 벌: s.이름, 찾은말: s.groups.map(function (g) { return g.찾기; }).join(' 그리고 '), 세목: s.세목 || '모두' };
    const more = [].concat.apply([], s.groups.map(function (g) { return g.더한말; })); if (more.length) row.GAS가더한말 = more.join(', ');
    if (s.law) row.조문 = s.law + (s.lawCd ? '' : ' — 거르기 번호를 몰라 조문으로 거르지 못함(그 법이 관련 법령에 적힌 글을 한 번 읽으면 배움)');
    s.kinds.forEach(function (kind) {
      const nm = kind === 'case' ? '판례' : '예규'; let top = 0, fresh = 0;
      s.sorts.forEach(function (sort) {
        if (Date.now() - t0 > 200000) { errs.push(s.이름 + ' ' + nm + ': 시간이 모자라 건너뜀'); return; }
        try {
          const r = ntfPull_(s.groups.map(function (g) { return g.찾기; }), kind, { taxCd: s.taxCd, from: from, to: to, lawCd: s.lawCd, sort: sort, count: NTX_PAGE_, sets: true });
          top = Math.max(top, r.건수);
          r.list.forEach(function (x, i) {
            const had = pool[kind][x.id];
            if (had) { if (had.벌.indexOf(s.이름) === -1) had.벌.push(s.이름); had.차례 = Math.min(had.차례, i); return; }
            x.벌 = [s.이름]; x.차례 = i; pool[kind][x.id] = x; fresh++;
            if (si === 0) (x.조문 || []).forEach(function (c, j, all) { if (all.indexOf(c) === j) lawN[c] = (lawN[c] || 0) + 1; });
          });
        } catch (e) { errs.push(s.이름 + ' ' + nm + ': ' + String(e && e.message || e).slice(0, 80)); }
      });
      row[nm] = { 걸린글: top, 새로모은글: fresh };
    });
    used.push(row);
  });
  const groups = [], seen = {};
  sets.forEach(function (s) { s.groups.forEach(function (g) { const k = g.말.slice().sort().join('|'); if (!seen[k]) { seen[k] = 1; groups.push(g); } }); });
  const out = { ok: true, 출처: '국세법령정보시스템', 쓴검색어: used };
  const want = String(a.result || '').replace(/\s+/g, ''), side = /납세자|이긴/.test(want) ? '납세자' : /과세|진/.test(want) ? '과세관청' : '';
  const laws = Object.keys(lawN).map(function (c) { return { c: c, n: lawN[c], t: ntxLawText_(c) }; }).filter(function (x) { return x.n >= 2; }).sort(function (x, y) { return y.n - x.n; }).slice(0, 8);
  if (laws.length) out.첫벌에많이나온조문 = laws.map(function (x) { return (x.t || '이름 모름(' + x.c.replace(/_$/, '') + ')') + ' ' + x.n + '건'; });
  ['ruling', 'case'].forEach(function (kind) {
    let L = Object.keys(pool[kind]).map(function (k) { return pool[kind][k]; });
    if (!sets.some(function (s) { return s.kinds.indexOf(kind) !== -1; })) return;
    const all = L.length; if (kind === 'case' && side) L = L.filter(function (x) { return ntfSide_(x.결과) === side; });
    ntxRank_(L, groups);
    const o = { 모은글: all, 목록: L.slice(0, limit).map(function (x) { return ntxLine_(x, gist, a.view); }) };
    if (kind === 'case') {
      o.결과별 = { 납세자쪽: L.filter(function (x) { return ntfSide_(x.결과) === '납세자'; }).length, 과세관청쪽: L.filter(function (x) { return ntfSide_(x.결과) === '과세관청'; }).length };
      // 앞줄에 이긴 결정이 드물면 뒤에 묻히지 않게 따로 붙인다
      if (!side) { const in1 = L.slice(0, limit), rest = L.slice(limit).filter(function (x) { return ntfSide_(x.결과) === '납세자'; }), n = 8 - in1.filter(function (x) { return ntfSide_(x.결과) === '납세자'; }).length; if (n > 0 && rest.length) o.더본이긴결정 = rest.slice(0, a.view ? 40 : n).map(function (x) { return ntxLine_(x, gist, a.view); }); }
    }
    out[kind === 'case' ? '판례' : '예규'] = o;
  });
  const got = Object.keys(pool.ruling).length + Object.keys(pool.case).length;
  if (errs.length) out.못찾은벌 = errs;
  if (!got && errs.length) return { ok: false, error: errs[0], 쓴검색어: used };
  ntxRecentAdd_(a, sets, got);
  out.안내 = got ? '목록은 요지만이다 — 쓸 만한 것(예규 10·판례 20건쯤)은 ids로 전문을 읽고 「된다/안 된다/다른 사안」을 가른 뒤 쓸 것. 전문을 안 읽은 번호는 근거로 쓰지 못한다.' : '걸린 글이 없음 — 묶음을 하나 줄이거나 조문·세목 거르기를 빼고 다시 찾을 것. 그래도 없으면 「못 찾았다」고 쓴 검색어와 함께 답할 것.';
  if (!errs.length) try { const js = JSON.stringify(out); if (js.length < 33000) cache.put(ck, js, 21600); } catch (e) { }
  return out;
}

// ---------- 지난 검색어 — 넥스가 쓴 검색어를 「예규·판례」 탭에서 열어 고쳐 다시 찾게(검색어만, 최근 12번) ----------
function ntxRecent_() { try { const L = JSON.parse(PropertiesService.getScriptProperties().getProperty('NTX_RECENT') || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } }
function ntxRecentAdd_(a, sets, n) {
  try {
    const rows = sets.map(function (s) {
      const o = { name: s.이름, groups: s.groups.map(function (g) { return g.말.filter(function (w) { return g.더한말.indexOf(w) === -1; }).join(', '); }).join(' ; ') };
      if (s.law) o.law = ntsClean_(s.law).slice(0, 60);
      if (s.sorts.length > 1) o.sort = '둘'; else if (/DTM/.test(s.sorts[0])) o.sort = '날짜';
      if (s.kinds.length === 1) o.kind = s.kinds[0] === 'case' ? '판례' : '예규';
      return o;
    });
    const row = { 때: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), 누가: a.view ? '세무사님' : '넥스', sets: rows, tax: (sets[0] || {}).세목 || '', from: String(a.from || '').slice(0, 10), 건수: n };
    const key = JSON.stringify(rows), L = [row].concat(ntxRecent_().filter(function (x) { return JSON.stringify(x.sets) !== key; })).slice(0, 12);
    while (L.length > 1 && JSON.stringify(L).length > 2900) L.pop(); // 속성 한 칸 9KB
    PropertiesService.getScriptProperties().setProperty('NTX_RECENT', JSON.stringify(L));
  } catch (e) { }
}

// ---------- 전문 읽기 ----------
// 누리집은 「본문」 칸에 결론(회신·주문)만 싣고 사실관계·판단이 든 전문은 붙임 글(html)로 준다 — 그것을 글로 바꾼다
function ntxHtml_(h) {
  return String(h || '').replace(/<(head|style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/\s+/g, ' ')
    .replace(/<br[^>]*>|<\/(p|tr|div|h\d|li)>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(Number(n)); }).replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/ ?\n[\s|]*/g, '\n').trim();
}
function ntxBody_(d, v) {
  const head = ntsClean_(v.ntstDcmCntn); let file = (d.dcmHwpEditorDVOList || []).filter(function (x) { return x && x.dcmFleTy === 'html' && x.dcmFleByte; }).map(function (x) { return ntxHtml_(x.dcmFleByte); }).join('\n');
  if (file.length <= head.length) return head;
  // 심판례 끝의 「<별지> 관련 법령」은 조문 옮김이라 뺀다(조문은 법령 도구로 본다). 뺀 글자 수를 적어 둔다. 판결은 별지 표시가 글 가운데에 있고 그 뒤에 판단이 오기도 해, 뒤에 판단·결론 제목이 있으면 빼지 않는다
  file = file.replace(/\n[<\[〈【(]?\s*별\s*지\s*\d*\s*[>\]〉】)]?\s*관\s*[련계]\s*법\s*[령규][^\n]{0,20}\n[\s\S]*$/, function (m, at) { return at > 1500 && !/\n\s*(?:[가-하]|\d{1,2})\s*[.)]\s*[^\n]{0,40}(?:판\s*단|결\s*론|인정\s*사실)[^\n]{0,12}\n/.test(m) ? '\n(별지 관련 법령 ' + m.length + '자는 뺌)' : m; });
  return head && file.replace(/\s/g, '').indexOf(head.replace(/\s/g, '').slice(0, 60)) < 0 ? '[결론] ' + head + '\n' + file : file;
}
function ntxFull_(id) {
  const ck = 'ntxd4|' + id, cache = CacheService.getScriptCache();
  try { const hit = cache.get(ck); if (hit) return JSON.parse(hit); } catch (e) { }
  const d = ntsPost_('ASIQTB002PR01', { dcmDVO: { ntstDcmId: String(id) } }) || {}, v = d.dcmDVO;
  if (!v) return null;
  ntxLearn_(d);
  const one = { id: String(id), 원문: 'https://taxlaw.nts.go.kr/' + (/^0[5-9]|^10$/.test(String(v.ntstDcmClCd || '')) ? 'pd/USEPDA002P.do' : 'qt/USEQTA002P.do') + '?ntstDcmId=' + encodeURIComponent(String(id)), 번호: ntsClean_(v.ntstDcmDscmCntn), 제목: ntsClean_(v.ntstDcmTtl), 날짜: ntsYmd_(String(v.ntstDcmRgtDt || '').replace(/\D/g, '').slice(0, 8)), 관련법령: ntsClean_(d.rltnStttListTxt || '').slice(0, 300), 하급심: ntsClean_(v.ntstPrdgHpnnNoCntn || ''), 요지: ntsClean_(v.ntstDcmGistCntn), 전문: ntxBody_(d, v) };
  try { const js = JSON.stringify(one); if (js.length < 33000) cache.put(ck, js, 21600); } catch (e) { }
  return one;
}
// 번호로 부르면(서면-2026-부동산-3829) 그 번호의 id로 바꾼다 — 같은 번호가 여럿이면 모두
function ntxIdOf_(x) {
  x = String(x || '').trim();
  if (/^\d{9,}(@\d+)?$/.test(x) || !/[가-힣]/.test(x)) return [x.replace(/[^\w@]/g, '')];
  const r = ntsLookupAny_(x) || {}, L = r.같은번호 || (r.글 ? [].concat(r.글) : []);
  const g = L.map(function (d) { return (String(d && d.원문 || '').match(/ntstDcmId=(\w+)/) || [])[1]; }).filter(Boolean);
  if (g.length) return g;
  // 심사·적부심·지방법원 판결처럼 번호 꼴이 다른 글은 판례 쪽에서 글자가 같은 번호로 한 번 더
  try { const w = ntsKey_(x), h = ntsSearch_(x, 'case').filter(function (y) { return ntsKey_(y.번호) === w; })[0]; return h ? [h.id] : []; } catch (e) { return []; }
}
// ids(배열이나 쉼표 글) → 전문 여럿. 한 번에 budget 글자까지 — 넘치면 「이어읽기」(id@몇째글자)로 돌려준다. 끝까지 넘겨준 글만 「전문 읽음」으로 적는다
function ntsDocs_(ids, budget) {
  budget = budget || 30000;
  const none = [], list = [];
  (Array.isArray(ids) ? ids : String(ids || '').split(/\s*[,\n]\s*|\s+(?=\d{9})/)).slice(0, 30).forEach(function (x) { if (!String(x || '').trim()) return; const g = ntxIdOf_(x); if (g.length) g.forEach(function (y) { if (y) list.push(y); }); else none.push(String(x).slice(0, 40) + ': 그 번호의 글이 없음'); });
  const uniq = list.filter(function (x, i) { return list.indexOf(x) === i; }).slice(0, 30);
  if (!uniq.length) return { ok: false, error: none[0] || '읽을 글의 id나 번호를 주세요' };
  const out = { ok: true, 글: [] }, next = [], done = [], fail = none, t0 = Date.now(); let left = budget;
  uniq.forEach(function (x) {
    const p = x.split('@'), at = Number(p[1]) || 0;
    if (left < 1200 || Date.now() - t0 > 180000) { next.push(x); return; }
    let d = null; try { d = ntxFull_(p[0]); } catch (e) { fail.push(p[0] + ': ' + String(e && e.message || e).slice(0, 60)); return; }
    if (!d) { fail.push(p[0] + ': 원문을 읽지 못함'); return; }
    const body = d.전문.slice(at, at + left - 700), end = at + body.length >= d.전문.length, h = ntsMntcHit_(d.번호);
    const o = { id: d.id, 번호: d.번호, 날짜: d.날짜 };
    if (!at) { o.제목 = d.제목; o.관련법령 = d.관련법령; if (d.하급심) o.하급심 = d.하급심; if (d.요지 && d.전문.indexOf(d.요지.slice(0, 60)) === -1) o.요지 = d.요지.slice(0, 1500); }
    if (h) o[h.같은번호가능 ? '주의' : '지워짐'] = h.같은번호가능 ? '같은 번호의 지워진 글이 있음 — 제목·날짜로 가릴 것' : ntsMntcText_(h);
    o.전문 = body; o.글자 = at ? at + '~' + (at + body.length) + ' / ' + d.전문.length : d.전문.length;
    left -= body.length + 500; out.글.push(o);
    if (end) done.push(d.번호); else next.push(d.id + '@' + (at + body.length));
  });
  ntxReadMark_(done);
  out.끝까지읽음 = done.length;
  if (next.length) out.이어읽기 = next;
  if (fail.length) out.못읽음 = fail;
  if (!out.글.length && fail.length) return { ok: false, error: fail[0] };
  return out;
}

// ---------- 전문을 읽은 번호 ----------
function ntxNoKey_(no) { const s = String(no || ''); return /\d{4}[-\s]?(조심|국심|[가-힣]{1,3})[-\s]?\d|조심|국심|법원|헌/.test(s) && !/^(서면|사전|기준|법규|재산|상속|부동산|법인|소득|부가|서일|서이|서삼|서사|재일|재삼|재재산)/.test(s.replace(/\s+/g, '')) ? ntsCaseKey_(s).replace(/^(조심|국심)/, '') : ntsKey_(s); }
function ntxReadAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(NTX_READ_KEY_) || '{}'); } catch (e) { return {}; } }
function ntxReadMark_(nos) {
  nos = (nos || []).map(ntxNoKey_).filter(Boolean); if (!nos.length) return;
  try {
    const R = ntxReadAll_(), at = Math.floor(Date.now() / 86400000); nos.forEach(function (k) { R[k] = at; });
    // 속성 한 칸이 9KB라 최근 것만(오래된 것부터 뺀다)
    let ks = Object.keys(R).sort(function (a, b) { return R[b] - R[a]; }), js = '';
    do { const o = {}; ks.forEach(function (k) { o[k] = R[k]; }); js = JSON.stringify(o); ks = ks.slice(0, Math.floor(ks.length * 0.85)); } while (Utilities.newBlob(js).getBytes().length > 8500);
    PropertiesService.getScriptProperties().setProperty(NTX_READ_KEY_, js);
  } catch (e) { }
}
// 다른 길(번호로 찾기·판례 원문 도구)로 원문을 받은 것도 읽음 — 도구 답 글과 물은 번호로 적는다
function ntxReadFromTool_(name, input, text) {
  try {
    // 번호 찾기(lookup_nts_ruling)는 요지·결론만 오고 사실관계·판단이 없어 「읽음」으로 치지 않는다 — 전문은 find_tax_cases {ids:[번호]}
    if (name === 'get_tax_precedent_detail') ntxReadMark_(citeExtract_(String(text || '').slice(0, 600) + '\n' + JSON.stringify(input || {})).filter(function (c) { return c.종류 !== '조문'; }).slice(0, 2).map(function (c) { return c.no || c.근거; }));
  } catch (e) { }
  return text;
}
// 글에 적힌 예규·판례 번호 가운데 전문을 읽은 적 없는 것
//  막을것: 넥스가 새로 적은 번호 / 물을것: 세무사님 말씀(붙여 넣으신 글 포함)에 있던 번호 / 알릴것: 고치기 전 문서에 이미 있던 번호
function ntxUnread_(text, said, before) {
  const pick = function (s) { return citeExtract_(String(s || '')).filter(function (c) { return c.종류 !== '조문' && c.종류 !== '헌재'; }); };
  const out = { 막을것: [], 물을것: [], 알릴것: [] }, L = pick(text); if (!L.length) return out;
  const R = ntxReadAll_(), set = function (s) { const K = {}; pick(s).forEach(function (c) { K[ntxNoKey_(c.no || c.근거)] = 1; }); return K; };
  const B = set(before), S = set(said), seen = {};
  L.forEach(function (c) { const k = ntxNoKey_(c.no || c.근거); if (R[k] || seen[k]) return; seen[k] = 1; (B[k] ? out.알릴것 : S[k] ? out.물을것 : out.막을것).push(c.근거); });
  return out;
}
// 저장 앞 문 — 번호마다 한 번은 돌려보내고, 그래도 남으면 넥스가 새로 적은 번호만 빼고 저장한다(세무사님이 적으신 번호·예전부터 있던 번호는 그대로 두고 알린다)
function ntxGate_(caseId, name, text, said, before) {
  const u = ntxUnread_(text, said, before), ask = u.막을것.concat(u.물을것);
  if (!ask.length) return u.알릴것.length ? { 알릴것: u.알릴것 } : null;
  const c = CacheService.getScriptCache(), k = 'ntxg|' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(caseId || '') + '|' + name, Utilities.Charset.UTF_8));
  let told = []; try { told = JSON.parse(c.get(k) || '[]'); } catch (e) { }
  const fresh = ask.filter(function (n) { return told.indexOf(n) === -1; });
  if (fresh.length) {
    c.put(k, JSON.stringify(told.concat(fresh).slice(-80)), 3600);
    return { 돌려보냄: '저장하지 않았다 — 전문을 읽은 적 없는 번호가 적혀 있다: ' + fresh.join(' · ') + '\nfind_tax_cases의 ids(목록의 id) 또는 lookup_nts_ruling(no)로 원문을 읽어 내용이 맞는지 본 뒤 다시 저장하거나, 확인 못 한 번호는 글에서 뺄 것. 그대로 다시 저장하면 네가 새로 적은 번호는 GAS가 빼고 저장한다.' };
  }
  return { 글: u.막을것.length ? ntxStrip_(text, u.막을것) : text, 뺀번호: u.막을것, 알릴것: u.물을것.concat(u.알릴것) };
}
// 대화창 넥스의 저장 도구 셋(새로 저장·구글 문서·한 부분 고치기)이 모두 이 문을 지난다 → null | { back } | { tail, unread, cut }
function ntxToolGate_(block, caseId, messages) {
  const inp = block && block.input, key = block && { save_file_to_folder: 'content', export_to_google_doc: 'content', edit_drive_file: 'new_text' }[block.name];
  if (!key || !inp || typeof inp[key] !== 'string') return null;
  try {
    const said = (messages || []).filter(function (m) { return m && m.role === 'user'; }).map(function (m) { return typeof m.content === 'string' ? m.content : (m.content || []).filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text; }).join('\n'); }).join('\n');
    let before = String(inp.old_text || '');
    if (!before && ntxUnread_(inp[key], said, '').막을것.length) { // 같은 이름의 앞 판에 있던 번호인지
      try { const T = nxCaseReportTarget_(caseId, inp, block.name === 'export_to_google_doc'); const it = T && T.folder && T.folder.getFilesByName(T.name); if (it && it.hasNext()) { const f = it.next(); if (/^text\//.test(f.getMimeType()) || /\.(md|txt)$/i.test(f.getName())) before = f.getBlob().getDataAsString(); } } catch (e) { }
    }
    const g = ntxGate_(caseId, String(inp.name || inp.title || inp.fileId || ''), inp[key], said, before);
    if (!g) return null;
    if (g.돌려보냄) return { back: { type: 'tool_result', tool_use_id: block.id, is_error: true, content: g.돌려보냄 } };
    const cut = g.뺀번호 || [], unread = g.알릴것 || [];
    if (cut.length) inp[key] = g.글;
    if (!cut.length && !unread.length) return null;
    return { cut: cut, unread: unread, tail: '\n[넥스만 보는 줄 — 채팅 답에 옮겨 적지 않는다(GAS가 화면에 따로 보인다)]' + (cut.length ? ' 원문을 읽지 않아 GAS가 빼고 저장한 번호: ' + cut.join(' · ') + ' — 그 번호에 기댄 문장을 고칠 것.' : '') + (unread.length ? ' 원문을 아직 안 읽은 번호(그대로 둠): ' + unread.join(' · ') : '') };
  } catch (e) { return null; }
}
function ntxStrip_(text, nos) {
  let s = String(text || '');
  nos.forEach(function (n) {
    const flex = n.replace(/\s+/g, '').split('').map(function (ch) { return ch.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }).join('[\\s-]*').replace(/\[\\s-\]\*-\[\\s-\]\*/g, '[\\s-]*');
    s = s.replace(new RegExp(flex + '(?!\\d)', 'g'), '[원문 확인 못 한 번호 뺌]');
  });
  return s;
}
// 붙여 넣은 글(다른 AI 답 등)의 번호 맞대기 — 맞음 / 번호는 있으나 내용은 원문으로 볼 것 / 없는 번호. 원문 제목·요지를 같이 돌려줘 넥스가 글과 견준다
function ntsPasteCheck_(text) {
  const L = citeExtract_(String(text || '').slice(0, 60000)).filter(function (c) { return c.종류 !== '조문' && c.종류 !== '헌재'; }).slice(0, 25);
  if (!L.length) return { ok: true, 번호: [], 안내: '이 글에서 예규·판례 번호를 찾지 못함' };
  const t0 = Date.now();
  const rows = L.map(function (c) {
    if (Date.now() - t0 > 180000) return { 번호: c.근거, 판정: '시간이 모자라 못 봄' };
    let r; try { r = ntsLookupAny_(c.근거); } catch (e) { return { 번호: c.근거, 판정: '못 봄 — ' + String(e && e.message || e).slice(0, 60) }; }
    if (!r || !r.ok) return { 번호: c.근거, 판정: '못 봄 — ' + String(r && r.error || '').slice(0, 60) };
    if (!r.있음) return { 번호: c.근거, 판정: '없는 번호', 비슷한번호: (r.후보 || []).slice(0, 3).map(function (x) { return x.번호 + ' ' + String(x.제목 || '').slice(0, 60); }) };
    const x = [].concat(r.같은번호 || r.글 || r)[0] || {}, h = ntsMntcHit_(c.근거), i = String(text).indexOf(c.근거);
    return { 번호: c.근거, 판정: '있는 번호 — 붙인 글의 설명과 맞는지 견줄 것', 원문제목: String(x.제목 || '').slice(0, 160), 원문요지: String(x.요지 || x.회신 || x.결론 || '').slice(0, 400), 붙인글: i >= 0 ? String(text).slice(Math.max(0, i - 120), i + 160).replace(/\s+/g, ' ') : '', 지워짐: h && !h.같은번호가능 ? ntsMntcText_(h) : undefined };
  });
  return { ok: true, 번호: rows, 없는번호: rows.filter(function (x) { return x.판정 === '없는 번호'; }).length, 안내: '「있는 번호」도 붙인 글이 원문과 다른 내용으로 쓴 것일 수 있다 — 원문 제목·요지와 견줘 「맞음 / 번호는 있으나 내용 다름 / 없는 번호」로 답할 것' };
}
