#!/usr/bin/env node
/* 구조 점검 — 고치다가 생기는 어긋남을 올리기 전에 기계가 찾는다.
   (2026-12-25 세무사님 「구조적이고 체계적이지 않으면 … 기능 상호가 연결관계 조율이 되지 않아 버그가 발생하거나 점점 오류가 고착화」)

   막는 것(block)
     1. 정의가 없는 이름을 부름              — 부르는 순간 멈춘다
     2. 한 서버 안에 같은 이름이 둘           — 뒤의 것이 앞의 것을 말없이 덮는다
     3. 한 묶음 안에 같은 칸 이름이 둘        — 앞의 값이 말없이 사라진다
     4. 저장 결과를 안 봄                     — withLock_ · work_updateCase 를 부르고 답을 버림
     5. 서버에 계산기 엔진과 같은 이름의 함수 — 세액 계산이 두 벌이 된다
     6. 줄 끝 글자가 윈도 방식(CRLF)
   알리는 것(warn)
     7. 아무도 부르지 않는 서버 함수

   남겨 두는 까닭이 있는 것은 tools/structure-allow.json 에 「이름: 까닭」으로 적는다.
   쓰는 법: node tools/structure-check.js [저장소 뿌리]                                        */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const acorn = require('./vendor/acorn.js');

// 저절로 만들어지는 파일 — 원본에서 보므로 여기서는 「쓰는 곳」으로만 센다
const GENERATED = /(^|\/)(Generated|Seams|NexScreenGen|TxrCodesGen|EngineLawMap|CodeCore|LazyStubs|JudgeRemote|BkRemote)\.js$|^gs-bk\/src\/|^gs-judge\/manage\//;
const PROJECTS = ['gs-backend', 'gs-fin', 'gs-light', 'gs-extra', 'gs-gov', 'gs-ydk', 'gs-judge', 'gs-bk'];
const SAVE_CALLS = new Set(['withLock_', 'work_updateCase']);

function listFiles(dir, re) {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => re.test(x)) : [];
}
function scriptsOf(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (!/\.html$/.test(file)) return [{ text, line: 0 }];
  const out = [];
  const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
  for (let m; (m = re.exec(text));) {
    if (/type=["'](?!text\/javascript|module)/.test(m[1])) continue;
    const at = m.index + m[0].indexOf('>') + 1;
    out.push({ text: m[2], line: text.slice(0, at).split('\n').length - 1 });
  }
  return out;
}
function parse(text, onToken) {
  return acorn.parse(text, { ecmaVersion: 2024, allowReturnOutsideFunction: true, allowHashBang: true, locations: true, onToken,
    sourceType: /^\s*(import|export)\s/m.test(text) ? 'module' : 'script' });
}
function children(n) {
  const out = [];
  for (const k in n) {
    if (k === 'loc' || k === 'type') continue;
    const v = n[k];
    if (Array.isArray(v)) out.push(...v.filter(x => x && typeof x.type === 'string'));
    else if (v && typeof v.type === 'string') out.push(v);
  }
  return out;
}
const isFn = n => /Function/.test(n.type);

function patternNames(p, into) {
  if (!p) return;
  if (p.type === 'Identifier') into.add(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patternNames(q.value || q.argument, into));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => patternNames(e, into));
  else if (p.type === 'AssignmentPattern') patternNames(p.left, into);
  else if (p.type === 'RestElement') patternNames(p.argument, into);
}
// 한 함수 몸 안에서 생기는 이름(안쪽 함수 속은 빼고)
function declared(n, into) {
  if (!n) return into;
  if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') { if (n.id) into.add(n.id.name); return into; }
  if (isFn(n) || n.type === 'ClassExpression') return into;
  if (n.type === 'VariableDeclaration') n.declarations.forEach(d => patternNames(d.id, into));
  if (/^Import.*Specifier$/.test(n.type)) into.add(n.local.name);
  children(n).forEach(c => declared(c, into));
  return into;
}
// 어디에서도 만들어지지 않은 채 쓰인 이름
function freeNames(ast) {
  const used = [];
  (function walk(n, scopes) {
    if (!n) return;
    if (n.type === 'Identifier') { if (!scopes.some(s => s.has(n.name))) used.push({ name: n.name, line: n.loc.start.line }); return; }
    if (n.type === 'MemberExpression') { walk(n.object, scopes); if (n.computed) walk(n.property, scopes); return; }
    if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(n.type)) { if (n.computed) walk(n.key, scopes); walk(n.value, scopes); return; }
    if (n.type === 'LabeledStatement') { walk(n.body, scopes); return; }
    if (/^(Break|Continue)Statement$|^MetaProperty$|^Import/.test(n.type) && n.type !== 'ImportExpression') return;
    if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier') {
      if (!scopes.some(s => s.has(n.argument.name))) used.push({ name: n.argument.name, line: n.loc.start.line, probe: true });
      return;
    }
    if (isFn(n)) {
      const own = new Set(['arguments']);
      if (n.type === 'FunctionExpression' && n.id) own.add(n.id.name);
      n.params.forEach(p => patternNames(p, own));
      declared(n.body, own);
      const inner = [own, ...scopes];
      n.params.forEach(p => walk(p, inner));
      walk(n.body, inner);
      return;
    }
    if (n.type === 'CatchClause') { const own = new Set(); patternNames(n.param, own); walk(n.body, [own, ...scopes]); return; }
    children(n).forEach(c => walk(c, scopes));
  })(ast, []);
  return used;
}
function topNames(ast) {
  const out = [];
  for (const n of ast.body) {
    if (n.type === 'FunctionDeclaration') out.push({ name: n.id.name, line: n.loc.start.line, fn: true });
    else if (n.type === 'VariableDeclaration') n.declarations.forEach(d => { if (d.id.type === 'Identifier') out.push({ name: d.id.name, line: d.loc.start.line, fn: false }); });
  }
  return out;
}

function check(root, opt) {
  opt = opt || {};
  const rel = p => path.relative(root, p).replace(/\\/g, '/');
  const allow = opt.allow || JSON.parse(fs.readFileSync(path.join(__dirname, 'structure-allow.json'), 'utf8'));
  const globals = JSON.parse(fs.readFileSync(path.join(__dirname, 'structure-globals.json'), 'utf8'));
  const block = [], warn = [];
  const uses = new Map();          // 이름 → 나온 횟수(정의 한 번 포함)
  const count = s => { uses.set(s, (uses.get(s) || 0) + 1); };
  const countText = t => (String(t).match(/[A-Za-z_$가-힣][\w$가-힣]*/g) || []).forEach(count);
  const parsed = new Map();

  // 저절로 만든 파일은 이름만 안다(횟수는 안 센다 — 원본의 사본이라 세면 안 불리는 함수가 늘 불리는 것처럼 보인다)
  function namesOf(file, into) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/^(?:async\s+)?(?:function\*?|var|let|const|class)\s+([\w$가-힣]+)(.*)/gm)) {
      into.add(m[1]);
      for (const more of m[2].matchAll(/,\s*([A-Z_][A-Z0-9_]+)\s*=/g)) into.add(more[1]);   // 한 줄에 여럿 선언
    }
  }

  function read(file) {
    const key = rel(file);
    if (parsed.has(key)) return parsed.get(key);
    const parts = [];
    for (const s of scriptsOf(file)) {
      const tokens = [];
      let ast;
      try { ast = parse(s.text, tokens); } catch (e) { block.push(key + ' — 글자가 깨져 읽지 못함: ' + e.message); continue; }
      for (const t of tokens) {
        const k = t.type.label;
        if (k === 'name') count(t.value);
        else if (k === 'string' || k === 'template') countText(t.value || '');
        else if (k === 'regexp') countText(t.value.pattern);
      }
      parts.push({ ast, line: s.line });
    }
    if (/\.html$/.test(file)) countText(fs.readFileSync(file, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, ''));
    parsed.set(key, parts);
    return parts;
  }

  // 원본 모으기
  const servers = PROJECTS.map(d => ({ d, files: listFiles(path.join(root, d), /\.js$/).map(f => path.join(root, d, f)) })).filter(p => p.files.length);
  const screens = ['gs-backend/manage', 'gs-backend/app-only', 'app-only'].flatMap(d => listFiles(path.join(root, d), /\.html$/).map(f => path.join(root, d, f)));
  const others = ['m', 'cloudrun', 'cloudrun-eum', 'cloudrun-talk', 'cloudrun-free', 'cloudrun-diag'].flatMap(d => listFiles(path.join(root, d), /\.(html|m?js)$/).map(f => path.join(root, d, f)));

  const serverFns = [];
  for (const p of servers) {
    const own = new Map();
    const all = new Set();
    for (const f of p.files) {
      const gen = GENERATED.test(rel(f));
      if (gen) { namesOf(f, all); continue; }
      for (const part of read(f)) {
        declared({ type: 'Block', body: part.ast.body }, all);
        for (const t of topNames(part.ast)) {
          (own.get(t.name) || own.set(t.name, []).get(t.name)).push(rel(f) + ':' + (t.line + part.line));
          if (t.fn) serverFns.push({ name: t.name, at: rel(f) + ':' + (t.line + part.line) });
        }
      }
    }
    own.forEach((at, name) => { if (at.length > 1) block.push('같은 이름이 둘 — ' + name + ' (' + at.join(' · ') + ') · 뒤의 것이 앞의 것을 덮음'); });
    // 다른 폴더에서 딸려 오는 것(대리 파일·묶음)이 있는 서버는 그 이름도 안다
    for (const sub of ['code-core', 'lazy-stubs', 'judge-remote', 'bk-remote', 'src']) {
      for (const f of listFiles(path.join(root, p.d, sub), /\.js$/)) namesOf(path.join(root, p.d, sub, f), all);
    }
    const known = new Set([...globals.server, ...all]);
    for (const f of p.files) {
      if (GENERATED.test(rel(f))) continue;
      for (const part of read(f)) {
        const names = freeNames(part.ast);
        const probed = new Set(names.filter(u => u.probe).map(u => u.name));   // typeof 로 먼저 물어본 이름은 없을 수 있음을 아는 것
        for (const u of names) {
          if (u.probe || known.has(u.name) || probed.has(u.name) || (allow['정의없는이름'] || {})[u.name]) continue;
          block.push('정의가 없는 이름 — ' + u.name + ' (' + rel(f) + ':' + (u.line + part.line) + ')');
        }
      }
    }
  }
  // 화면은 조각마다 따로 도는 묶음이라, 서로 window 에 올린 이름까지 모아서 본다
  const web = new Set([...globals.server, ...globals.web]);
  // 화면에 그대로 실려 가는 서버 파일(금융·사업 엔진, 홈페이지 글 쪽 만들기)
  const carried = require('./fin-engine-files.js').map(f => path.join(root, 'gs-fin', f)).concat(listFiles(path.join(root, 'gs-fin'), /^Biz\w+\.js$/).map(f => path.join(root, 'gs-fin', f)), path.join(root, 'gs-backend/HomePage.js')).filter(f => fs.existsSync(f));
  for (const f of carried) for (const part of read(f)) declared({ type: 'Block', body: part.ast.body }, web);
  const exposed = new Set();
  for (const f of screens.concat(others.filter(x => /^m\//.test(rel(x))))) for (const part of read(f)) {
    declared({ type: 'Block', body: part.ast.body }, web);
    (function walk(n) {
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed && /^(window|self|globalThis)$/.test(n.left.object.name || '')) exposed.add(n.left.property.name);
      children(n).forEach(walk);
    })(part.ast);
  }
  for (const f of screens) for (const part of read(f)) {
    const names = freeNames(part.ast);
    const probed = new Set(names.filter(u => u.probe).map(u => u.name));
    for (const u of names) {
      if (u.probe || web.has(u.name) || exposed.has(u.name) || probed.has(u.name) || (allow['정의없는이름'] || {})[u.name]) continue;
      block.push('정의가 없는 이름 — ' + u.name + ' (' + rel(f) + ':' + (u.line + part.line) + ')');
    }
  }
  others.forEach(f => read(f, true));

  // 겹친 칸 이름 · 버린 저장 결과
  parsed.forEach((parts, key) => {
    if (GENERATED.test(key) || /\/(code-core|lazy-stubs|judge-remote|bk-remote|src)\//.test(key)) return;
    for (const part of parts) (function walk(n) {
      if (n.type === 'ObjectExpression') {
        const seen = new Map();
        for (const q of n.properties) {
          if (q.type !== 'Property' || q.computed || q.kind !== 'init') continue;
          const k = q.key.name !== undefined ? q.key.name : String(q.key.value);
          if (seen.has(k)) block.push('같은 칸 이름이 둘 — ' + k + ' (' + key + ':' + (seen.get(k) + part.line) + ' · ' + (q.loc.start.line + part.line) + ')');
          seen.set(k, q.loc.start.line);
        }
      }
      if (n.type === 'ExpressionStatement' && n.expression.type === 'CallExpression' && SAVE_CALLS.has(n.expression.callee.name)) {
        const at = key + ':' + (n.loc.start.line + part.line);
        block.push('저장 결과를 안 봄 — ' + n.expression.callee.name + ' (' + at + ') · 못 저장해도 모름 → ' + (n.expression.callee.name === 'withLock_' ? 'withLockStrict_' : 'work_updateCaseMust_'));
      }
      children(n).forEach(walk);
    })(part.ast);
  });

  // 엔진과 두 벌
  const engine = path.join(root, 'gs-backend/manage/taxcalc-engine.html');
  if (fs.existsSync(engine)) {
    const eng = new Set();
    for (const part of read(engine)) (function walk(n) { if (n.type === 'FunctionDeclaration' && n.id) eng.add(n.id.name); children(n).forEach(walk); })(part.ast);
    for (const f of serverFns) if (/^gs-backend\//.test(f.at) && eng.has(f.name) && !(allow['엔진과같은이름'] || {})[f.name]) block.push('서버에 엔진과 같은 이름의 함수 — ' + f.name + ' (' + f.at + ') · 세액 계산이 두 벌');
  }

  // 부르는 곳이 글자 파일에 있는 것도 센다(관리 서버로 옮겨 붙이는 조각 등)
  for (const d of PROJECTS) for (const f of listFiles(path.join(root, d), /\.(txt|json)$/)) countText(fs.readFileSync(path.join(root, d, f), 'utf8'));
  for (const f of listFiles(path.join(root, 'tools'), /^(build-|lazy-mods).*\.(js|json)$/)) countText(fs.readFileSync(path.join(root, 'tools', f), 'utf8'));
  const allowDead = allow['안불림'] || {};
  for (const f of serverFns) if (uses.get(f.name) === 1 && !allowDead[f.name] && !/^(doGet|doPost|onOpen|onEdit|include)$/.test(f.name)) warn.push('부르는 곳이 없는 함수 — ' + f.name + ' (' + f.at + ')');

  // 줄 끝 글자
  if (!opt.noGit) try {
    const out = execFileSync('git', ['-C', root, 'ls-files', '--eol'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const bad = out.split('\n').filter(l => /^i\/(crlf|mixed)/.test(l)).map(l => l.split('\t')[1]);
    if (bad.length) block.push('줄 끝 글자가 윈도 방식 — ' + bad.length + '개 (' + bad.slice(0, 3).join(' · ') + ') → git add --renormalize');
  } catch (e) { warn.push('줄 끝 글자를 못 봄 — ' + e.message.split('\n')[0]); }
  return { block, warn, counts: { server: serverFns.length, screens: screens.length } };
}
module.exports = { check };

if (require.main === module) {
  const r = check(path.resolve(process.argv[2] || path.join(__dirname, '..')));
  r.block.forEach(x => console.log('🚫 ' + x));
  r.warn.forEach(x => console.log('⚠ ' + x));
  console.log('구조 점검 — 서버 함수 ' + r.counts.server + '개 · 화면 ' + r.counts.screens + '개 · 막음 ' + r.block.length + ' · 알림 ' + r.warn.length);
  process.exit(r.block.length ? 1 : 0);
}
