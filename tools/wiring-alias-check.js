// 화면 배선 자가점검 시험 — 왼쪽 메뉴(data-view)마다 화면 틀이 있다고 보는지, 기장대행 진행판·급여처럼
// 「기장대행」 화면의 탭으로 열리는 메뉴를 헛 「화면 틀 없음」으로 세지 않는지 본다. (2026-12-11 셀프혁신)
// 쓰는 법: node tools/wiring-alias-check.js [app/index.html]
const fs = require('fs');
const path = require('path');
const file = process.argv[2] || path.join(__dirname, '..', 'app', 'index.html');
const html = fs.readFileSync(file, 'utf8');
let fail = 0;
const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };

const views = new Set();
html.replace(/<div class="view\b[^"]*"[^>]*id="view-([^"]+)"/g, (_, v) => views.add(v));
const menus = [];
html.replace(/class="menu-item"[^>]*data-view="([^"]+)"/g, (_, v) => menus.push(v));
ok(menus.length > 5, '메뉴 ' + menus.length + '개 읽음');
ok(views.has('bookkeep'), '기장대행 화면 틀 있음');

// 자가점검 본문에서 별칭 표를 꺼내 그대로 셈
const i = html.indexOf("missing.push('화면 틀 없음: '");
const seg = html.slice(Math.max(0, i - 700), i);
const m = seg.match(/var vv = \((\{[^}]*\})\)\[v\] \|\| v;/);
let alias = {};
if (m) { try { alias = Function('return ' + m[1])(); } catch (e) {} }
ok(!!m, '자가점검이 탭으로 열리는 메뉴를 그 화면 틀로 봄');
const missing = menus.filter(v => v !== 'ai' && v !== 'manual').filter(v => !views.has(alias[v] || v));
ok(!missing.includes('bookkeep-board'), '진행판 메뉴를 「화면 틀 없음」으로 안 셈');
ok(!missing.includes('bookkeep-pay'), '급여·4대보험 메뉴를 「화면 틀 없음」으로 안 셈');
ok(missing.length === 0, '틀 없는 메뉴 ' + missing.length + '개' + (missing.length ? ' — ' + missing.join(', ') : ''));
console.log(fail ? '실패 ' + fail : '모두 통과');
process.exit(fail ? 1 : 0);
