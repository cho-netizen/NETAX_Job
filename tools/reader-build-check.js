// 「사건 서류 읽기」 구글 서버 조립 시험 — node tools/reader-build-check.js (0원, 결과는 임시 폴더)
//  2026-12-31: 코드에 constructor라는 낱말이 들어온 뒤 조립이 멈춰 새 판을 올릴 수 없었는데 아무도 몰랐다
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-')), out = path.join(dir, 'reader.js');
const r = spawnSync(process.execPath, [path.join(__dirname, 'build-reader.js'), '--out', out], { encoding: 'utf8' });
const src = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
const bad = [];
if (r.status !== 0 || !/불러오기 검문 — 정상/.test(r.stdout)) bad.push('조립 실패: ' + (r.stderr || r.stdout).slice(0, 300));
['caseProcTool_', 'balParse_', 'ledgerLoad_', 'akReadCase_'].forEach((n) => { if (!src.includes('\nfunction ' + n + '(')) bad.push('빠진 함수: ' + n); });
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad.length ? '실패\n' + bad.join('\n') : '통과 5'); process.exit(bad.length ? 1 : 0);
