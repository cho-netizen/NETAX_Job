// 조직 문서 연동(OrgSync.js) 흉내 시험 — node tools/org-sync-check.js  (글은 모두 가짜, 드라이브에 닿지 않음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../gs-backend/OrgSync.js'), 'utf8'), N = require('./org-names.js');
const bad = []; let ok = 0; const t = (n, c, x) => { c ? ok++ : (bad.push(n), require.main === module && console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 600))); };
const H = '| 자리 | 맡는 일 | 내놓는 것 | 맡지 않는 일 → 넘길 곳 |\n|---|---|---|---|\n';
const row = (n, a, w, o, x) => `| ${n} ${a} | ${w} | ${o} | ${x} |\n`;
const TABLE = '# 표\n\n## 대표 직속\n\n' + H + row('비서실', '[GAS]', '일정, 알림', '브리핑', '돈 → 예산실') + row('예산실', '[GAS+클AP저]', '비용', '보고서', '결제 → 대표') + '\n## 재산부 [GAS]\n\n설명\n\n' + H + row('양도팀', '[GAS+클AP]', '양도 판정, 주택 수(분양권, 입주권)', '판정, 까닭', '여러 세금 → 자문팀 / 매매업 → 기장팀') + row('자문팀', '[GAS+클AP]', '절세안', '표', '셈 → 세액팀') + '\n## 지휘와 보고\n\n| 자리 | 하는 일 | 못 하는 일 |\n|---|---|---|\n| 비서실 | 알림 | 판단 |\n';
const MAN = (n, a, w, o, x) => `# ${n} 매뉴얼 ${a}\n\n글\n\n## 1. 맡는 일\n${w.map(y => '- ' + y).join('\n')}\n\n시작하는 때: 받을 때.\n\n## 2. 일하는 차례\n1. 「옛 화면」을 연다.\n\n## 6. 넘기는 곳\n${x.map(y => '- ' + y).join('\n')}\n\n## 7. 내놓는 것과 끝난 것으로 보는 때\n- 내놓는 것: ${o}\n- 끝난 것: 맞는 때.\n\n## 8. 모든 자리가 지킬 것\n- 장부\n`;
const man = { 비서실: MAN('비서실', '[GAS]', ['일정', '알림'], '브리핑', ['돈 → 예산실']), 예산실: MAN('예산실', '[GAS+클AP저]', ['비용'], '보고서', ['결제 → 대표']), 양도팀: MAN('양도팀', '[GAS+클AP]', ['양도 판정', '주택 수(분양권, 입주권)'], '판정, 까닭', ['여러 세금 → 자문팀', '매매업 → 기장팀']) };
const ctxOf = extra => { const c = Object.assign({ console: { log() {}, error() {} } }, extra); vm.createContext(c); vm.runInContext(src, c); return c; };
const C = ctxOf(), S = C.og_seats_(TABLE), base = { seats: S, ren: 0 }, org = C.og_orgMake_(S), F = () => ({ table: TABLE, org, man: Object.assign({}, man) });
const go = (f, ren, b) => C.og_plan_(f, b || base, ren || []), J = JSON.stringify;
let r = go(F()); t('안 고치면 아무것도 안 바뀜', J(r.f) === J(F()) && !r.did.length && !r.notes.length, [r.did, r.notes]);
// 어디서 고쳐도 셋 다 — 그리고 한 번 더 돌려도 그대로
const again = (n, x) => { const y = go(x.f, [], x.base); t(n + ' — 다시 돌려도 그대로', J(y.f) === J(x.f) && !y.did.length, y.did); };
let f = F(); f.table = f.table.replace('양도팀 [GAS+클AP]', '양도팀 [GAS+클AP고]'); r = go(f);
t('표의 AI → 매뉴얼·조직도', /양도팀 매뉴얼 \[GAS\+클AP고\]/.test(r.f.man.양도팀) && /양도팀 \| \[GAS\+클AP고\]/.test(r.f.org), r.did); again('표의 AI', r);
f = F(); f.man.양도팀 = f.man.양도팀.replace('[GAS+클AP]', '[GAS]'); r = go(f); t('매뉴얼의 AI → 표·조직도', /\| 양도팀 \[GAS\] \|/.test(r.f.table) && /양도팀 \| \[GAS\] \|/.test(r.f.org), r.did); again('매뉴얼의 AI', r);
f = F(); f.org = f.org.replace('자문팀 | [GAS+클AP]', '자문팀 | [GAS+클AP고]'); r = go(f); t('조직도의 AI → 표(매뉴얼 없는 자리도)', /\| 자문팀 \[GAS\+클AP고\] \|/.test(r.f.table), r.did); again('조직도의 AI', r);
f = F(); f.man.비서실 = f.man.비서실.replace('- 알림', '- 알림\n- 주간 요약'); r = go(f); t('매뉴얼의 맡는 일 → 표', /\| 비서실 \[GAS\] \| 일정, 알림, 주간 요약 \|/.test(r.f.table) && /시작하는 때/.test(r.f.man.비서실), r.f.table); again('맡는 일', r);
f = F(); f.table = f.table.replace('매매업 → 기장팀', '매매업 → 신고팀'); r = go(f); t('표의 넘길 곳 → 매뉴얼', /- 매매업 → 신고팀\n\n## 7/.test(r.f.man.양도팀) && !/기장팀/.test(r.f.man.양도팀)); again('넘길 곳', r);
f = F(); f.man.예산실 = f.man.예산실.replace('내놓는 것: 보고서', '내놓는 것: 보고서, 경고.'); r = go(f); t('매뉴얼의 내놓는 것 → 표', /\| 보고서, 경고 \|/.test(r.f.table)); again('내놓는 것', r);
f = F(); f.table = f.table.replace('| 비용 |', '| 비용, 용량 |'); f.man.양도팀 = f.man.양도팀.replace('- 양도 판정', '- 양도와 수용 판정'); r = go(f); t('두 자리를 함께', /- 용량/.test(r.f.man.예산실) && /양도와 수용 판정, 주택/.test(r.f.table), r.did);
f = F(); f.table = f.table.replace('| 비용 |', '| 가 |'); f.man.예산실 = f.man.예산실.replace('- 비용', '- 나'); r = go(f); t('서로 다르게 고치면 둘 다 두고 알림', /\| 가 \|/.test(r.f.table) && /- 나\n/.test(r.f.man.예산실) && r.notes.length === 1, r.notes);
f = F(); f.table = '깨진 글'; t('표가 깨지면 멈춤', !!go(f).stop); f = F(); f.table = f.table.split('\n').filter(l => !/^\| (비서실 \[|예산실 \[|양도팀)/.test(l)).join('\n'); t('자리 셋이 사라지면 멈춤', !!go(f).stop);
f = F(); f.man.양도팀 = f.man.양도팀.replace('## 6. 넘기는 곳', '넘기는 곳'); r = go(f); t('매뉴얼 제목이 깨지면 그 칸은 두고 알림', r.f.table === TABLE && /읽지 못해/.test(r.notes.join()), r.notes);
f = F(); f.table = f.table.replace(row('자문팀', '[GAS+클AP]', '절세안', '표', '셈 → 세액팀'), m => m + row('새일팀', '[GAS]', '새 일', '글', '돈 → 대표')); r = go(f); t('새 자리 → 조직도·자리 수, 매뉴얼은 알림', /자리 5개/.test(r.f.org) && /새일팀/.test(r.f.org) && /매뉴얼을 두셔야/.test(r.notes.join()));
r = go(F(), [['옛 화면', '새 화면']]); t('화면 이름 → 매뉴얼', Object.values(r.f.man).every(x => /「새 화면」/.test(x)) && r.base.ren === 1); t('화면 이름은 한 번만', !go(r.f, [['옛 화면', '새 화면']], r.base).did.length);
// 화면 이름 찾기
const h = (a, b) => N.scan([['x.html', `<div class="card" id="c1">\n <h3>${a}</h3></div><button type="button" id="b1">${b}</button><button id="b2">저장</button><button id="b3">저장</button>`]]);
t('카드 이름이 바뀜', J(N.diff(h('업무지시', '가기'), h('맡긴 일', '가기'), [])) === J([['업무지시', '맡긴 일']])); t('같은 이름이 남아 있으면 안 옮김', !N.diff(h('저장', '가기'), h('두기', '가기'), []).length);
// 위임전결규정
const RULE = '# 규정\n\n## 4. 전결\n\n| 자리 | 스스로 정하는 일 | 넘지 못하는 선 | 기록 이름 |\n|---|---|---|---|\n| 조정팀 | 가 | 나 | 주관팀 정하기, 질문 보류 |\n| 인사실 | 가 | 나 | 신고 제출, 매뉴얼 바로잡기 |\n\n## 5. 팀장\n';
t('규정 표 읽기 · 대표만 하시는 일은 걸러냄', J(C.og_ruleCan_(RULE)) === J({ 조정팀: ['주관팀 정하기', '질문 보류'], 인사실: ['매뉴얼 바로잡기'] })); t('칸이 없으면 못 읽음', C.og_ruleCan_(RULE.replace('기록 이름', '이름')) === null);
const mk = md => ctxOf({ CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, toolLoadBusinessManager: () => (md ? { content: md } : { error: '없음' }), OR_DELE_CAN_: { 비서실: '보고 방법' } });
t('규정을 고치면 권한이 따라감', mk(RULE).or_deleHas_('조정팀', '질문 보류', false) && !mk(RULE.replace(', 질문 보류', '')).or_deleHas_('조정팀', '질문 보류', true) && mk(RULE).or_deleCan_('비서실') === ''); t('규정이 없으면 예전대로', mk('').or_deleCan_('비서실') === '보고 방법' && mk('').or_deleHas_('조정팀', '질문 보류', true));
// 가짜 드라이브로 1분 점검부터 끝까지
(() => {
  let now = 1e12; const props = {}, cache = {}, notes = [], files = {}, back = []; class D extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const mkf = (n, x) => (files[n] = { x, m: now, getName: () => n, getBlob: () => ({ getDataAsString: () => files[n].x }), setContent: v => { files[n].x = v; files[n].m = now; } });
  const iter = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  const folder = { getFilesByName: n => iter(files[n] ? [files[n]] : []), searchFiles: q => { const m = /modifiedDate > "([^"]+)"/.exec(q); return iter(Object.keys(files).filter(n => n.includes('넥스_') && (!m || files[n].m > Date.parse(m[1] + 'Z'))).map(n => files[n])); }, getFoldersByName: () => iter([{ createFile: b => back.push(b) }]) };
  const c = ctxOf({ Date: D, OG_RENAME_: [], getBusinessManagerFolder_: () => folder, withLock_: (ms, fn) => fn(), awNoticeAdd_: (k, x) => notes.push(x), Utilities: { formatDate: () => '20270101_000000', newBlob: (x, a, n) => n },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) }, CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: l => l.forEach(k => delete cache[k]) }) } });
  mkf('넥스_업무분장표.md', TABLE); mkf('넥스_조직도.md', org); Object.keys(man).forEach(k => mkf('넥스_팀매뉴얼_' + k + '.md', man[k]));
  files['넥스_업무분장표.md'].x = TABLE.replace('양도팀 [GAS+클AP]', '양도팀 [GAS]'); c.og_tick_(); t('기준 파일이 없으면 꺼짐', /클AP\]/.test(files['넥스_팀매뉴얼_양도팀.md'].x)); files['넥스_업무분장표.md'].x = TABLE;
  mkf('_조직연동_기준.json', J(base)); now += 6 * 6e4; c.og_tick_(); t('맞춘 뒤엔 쓰지 않음', !back.length);
  now += 6e4; files['넥스_팀매뉴얼_양도팀.md'].setContent(man.양도팀.replace('[GAS+클AP]', '[GAS+클AP고]')); c.og_tick_(); t('드라이브에서 고치면 1분에는 아직', files['넥스_업무분장표.md'].x === TABLE);
  now += 5 * 6e4; const g = c.og_tick_(); t('5분 안에 표·조직도까지', /양도팀 \[GAS\+클AP고\]/.test(files['넥스_업무분장표.md'].x) && /양도팀 \| \[GAS\+클AP고\]/.test(files['넥스_조직도.md'].x) && g.fixed === 2 && back.length === 2, g);
  now += 6 * 6e4; c.og_tick_(); t('제가 쓴 것을 또 고치지 않음', back.length === 2);
  now += 6e4; files['넥스_업무분장표.md'].setContent(files['넥스_업무분장표.md'].x.replace('| 비용 |', '| 비용, 용량 |')); c.og_kick_(); c.og_tick_(); t('앱에서 저장하면 다음 1분에', /- 용량/.test(files['넥스_팀매뉴얼_예산실.md'].x));
  const keep = files['넥스_팀매뉴얼_예산실.md'].x; files['넥스_업무분장표.md'].setContent('깨짐'); c.og_kick_(); c.og_tick_(); c.og_kick_(); c.og_tick_(); t('깨지면 멈추고 한 번만 알림', files['넥스_팀매뉴얼_예산실.md'].x === keep && notes.length === 1, notes);
})();
module.exports = { bad };
if (require.main === module) { console.log((bad.length ? '실패 ' + bad.length + ' / ' : '✓ 조직 문서 연동 시험 ') + '통과 ' + ok); process.exit(bad.length ? 1 : 0); }
