// [2026.10.09] PC에서 clasp push/deploy 후 git push까지 마쳤을 때 실행 — job의 「수정 반영」 단추가
// "지금 운영 = 깃허브 main 최신"으로 알게 한다(안 하면 이미 반영된 커밋이 "반영 대기 N건"으로 보임).
//   node tools/mark-deployed.js                 ← 끝: 기준 맞춤 + 배포 직후 점검 + 반영 기록(버전·커밋·요약)
//   node tools/mark-deployed.js --msg "요약"     ← 반영 기록에 남길 한 줄(없으면 main 최신 커밋 제목)
//   node tools/mark-deployed.js --start "요약"   ← [2026.10.20] clasp push 전에: job 화면에 "PC에서 올리는 중"을 띄운다 · [2026.11.04] 그 전에 회귀 세 가지 자동(실패면 멈춤, --skip-regress)
// [2026.10.20] 세무사님 "잘난 너만 알면 되냐? 나도 알 수 있어야지" — PC 배포도 대시보드·설정 › 운영·반영 탭 「운영 버전·오류 기록」 카드의 반영 기록·진행 중 표시에 나오게.
// 주의: 반드시 clasp deploy와 git push가 둘 다 끝난 뒤에만 실행할 것(운영과 main이 실제로 같을 때). --start는 그 전에.
const { execSync } = require('child_process');
// [2026.10.19 보안] 열쇠는 저장소 밖 개인 파일(tools/nx-secret.js 설명)에서 — 공개 저장소의 NETAX_Work/config.js는 더 이상 안 읽는다
const { key: KEY, gas: GAS } = require('./nx-secret.js').loadNxSecret();
const argOf = (name) => { const i = process.argv.indexOf(name); return i > -1 ? String(process.argv[i + 1] || '') : null; };
const post = (body) => fetch(GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ _key: KEY }, body)) }).then(r => r.text());

const start = argOf('--start');
if (start !== null) {
  // [2026.11.04 혼자 도는 ⑦] 올리기 전에 토큰 0 회귀 세 가지(엔진 174건 기준 판 대조·1세대1주택 판정·가족 지도)를 자동으로 돌린다 — 하나라도 ✗면 멈춘다(--skip-regress로 건너뜀, 사유를 보고에 적을 것)
  if (process.argv.indexOf('--skip-regress') === -1) {
    const cwd = __dirname + '/..';
    for (const f of ['engine-regress.js', 'judge-regress.js', 'family-regress.js', 'judge-remote-check.js', 'judge-ledger-loop-check.js', 'judge-tool-audit.js'] /* [2026.11.10] 판정 서버로 나눈 길이 원본과 같은 답인지 — 다르면 node tools/build-judge.js 뒤 gs-judge 다시 올리기 */) {
      try { execSync('node tools/' + f + (f === 'engine-regress.js' ? ' --base origin/main' : ''), { cwd, stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 }); console.log('회귀 통과: ' + f); } // 엔진 대조 기준은 운영 = origin/main(이 PC의 main 가지는 낡아 있음)
      catch (e) { const out = String((e.stdout || '') + (e.stderr || '')); console.log('회귀 실패: ' + f + '\n' + out.split('\n').filter(l => /✗|바뀜|실패|Error/.test(l)).slice(0, 12).join('\n')); console.log('→ 고친 뒤 다시 돌리거나, 의도한 변화면 --skip-regress 로(보고에 사유).'); process.exit(1); }
    }
    // [2026.11.11 전면 재검토 ②] 관리 서버(gs-light)·부가 서버(gs-extra)·판정 서버(gs-judge) 생성 파일이 원본(gs-backend)과 같은지 — 11-11 점검에서 관리 서버 생성 파일이
    //  10-30 판에 머물러 사건 목록의 계산 저장본 본문 길 7개가 빠져 있었다. 다시 만들어 보고 바뀌면 멈춘다(그 서버도 clasp push해야 한다는 뜻).
    try {
      execSync('node tools/build-light.js', { cwd, stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
      const changed = execSync('git status --porcelain -- gs-light/Generated.js gs-extra/Generated.js gs-judge/Generated.js', { cwd }).toString().trim();
      if (changed) { console.log('생성 파일이 원본과 달랐음(다시 만듦):\n' + changed + '\n→ 바뀐 서버(gs-light·gs-extra·gs-judge)도 그 폴더에서 clasp push·deploy 하고, 생성 파일을 함께 커밋한 뒤 다시 돌린다.'); process.exit(1); }
      console.log('생성 파일 같음: gs-light·gs-extra·gs-judge');
    } catch (e) { if (e.status === 1 && /생성 파일이 원본과/.test(String(e.stdout || ''))) throw e; console.log('생성 파일 대조 실패: ' + String(e.message || e).slice(0, 200)); process.exit(1); }
  }
  post({ action: 'deploy_job_pc_start', msg: start }).then(t => console.log('PC 배포 시작 알림:', t.slice(0, 200)));
} else {
  const cwd = __dirname + '/..';
  const sha = execSync('git rev-parse origin/main', { cwd }).toString().trim();
  const local = execSync('git rev-parse HEAD', { cwd }).toString().trim();
  if (sha !== local) { console.log('아직 푸시 안 된 커밋이 있습니다 — git push 후 다시 실행하세요.'); process.exit(1); }
  const msg = argOf('--msg') || execSync('git log -1 --format=%s origin/main', { cwd }).toString().trim();
  post({ action: 'gh_mark_deployed', sha, msg }).then(t => {
    let o = null; try { o = JSON.parse(t); } catch (e) {}
    if (!o) { console.log(t.slice(0, 300), sha.slice(0, 7)); return; }
    const bad = ((o.check && o.check.items) || []).filter(x => !x.ok);
    console.log((o.success ? '기준 맞춤 ' : '실패 ') + sha.slice(0, 7) + (o.recorded && o.recorded.ver ? ' · 운영 @' + o.recorded.ver + ' 반영 기록' : ' · 반영 기록 못 남김')
      + ' · 배포 직후 점검 ' + (o.check ? (o.check.ok ? '정상' : '이상 ' + bad.length + '건') : '결과 없음') + (o.error ? ' · ' + o.error : ''));
    bad.forEach(x => console.log('  ⚠ ' + x.name + ' — ' + x.msg));
  });
}
