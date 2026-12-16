// [2026-12-16] 화면 단추 대장 — 세무사님이 화면에서 누르시는 단추를 모두 넥스가 찾아 누를 수 있게(app/nex-buttons.json)
//  세무사님 원문(12-16): 「내가 직접 할 수 있는 모든 일을 넥스가 할 수 있어야 하므로 모든 기능이나 도구를 만들면 자동으로 넥스가 사용할 수
//   있도록 제공하는 것을 누락하지 않도록 하는 대책을 강구하라」 → 계획 「권커푸배」
//  손으로 적는 표가 아니다 — 화면을 조립할 때(tools/build-app.js) 화면 원본 manage/*.html의 단추를 모두 훑어 저절로 만든다.
//  새 단추를 만들면 다음 조립 때 저절로 들어가므로 빠뜨릴 수가 없다. 넥스는 screen_action{find}로 찾고, 누르는 일은 [실행] 카드(client:press)로.
//  갈래: c 넥스가 카드로 누름 / o 세무사님만(열쇠·비밀번호·로그인·배포 — 글자로 저절로 가름)
//  쓰기: node tools/build-nex-buttons.js [--check]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'gs-backend', 'manage'), OUT = path.join(ROOT, 'app', 'nex-buttons.json');
const SKIP_FILES = /^(gasbridge|style|taxcalc-engine|mdrender)\.html$/;
const VIEW_OF = { 'taxcalc.html': 'taxcalc' }; // 원본 안에 view 상자가 없고 index.html의 view 상자 안에 끼워지는 화면
const OWNER_ONLY = /비밀번호|열쇠|로그아웃|토큰 (넣|바꾸|지우)|출입증|API ?키|키 (넣|바꾸|지우)|배포|수정 반영|운영 되돌리기|모든 기기|지문|깃허브|클라우드 로그인|권한 (허락|승인)/;
const TRIVIAL = /^(✕|×|x|X|닫기|취소|그만두기|아니오|확인|OK|←|→|‹|›|«|»|▲|▼|＋|＋ |－|-|\+|…|⋯|\?|❓)$/;
function clean(s) {
  return String(s || '')
    .replace(/'\s*\+[\s\S]*?\+\s*'/g, ' ').replace(/"\s*\+[\s\S]*?\+\s*"/g, ' ') // JS 이어 붙임 자리(값)는 빼고 글자만
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#?\w+;/g, ' ')
    .replace(/\$\{[^}]*\}/g, ' ').replace(/\\n|\\'/g, ' ').replace(/\s+/g, ' ').trim();
}
function attr(a, n) { const m = a.match(new RegExp('\\b' + n + '\\s*=\\s*(\\\\?["\'])([^"\']*?)\\1')); return m ? m[2] : ''; }
function scan() {
  const list = [], seen = {};
  for (const f of fs.readdirSync(SRC).filter((x) => /\.html$/.test(x) && !SKIP_FILES.test(x)).sort()) {
    const s = fs.readFileSync(path.join(SRC, f), 'utf8');
    const vm = s.match(/class="view[^"]*"\s+id="view-([\w-]+)"|id="view-([\w-]+)"\s+class="view/);
    const view = VIEW_OF[f] || (vm ? (vm[1] || vm[2]) : '');
    const add = (o) => {
      const l = clean(o.l).slice(0, 60), t = clean(o.t).slice(0, 100);
      if (!l && !t) return;
      if (!o.id && !o.a && TRIVIAL.test(l)) return; // 닫기·취소 같은 창 다루기는 대장에 안 올림
      let key = f.replace(/\.html$/, '') + '|' + (o.id ? '#' + o.id : o.a ? '@' + o.a + (o.dv ? '=' + o.dv : '') : '"' + (l || t));
      if (seen[key]) { seen[key]++; key += '~' + seen[key]; } else seen[key] = 1;
      list.push({ k: key, v: view, l: l, t: t, id: o.id || '', a: o.a || '', d: o.d || '', g: OWNER_ONLY.test(l.replace(/[^\w가-힣]/g, '').length >= 2 ? l : t) ? 'o' : 'c' });
    };
    // ① <button …>글</button> — 원본 HTML과 화면 코드 안 글 조각 모두
    const re = /<button\b([^>]*)>([\s\S]{0,400}?)<\/button>/g; let m;
    while ((m = re.exec(s))) {
      const a = m[1];
      const dm = a.match(/\bdata-(?!action)([\w-]+)\s*=\s*\\?["']([^"']+)["']/);
      add({ id: /\bid\s*=\s*\\?["'][^"']*['"]\s*\+/.test(a) ? '' : attr(a, 'id'), a: attr(a, 'data-action'), dv: dm ? dm[2] : '', d: dm ? dm[1] + '=' + dm[2] : '', l: m[2], t: attr(a, 'title') || attr(a, 'aria-label') });
    }
    // ② createElement('button') 뒤 글(textContent) — 화면 코드가 그리는 단추
    const re2 = /createElement\(['"]button['"]\)([\s\S]{0,500})/g;
    while ((m = re2.exec(s))) {
      const tail = m[1];
      const tm = tail.match(/\.textContent\s*=\s*(['"])((?:(?!\1).){1,80})\1/), ti = tail.match(/\.title\s*=\s*(['"])((?:(?!\1).){1,120})\1/), im = tail.match(/\.id\s*=\s*(['"])([\w-]+)\1/);
      if (tm) add({ id: im ? im[2] : '', l: tm[2], t: ti ? ti[2] : '' });
    }
  }
  return list;
}
module.exports = { scan, OUT };
if (require.main === module) {
  const list = scan();
  const text = JSON.stringify({ made: 'tools/build-nex-buttons.js', n: list.length, b: list.map((x) => [x.k, x.v, x.l, x.t, x.id, x.a, x.d, x.g]) });
  if (process.argv.includes('--check')) {
    const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (old !== text) { console.log('🚫 화면 단추 대장이 화면 원본과 다릅니다 — node tools/build-app.js(또는 build-nex-buttons.js)로 다시 만드세요'); process.exit(1); }
    console.log('화면 단추 대장 ' + list.length + '개 — 화면 원본과 같음'); process.exit(0);
  }
  fs.writeFileSync(OUT, text);
  const o = list.filter((x) => x.g === 'o').length;
  console.log('화면 단추 대장 app/nex-buttons.json — ' + list.length + '개(세무사님만 ' + o + ') · ' + (text.length / 1024).toFixed(0) + 'KB');
}
