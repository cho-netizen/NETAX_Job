// [2026-12-16] 넥스 대행 검문(재발 방지) — 세무사님 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다고 대체 몇번을 말해야 알아듣냐?」
//   / 「서식을 만들때 내가 장식용으로 만들었겠냐?」 / 「이런 종류의 말도 안되는 문제의 재발방지대책을 강구하라」
//  사연: 12-02 서식 142장을 화면 단추로만 내고 넥스 길을 안 내 2주 동안 넥스가 서식을 못 썼다(12-16 12-16 실사건에서 드러남).
//   화면에 단추를 만들 때 넥스 길을 같이 내는지를 사람 기억에 맡겨 둔 것이 원인 — 그래서 기계가 막는다.
//  보는 것(하나라도 걸리면 🚫 — change-check.js가 올리기(clasp push·git push) 전에 부른다):
//   ① 화면 원본이 부르는 서버 입구(callGas·감싼 함수)가 NexScreenGen.js와 같은가(새 단추 → 생성 파일 다시 만들기)
//   ①-2 [12-23] 서버 입구 이름을 첫 값으로 부르는데 대장에 없는 곳이 없는가(감싼 함수를 새로 만들면 막음)
//   ② [12-16 「권커푸배」] 표에 없는 새 입구도 넥스에게 저절로 열린다(nexScreenSpec_ — 조회 이름이면 바로, 그 밖은 [실행] 카드) — 막지 않고 수만 알림.
//      표에 있는 줄은 모양·까닭만 본다
//      화면 안 일·세무사님만은 까닭이 적혀 있는가(「—」 또는 「(…)」)
//   ③ 서식(REPORT_SFORM_LABELS_)마다 양식 파일이 있고 넥스 서식 도구(office_form)가 그 이름을 찾는가
//   ④ 화면 단추 대장(app/nex-buttons.json — 화면 조립 때 저절로)이 화면 원본과 같은가(조립을 안 하고 올리면 막음), 보고서 탭 단추가 대장에 있는가
//   ⑤ 넥스 대화·사건 도구에 screen_action·office_form이 있고 실행 갈래가 이어져 있는가
//  돌리기: node tools/nex-parity-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), be = path.join(root, 'gs-backend');
const block = [], warn = [];
function load(files) {
  const ctx = { console: { log() {} }, PropertiesService: {}, Utilities: {}, UrlFetchApp: {}, DriveApp: {}, CacheService: {}, HtmlService: {}, ContentService: {}, SpreadsheetApp: {}, LockService: {}, Session: {} };
  vm.createContext(ctx);
  files.forEach((f) => { try { vm.runInContext(fs.readFileSync(path.join(be, f), 'utf8').replace(/^(const|let) /gm, 'var '), ctx, { filename: f }); } catch (e) { block.push(f + '를 읽지 못함: ' + e.message); } });
  return ctx;
}
// ① 생성 파일
try {
  const gen = require('./build-nex-screen.js').scan();
  const cur = fs.readFileSync(path.join(be, 'NexScreenGen.js'), 'utf8');
  const ctx0 = {}; vm.createContext(ctx0); vm.runInContext(cur.replace(/^var /m, 'var '), ctx0);
  const had = ctx0.NEX_SCREEN_GEN_ || {};
  const add = Object.keys(gen).filter((a) => !had[a]), gone = Object.keys(had).filter((a) => !gen[a]);
  if (add.length || gone.length) block.push('화면 입구가 바뀌었는데 NexScreenGen.js를 다시 만들지 않음(node tools/build-nex-screen.js) — 새 입구 ' + add.join(',') + (gone.length ? ' / 없어진 입구 ' + gone.join(',') : ''));
  // ①-2 [2026-12-23] 감싼 호출로 부르는 입구가 대장 밖에 남지 않았나 — 서버 입구 분기에 있는 이름이 화면에서 '(이름'으로 불리는데 대장에 없으면 막음
  //  (12-23 전수조사: callGas만 뽑던 대장이 감싼 함수 호출 60여 개를 놓쳐 이 검문이 헛통과했다)
  try {
    const code = fs.readFileSync(path.join(be, 'Code.js'), 'utf8');
    const i0 = code.indexOf('function dispatchClientAction0_'), i1 = code.indexOf('\nfunction ', i0 + 10);
    const disp = new Set(Array.from(code.slice(i0, i1).matchAll(/action === '([A-Za-z0-9_]+)'/g)).map((m) => m[1]));
    const md = path.join(be, 'manage'), out = new Set();
    fs.readdirSync(md).filter((f) => /\.html$/.test(f)).forEach((f) => {
      const t = fs.readFileSync(path.join(md, f), 'utf8');
      for (const m of t.matchAll(/(\.?)[A-Za-z_$][\w$]*\s*\(\s*'([A-Za-z0-9_]+)'/g)) if (!m[1] && disp.has(m[2]) && !gen[m[2]]) out.add(m[2] + '(' + f + ')');
    });
    if (out.size) block.push('화면이 부르는 서버 입구가 넥스 입구 대장에 안 잡힘(tools/build-nex-screen.js 감싼 함수 목록에 더할 것): ' + Array.from(out).slice(0, 12).join(', '));
    if (Object.keys(gen).length < 290) block.push('넥스 입구 대장이 너무 적음(' + Object.keys(gen).length + '개) — 훑기가 깨졌을 수 있음');
  } catch (e) { block.push('감싼 호출 검문을 못 돌림: ' + e.message); }
  // ② 갈래
  const ns = load(['NexScreen.js']);
  const acts = ns.NEX_SCREEN_ACTS_ || {};
  // 화면 단추 없이 넥스만 쓰는 입구(서버에 함수가 살아 있음) — 화면에서 안 부른다고 지우지 말 것
  const NEX_ONLY = { env_watch_get: 1, env_watch_run: 1, doc_regress_run: 1, booking_link_review: 1, order_add: 1 }; // order_add: 업무지시는 말씀으로만 맡기셔서 화면 단추가 없다(CommSeams.js 배포 직후 점검도 이 입구를 본다)
  const no = Object.keys(gen).filter((a) => !acts[a]);
  if (no.length && false) block.push('넥스 길이 없는 화면 입구 ' + no.length + '개(NexScreen.js NEX_SCREEN_ACTS_에 갈래·하는 일을 적을 것 — 세무사님 「수동으로 하는 일은 모두 넥스가」): ' + no.join(', '));
  Object.keys(acts).forEach((a) => {
    const s = acts[a];
    if (!Array.isArray(s) || !/^[rwcio]$/.test(s[0]) || !String(s[1] || '').trim()) block.push('갈래 표 모양이 틀림: ' + a);
    else if (/^[io]$/.test(s[0]) && !/(—|\()/.test(s[1])) block.push('「화면 안 일·세무사님만」은 까닭을 적어야 함(넥스가 왜 안 하는지): ' + a);
    if (!gen[a] && !NEX_ONLY[a]) warn.push('화면에서 안 부르는 입구가 갈래 표에 남음(지워도 됨): ' + a);
  });
  if (no.length) warn.push('표에 갈래를 안 적은 화면 입구 ' + no.length + '개 — 넥스에게 저절로 열려 있음(조회 이름은 바로, 그 밖은 [실행] 카드). 다듬으려면 NEX_SCREEN_ACTS_에: ' + no.slice(0, 12).join(', '));
  // ④ 화면 단추 대장 — 손으로 적는 표가 아니라 화면 조립(tools/build-app.js)이 저절로 만든다
  const allSrc = fs.readdirSync(be).filter((f) => /\.(js|html)$/.test(f)).map((f) => fs.readFileSync(path.join(be, f), 'utf8')).join('\n');
  try {
    const bn = require('./build-nex-buttons.js');
    const now = bn.scan(), outP = bn.OUT;
    const old = fs.existsSync(outP) ? JSON.parse(fs.readFileSync(outP, 'utf8')) : { b: [] };
    const oldKeys = new Set(old.b.map((x) => x[0])), nowKeys = new Set(now.map((x) => x.k));
    const miss = now.filter((x) => !oldKeys.has(x.k)).map((x) => x.k), gone = old.b.filter((x) => !nowKeys.has(x[0])).map((x) => x[0]);
    if (miss.length || gone.length) block.push('화면 단추가 바뀌었는데 화면 단추 대장을 다시 만들지 않음(node tools/build-app.js) — 새 단추 ' + miss.slice(0, 8).join(', ') + (gone.length ? ' / 없어진 단추 ' + gone.slice(0, 8).join(', ') : ''));
    const rw = fs.readFileSync(path.join(be, 'manage', 'reportwriter.html'), 'utf8');
    const ids = Array.from(new Set((rw.match(/<button\b[^>]*\bid="(?:dl|add)[A-Za-z]*"/g) || []).map((m) => m.match(/id="([^"]+)"/)[1])));
    const noIn = ids.filter((id) => !now.some((x) => x.id === id));
    if (noIn.length) block.push('보고서 탭 단추가 화면 단추 대장에 안 잡힘(build-nex-buttons.js 훑기 고칠 것): ' + noIn.join(', '));
    if (now.length < 800) block.push('화면 단추 대장이 너무 적음(' + now.length + '개) — 훑기가 깨졌을 수 있음');
  } catch (e) { block.push('화면 단추 대장을 못 봄: ' + e.message); }
  if (!/gasAction === 'client:press'/.test(fs.readFileSync(path.join(be, 'manage', 'aichat.html'), 'utf8'))) block.push('넥스 카드 「화면 단추 누르기」(client:press)를 화면이 받지 않음');
  if (!/function nexScreenPress_/.test(allSrc) || !/function nexScreenSpec_/.test(allSrc)) block.push('넥스 화면 단추 누르기·새 입구 저절로 열기 함수가 없음');
  // ⑤ 도구가 실제로 붙어 있나
  if (!/name:\s*'screen_action'/.test(allSrc) || !/block\.name === 'screen_action'/.test(allSrc)) block.push('넥스 대화에 screen_action 도구·실행 갈래가 없음');
  if (!/name:\s*'office_form'/.test(allSrc) || !/name === 'office_form'/.test(allSrc)) block.push('사건 도구에 office_form 도구·실행 갈래가 없음');
  if ((allSrc.match(/nxfGate_\(/g) || []).length < 3) block.push('서식 흉내 글 저장 거절(nxfGate_)이 save_file_to_folder·export_to_google_doc 갈래에 걸려 있지 않음');
} catch (e) { block.push('넥스 대행 검문을 못 돌림: ' + e.message); }
// ③ 서식
try {
  const code = fs.readFileSync(path.join(be, 'Code.js'), 'utf8');
  const m = code.match(/const REPORT_SFORM_LABELS_ = (\[[^\n]*\]);/);
  if (!m) block.push('REPORT_SFORM_LABELS_를 찾지 못함');
  else {
    const labels = vm.runInNewContext(m[1]);
    const nf = load(['NexForm.js']); nf.REPORT_SFORM_LABELS_ = labels;
    const tdir = path.join(be, 'templates', '보고서');
    labels.forEach((f) => {
      if (!fs.existsSync(path.join(tdir, f + '.md'))) block.push('서식 양식 파일 없음: templates/보고서/' + f + '.md');
      else if (!/<!--\s*서식표\s*[:：]/.test(fs.readFileSync(path.join(tdir, f + '.md'), 'utf8'))) block.push('서식 양식에 서식표 표시가 없음: ' + f);
      const r = nf.nxfResolve_(f); if (r.error || r.form !== f) block.push('넥스 서식 도구가 이름을 못 찾음: ' + f);
    });
    // 서식 흉내 막기 — 12-16 실사건 두 파일 이름이 걸리고, 보고서 이름은 안 걸려야
    nf.reportKindOf_ = (x) => { const s = String(x || ''); return ['종합검토서', '개별검토서', '자문보고서', '경정청구서', '불복청구서', '수임계약서', '용역제안서', '위임장'].indexOf(s) >= 0 ? { code: 'x', label: s } : (labels.indexOf(s) >= 0 ? { code: 'sform', label: s } : null); };
    if (!nf.nxfGate_('증여세신고서.md', '# 초안') || !nf.nxfGate_('연부연납신청서.md', '# 초안')) block.push('서식 흉내 글 저장 거절이 12-16 사례(증여세신고서·연부연납신청서)를 못 잡음');
    if (nf.nxfGate_('종합검토서.md', '# x') || nf.nxfGate_('경정청구서.md', '# x')) block.push('서식 흉내 막기가 보고서까지 거절함(헛걸림)');
    if (nf.nxfResolve_('연부연납신청서').form !== '연부연납허가신청서') warn.push('「연부연납신청서」를 연부연납허가신청서로 못 찾음');
  }
} catch (e) { block.push('서식 검문을 못 돌림: ' + e.message); }

module.exports = { block, warn };
if (require.main === module) {
  if (warn.length) console.log('⚠ ' + warn.length + '\n- ' + warn.join('\n- '));
  if (block.length) { console.log('🚫 ' + block.length + '\n- ' + block.join('\n- ')); process.exit(1); }
  console.log('넥스 대행 검문 통과 — 화면 입구·보고서 탭 단추·서식 모두 넥스 길 있음');
}
