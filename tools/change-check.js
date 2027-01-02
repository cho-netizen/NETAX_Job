#!/usr/bin/env node
// [2026.10.22] 변경 점검표 ② — 올리기 전 검사(PC Claude는 clasp push 전, 밤 작업은 가지에 올리기 전에 돌린다).
//  세무사님 "혹시 시스템변경시 보안점검을 기본적으로 하지 않고 있나? 그리고 보안점검처럼 점검해야 할 항목이 꽤 많을 텐데?" → "1.2.번 만들고 일괄배포하라".
//  ①은 서버가 배포마다 스스로 보는 것(Code.js changeCheckRecord_ — 로그인 없는 입구·바깥 AI·서버 용량, 직전 배포와 비교).
//  이 도구는 깃허브(공개 저장소)에 올라가기 전에만 볼 수 있는 것을 본다 — 기준(origin/main)과 지금 작업 폴더의 차이(새로 더한 줄)만:
//   🚫 막음(12-16 더함: 넥스 길 없는 화면 단추·서식): 비밀번호·열쇠(API 키, 깃허브 토큰, 개인 열쇠, PC 비밀값 파일의 값) / 주민등록번호 / AI 도구 입력 칸 이름이 영문이 아님(서버 코드 전체)
//   ⚠ 알림: 전화번호 / 64자리 열쇠 모양 글자 / 화면이 로그인 확인 없이 타이머·불러오기에서 서버를 부름(10-14 장애)
//          / 로그인 없이 열리는 입구 증가 / 바깥 AI로 보내는 곳 증가 / 서버 용량 10MB 근처
//  돌리기: node tools/change-check.js [--base=origin/main]   — 🚫가 있으면 종료코드 1(올리지 말 것), ⚠만 있으면 0(내용을 보고 판단)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const base = (process.argv.find((a) => a.indexOf('--base=') === 0) || '--base=origin/main').slice(7);

// 새로 더한 줄: 기준 대비 작업 폴더(커밋 + 안 한 수정) + 새 파일
const added = []; // { file, line, text }
const diff = git(['diff', '-U0', '--no-color', base, '--', '.']);
let file = null, ln = 0;
diff.split('\n').forEach((l) => {
  if (l.startsWith('+++ ')) { file = l.slice(4).replace(/^b\//, ''); return; }
  const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
  if (h) { ln = +h[1]; return; }
  if (file && l.startsWith('+')) { added.push({ file, line: ln, text: l.slice(1) }); ln++; }
});
git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean).forEach((f) => {
  let t = ''; try { t = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return; }
  t.split(/\r?\n/).forEach((s, i) => added.push({ file: f, line: i + 1, text: s }));
});
// 자동 생성 묶음(app/index.html)은 원본(manage/*.html)에서 보므로 뺀다
const rows = added.filter((a) => !/^app\/index\.html$/.test(a.file) && !/\.(png|jpe?g|gif|pdf|ico|woff2?)$/i.test(a.file));

const block = [], warn = [];
const at = (a) => a.file + ':' + a.line;
const SAMPLE = /예시|견본|시험|테스트|test|mock|sample|dummy|가짜|######|\*\*\*\*/i;

// 🚫 비밀번호·열쇠
let secretVals = [];
try { const s = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.netax', 'secret.json'), 'utf8')); secretVals = Object.values(s).filter((v) => typeof v === 'string' && v.length >= 12); } catch (e) { }
const SECRET_RE = [
  [/sk-ant-[A-Za-z0-9_-]{20,}/, 'Claude API 키'],
  [/AIza[0-9A-Za-z_-]{35}/, '구글 API 키'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, '깃허브 토큰'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, '개인 열쇠'],
  [/\bsk-[A-Za-z0-9]{32,}/, 'OpenAI 키']
];
rows.forEach((a) => {
  SECRET_RE.forEach(([re, name]) => { if (re.test(a.text)) block.push(name + ' — ' + at(a)); });
  secretVals.forEach((v) => { if (a.text.indexOf(v) !== -1) block.push('PC 비밀값 파일(.netax/secret.json)의 값 — ' + at(a)); });
});
// 🚫 주민등록번호 / ⚠ 전화번호 — 견본·가림 표시가 있는 줄은 제외, 정규식 글자(\d)는 숫자가 아니라 패턴이라 걸리지 않음
rows.forEach((a) => {
  if (SAMPLE.test(a.text)) return;
  if (/(?<!\d)\d{6}\s*-\s*[1-8]\d{6}(?!\d)/.test(a.text)) block.push('주민등록번호 모양 — ' + at(a));
  if (/(?<!\d)01[016789]-?\d{3,4}-?\d{4}(?!\d)/.test(a.text)) warn.push('전화번호 모양 — ' + at(a) + ' (고객 번호면 지울 것)');
  if (/(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i.test(a.text) && !/lazy-stubs\/LazyStubs\.js$/.test(a.file)) warn.push('64자리 열쇠 모양 글자 — ' + at(a) + ' (출입증·비밀값이면 지울 것)');
});
// ⚠ 화면: 로그인 확인 없이 타이머·불러오기·변화 감시에서 서버 호출(L2_screen_ui — 10-14 로그인 창 안 뜬 장애)
const html = rows.filter((a) => /^gs-backend\/manage\/[^/]+\.html$/.test(a.file));
const byFile = {};
html.forEach((a) => { (byFile[a.file] = byFile[a.file] || []).push(a); });
Object.keys(byFile).forEach((f) => {
  let src = []; try { src = fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/); } catch (e) { return; }
  byFile[f].forEach((a) => {
    if (!/callGas\(/.test(a.text)) return;
    const win = src.slice(Math.max(0, a.line - 16), a.line + 2).join('\n');
    if (/setInterval|setTimeout|DOMContentLoaded|addEventListener\(\s*['"](load|visibilitychange|focus)['"]|MutationObserver|onload\s*=/.test(win) && !/nxManageSessionToken|SessionToken|nxHasSession|isLoggedIn|loggedIn/.test(win)) {
      warn.push('로그인 확인 없이 자동으로 서버를 부르는 듯 — ' + at(a) + ' (세션 토큰 확인 뒤에만 부를 것)');
    }
  });
});
// ⚠ 로그인 없이 열리는 입구(PUBLIC_ACTIONS_) 증가
// 로그인 없이 부를 수 있는 것 = PUBLIC_ACTIONS_ + 화면 입구 함수 MANAGE_APP_HTTP_FUNCS_의 이름들(2026-10-22 더함 — 지문 로그인 입구가 생겨서)
const pubOf = (src) => {
  const s = String(src || ''), m = s.match(/const PUBLIC_ACTIONS_ = \[([\s\S]*?)\];/);
  const acts = m ? (m[1].match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1)) : [];
  const f = s.match(/const MANAGE_APP_HTTP_FUNCS_ = \{([\s\S]*?)\n\};/);
  const fns = f ? (f[1].match(/^\s{2}([A-Za-z_][A-Za-z0-9_]*)\s*:/gm) || []).map((x) => '입구:' + x.trim().replace(/\s*:$/, '')) : [];
  return acts.concat(fns);
};
let baseCode = ''; try { baseCode = git(['show', base + ':gs-backend/Code.js']); } catch (e) { }
const curCode = fs.readFileSync(path.join(ROOT, 'gs-backend', 'Code.js'), 'utf8');
const pubAdded = pubOf(curCode).filter((x) => pubOf(baseCode).indexOf(x) === -1);
if (pubAdded.length) warn.push('로그인 없이 열리는 입구가 늘어남: ' + pubAdded.join(', ') + ' — 고객 비밀번호 등 따로 검사하는지 확인');
// ⚠ 바깥 AI로 보내는 곳 증가 / 서버 용량
const GS = path.join(ROOT, 'gs-backend');
const ignore = fs.readFileSync(path.join(GS, '.claspignore'), 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const serverFiles = fs.readdirSync(GS).filter((f) => /\.(js|json)$/.test(f) && !ignore.includes(f) && f !== '.clasp.json')
  .concat(fs.readdirSync(path.join(GS, 'manage')).filter((f) => /\.html$/.test(f) && !ignore.includes('manage/' + f)).map((f) => 'manage/' + f))
  // [2026.11.10 판정 서버] job 서버에 올라가는 판정 대리 파일(하위 폴더)도 용량에 넣는다
  // [2026-12-10 기장 서버] 기장 대리 파일(bk-remote)도
  .concat(['judge-remote', 'bk-remote', 'lazy-stubs', 'code-core'].reduce((acc, d) => acc.concat(fs.existsSync(path.join(GS, d)) ? fs.readdirSync(path.join(GS, d)).filter((f) => /\.js$/.test(f)).map((f) => d + '/' + f) : []), []));
const HOSTS = { 'api.anthropic.com': 'Claude(유료)', 'generativelanguage.googleapis.com': 'Gemini', 'api.openai.com': 'OpenAI(유료)', 'api.cloudflare.com': 'Cloudflare(예비 AI)' };
let bytes = 0;
// [2026.10.22] 바뀐 파일만 기준판을 꺼내 비교 — 파일마다 git show를 하면 20초가 넘어 올리기 전 훅(12초)에서 시간 초과로 검사가 빠졌다
const changedGs = new Set(git(['diff', '--name-only', base, '--', 'gs-backend']).split('\n').map((s) => s.trim()).filter(Boolean));
serverFiles.forEach((f) => {
  const cur = fs.readFileSync(path.join(GS, f), 'utf8');
  bytes += Buffer.byteLength(cur.replace(/\r\n/g, '\n'), 'utf8');
  if (!changedGs.has('gs-backend/' + f)) return; // 기준판과 같으면 늘었을 리 없음
  let old = ''; try { old = git(['show', base + ':gs-backend/' + f]); } catch (e) { }
  Object.keys(HOSTS).forEach((h) => {
    const n = cur.split('https://' + h).length - 1, o = old.split('https://' + h).length - 1;
    if (n > o) warn.push('바깥 AI로 보내는 곳이 늘어남: ' + f + ' · ' + HOSTS[h] + ' ' + o + '→' + n + ' — 고객 정보 가림·비용(토큰 0 원칙) 확인');
  });
});
// 🚫 AI 도구 입력 칸 이름(input_schema.properties의 키)이 영문·숫자·_.- 가 아님 — 2026-10-22 사건:
//  절세 아이템 도구의 '세목'·'제목' 칸 하나 때문에 Claude가 도구 목록 전체를 거부해("Property keys should match pattern '^[a-zA-Z0-9_.-]{1,64}$'")
//  사건 지휘(AI 지휘)와 사이드바 넥스가 매번 실패하고 GAS 순서로만 돌았다. 새로 더한 줄만이 아니라 서버 코드 전체를 본다(한 칸이면 전부 죽으므로).
const KEY_OK = /^[a-zA-Z0-9_.-]{1,64}$/;
const schemaKeysBad = (src) => { // properties: { 키: … } 의 맨 바깥 키들 — 글자열·주석은 건너뛴다
  const bad = []; const re = /\bproperties\s*:\s*\{/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 1, expectKey = true;
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; if (i < 2) break; continue; }
      if (c === '"' || c === "'" || c === '`') {
        let j = i + 1; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
        const s = src.slice(i + 1, j); i = j + 1;
        if (depth === 1 && expectKey && /^\s*:/.test(src.slice(i, i + 20))) { if (!KEY_OK.test(s)) bad.push({ key: s, at: m.index }); expectKey = false; }
        continue;
      }
      if (c === '{' || c === '[' || c === '(') { depth++; i++; continue; }
      if (c === '}' || c === ']' || c === ')') { depth--; i++; continue; }
      if (c === ',' && depth === 1) { expectKey = true; i++; continue; }
      if (depth === 1 && expectKey && !/\s/.test(c)) {
        const k = src.slice(i).match(/^([^\s:,{}()[\]'"`]+)\s*:/);
        if (k) { if (!KEY_OK.test(k[1])) bad.push({ key: k[1], at: m.index }); i += k[0].length; expectKey = false; continue; }
        expectKey = false;
      }
      i++;
    }
  }
  // 나중에 붙이는 칸: x.properties.키 = … / x.properties['키'] = …
  const re2 = /\.properties(?:\.([^\s=.;()[\]]+)|\[\s*['"]([^'"]+)['"]\s*\])\s*=[^=]/g;
  while ((m = re2.exec(src))) { const k = m[1] || m[2]; if (!KEY_OK.test(k)) bad.push({ key: k, at: m.index }); }
  return bad;
};
['gs-backend', 'gs-light', 'gs-extra', 'gs-judge'].forEach((dir) => {
  const D = path.join(ROOT, dir); if (!fs.existsSync(D)) return;
  fs.readdirSync(D).filter((f) => /\.js$/.test(f)).forEach((f) => {
    const src = fs.readFileSync(path.join(D, f), 'utf8');
    schemaKeysBad(src).forEach((b) => block.push('AI 도구 입력 칸 이름 「' + b.key + '」이 영문·숫자·_.- 가 아님(Claude가 도구 목록 전체를 거부함) — ' + dir + '/' + f + ':' + src.slice(0, b.at).split('\n').length));
  });
});
// 🚫 [2026.11.13 5차 재점검 H] 관리 서버(장부 보기·오늘 할 일을 대신 답함)·판정 서버는 job 서버 원본을 빌드 도구로 옮겨 만든다 — 원본을 고치고 다시 만들지 않으면
//  그 서버가 옛 코드로 답한다(판정 서버는 배포 뒤 판 대조가 있지만 관리 서버는 없었음). 지금 원본으로 다시 만들어 보고 달라지면 막는다(다시 만든 파일은 남겨 둠 — 함께 올리면 통과)
try {
  const cp = require('child_process');
  [['gs-light/Generated.js', 'tools/build-light.js', '관리 서버'], ['gs-judge/Generated.js', 'tools/build-judge.js', '판정 서버']].forEach(([f, b, nm]) => {
    const p = path.join(ROOT, f); if (!fs.existsSync(p) || !fs.existsSync(path.join(ROOT, b))) return;
    const before = fs.readFileSync(p, 'utf8');
    cp.execFileSync(process.execPath, [path.join(ROOT, b)], { cwd: ROOT, stdio: 'ignore', timeout: 120000 });
    const noCr = (s) => s.replace(/\r/g, ''); // [2026.11.13] 줄끝(CRLF·LF)만 다른 것은 같은 파일 — 윈도 저장소(줄끝 바꿈)에서 늘 막히던 헛경고
    if (noCr(fs.readFileSync(p, 'utf8')) !== noCr(before)) block.push(nm + ' 생성 파일(' + f + ')이 지금 원본과 다름 — 방금 ' + b + '로 다시 만들어 두었으니 그 파일까지 함께 올리고(clasp push) 다시 검문');
  });
} catch (e) { warn.push('관리·판정 서버 생성 파일 대조를 못 함: ' + String(e && e.message || e).slice(0, 120)); }
// ⚠ [2026.10.27 T6 3단계] Cloud Run 시험 서비스의 문 — 표시 파일 cloudrun/README.md의 "문:" 줄로 판정(gcloud 없이도 되게; 재배포한 사람이 그 줄을 고친다).
//  "인증 없이 받기"면 ⚠(서비스 안 토큰 검증이 있어야 함 — server.js에 verifyIdToken이 없으면 🚫). IAM 문이면 조용히 통과.
try {
  const rd = fs.readFileSync(path.join(ROOT, "cloudrun", "README.md"), "utf8");
  const door = (rd.match(/^문:\s*(.+)$/m) || [])[1] || "";
  const srv = fs.readFileSync(path.join(ROOT, "cloudrun", "server.js"), "utf8");
  if (/인증 없이|allow-unauthenticated/.test(door)) {
    if (!/verifyIdToken/.test(srv) || !/ALLOWED_EMAILS/.test(srv)) block.push("Cloud Run 문이 \"인증 없이 받기\"인데 server.js에 토큰 검증(verifyIdToken·이메일 허용 목록)이 없음 — 문을 닫거나 검증을 넣기 전엔 올리지 말 것");
    else warn.push("Cloud Run 시험 서비스 문이 \"인증 없이 받기\"(화면 직결용) — 서비스 안 ID 토큰 검증(발급자·받는 이·이메일 허용 목록)으로 막음, 서비스 계정 권한은 사건처리 중인 사건 폴더만(처리개요에서 열 때 걸고 완료 때 거둠). 되돌리기: gcloud run services update netax-case-reader --no-allow-unauthenticated");
  }
} catch (e) { }
// [2026.11.04] 넥스 도구 검문(재발 방지) — 도구 수·지시문 길이가 기준을 넘거나, 없앤 도구를 가리키거나, 같은 일에 길이 둘이면 🚫(tools/nex-tool-check.js)
try { const nx = require('./nex-tool-check.js'); nx.block.forEach((b) => block.push('넥스 도구 검문: ' + b)); nx.warn.forEach((w) => warn.push('넥스 도구 검문: ' + w)); } catch (e) { warn.push('넥스 도구 검문을 못 돌림: ' + e.message); }
// [2026-12-16] 넥스 대행 검문(재발 방지) — 화면 단추·서버 입구·서식마다 넥스 길이 있어야 올라간다(세무사님 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다」 — tools/nex-parity-check.js)
try { const np = require('./nex-parity-check.js'); np.block.forEach((b) => block.push('넥스 대행 검문: ' + b)); np.warn.forEach((w) => warn.push('넥스 대행 검문: ' + w)); } catch (e) { block.push('넥스 대행 검문을 못 돌림: ' + e.message); }
// [2026-12-30] 넥스가 한 물음 안에서 앞 단계 결과를 잃지 않는지(재발 방지) — 앞 글이 단계마다 바뀌면 읽은 서류를 잃고 대화를 제값에 다시 올린다(tools/nex-trim-check.js)
try { require("./nex-trim-check.js").bad.forEach((b) => block.push("넥스 앞 단계 지키기: " + b)); } catch (e) { block.push("넥스 앞 단계 지키기 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-30 가-4] 사건 일에 써야 할 도구가 빠지지 않고, 한 일감 안에서 도구 목록이 바뀌지 않는지(tools/nex-tool-load-check.js)
try { require("./nex-tool-load-check.js").bad.forEach((b) => block.push("넥스 도구 꺼내기: " + b)); } catch (e) { block.push("넥스 도구 꺼내기 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-31 위임전결규정] 팀이 정할 수 없는 것은 저장 함수 안에서 막히고, 스스로 정한 것은 「전결」에 남는지(tools/delegate-check.js)
try { require("./delegate-check.js").bad.forEach((b) => block.push("위임전결: " + b)); } catch (e) { block.push("위임전결 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-31 조직 문서 연동] 한 곳을 고치면 나머지가 따라오는지, 화면 이름이 바뀌었으면 옮길 목록에 더한다(tools/org-sync-check.js·org-names.js)
try { require('./seat-name-check.js').run().slice(0, 5).forEach((x) => block.push('프로그램에 자리 이름이 박힘(이름은 업무분장표에만 — og_nm_): ' + x)); } catch (e) { block.push('박힌 자리 이름을 못 봄: ' + String((e && e.message) || e).slice(0, 200)); }
try { require('./org-names.js').main(); require('./org-sync-check.js').bad.forEach((b) => block.push('조직 문서 연동: ' + b)); require('./team-ask-check.js').bad.forEach((b) => block.push('부탁·판단·값 바뀜: ' + b)); } catch (e) { block.push('조직 문서 연동 시험을 못 돌림: ' + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-31 사건 담당자] 담당 정하기·검토서 심사·맡긴 일 돌려받기(tools/nex-seat-check.js)
try { require("child_process").execFileSync(process.execPath, [require("path").join(__dirname, "nex-seat-check.js")], { encoding: "utf8", timeout: 60000 }); } catch (e) { block.push("사건 담당자: " + String((e && e.stdout) || e).slice(0, 300)); }
// [2026-12-30 나-1] 팀 AI 표시 셋과 막는 규칙·팀 도구가 일하는 도중 바뀌지 않는지(tools/nex-team-ai-check.js)
try { require("./nex-team-ai-check.js").bad.forEach((b) => block.push("넥스 팀 AI: " + b)); } catch (e) { block.push("넥스 팀 AI 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-30 나-2] 두 답을 견주는 동안 사건·장부·파일·보내기가 그대로인지, 1만 원에서 멈추는지(tools/nex-compare-check.js)
try { require("./nex-compare-check.js").bad.forEach((b) => block.push("두 답 견주기: " + b)); } catch (e) { block.push("두 답 견주기 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-30 다-1] 상담 녹음 받아쓰기 — 동의 없는 녹음·한 달 상한·틀린 표·이어 하기(재발 방지)
try { require("child_process").execFileSync(process.execPath, [require("path").join(__dirname, "consult-stt-check.js")], { encoding: "utf8", timeout: 120000 }); } catch (e) { block.push("상담 녹음 받아쓰기: " + String((e && e.stdout) || e).slice(0, 300)); }
// [2026-12-30 가-3] 모델 이름 한곳·비용표·5.6에서 앞 대화가 단계마다 그대로인지(tools/nex-model-check.js)
try { require("./nex-model-check.js").bad.forEach((b) => block.push("넥스 모델: " + b)); } catch (e) { block.push("넥스 모델 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-30 다-3] 흐린 스캔 숫자 — 세액에 닿는 것만 여쭙고 나머지는 안 여쭙는지(tools/nex-lowconf-check.js)
try { require("./nex-lowconf-check.js").bad.forEach((b) => block.push("흐린 숫자 여쭙기: " + b)); } catch (e) { block.push("흐린 숫자 여쭙기 시험을 못 돌림: " + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-30 다-2] 지난 상담 찾기 — 번호 가림·지운 사건 빼기·다른 고객 글이 나가는 글에 섞이지 않게 막는 문(tools/recall-check.js)
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'recall-check.js')], { stdio: 'pipe' }); } catch (e) { block.push('지난 상담 찾기 시험: ' + String((e.stdout || '') + (e.stderr || '')).trim().split('\n').slice(0, 3).join(' / ')); }
// [2026-12-24 셀프혁신 S-0085] 화면이 부르는 서버 입구 맞대기 — 배포 직후 점검과 같은 셈을 올리기 전에(끊긴 단추·점검기가 못 세는 입구). 알림만
try { const ss = require('./screen-server-check.js'); ss.check(ss.load()).warn.forEach((w) => warn.push('화면↔서버 입구: ' + w)); } catch (e) { warn.push('화면↔서버 입구 맞대기를 못 돌림: ' + String(e && e.message || e).slice(0, 120)); }
// [2026-12-25] 구조 점검(재발 방지) — 정의 없는 이름·같은 이름 둘·겹친 칸·저장 실패를 버리는 줄·세액 계산 두 벌이면 🚫, 안 불리는 함수는 알림(tools/structure-check.js, 예외는 까닭과 함께 structure-allow.json)
try { const st = require('./structure-check.js').check(require('path').join(__dirname, '..')); st.block.forEach((b) => block.push('구조 점검: ' + b)); st.warn.forEach((w) => warn.push('구조 점검: ' + w)); } catch (e) { block.push('구조 점검을 못 돌림: ' + String((e && e.message) || e).slice(0, 200)); }
// [2027-01-02 성능정비 09] 보안 검문 — 주민번호 잠그기·로그인 잠김·모두 로그아웃·바깥 부품 변조 확인(tools/seal-check.js)
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'seal-check.js')], { stdio: 'pipe' }); } catch (e) { block.push('보안 검문: ' + String((e.stdout || '') + (e.stderr || '')).trim().slice(0, 600)); }
// [2027-01-02 성능정비 09] 받은 파일 검사 — 실행 파일 막기·저장 자리마다 이어짐(tools/file-safe-check.js)
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'file-safe-check.js')], { stdio: 'pipe' }); } catch (e) { block.push('받은 파일 검사: ' + String((e.stdout || '') + (e.stderr || '')).slice(0, 400)); }
// [2027-01-02 성능정비 08] 오래 쓰기 검문(재발 방지) — 긴 글 칸·끝없이 도는 감시 장치·미수 셈·공휴일 표·보관함·시트 사본(tools/longrun-check.js)
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'longrun-check.js')], { stdio: 'pipe' }); } catch (e) { block.push('오래 쓰기 검문: ' + String((e.stdout || '') + (e.stderr || '')).trim().split('\n').slice(0, 6).join(' / ')); }
// [2026-12-30] 설정 화면 점검(재발 방지) — 탭마다 카드 여섯 장까지, 상태 한 줄·찾기 낱말, 같은 이름 단추, 안내 글이 없는 탭·카드를 가리키는지(tools/settings-check.js)
try { require('./settings-check.js').run().bad.forEach((b) => block.push('설정 화면 점검: ' + b)); } catch (e) { block.push('설정 화면 점검을 못 돌림: ' + String((e && e.message) || e).slice(0, 200)); }
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음 — 대리·지문·받아올 파일이 원본과 같아야 올라간다(다르면 job 서버가 받아와도 지문이 안 맞아 못 씀)
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'build-lazy.js'), '--check'], { stdio: 'pipe' }); } catch (e) { block.push('코드 묶음 검문: ' + String((e.stdout || '') + (e.stderr || '')).trim().split('\n').slice(0, 3).join(' / ') + ' — node tools/build-lazy.js'); }
// [2026-12-25] 금융거래 거래장 — 말씀(고침)이 금액에 닿는지. 하나라도 안 닿으면 올리지 못한다
['fin-fix-check.js', 'fin-fix-run-check.js', 'mask-check.js'].forEach((f) => { try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, f)], { stdio: 'pipe' }); } catch (e) { block.push('금융거래 고치기 시험(' + f + '): ' + String((e.stdout || '') + (e.stderr || '')).trim().split('\n').slice(-3).join(' / ').slice(0, 300)); } });
// [2027-01-01 성능정비 01] 올림 사본에서 설명글 말고 코드가 한 글자라도 달라졌으면 올리지 못한다
try { require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'core-notes-check.js')], { stdio: 'pipe' }); } catch (e) { block.push('올림 사본 맞대기: ' + String((e.stdout || '') + (e.stderr || '')).trim().slice(0, 300)); }
if (bytes > 9800000) warn.push('서버 용량 ' + (bytes / 1e6).toFixed(2) + 'MB — 10MB 한도 근처(큰 자료는 화면 쪽으로)');
// [2026-11-13 크기 지킴이] job 서버는 부를 때마다 코드 전체를 싣는다 — 크기가 곧 바닥 시간(11-13 실측: 0.05MB 1.4초 · 1.7MB 2.8초 · 8.8MB 7.5초 넘음,
//  10-17엔 3MB에 3~5초). 지난 속도 검토들이 서버 안 일만 줄이는 사이 코드가 3배로 늘어 바닥이 두 배가 됐다. 기준(tools/server-size-baseline.json)보다
//  0.1MB 넘게 커지면 🚫 — 늘려야 하면 기준 파일에 까닭과 함께 숫자를 올린다(자주 안 쓰는 큰 자료는 화면·관리 서버·필요할 때만 읽는 파일로).
try {
  const sb = JSON.parse(fs.readFileSync(path.join(__dirname, 'server-size-baseline.json'), 'utf8'));
  if (bytes > sb.bytes + 100000) block.push('job 서버 크기 ' + (bytes / 1e6).toFixed(2) + 'MB — 기준 ' + (sb.bytes / 1e6).toFixed(2) + 'MB보다 ' + ((bytes - sb.bytes) / 1e6).toFixed(2) + 'MB 커짐(크면 부를 때마다 느려짐). 줄이거나 tools/server-size-baseline.json에 까닭과 함께 기준을 올릴 것');
} catch (e) { warn.push('서버 크기 기준을 못 읽음: ' + e.message); }

const out = ['변경 점검(올리기 전) — 기준 ' + base + ', 새로 더한 줄 ' + rows.length + '개, 서버 용량 ' + (bytes / 1e6).toFixed(2) + 'MB'];
if (block.length) out.push('🚫 막음 ' + block.length + '건 — 지우기 전엔 올리지 말 것\n- ' + Array.from(new Set(block)).join('\n- '));
if (warn.length) out.push('⚠ 알림 ' + warn.length + '건 — 의도한 것인지 확인\n- ' + Array.from(new Set(warn)).join('\n- '));
if (!block.length && !warn.length) out.push('✓ 비밀번호·고객 정보·로그인 전 서버 호출·입구·바깥 AI·AI 도구 칸 이름·용량 모두 이상 없음');
console.log(out.join('\n'));
process.exit(block.length ? 1 : 0);
