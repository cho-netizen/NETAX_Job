// 넥스 답 검문(gs-backend/NexGate.js) 시험 — 진짜 서버 코드를 그대로 읽어 돌린다(구글 서비스는 가짜).
//   node tools/nexgate-check.js                 지어낸 답으로 규칙 시험
//   node tools/nexgate-check.js --real <폴더>    이 컴퓨터의 넥스 대화 기록으로 재기(숫자만 내고 글은 내지 않는다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gs-backend', 'NexGate.js'), 'utf8');
const props = {};
const ctx = { console, JSON, Math, Date, RegExp, String, Object, Array,
  NX_REPLY_LEAK_RE_: /(updated:?\s*true|파일 ?ID|fileId|\btc_\d{6,}|\b(?:apply_document_edit|save_file_to_folder|read_drive_file|list_drive_folder|case_ledger|job_lookup|lookup_statute_article)\b)/g,
  LIGHT_MODEL: 'light', cxMask_: s => String(s).replace(/\d{6}-\d{7}/g, '******-*******'),
  Utilities: { formatDate: (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) } };
vm.createContext(ctx); vm.runInContext(src, ctx);
const G = n => vm.runInContext(n, ctx);
const run = G('nxGateRun_'), lines = t => String(t).split('\n').filter(l => l.trim()).length;

if (process.argv[2] === '--real') {
  const D = process.argv[3]; let n = 0, hit = 0, cutN = 0, tidyN = 0, over6b = 0, over6a = 0, gasB = 0, gasA = 0, syB = 0, syA = 0; const byHit = {};
  const syl = s => (String(s).match(/[가-힣]/g) || []).length, GAS = /근거 ?확인|세액 ?대조|자문 ?장부\s*\(|tc_\d{6,}/;
  for (const f of fs.readdirSync(D).filter(f => /^c.*\.json$/.test(f))) {
    let o; try { o = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); } catch (e) { continue; }
    const ms = o.messages || [], first = ms.findIndex(m => m && m.stat && m.stat.d >= (process.argv[4] || '2026-11-28'));
    if (first < 0) continue;
    ms.forEach((m, i) => {
      if (i < first || !m || m.role !== 'assistant' || m.preread || m.gasTidy || m.divider || typeof m.content !== 'string' || !m.content.trim() || /^\s*(\[⚡|⚠|🤖 넥스 (미리 읽기|물음 풀기))/.test(m.content)) return;
      const q = (ms.slice(0, i).reverse().find(x => x.role === 'user') || {}).content || '';
      const saved = /저장했습니다|고쳤습니다|반영했습니다|갱신했습니다/.test(m.content) && /(검토서|보고서|조서)/.test(m.content);
      const r = run(m.content, { kind: saved ? 'save' : (o.caseId ? 'case' : 'free'), q: typeof q === 'string' ? q : '', prior: G('nxGatePriorAsks_')(ms.slice(0, i)) });
      n++; if (r.hits.length) hit++; r.hits.forEach(h => byHit[h] = (byHit[h] || 0) + 1);
      if (r.cut === 'gas' || r.cut === 'ai') cutN++; if (r.cut === 'tidy') tidyN++;
      if (lines(m.content) > 6) over6b++; if (lines(r.text) > 6) over6a++;
      if (GAS.test(m.content)) gasB++; if (GAS.test(r.text)) gasA++;
      syB += syl(m.content); syA += syl(r.text);
    });
  }
  console.log(JSON.stringify({ 넥스답: n, 걸림: hit, 갈래: byHit, 줄임: cutN, 덜기만: tidyN, 여섯줄넘음_전: over6b, 여섯줄넘음_뒤: over6a, GAS이야기_전: gasB, GAS이야기_뒤: gasA, 음절_전: syB, 음절_뒤: syA }, null, 1));
  process.exit(0);
}

let ok = 0, bad = 0;
const T = (name, cond) => { if (cond) ok++; else { bad++; console.log('✗ ' + name); } };
// 1. 지킨 답은 그대로
let r = run('종합검토서를 고쳐 저장했습니다. 결론은 그대로 비과세입니다.\n새로 정하실 것은 없습니다.', { kind: 'save' });
T('지킨 답 그대로', r.text.indexOf('종합검토서를') === 0 && !r.hits.length && !r.cut);
// 2. GAS 이야기 문장만 빠진다
r = run('검토서를 저장했습니다. 근거 확인 ✅4, 세액 대조 일치, 자문 장부(쟁점 3·대안 3) 맞춰 둠.\n결론은 그대로입니다.', { kind: 'save' });
T('GAS 문장 빠짐', r.text.indexOf('근거 확인') === -1 && r.text.indexOf('검토서를 저장했습니다.') === 0 && r.text.indexOf('결론은 그대로입니다.') !== -1 && r.cut === 'tidy' && r.hits.indexOf('GAS 이야기') !== -1);
// 3. 저장본 번호·도구 이름
r = run('저장본 tc_1795765339480 기준 세액은 12,000,000원입니다. case_ledger에 넣었습니다.', { kind: 'case' });
T('저장본 번호·도구 이름', !/tc_\d/.test(r.text) && r.text.indexOf('case_ledger') === -1 && r.text.indexOf('12,000,000') !== -1);
// 4. 앞서 여쭌 물음은 빼고 센다
const prior = G('nxGatePriorAsks_')([{ role: 'assistant', content: '여쭐 것:\n1. 배우자 명의 주택이 양도일 현재 있었는지요?\n2. 수리비 영수증이 있는지요?' }]);
r = run('검토서를 고쳤습니다.\n\n여쭙는 것:\n1. 배우자 명의 주택이 양도일 현재 있었는지요?\n2. 전세 보증금은 누가 돌려주었는지요?', { kind: 'save', prior });
T('되풀이 물음 빠짐', r.rep === 1 && r.text.indexOf('배우자 명의') === -1 && /1\. 전세 보증금/.test(r.text));
r = run('검토서를 고쳤습니다.\n\n**세무사님께 여쭙는 것**\n1. 배우자 명의 주택이 양도일 현재 있었는지요?', { kind: 'save', prior });
T('물음이 다 빠지면 머리 줄도', r.rep === 1 && r.text.trim() === '검토서를 고쳤습니다.');
// 5. 긴 답 — AI 없으면 GAS가 자른다(첫머리 + 새 물음)
const long = ['검토서를 저장했습니다.', '**서류에서 확인된 것**', '- 등기부 소유자는 갑입니다.', '- 취득일은 2015-03-02입니다.', '- 양도일은 2026-10-01입니다.', '**비과세 판단**', '- 보유 11년입니다.', '- 거주 3년입니다.', '**세액**', '| 구분 | 금액 |', '|---|---|', '| 양도가액 | 900,000,000 |', '| 취득가액 | 400,000,000 |', '| 세액 | 0 |', '| 지방세 | 0 |', '**여쭙는 것**', '1. 2021년 수리비 영수증이 있는지요?'].join('\n');
r = run(long, { kind: 'save' });
T('긴 답 GAS 자르기', r.cut === 'gas' && G('nxGateBodyCount_')(r.text, 'save') <= 4 && r.text.indexOf('1. 2021년 수리비') !== -1 && r.text.indexOf('|') === -1 && r.hits.indexOf('길이') !== -1);
// 6. AI가 줄인 글 — 숫자가 원래 답에 있을 때만 쓴다
r = run(long, { kind: 'save', aiFn: () => '검토서를 저장했습니다. 결론은 비과세이고 세액은 0입니다.\n1. 2021년 수리비 영수증이 있는지요?' });
T('AI 줄임 받아들임', r.cut === 'ai' && r.text.indexOf('결론은 비과세') !== -1);
r = run(long, { kind: 'save', aiFn: () => '검토서를 저장했습니다. 세액은 1,234,567원입니다.' });
T('AI가 숫자를 바꾸면 버림', r.cut === 'gas' && r.text.indexOf('1,234,567') === -1);
r = run(long, { kind: 'save', aiFn: () => { throw new Error('끊김'); } });
T('AI가 끊겨도 답은 나감', r.cut === 'gas' && r.text.length > 10);
// 7. 길게 달라고 하신 차례는 그대로
r = run(long, { kind: 'save', q: '세액 계산을 표로 보여줘' });
T('표로 달라 하시면 그대로', r.text === long && r.exempt === 1);
// 8. 차례별 한도
const six = ['첫 문장이 답입니다.', '둘째 줄입니다.', '셋째 줄입니다.', '넷째 줄입니다.', '다섯째 줄입니다.', '여섯째 줄입니다.'].join('\n');
T('사건 물음 여섯 줄은 통과', !run(six, { kind: 'case' }).hits.length);
T('저장한 차례 여섯 줄은 걸림', run(six, { kind: 'save' }).cut === 'gas');
T('일반 물음 열두 줄 통과', !run(six + '\n' + six, { kind: 'free' }).hits.length);
// 9. 말하기 — 세 문장
r = run('결론은 비과세입니다. 근거는 보유 11년입니다. 거주는 3년입니다. 세액은 0입니다. 서류는 다 있습니다.', { kind: 'talk' });
T('말하기 세 문장', G('nxGateSentences_')(r.text).length <= 3 && r.text.indexOf('결론은 비과세입니다.') === 0);
// 9-1. 말하기 — 오너와 비서: 두 문장 + 물음, 상투어 걷기, 물음은 따로
r = run('확인해 보니 비과세가 됩니다. 보유는 11년입니다. 거주는 3년입니다. 배우자 명의 주택이 양도일에 있었습니까? 수리비 영수증은 있습니까? 더 필요하신 것이 있으면 말씀해 주세요.', { kind: 'talk' });
let tp = G('nxGateTalkParts_')(r.text);
T('말하기 두 문장·물음 둘 그대로', tp.body.length === 2 && tp.asks.length === 2 && tp.body[0] === '비과세가 됩니다.' && r.hits.indexOf('상투어') !== -1 && r.text.indexOf('더 필요하신') === -1);
r = run('네, 확인해 보겠습니다. 저장했습니다.', { kind: 'talk' });
T('빈 다짐 문장 빠짐', r.text === '저장했습니다.' && r.cut === 'tidy');
r = run('됩니다. 다만 등기부가 없습니다.', { kind: 'talk' });
T('지킨 말하기 답 그대로', r.text === '됩니다. 다만 등기부가 없습니다.' && !r.hits.length);
T('확인해 보겠습니다 하나뿐이면 그대로 둠', run('확인해 보겠습니다.', { kind: 'talk' }).text === '확인해 보겠습니다.');
const jt = { q: '비과세 되나', caseId: 'C1', base: { context: { voiceTalk: true } }, messages: [], actions: [], reply: '됩니다. 다만 하나만 확인되면 됩니다. 배우자 명의 주택이 있었습니까? 수리비 영수증은 있습니까?' };
const gt = G('nxGateApply_')(jt), gmsg = G('nxGateForMsg_')(gt); delete props.NXGATE_DAYS; // 아래 「날마다 세기」 시험과 섞이지 않게
T('말하기 일감 — 말할 것·물음 따로', gt.k === 'talk' && gt.say === '됩니다. 다만 하나만 확인되면 됩니다.' && gt.asks.length === 2 && gmsg.talk === 1 && gmsg.asks.length === 2 && G('nxGateStat_')({}, gt).v === 1 && G('nxGateStat_')({}, gt).n === 2);
T('말하기 되새김은 비서 말법', /오너에게 비서가/.test(G('nxGateStep_')(jt, { assistantContent: [] })));
// 10. 그림 문자·제목
r = run('## 결과\n✅ 저장했습니다 🎉\n---\n결론은 그대로입니다.', { kind: 'case' });
T('꾸밈 걷기', r.text.indexOf('#') === -1 && !/🎉|✅/u.test(r.text) && r.text.indexOf('---') === -1 && r.text.indexOf('저장했습니다') !== -1);
// 11. 주민번호 모양이 든 답은 AI로 보내지 않는다
let sent = 0; const realAi = G('nxGateAi_');
ctx.UrlFetchApp = { fetch: () => { sent++; return { getContentText: () => '{"content":[{"type":"text","text":"줄임"}]}' }; } }; props.ANTHROPIC_API_KEY = 'k'; ctx.ai_logDirect_ = () => {};
T('주민번호 모양은 안 보냄', realAi('가나다 ' + '8'.repeat(6) + '-' + '1'.repeat(7) + ' 님 건입니다.', { kind: 'case', limit: 6 }) === '' && sent === 0);
T('그 밖은 보냄', realAi('검토서를 저장했습니다.', { kind: 'case', limit: 6 }) === '줄임' && sent === 1);
// 12. 일감에 붙이기 — 한 일 적기·되새김·검문·세기
const job = { q: '이것 반영해', caseId: 'C1', base: { context: {} }, messages: [], actions: [{ type: 'gas_note', cite: { ok: 4, bad: 0, warn: 0 }, tax: { ok: 3, bad: 0 } }], reply: long };
const rem = G('nxGateStep_')(job, { assistantContent: [{ type: 'tool_use', name: 'save_file_to_folder', input: {} }] });
T('저장한 차례로 적힘·되새김', job.did.save === 1 && /세 줄/.test(rem) && G('nxGateKind_')(job) === 'save');
ctx.UrlFetchApp = { fetch: () => ({ getContentText: () => '{"error":{"message":"x"}}' }) };
const g = G('nxGateApply_')(job);
T('일감 답이 줄고 원래 답이 남음', job.reply !== long && g.raw === long && /근거 확인 맞음 4/.test(g.gas) && /세액 대조 맞음/.test(g.gas) && /줄였습니다/.test(g.gas));
T('대화에 남길 것', G('nxGateForMsg_')(g).raw === long && G('nxGateStat_')({}, g).z === 2);
const days = G('nxGateDays_')(), dk = Object.keys(days)[0];
T('날마다 세기', days[dk].n === 1 && days[dk].g === 1 && days[dk].c === 1);
const j2 = { q: '', caseId: 'C1', base: { context: {} }, messages: [], actions: [], reply: '' };
G('nxGateStep_')(j2, { assistantContent: [{ type: 'tool_use', name: 'case_ledger', input: { do: 'get' } }] });
T('장부 읽기만은 한 일로 안 침', !j2.did.work);
G('nxGateStep_')(j2, { assistantContent: [{ type: 'tool_use', name: 'case_ledger', input: { do: 'set' } }] });
T('장부 적기는 한 일', j2.did.work === 1);
// 13. 브리핑·셀프개선 — 30% 넘는 날만
const ymd = i => new Date(Date.now() + 9 * 3600e3 - i * 86400000).toISOString().slice(0, 10);
props.NXGATE_DAYS = JSON.stringify({ [ymd(1)]: { n: 10, g: 5, c: 3, h: { 길이: 5 } }, [ymd(2)]: { n: 10, g: 4, c: 1, h: {} }, [ymd(3)]: { n: 8, g: 3, c: 1, h: {} } });
T('브리핑 한 줄', /어제 답 10개 중 5개/.test(G('nxGate_briefLine_')()));
T('사흘 내리면 장부 후보', (G('nxGate_siCand_')() || {}).fp === 'nxgate:over30');
props.NXGATE_DAYS = JSON.stringify({ [ymd(1)]: { n: 10, g: 2, c: 0, h: {} } });
T('조용한 날은 없음', G('nxGate_briefLine_')() === '' && G('nxGate_siCand_')() === null);
console.log('넥스 답 검문 시험: 통과 ' + ok + ' · 실패 ' + bad);
process.exit(bad ? 1 : 0);
