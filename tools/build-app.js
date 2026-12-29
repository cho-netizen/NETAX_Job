// ============================================================
// [2026.10.08] job 구조 전환 — 화면 조립 스크립트
// ------------------------------------------------------------
// gs-backend/manage/index.html의 include_ 템플릿(<?!= include_('manage/x') ?>)을 펼쳐서 정적 HTML
// 한 장(app/index.html)으로 만든다. 이 파일을 깃허브 페이지(job.netax.kr/app/)가 그대로 서빙하고,
// 서버 호출은 gasbridge.html이 구글 서버(doPost __manage 입구)로 보낸다.
//
// 화면(manage/*.html)을 고친 뒤에는 반드시:
//   1) clasp push + clasp deploy  (예전 구글 주소용 — 서버 Code.js 변경도 이걸로 반영)
//   2) node tools/build-app.js     (job.netax.kr용 정적 파일 다시 만들기)
//   3) git commit + push           (깃허브 페이지에 올라가야 job.netax.kr에 반영됨)
// 실행: NETAX_Job 폴더에서 `node tools/build-app.js`
// ============================================================
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'gs-backend');
const OUT_DIR = path.join(ROOT, 'app');

function assemble(name, depth, seen) {
  if (depth > 6) throw new Error('include가 너무 깊습니다: ' + name);
  const file = path.join(SRC, name + '.html');
  if (!fs.existsSync(file)) throw new Error('include 대상 파일이 없습니다: ' + file);
  seen.push(name);
  const src = fs.readFileSync(file, 'utf8');
  return src.replace(/<\?!=\s*include_\('([^']+)'\)\s*\?>/g, (_, f) => assemble(f, depth + 1, seen));
}

const seen = [];
let html = assemble('manage/index', 0, seen);

// 남은 앱스스크립트 템플릿 태그가 있으면 정적 서빙에서 그대로 노출되므로 실패로 처리한다.
const leftover = html.match(/<\?[\s\S]{0,80}?\?>/);
if (leftover) throw new Error('처리되지 않은 템플릿 태그가 남아 있습니다: ' + leftover[0]);

// [2026.10.19 조견표 체계] 법령정보 탭의 "이 조문을 쓰는 계산" — EngineLawMap.js(자동 생성 지도)를 화면에 끼워 넣는다(서버 호출 없이).
//  자리 표시 `/*@@ENGINE_LAW_MAP@@*/null`가 없으면(화면이 바뀌었으면) 그냥 넘어간다.
const LAW_MAP_SLOT = '/*@@ENGINE_LAW_MAP@@*/null';
if (html.indexOf(LAW_MAP_SLOT) !== -1) {
  const lawMapSrc = fs.readFileSync(path.join(SRC, 'EngineLawMap.js'), 'utf8');
  const m = lawMapSrc.match(/var ENGINE_LAW_MAP_ = (\{[\s\S]*\});?\s*$/);
  if (!m) throw new Error('EngineLawMap.js에서 ENGINE_LAW_MAP_를 못 읽었습니다');
  JSON.parse(m[1]); // 깨진 지도는 넣지 않는다
  html = html.split(LAW_MAP_SLOT).join(m[1]);
}

// [2026.11.04] 공휴일 표 하나 — 조견표 1부-02에서 서버용 날짜 파일(gs-backend/HolidayDates.js)을 같이 만든다(엔진·판정이 같이 읽음).
require('./build-holidays.js');

// [2026.10.19 서버 용량] 조견표·서식 칸 해설 자료(reftables/*.json, 약 1MB)는 서버 lawsearch.html엔 빈 값으로 두고 여기서 끼운다.
{
  const ref = require('./build-reftables.js');
  const i = html.indexOf(ref.B), k = html.indexOf(ref.E);
  if (i < 0 || k < i) throw new Error('lawsearch 자료 자리 표시(REF_DATA)를 못 찾았습니다');
  if (html.indexOf(ref.B, i + 1) !== -1) throw new Error('REF_DATA 자리 표시가 두 군데입니다');
  html = html.slice(0, i) + ref.refBlock(ref.collect()) + html.slice(k);
}

// [2026-12-03 기장·조정 B 부가세] 작은 서버 코드를 화면에 그대로 — 자리 표시 /*@@SERVER_JS:gs-fin/BizVat.js@@*/ (엔진 한 벌을 금융 서버·화면이 같이 씀)
html = html.replace(/\/\*@@SERVER_JS:([\w\-\/.]+)@@\*\//g, (_, rel) => {
  if (!/^gs-[a-z]+\/[\w\-]+\.js$/.test(rel)) throw new Error('SERVER_JS 자리 이름이 이상합니다: ' + rel);
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) throw new Error('SERVER_JS 파일이 없습니다: ' + f);
  return fs.readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script');
});

// [2026.10.19 서버 용량] 앱에만 들어가는 화면 코드 — 저장소 app-only/<이름>.html을 화면의 자리 표시 `<!--@@APP_ONLY:이름@@-->`에 끼운다.
//  gs-backend 밖이라 clasp push(서버 10MB 한도)에 안 올라간다. 예전 구글 주소 화면에서는 이 기능이 비어 보인다.
html = html.replace(/<!--@@APP_ONLY:([\w-]+)@@-->/g, (_, name) => {
  const f = path.join(ROOT, 'app-only', name + '.html');
  if (!fs.existsSync(f)) throw new Error('앱 전용 파일이 없습니다: ' + f);
  return fs.readFileSync(f, 'utf8');
});

const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
html = html.replace('<head>', '<head>\n  <!-- 자동 생성 파일 — 직접 고치지 말 것. 원본: gs-backend/manage/*.html, 생성: tools/build-app.js (' + stamp + ' UTC) -->');

// [2026-12-24] 공용 PC 조각은 휴대폰 창구(m/)도 같은 것을 쓴다 — 한 벌에서 옮겨 적음
fs.writeFileSync(path.join(ROOT, 'm', 'publicpc.js'), '// 자동 생성 — 고치지 말 것. 원본: gs-backend/manage/publicpc.html (tools/build-app.js)\n' +
  fs.readFileSync(path.join(ROOT, 'gs-backend', 'manage', 'publicpc.html'), 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].trim() + '\n');

fs.mkdirSync(OUT_DIR, { recursive: true });
// [2026-12-25] 거래장이 화면에서 바로 셈하는 코드 — 금융 서버(gs-fin)와 같은 파일을 그대로 묶는다. 거래장을 처음 열 때만 받아 온다.
const finEng = '// 자동 생성 — 고치지 말 것. 원본: gs-fin/*.js (tools/build-app.js, 목록 tools/fin-engine-files.js)\n(function () {\n' +
  require('./fin-engine-files.js').map((f) => fs.readFileSync(path.join(ROOT, 'gs-fin', f), 'utf8').replace(/\r\n/g, '\n')).join('\n') +
  '\nwindow.NX_FIN_ENGINE = { finFixRun_: finFixRun_, finFixDiff_: finFixDiff_, finFixSay_: finFixSay_, finFixBad_: finFixBad_, finFixWon_: finFixWon_, finRvNorm_: finRvNorm_, FIN_RV_LANES_: FIN_RV_LANES_, FIN_RV_NATURES_: FIN_RV_NATURES_, finWordBad_: finWordBad_, finWordSay_: finWordSay_, finFixFlow_: finFixFlow_, finFixSheet_: finFixSheet_, finFixFromSheet_: finFixFromSheet_, finFlows_: finFlows_, finOldAnswers_: finOldAnswers_ };\n})();\n';
fs.writeFileSync(path.join(OUT_DIR, 'fin-engine.js'), finEng);
html = html.replace('@@FIN_ENGINE_V@@', require('crypto').createHash('sha1').update(finEng).digest('hex').slice(0, 10));
fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html);
console.log('app/index.html 생성 — ' + (html.length / 1024 / 1024).toFixed(2) + 'MB, 포함 파일 ' + seen.length + '개');

// [2026.10.20 보안] 공개 저장소라 고객 실명·주민번호·계좌번호가 다시 들어왔는지 경고만 한다(빌드는 막지 않음).
//  자세한 위치: node tools/check-names.js (대응표: %USERPROFILE%\.netax\names-map.json, 저장소 밖)
try {
  const r = require('./check-names.js').scan();
  if (r.hits.length) console.log('⚠ 실명 의심 ' + r.hits.length + '곳 — node tools/check-names.js 로 위치 확인' + (r.mapLoaded ? '' : ' (대응표 없음: 꼴 검사만)'));
} catch (e) { console.log('⚠ 실명 검사 실패(빌드는 계속): ' + e.message); }

// [2026-12-16 「권커푸배」] 넥스가 세무사님 화면 일을 저절로 쓰게 — 화면을 조립할 때마다 두 대장을 저절로 다시 만든다(손으로 적는 표 없음).
//  세무사님 원문: 「모든 기능이나 도구를 만들면 자동으로 넥스가 사용할 수 있도록 제공하는 것을 누락하지 않도록 하는 대책을 강구하라」
//  ① 화면이 부르는 서버 입구 → gs-backend/NexScreenGen.js(넥스 screen_action이 같은 입구로 부름, 새 입구는 저절로 조회 바로/[실행] 카드)
//  ② 화면 단추 → app/nex-buttons.json(넥스가 찾아 [실행] 카드로 그 단추를 누름)
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-nex-screen.js')], { stdio: 'inherit' }); } catch (e) { console.log('⚠ 서버 입구 대장 만들기 실패: ' + e.message); process.exitCode = 1; }
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-nex-buttons.js')], { stdio: 'inherit' }); } catch (e) { console.log('⚠ 화면 단추 대장 만들기 실패: ' + e.message); process.exitCode = 1; }
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음(app/lazy/)·대리(gs-backend/lazy-stubs/)도 화면 조립 때마다 다시 만든다
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-lazy.js')], { stdio: 'inherit' }); } catch (e) { console.log('⚠ 코드 묶음 만들기 실패: ' + e.message); process.exitCode = 1; }
// [2026-12-17] 양도 신고서(별지 제84호) 세율구분·자산종류 코드 — 화면 계산기 함수를 서버 gs-backend/TxrCodesGen.js로 옮겨 적음(NexTaxReturn.js가 씀)
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-txr-codes.js')], { stdio: 'inherit' }); } catch (e) { console.log('⚠ 양도 신고서 코드 함수 옮겨 적기 실패 — ' + (e && e.message)); process.exitCode = 1; }
