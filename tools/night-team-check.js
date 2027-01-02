// 밤 일과 셀프개선 장부에 맡은 팀이 빠짐없이 붙나 [2027-01-02] — node tools/night-team-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), B = path.join(__dirname, '../gs-backend/');
const rd = f => fs.readFileSync(B + f, 'utf8'), ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'org-ids.json'), 'utf8'));
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } };
const props = {}, ctx = { console: { error() {}, log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) }, Utilities: { formatDate: () => '2027-01-02 02:10' } };
vm.createContext(ctx); vm.runInContext(rd('OrgSeat.js') + ';OG_IDS_MEMO_=' + JSON.stringify({ ids, was: { '옛유지팀': 'maint' } }) + ';' + rd('SelfImprove.js'), ctx);
// 1. 새벽 2시 일마다 담당이 있다
const code = rd('Code.js'), a = code.indexOf('function runNightlyChiefManager()'), body = code.slice(a, code.indexOf('function handleGetNightlyStatus', a)), labels = [...body.matchAll(/og_nightFail_\('([^']+)'/g)].map(m => m[1]);
ok(labels.length >= 17 && !/catch \(err\) \{ console\.error/.test(body), '담당 없이 삼키는 밤 일이 있음');
labels.forEach(l => ok(ids[ctx.OG_NIGHT_[l]], '담당이 없는 밤 일: ' + l));
Object.values(ctx.OG_NIGHT_).concat(Object.values(ctx.OG_NIGHT_AW_), ctx.OG_NIGHT_ROW_.map(x => x[1])).forEach(v => ok(ids[v], '없는 자리 번호 ' + v));
// 2. 실패하면 팀 이름과 함께 보이고, 다음 밤에 지워진다
ctx.og_nightFail_('보고서 인덱스 재구성', new Error('시험')); let it = ctx.og_nightItem_();
ok(!it.ok && it.team === ids.report && it.message.includes(ids.report + ' — 보고서 인덱스'), '실패 줄에 팀 없음');
vm.runInContext('OG_NIGHT_BAD_ = []; og_nightSave_()', ctx); ok(ctx.og_nightItem_().ok, '다음 밤에도 옛 실패가 남음');
// 3. 장부 줄마다 맡은 팀
const T = (fp, text, id) => ok(ctx.si_team_({ fp, text }) === ids[id], fp + ' ' + text + ' → ' + ctx.si_team_({ fp, text }) + ' (바라던 것 ' + ids[id] + ')');
T('req:R1', '건의 R1 — 🚨 긴급 — (세법개정 · 양도소득세) 기본공제 연 2,500만원(부칙 제13조)이 빠진 곳', 'taxlaw'); T('req:R2', '건의 R2 — 저장 단추가 안 눌림', 'maint'); T('req:R3', '건의 R3 — 표를 내려받는 단추를 만들어 달라', 'perf');
T('env:⚖️ 지방세법', '⚖️ 지방세법 시행령 새 개정 시행', 'taxlaw'); T('env:🔧', '🔧 카카오 모델 ID 없어짐', 'hr'); T('err:js|a|b', '오류', 'maint'); T('audit:sys', '지침', 'law'); T('tpl:usage', '템플릿', 'report'); T('perf:dashboard', '느림', 'perf'); T('sv:word:소통', '말씀', 'innov'); T('gap:x', '할 수 없던 요청', 'perf');
// 4. 옛 표시를 옮기되 끝난 줄과 세무사님 몫은 그대로
const rows = [['Claude', '새로'], ['지침', '새로', 'audit:sys'], ['바깥', '새로'], ['세무사님', '새로'], ['Claude', '닫음'], ['옛유지팀', '새로'], [ids.perf, '새로']].map(x => ({ who: x[0], status: x[1], fp: x[2] || 'err:a', text: 't' }));
ctx.si_owners_(rows); ok(JSON.stringify(rows.map(r => r.who)) === JSON.stringify([ids.maint, ids.law, '바깥 · ' + ids.maint, '세무사님', 'Claude', ids.maint, ids.perf]), '옮긴 결과 ' + rows.map(r => r.who)); ok(ctx.si_owners_(rows) === 0, '다시 돌리면 또 바뀜');
// 5. 일감에 팀과 매뉴얼이 실린다
const w = ctx.si_work_(rows.map((r, i) => Object.assign({ id: 'S-' + i, pri: 2, seen: 1, first: '2027-01-01' }, r)), '2027-01-02');
ok(w.length === 3 && w.every(x => x.team && x.manual === '넥스_팀매뉴얼_' + x.team + '.md'), '일감 ' + JSON.stringify(w));
// 6. 기장 서버의 새벽 일 — 오류든 국세청 무응답이든 맡은 팀 이름으로 알린다
const got = []; Object.assign(ctx, { bk_today_: () => '2027-01-02', awNoticeAdd_: (k, t, c, key) => { got.push(t + '|' + key); } });
const br = rd('BookkeepRoutes.js'), at = br.indexOf('function bkNight_()'); vm.runInContext(br.slice(at, br.indexOf('\n}', at) + 2), ctx);
ctx.bk_nightStatus_ = () => ({ ok: true }); ok(ctx.bkNight_() === '' && !got.length, '잘 돈 밤에 알림이 감');
ctx.bk_nightStatus_ = () => ({ ok: false, error: '응답 없음' }); ok(/실패/.test(ctx.bkNight_()) && got.length === 1 && got[0].includes(ids.book), '국세청 무응답이 묻힘');
ctx.bk_nightStatus_ = () => { throw new Error('시험'); }; ok(/실패/.test(ctx.bkNight_()) && got.length === 2, '오류가 묻힘');
console.log(bad ? '실패 ' + bad + '/' + n : '모두 통과 ' + n); process.exit(bad ? 1 : 0);
