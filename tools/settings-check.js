// [2026-12-30] 설정 탭이 다시 어지러워지지 않게 — 정비계획서 6절(세무사님 「권장대로 한껍번에 커푸배」)
//  ① 탭마다 카드 여섯 장까지 ② 카드마다 상태 한 줄·찾기 낱말, 같은 이름 단추 금지 ③ 안내 글(「설정 › …」)이 없는 탭·카드를 가리키면 막음
//  쓰기: node tools/settings-check.js — 올리기 전 검문(tools/change-check.js)이 함께 돌린다
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const MAX = 6;
// 카드 제목이 뜻을 정하는 연결 낱말 — 봇마다 같은 말을 쓴다
const SAME_OK = ['열쇠 넣기', '대화방 잇기', '시험 알림', '끊기'];
// 우리 설정 화면이 아닌 「설정」 — 바깥 사이트·위하고·세법 글
const NOT_OURS = /^(스크립트 속성|지출 한도|원천징수이행상황신고서|짜고 한|이음매 줄|…|\.\*|\\s)/;

function check(html, guides) {
  const bad = [], s = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  const tabs = {}, cards = [];
  let m; const rt = /class="nx-tab" data-sttab="(\w+)">([^<]+)</g;
  while ((m = rt.exec(s))) tabs[m[1]] = { name: m[2].trim(), cards: [] };
  const rc = /<div class="card([^"]*)" data-sttab="(\w+)"([^>]*)>([\s\S]*?)(?=<div class="card[ "]|<details class="kh-sec" data-sttab|$)/g;
  while ((m = rc.exec(s))) {
    const h = m[4].match(/<h3>([\s\S]*?)<\/h3>/), nm = h && h[1].match(/class="st-nm">([^<]+)</), name = nm ? nm[1].trim() : h ? h[1].replace(/<[^>]+>/g, '').trim() : '(이름 없음)';
    if (!tabs[m[2]]) { bad.push('「' + name + '」 카드가 없는 탭(' + m[2] + ')에 있습니다'); continue; }
    tabs[m[2]].cards.push(name); cards.push({ name: name, tab: tabs[m[2]].name, body: m[4] });
    if (!/\bst-fold\b/.test(m[1]) || !/\bid="\w+"/.test(m[3])) bad.push('「' + name + '」 카드가 접히는 모양(st-fold)이 아니거나 id가 없습니다');
    if (!/data-stfind="[^"]{2,}"/.test(m[3])) bad.push('「' + name + '」 카드에 찾기 낱말(data-stfind)이 없습니다');
    if (!h || !/class="st-stat"/.test(h[1])) bad.push('「' + name + '」 카드에 상태 한 줄(st-stat)이 없습니다');
  }
  if (!cards.length) bad.push('설정 화면에서 카드를 찾지 못했습니다');
  Object.keys(tabs).forEach((k) => { if (tabs[k].cards.length > MAX) bad.push('「' + tabs[k].name + '」 탭에 카드가 ' + tabs[k].cards.length + '장 — ' + MAX + '장까지입니다. 합치거나 맞는 탭으로 옮기세요'); });
  const seen = {};
  cards.forEach((c) => {
    const rb = /<button\b[^>]*>([\s\S]*?)<\/button>/g; let b;
    while ((b = rb.exec(c.body))) {
      const t = b[1].replace(/<[^>]+>/g, '').trim(); if (!t || SAME_OK.indexOf(t) !== -1) continue;
      if (seen[t]) bad.push('같은 이름 단추 「' + t + '」이 둘 — 「' + seen[t] + '」와 「' + c.name + '」 카드'); seen[t] = c.name;
    }
  });
  // 안내 글
  const names = Object.keys(tabs).map((k) => tabs[k].name).sort((a, b) => b.length - a.length);
  let n = 0;
  guides.forEach((g) => {
    g.text.split('\n').forEach((L, i) => {
      const rg = /설정(?:<\/b>)? ?[›→>] ?(?:<b>)?([^\n]*)/g; let x, from = 0;
      while ((x = rg.exec(L.slice(from)))) {
        const at = from + x.index, rest = x[1]; from = at + 3;
        if (NOT_OURS.test(rest)) continue;
        n++;
        const where = g.file + ':' + (i + 1), tab = names.filter((t) => rest.indexOf(t) === 0)[0];
        if (!tab) { bad.push(where + ' 안내 글이 없는 탭을 가리킴 — 「설정 › ' + rest.slice(0, 40) + '」'); continue; }
        const own = cards.filter((c) => c.tab === tab).map((c) => c.name), tail = rest.slice(tab.length);
        const c1 = tail.match(/^ ?탭?(?:에서|의)? ?「([^」]+)」 카드/), c2 = tail.match(/^ ?› ?(?:<b>)?「?(.+)/);
        if (c1 && own.indexOf(c1[1]) === -1) bad.push(where + ' 안내 글이 「' + tab + '」 탭에 없는 카드를 가리킴 — 「' + c1[1] + '」');
        else if (c2 && !own.some((o) => c2[1].indexOf(o) === 0)) bad.push(where + ' 안내 글이 「' + tab + '」 탭에 없는 카드를 가리킴 — 「' + c2[1].slice(0, 30) + '」');
      }
    });
  });
  // 설정으로 보내는 단추가 가리키는 카드
  guides.forEach((g) => { const rl = /data-dashgo-card=\\?"(\w+)\\?"|stOpenCard_\('(\w+)'\)/g; let x; while ((x = rl.exec(g.text))) { const id = x[1] || x[2]; if (html.indexOf('id="' + id + '"') === -1) bad.push(g.file + ' 단추가 없는 설정 카드를 엶 — ' + id); } });
  return { bad: bad, tabs: tabs, cards: cards.length, guides: n };
}
function guideFiles() {
  const list = cp.execSync('git ls-files --cached --others --exclude-standard gs-backend gs-light gs-judge gs-fin app-only tools docs CLAUDE.md', { cwd: ROOT, maxBuffer: 1e8 }).toString().split('\n');
  return list.filter((f) => /\.(js|html|md)$/.test(f) && !/Generated|code-core|docs\/_기록|NexScreenGen|settings-check/.test(f) && fs.existsSync(path.join(ROOT, f)))
    .map((f) => ({ file: f, text: fs.readFileSync(path.join(ROOT, f), 'utf8') })).filter((g) => /설정/.test(g.text));
}
// 다른 파일에 적은 카드(AI 정보 등)는 끼워 넣는 자리에 펴서 함께 센다
function screen() {
  const at = (n) => path.join(ROOT, 'gs-backend', n + '.html');
  return fs.readFileSync(at('manage/settings'), 'utf8').replace(/<\?!= include_\('([\w\/-]+)'\) \?>/g, (m, n) => { const t = fs.existsSync(at(n)) ? fs.readFileSync(at(n), 'utf8') : ''; return /class="card[^"]*" data-sttab=/.test(t) ? t : m; });
}
function run() { return check(screen(), guideFiles()); }
module.exports = { check, run };
if (require.main === module) {
  if (process.argv.includes('--test')) { // 일부러 어지럽힌 견본을 실제로 막는지
    let cn = 1;
    const card = (t, n, x) => '<div class="card st-fold" data-sttab="' + t + '" id="c' + (cn++) + '" data-stfind="낱말"><h3><span class="st-nm">' + n + '</span><span class="st-stat">보기</span></h3>' + (x || '') + '</div>';
    const T = '<button type="button" class="nx-tab" data-sttab="a">가탭</button>', G = (t) => [{ file: 'x', text: t }];
    const ok = (name, v) => { console.log((v ? '✅ ' : '🚫 ') + name); if (!v) process.exitCode = 1; };
    const has = (r, w) => r.bad.some((b) => b.indexOf(w) !== -1);
    ok('바른 화면은 지나감', !check(T + card('a', '하나'), G('설정 › 가탭 탭 「하나」 카드')).bad.length);
    ok('일곱 장이면 막음', has(check(T + '1234567'.split('').map((n) => card('a', n)).join(''), []), '7장'));
    ok('상태 한 줄 없으면 막음', has(check(T + card('a', '하나').replace(/<span class="st-stat">보기<\/span>/, ''), []), '상태 한 줄'));
    ok('찾기 낱말 없으면 막음', has(check(T + card('a', '하나').replace(' data-stfind="낱말"', ''), []), '찾기 낱말'));
    ok('같은 이름 단추 둘이면 막음', has(check(T + card('a', '하나', '<button>이름</button>') + card('a', '둘', '<button>이름</button>'), []), '같은 이름'));
    ok('없는 탭을 가리키면 막음', has(check(T + card('a', '하나'), G('설정 › 시스템 관리 탭')), '없는 탭'));
    ok('없는 카드를 가리키면 막음', has(check(T + card('a', '하나'), G('설정 › 가탭 탭 「셋」 카드')), '없는 카드') && has(check(T + card('a', '하나'), G('설정 › 가탭 › 셋')), '없는 카드'));
  } else {
    const r = run();
    r.bad.forEach((b) => console.log('🚫 ' + b));
    console.log((r.bad.length ? '🚫 설정 화면 점검 — 걸린 것 ' + r.bad.length + '건' : '✅ 설정 화면 점검 — 탭 ' + Object.keys(r.tabs).length + '개·카드 ' + r.cards + '장·안내 글 ' + r.guides + '곳 이상 없음'));
    if (r.bad.length) process.exit(1);
  }
}
