// ============================================================
// [2026-12-10] 기장 서버 짓기 — 세무사님 12-10 「분리하라」
// ------------------------------------------------------------
// job 서버(gs-backend)가 구글 크기 한도(약 10MB)에 닿아(12-09 위하고 7단계 올리기 거절), 기장대행·위하고 코드를
// 새 GAS 프로젝트(gs-bk)로 옮긴다. 원본은 그대로 gs-backend 맨 위 파일(아래 BK_FILE) — 손으로 두 벌 고치지 않도록 이 도구가 만든다.
// 시험 도구·직결(Cloud Run)은 gs-backend 맨 위 .js를 그대로 읽으므로 예전처럼 원본으로 돈다.
//  1) gs-bk/src/*.js          — 기장 원본 파일 그대로 복사
//  2) gs-bk/Generated.js      — 기장 파일이 쓰는 job 서버 함수(잠금·폴더·글자 읽기 등) 사본 + job 서버로 되묻는 대리 함수 + 판정 서버 대리 함수
//  3) gs-bk/Seams.js          — 배포 직후 이음매 점검 줄 중 기장 서버에서 돌 수 있는 줄(Federation.js commSeamList_에서 골라 복사)
//  4) gs-backend/bk-remote/BkRemote.js — job 서버 쪽: 기장 함수 이름 그대로의 대리 함수(기장 서버로 넘김) + job에 남는 일반 서비스 함수 사본
//     (사업 세액계산 넥스 도구·사건 계산 저장·기한 날짜 옮기기·이음챗 방 꼬리표) + 기장 서버가 되묻는 입구(bkLinkEntry_) + 이음매 줄 거르기
//     job 서버 올리기에서는 .claspignore가 기장 원본 파일을 뺀다.
// 실행: node tools/build-bk.js  (기장 파일·Code.js·Federation.js를 고쳤으면 매번, job 서버·기장 서버 올리기 전에)
// ============================================================
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), GS = path.join(ROOT, 'gs-backend'), GB = path.join(ROOT, 'gs-bk');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const BK_FILE = /^(BizVatJob|Bookkeep\w*|Wehago\w*)\.js$/;

// job 서버에 진짜 코드로 남는 기장 파일 함수 — 일반 서비스(사업 세액계산 넥스 도구·사건 「계산」 탭 저장, 세무사님 12-08 세 가름 ①)와
//  job 쪽에서 자주 부르는 가벼운 것(사건 기한 날짜 옮기기·이음챗 방 꼬리표). 이 함수들이 쓰는 기장 함수 가운데 시트·드라이브를 안 건드리는 것은 같이 남고,
//  건드리는 것(진행판 저장 bkvat_save_ 등)은 대리 함수로 기장 서버에 넘긴다.
const KEEP_JOB = ['bkcal_roll_', 'bke_roomLabel_', 'bkinc_nexCalc_', 'bkcorp_nexCalc_', 'bkwht_nexCalc_', 'bkins_nexCalc_', 'bkadj_nexCalc_', 'bkjong_nexCalc_',
  'bkye_nexCalc_', 'bkvat_nexCalc_', 'bkjong_caseSave_', 'bkbiz_caseSave_', 'bkbiz_periodLabel_'];
// 기장 서버가 job 서버에 되묻는 것 — job 장부·고객·이음챗·텔레그램·답하실 것·금융 서버 표(job 로그인 표)·바깥 조회 열쇠
const TO_JOB = ['work_updateCase', 'caseProcLog_', 'client_addConsultLog', 'client_getConsultLogs', 'awNoticeAdd_', 'eumRoomMemo_', 'eumAdmOpen_', 'eumAdmSendFile_',
  'eumAdmReply_', 'eumRows_', 'tg_send_', 'tg_ready_', 'finProxyCall_', 'envWatchLast_', 'akReadCase_', 'toolLookupBusinessStatus'];
// 기장 서버에 닿지 못해도 job 쪽 일(이음챗 받기·방 목록·브리핑·넥스 화면 기다림·밤 감시)이 막히지 않게 null로 넘기는 것 · 숫자 = job 서버에 기억해 둘 초
const SOFT = { bke_roomLabels_: 300, bkwt_pendingForScreen_: 8, bkcal_brief_: 0, bkwt_brief_: 0, envWatchWehago_: 0, bkcal_eumTarget_: 0, bke_eumTarget_: 0,
  bkcal_eumMark_: 0, bke_fileIn_: 0, bk_regQueue_: 0, bkcert_guess_: 0 };
// job 서버 → 기장 서버 대리 함수 가운데 기다림이 긴 것(바깥 호출 60초 한도) — 기장 서버가 { __bkwait: id } 를 주면 이어 기다린다
const RESUME = { bkwt_nex_: 'bkwt_nexResume_' };
// 시트·드라이브·기억·잠금·바깥 호출을 쓰는 코드(이것이 든 기장 함수는 job에 사본으로 두지 않고 대리 함수로)
const IMPURE_RE = /\b(SpreadsheetApp|DriveApp|Drive\.|CacheService|PropertiesService|LockService|UrlFetchApp|ScriptApp|MailApp|GmailApp|DocumentApp|withLock_)\b/;

// ---- 맨 위 선언 나누기(tools/build-light.js와 같은 규칙) ----
const DECL_RE = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/;
function splitTopLevel(src, file) {
  const lines = src.split('\n'), chunks = [];
  let cur = null, pend = [];
  lines.forEach(function (line) {
    const m = DECL_RE.exec(line);
    if (m) { if (cur) chunks.push(cur); cur = { name: m[1] || m[2], file: file, lines: pend.concat([line]) }; pend = []; }
    else if (/^(\/\/|\/\*| \*)/.test(line) || /^\s*$/.test(line)) {
      if (cur && /^\s*$/.test(line) === false && /^(\/\/|\/\*| \*)/.test(line)) { chunks.push(cur); cur = null; }
      if (cur) cur.lines.push(line); else pend.push(line);
    } else if (/^\S/.test(line) && !/^[}\])]/.test(line)) { if (cur) chunks.push(cur); cur = { name: null, file: file, lines: pend.concat([line]) }; pend = []; }
    else { if (cur) cur.lines.push(line); else pend.push(line); }
  });
  if (cur) chunks.push(cur);
  return chunks;
}
function strip(src) { // 주석·문자열 지우기(템플릿 ${} 안은 남김)
  let out = '', i = 0; const n = src.length, tpl = [];
  while (i < n) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; out += ' '; continue; }
    if (ch === '\'' || ch === '"') { i++; while (i < n && src[i] !== ch && src[i] !== '\n') { if (src[i] === '\\') i++; i++; } i++; out += '""'; continue; }
    if (ch === '`' || (ch === '}' && tpl.length && tpl[tpl.length - 1] === 0)) {
      if (ch === '}') tpl.pop(); i++;
      while (i < n && src[i] !== '`') { if (src[i] === '\\') { i += 2; continue; } if (src[i] === '$' && src[i + 1] === '{') { i += 2; tpl.push(0); break; } i++; }
      if (src[i] === '`') i++; out += ' '; continue;
    }
    if (tpl.length) { if (ch === '{') tpl[tpl.length - 1]++; else if (ch === '}') tpl[tpl.length - 1]--; }
    out += ch; i++;
  }
  return out;
}
function idsIn(text) {
  const s = new Set(), code = strip(text), re = /[A-Za-z_$][\w$]*/g; let m;
  while ((m = re.exec(code))) { if (m.index > 0 && code[m.index - 1] === '.') continue; s.add(m[0]); }
  return s;
}

const files = fs.readdirSync(GS).filter((f) => /\.js$/.test(f)).sort();
const bkFiles = files.filter((f) => BK_FILE.test(f)), jobFiles = files.filter((f) => !BK_FILE.test(f));
let chunks = [];
files.forEach((f) => { chunks = chunks.concat(splitTopLevel(read(path.join(GS, f)), f)); });
const by = Object.create(null);
chunks.forEach((c) => { if (!c.name) return; if (by[c.name]) throw new Error('같은 이름이 두 번 선언됨: ' + c.name + ' — ' + by[c.name].file + ', ' + c.file); by[c.name] = c; });
const isBk = (n) => !!by[n] && BK_FILE.test(by[n].file);
const src = (n) => by[n].lines.join('\n').replace(/\s+$/, '');
const isFn = (n) => /^(?:async\s+)?function\s/.test(by[n].lines.find((l) => DECL_RE.test(l)) || '');
const JUDGE = new Set(Object.keys(by).filter((n) => by[n].file === 'JudgeMore.js'));
TO_JOB.forEach((n) => { if (!by[n]) throw new Error('TO_JOB 이름이 없음: ' + n); if (isBk(n)) throw new Error('TO_JOB에 기장 이름: ' + n); });

// ---- A. job 서버에 남는 기장 함수 사본(KEEP_JOB + 그것이 쓰는 기장 함수 중 순수한 것) ----
const impureMemo = Object.create(null);
function impure(n, seen) { // 기장 함수가 (그 안에서 부르는 기장 함수까지) 시트·드라이브 등을 쓰는가
  if (n in impureMemo) return impureMemo[n];
  seen = seen || new Set(); if (seen.has(n)) return false; seen.add(n);
  const s = src(n); if (IMPURE_RE.test(strip(s))) return (impureMemo[n] = true);
  let r = false; idsIn(s).forEach((id) => { if (!r && id !== n && isBk(id) && impure(id, seen)) r = true; });
  return (impureMemo[n] = r);
}
const keepJob = new Set(); const kq = KEEP_JOB.slice();
while (kq.length) {
  const n = kq.shift(); if (keepJob.has(n)) continue; if (!isBk(n)) throw new Error('KEEP_JOB 이름이 기장 파일에 없음: ' + n); keepJob.add(n);
  idsIn(src(n)).forEach((id) => { if (id !== n && isBk(id) && !keepJob.has(id) && (!isFn(id) || !impure(id))) kq.push(id); });
}

// ---- B. job 서버 → 기장 서버 대리 함수: job 파일(이음매 점검 목록 commSeamList_ 빼고)이 쓰는 기장 이름 + 남는 사본이 쓰는 기장 이름 ----
const proxyNeed = new Set();
chunks.forEach((c) => {
  if (!c.name || BK_FILE.test(c.file)) return;
  if (c.name === 'commSeamList_') return; // 이음매 줄은 아래 D에서 가름
  idsIn(c.lines.join('\n')).forEach((id) => { if (isBk(id) && !keepJob.has(id)) proxyNeed.add(id); });
});
keepJob.forEach((n) => idsIn(src(n)).forEach((id) => { if (isBk(id) && !keepJob.has(id)) proxyNeed.add(id); }));
Object.keys(RESUME).forEach((n) => { if (proxyNeed.has(n) && !by[RESUME[n]]) throw new Error('이어 기다리는 함수가 없음: ' + RESUME[n]); });
const badProxy = [...proxyNeed].filter((n) => !isFn(n));
if (badProxy.length) throw new Error('job 서버가 기장 상수를 씀(대리 함수로 넘길 수 없음): ' + badProxy.join(', '));

// ---- C. 기장 서버 사본: 기장 파일이 쓰는 job 이름 닫힘(TO_JOB·판정은 대리 함수) ----
const bkNeed = new Set(), bq = [];
bkFiles.forEach((f) => idsIn(read(path.join(GS, f))).forEach((id) => { if (by[id] && !isBk(id)) bq.push(id); }));
const jobRemoteNeed = new Set(), judgeNeed = new Set();
while (bq.length) {
  const n = bq.shift(); if (bkNeed.has(n) || jobRemoteNeed.has(n) || judgeNeed.has(n)) continue;
  if (TO_JOB.indexOf(n) !== -1) { jobRemoteNeed.add(n); continue; }
  if (JUDGE.has(n)) { judgeNeed.add(n); continue; }
  bkNeed.add(n);
  idsIn(src(n)).forEach((id) => { if (by[id] && !isBk(id) && id !== n) bq.push(id); });
}
[...judgeNeed].forEach((n) => { if (!isFn(n)) throw new Error('판정 상수를 기장이 씀: ' + n); });

// ---- D. 이음매 점검 줄 가르기 ----
const fed = read(path.join(GS, 'CommSeams.js')); // [2026-12-17] 이음매 점검표는 CommSeams.js로 옮김
const fa = fed.indexOf('function commSeamList_()'), fb0 = fed.indexOf('\nfunction ', fa + 10), fb = fb0 < 0 ? fed.length : fb0; // 점검표가 파일 끝에 있으면 끝까지
const listSrc = fed.slice(fa, fb);
const locals = (listSrc.match(/^  var ([A-Za-z_$][\w$]*) =/mg) || []).map((s) => s.replace(/^  var | =$/g, ''));
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub), apply: () => stub });
const fctx = vm.createContext({ __P: new Proxy({}, { has: (t, k) => typeof k === 'string' && k !== 'commSeamList_' && k !== '__R' && k !== 'jmSeamFilter_' && k !== 'bkSeamFilter_' && !(k in globalThis), get: (t, k) => (k === Symbol.unscopables ? undefined : stub) }) });
vm.runInContext('with (__P) { ' + listSrc + '\n; __R = commSeamList_(); }', fctx);
const seamList = fctx.__R;
const bkHas = (id) => isBk(id) || bkNeed.has(id) || jobRemoteNeed.has(id) || judgeNeed.has(id);
const remoteSeams = [], mixedSeams = [];
seamList.forEach((s) => {
  const fsrc = String(s.fn), ids = idsIn(fsrc), own = new Set((strip(fsrc).match(/\bvar\s+[A-Za-z_$][\w$]*/g) || []).map((x) => x.replace(/^var\s+/, ''))); let usesBk = false, mainOnly = [];
  ids.forEach((id) => {
    if (own.has(id)) return; // 그 줄 안에서 선언한 이름
    if (isBk(id) && !keepJob.has(id)) usesBk = true;
    if (locals.indexOf(id) !== -1) mainOnly.push(id);
    else if (by[id] && !bkHas(id)) mainOnly.push(id);
  });
  if (!usesBk) return;
  if (mainOnly.length) mixedSeams.push({ 길: s.길, why: mainOnly, src: fsrc });
  else remoteSeams.push({ 길: s.길, src: fsrc });
});
// job 서버에 남는 섞인 줄: 기장 함수는 대리 함수로 돈다(대리 목록에 더함). 기장 상수·함수 몸 글자(String(기장함수))는 대리로 못 보므로 손으로 나눌 것
const badMixed = [];
mixedSeams.forEach((m) => {
  idsIn(m.src).forEach((id) => { if (!isBk(id) || keepJob.has(id)) return; if (isFn(id)) proxyNeed.add(id); else badMixed.push(m.길.slice(0, 40) + ' ← 상수 ' + id); });
  const ss = strip(m.src).replace(/\s+/g, ''); (ss.match(/String\((bk[\w$]*|wkb[\w$]*)\)/g) || []).forEach((x) => { const n = x.slice(7, -1); if (isBk(n) && !keepJob.has(n)) badMixed.push(m.길.slice(0, 40) + ' ← ' + x); });
});
if (badMixed.length && process.argv.indexOf('--mixed') === -1) throw new Error('job 서버에 남는 이음매 줄이 기장 상수·함수 몸을 봄(손으로 나눌 것): ' + badMixed.join(' / '));

// ---- 판정 서버 대리(job 서버 JudgeRemote.js와 같은 길) ----
const jr = read(path.join(GS, 'judge-remote', 'JudgeRemote.js'));
const jrUrl = (/var JUDGE_SERVER_URL_ = ("[^"]*");/.exec(jr) || [])[1];
if (!jrUrl) throw new Error('JudgeRemote.js에서 판정 서버 주소를 못 찾음');
const jrRemote = (/function jmRemote_\(body\) \{[\s\S]*?\n\}\n/.exec(jr) || [])[0];

// ---- 주소 ----
const bkUrlFile = path.join(GB, 'server-url.txt');
const BK_URL = fs.existsSync(bkUrlFile) ? read(bkUrlFile).trim() : '';
const claspJob = JSON.parse(read(path.join(GS, '.clasp.json')));
const JOB_DEPLOY_ID = 'AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s';
const JOB_URL = 'https://script.google.com/macros/s/' + JOB_DEPLOY_ID + '/exec';
void claspJob;

// ---- 1) gs-bk/src ----
fs.mkdirSync(path.join(GB, 'src'), { recursive: true });
fs.readdirSync(path.join(GB, 'src')).forEach((f) => { if (/\.js$/.test(f) && bkFiles.indexOf(f) === -1) fs.unlinkSync(path.join(GB, 'src', f)); });
bkFiles.forEach((f) => fs.writeFileSync(path.join(GB, 'src', f), read(path.join(GS, f))));

// ---- 2) gs-bk/Generated.js ----
const pickedBk = chunks.filter((c) => c.name && bkNeed.has(c.name));
pickedBk.forEach((c) => { try { new vm.Script(c.lines.join('\n')); } catch (e) { throw new Error('덩어리 경계 오류 — ' + c.file + ' ' + c.name + ': ' + e.message); } });
let gen = '// 자동 생성 — 직접 고치지 말 것. 원본: gs-backend/*.js, 생성: tools/build-bk.js\n' +
  '// 기장 파일(src/)이 쓰는 job 서버 함수 사본 ' + pickedBk.length + '개 + job 서버로 되묻는 대리 함수 ' + jobRemoteNeed.size + '개 + 판정 서버 대리 함수 ' + judgeNeed.size + '개\n\n';
gen += pickedBk.map((c) => c.lines.join('\n').replace(/\s+$/, '')).join('\n\n') + '\n\n';
gen += '// ---- job 서버로 되묻는 대리 함수(Bk.js bkJob_ — 연결 열쇠로) ----\n';
[...jobRemoteNeed].sort().forEach((n) => { gen += 'function ' + n + '() { return bkJob_(' + JSON.stringify(n) + ', Array.prototype.slice.call(arguments)); }\n'; });
gen += '\n// ---- 판정 서버 대리 함수(job 서버 judge-remote/JudgeRemote.js와 같은 길) ----\nvar JUDGE_SERVER_URL_ = ' + jrUrl + ';\n' + jrRemote;
[...judgeNeed].sort().forEach((n) => { gen += 'function ' + n + '(p) { return jmRemote_({ fn: ' + JSON.stringify(n) + ', p: p }); }\n'; });
gen += '\nvar BK_JOB_URL_ = ' + JSON.stringify(JOB_URL) + ';\n';
// 속성 옮기기: 기장 파일·사본이 읽는 스크립트 속성 이름(글자로 적힌 것) — 처음 연결 때 job 서버에서 한 번 받아 온다(Bk.js bkMigrate_)
const propNames = new Set();
const propScan = bkFiles.map((f) => read(path.join(GS, f))).join('\n') + '\n' + pickedBk.map((c) => c.lines.join('\n')).join('\n');
(propScan.match(/getProperty\(\s*'([A-Za-z0-9_]+)'/g) || []).forEach((m) => propNames.add(/'([A-Za-z0-9_]+)'/.exec(m)[1]));
chunks.filter((c) => c.name && (isBk(c.name) || bkNeed.has(c.name)) && /_PROP(ERTY)?_?$/.test(c.name)).forEach((c) => { const m = /=\s*['"]([A-Za-z0-9_]+)['"]/.exec(c.lines.join('\n')); if (m) propNames.add(m[1]); });
gen += 'var BK_PROP_NAMES_ = ' + JSON.stringify([...propNames].sort()) + '; // 이 이름들과 BK·bk로 시작하는 속성을 처음 한 번 job 서버에서 옮김\n';
gen += 'var BK_FNS_ = ' + JSON.stringify(Object.keys(by).filter((n) => isBk(n) && isFn(n)).sort()) + '; // job 서버가 연결 열쇠로 부를 수 있는 기장 함수(이것 말고는 거절)\n';
fs.writeFileSync(path.join(GB, 'Generated.js'), gen);

// ---- 3) gs-bk/Seams.js ----
let seams = '// 자동 생성 — 직접 고치지 말 것. 원본: gs-backend/Federation.js commSeamList_, 생성: tools/build-bk.js\n' +
  '// 기장 서버에서 도는 이음매 점검 줄 ' + remoteSeams.length + '개 — job 서버가 배포 직후 점검 때 한 번에 불러 줄마다 나눠 적는다\n' +
  'var BK_SEAMS_ = [\n' + remoteSeams.map((s) => '  { 길: ' + JSON.stringify(s.길) + ', fn: ' + s.src + ' }').join(',\n') + '\n];\n';
fs.writeFileSync(path.join(GB, 'Seams.js'), seams);
const bkHand = ['Bk.js'].map((f) => fs.existsSync(path.join(GB, f)) ? read(path.join(GB, f)) : '').join('\n');
const BUILD = crypto.createHash('sha256').update(bkFiles.map((f) => read(path.join(GS, f))).join('\n') + gen + seams + bkHand).digest('hex').slice(0, 12);
fs.appendFileSync(path.join(GB, 'Seams.js'), 'var BK_BUILD_ = ' + JSON.stringify(BUILD) + ';\n');

// ---- 4) job 서버 쪽 대리 파일 ----
let out = '// 자동 생성 — 직접 고치지 말 것. 원본: gs-backend/Bookkeep*.js·Wehago*.js·BizVatJob.js·Federation.js, 생성: tools/build-bk.js\n' +
  '// [2026-12-10 기장 서버 나누기] 세무사님 「분리하라」 — 기장대행·위하고는 기장 서버(gs-bk)에서 돈다. job 서버엔 이 파일만 올라가고 기장 원본은 .claspignore로 빠진다.\n' +
  '// 이름·돌려주는 모양은 원본과 같다. 기장 서버에 닿지 못하면 오류로 드러낸다(빈 결과로 삼키지 않음) — 단 이음챗 받기·방 목록·브리핑·넥스 화면 기다림·밤 감시처럼\n' +
  '// job 쪽 일이 막히면 안 되는 몇 개(BK_SOFT_)는 null로 넘긴다.\n' +
  'var BK_SERVER_URL_ = ' + JSON.stringify(BK_URL) + ';\n' +
  'var BK_SOFT_ = ' + JSON.stringify(SOFT) + ';\n' +
  'var BK_LINK_FNS_ = ' + JSON.stringify([...jobRemoteNeed].sort()) + '; // 기장 서버가 되물을 수 있는 job 함수(이것 말고는 거절)\n' +
  // 연결 열쇠: job 스크립트 속성 BK_LINK_KEY(처음 쓸 때 만듦). 기장 서버는 처음 받을 때 job 서버에 맞는지 한 번 물어 기억한다.
  'function bkLinkKey_() {\n' +
  '  var P = PropertiesService.getScriptProperties(), k = P.getProperty(\'BK_LINK_KEY\');\n' +
  '  if (!k) { k = Utilities.getUuid().replace(/-/g, \'\') + Utilities.getUuid().replace(/-/g, \'\'); P.setProperty(\'BK_LINK_KEY\', k); }\n' +
  '  return k;\n' +
  '}\n' +
  'function bkRemote_(fn, args, opt) {\n' +
  '  opt = opt || {};\n' +
  '  if (!BK_SERVER_URL_) throw new Error(\'기장 서버 주소가 없음(gs-bk/server-url.txt 뒤 node tools/build-bk.js)\');\n' +
  '  var cache = null, ck = \'\';\n' +
  '  if (opt.cacheSec) { try { cache = CacheService.getScriptCache(); ck = \'bkr_\' + fn + \'_\' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(args || []))).slice(0, 16); var hit = cache.get(ck); if (hit) return JSON.parse(hit).r; } catch (e) {} }\n' +
  '  var res, d;\n' +
  '  try { res = UrlFetchApp.fetch(BK_SERVER_URL_, { method: \'post\', contentType: \'text/plain;charset=utf-8\', payload: JSON.stringify({ __bklink: { lk: bkLinkKey_(), fn: fn, a: args || [] } }), muteHttpExceptions: true }); }\n' +
  '  catch (e) { throw new Error(\'기장 서버에 닿지 못함: \' + String(e && e.message || e).slice(0, 120)); }\n' +
  '  try { d = JSON.parse(res.getContentText()); } catch (e) { throw new Error(\'기장 서버에 닿지 못함: 답 모양이 틀림(\' + res.getResponseCode() + \')\'); }\n' +
  '  if (d && d.error) throw new Error(\'기장 서버: \' + d.error);\n' +
  '  var r = d ? d.r : null;\n' +
  '  if (cache && ck) { try { cache.put(ck, JSON.stringify({ r: r }), opt.cacheSec); } catch (e) {} }\n' +
  '  return r;\n' +
  '}\n' +
  'function bkCall_(fn, args) {\n' +
  '  if (fn in BK_SOFT_) { try { return bkRemote_(fn, args, { cacheSec: BK_SOFT_[fn] }); } catch (e) { try { console.warn(\'[기장 서버] \' + fn + \' — \' + e.message); } catch (x) {} return null; } }\n' +
  '  var r = bkRemote_(fn, args), resume = ' + JSON.stringify(RESUME) + '[fn], n = 0;\n' +
  '  while (resume && r && r.__bkwait && n++ < 4) r = bkRemote_(resume, [r.__bkwait]);\n' +
  '  if (r && r.__bkwait) return { ok: false, error: \'위하고 일감이 너무 오래 걸립니다 — 잠시 뒤 다시\' };\n' +
  '  return r;\n' +
  '}\n' +
  // 기장 서버 → job 서버(doPost의 { action: \'__bklink\' }): verify(열쇠가 맞는지) · props(처음 한 번 속성 옮기기) · call(BK_LINK_FNS_만)
  'function bkLinkEntry_(body) {\n' +
  '  var P = PropertiesService.getScriptProperties(), k = P.getProperty(\'BK_LINK_KEY\');\n' +
  '  if (!k || typeof body.lk !== \'string\' || body.lk !== k) return { error: \'인증 실패\' };\n' +
  '  if (body.op === \'verify\') return { ok: true };\n' +
  '  if (body.op === \'props\') {\n' +
  '    var names = Array.isArray(body.names) ? body.names : [], all = P.getProperties(), out = {};\n' +
  '    Object.keys(all).forEach(function (n) { if (/^(BK|bk)/.test(n) && n !== \'BK_LINK_KEY\' || names.indexOf(n) !== -1) out[n] = all[n]; });\n' +
  '    return { ok: true, props: out };\n' +
  '  }\n' +
  '  if (body.op === \'call\') {\n' +
  '    if (BK_LINK_FNS_.indexOf(body.fn) === -1) return { error: \'job 서버가 기장 서버에 열지 않은 함수: \' + body.fn };\n' +
  '    try { return { r: JSON.parse(JSON.stringify(globalThis[body.fn].apply(null, Array.isArray(body.a) ? body.a : [])) || null) }; }\n' +
  '    catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }\n' +
  '  }\n' +
  '  return { error: \'모르는 요청\' };\n' +
  '}\n';
const proxyList = [...proxyNeed].sort();
proxyList.forEach((n) => { out += 'function ' + n + '() { return bkCall_(' + JSON.stringify(n) + ', Array.prototype.slice.call(arguments)); }\n'; });
out += '\n// ---- job 서버에 남는 일반 서비스 함수(기장 파일 원본 그대로 사본) ----\n';
chunks.filter((c) => c.name && keepJob.has(c.name)).forEach((c) => { out += c.lines.join('\n').replace(/\s+$/, '') + '\n'; });
out += '\nvar BK_SEAM_NAMES_ = ' + JSON.stringify(remoteSeams.map((s) => s.길)) + ';\n' +
  '// 이음매 점검: 기장 서버에서 도는 줄은 한 번 물어 줄마다 그 답을 돌려준다\n' +
  'function bkSeamFilter_(list) {\n' +
  '  var memo = null;\n' +
  '  var get = function () { if (!memo) { try { memo = { r: bkRemote_(\'__seams\', []) || [] }; } catch (e) { memo = { err: e.message }; } } return memo; };\n' +
  '  var ver = { 길: \'job 서버 → 기장 서버(닿는지·같은 판인지·연결 열쇠)\', fn: function () { var v; try { v = bkRemote_(\'__ver\', []); } catch (e) { return e.message; } return v === ' + JSON.stringify(BUILD) + ' ? \'\' : \'기장 서버 판이 다름(\' + v + \' ≠ ' + BUILD + ') — node tools/build-bk.js 뒤 gs-bk 를 clasp push·deploy -i 로 다시 올릴 것\'; } };\n' +
  '  var tick = { 길: \'기장 서버 5분 예약(서류 읽기·기장 이음챗·대장 서류)\', fn: function () { var m = get(); if (m.err) return m.err; var x = m.r.filter(function (y) { return y.길 === tick.길; })[0]; return x ? x.msg : \'기장 서버에 이 줄이 없음(기장 서버를 다시 올릴 것)\'; } };\n' +
  '  return [ver, tick].concat(list.map(function (s) {\n' +
  '    if (BK_SEAM_NAMES_.indexOf(s.길) === -1) return s;\n' +
  '    return { 길: s.길 + \' (기장 서버)\', fn: function () { var m = get(); if (m.err) return m.err; var x = m.r.filter(function (y) { return y.길 === s.길; })[0]; return x ? x.msg : \'기장 서버에 이 줄이 없음(기장 서버를 다시 올릴 것)\'; } };\n' +
  '  }));\n' +
  '}\n';
// job 서버가 쓰는 기장 이름이 모두 대리·사본에 있는지
const outDecls = new Set(out.split('\n').map((l) => DECL_RE.exec(l)).filter(Boolean).map((m) => m[1] || m[2]));
const missing = [];
chunks.forEach((c) => {
  if (!c.name || BK_FILE.test(c.file) || c.name === 'commSeamList_') return;
  idsIn(c.lines.join('\n')).forEach((id) => { if (isBk(id) && !outDecls.has(id) && missing.indexOf(id) === -1) missing.push(id + '(' + c.file + ':' + c.name + ')'); });
});
if (missing.length) throw new Error('job 서버가 쓰는데 대리 파일에 없는 기장 이름: ' + missing.join(', '));
fs.mkdirSync(path.join(GS, 'bk-remote'), { recursive: true });
fs.writeFileSync(path.join(GS, 'bk-remote', 'BkRemote.js'), out);
new vm.Script(out); new vm.Script(read(path.join(GB, 'Seams.js'))); new vm.Script(gen);

const kb = (s) => Math.round(Buffer.byteLength(s) / 1024) + 'KB';
console.log('기장 파일 ' + bkFiles.length + '개(' + kb(bkFiles.map((f) => read(path.join(GS, f))).join('')) + ') → gs-bk/src');
console.log('기장 서버 사본 ' + pickedBk.length + '개(' + kb(gen) + ') · job으로 되묻기 ' + jobRemoteNeed.size + ' · 판정 ' + judgeNeed.size + ' · 옮길 속성 이름 ' + propNames.size);
console.log('job 서버 대리 파일 ' + kb(out) + ' — 대리 ' + proxyList.length + ' · 남는 사본 ' + keepJob.size + '(' + [...keepJob].join(',') + ')');
console.log('이음매 줄: 기장 서버로 ' + remoteSeams.length + ' · job 서버에 남는 섞인 줄 ' + mixedSeams.length + (mixedSeams.length ? ' — ' + mixedSeams.map((m) => m.길.slice(0, 30) + '←' + m.why.slice(0, 3).join(',')).join(' / ') : ''));
console.log('판 ' + BUILD + ' · 기장 서버 주소 ' + (BK_URL ? '있음' : '없음 — gs-bk/server-url.txt'));
if (process.argv.indexOf('--list') !== -1) { console.log('사본:', [...bkNeed].join(' ')); console.log('대리:', proxyList.join(' ')); }
if (process.argv.indexOf('--mixed') !== -1) mixedSeams.forEach((m) => { console.log('\n=== ' + m.길 + '\n  job 것: ' + m.why.join(',')); console.log(String(seamList.find((x) => x.길 === m.길).fn).slice(0, 3000)); });
// ---- 화면 길: gasbridge가 기장 요청을 기장 서버로 바로 보낸다(주소만 채움 — 고친 뒤 node tools/build-app.js) ----
{
  const gb = path.join(GS, 'manage', 'gasbridge.html'), src = read(gb);
  const re = /var BK_SERVER_URL = "[^"]*";/;
  if (!re.test(src)) throw new Error('gasbridge.html에 기장 서버 주소 줄(var BK_SERVER_URL = "…";)이 없음');
  const out = src.replace(re, 'var BK_SERVER_URL = ' + JSON.stringify(BK_URL) + ';');
  if (out !== src) { fs.writeFileSync(gb, out); console.log('화면 길 주소 바뀜 — node tools/build-app.js 로 다시 조립할 것'); }
}
