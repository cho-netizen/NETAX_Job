#!/usr/bin/env node
// [2026-12-24] 가림 검사가 「보내는 길」에 실제로 걸려 있는지 — 가짜 바깥 호출(fetchAll)이 불렸는지로 본다. 이름·번호는 모두 지어낸 것.
//  node tools/free-gate-wire-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const GS = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(GS, f), 'utf8');
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n + (x ? ' — ' + x : '')); };
function mk(opt) {
  opt = opt || {};
  const sent = [], props = { GEMINI_API_KEY: 'x', ANTHROPIC_API_KEY: 'x', CLAUDE_API_KEY: 'x' };
  const ctx = { console, Utilities: { formatDate: () => '12-24 00:00', sleep() {} }, PropertiesService: { getScriptProperties: () => ({ getKeys: () => Object.keys(props), deleteProperty: (k) => { delete props[k]; }, getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
    UrlFetchApp: { fetchAll: (r) => { r.forEach((q) => sent.push(q)); return r.map(() => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: '[]' }] } }], content: [{ type: 'text', text: '답' }] }) })); } },
    ai_logDirect_() {} };
  vm.createContext(ctx);
  const code = rd('Code.js'); for (const n of ['CPF_SURNAME_', 'CPF_SURNAME2_']) { const m = new RegExp('^(?:var|const) ' + n + '\\s*=[^\\n]*', 'm').exec(code); if (m) vm.runInContext(m[0].replace(/^const/, 'var'), ctx); }
  for (const f of ['NameWords.js', 'FreeGate.js', 'SysAudit.js', 'Federation.js']) if (!(opt.skip || []).includes(f)) vm.runInContext(rd(f), ctx, { filename: f });
  if (!opt.skip) ctx.freeGateNames_ = () => (opt.names || ['구찬솔', '맹도윤']);
  return { ctx, sent };
}
const CLEAN = '1세대 1주택자가 상속받은 주택을 먼저 팔 때 비과세를 받을 수 있는지 근거 조문과 함께 답해 주세요.';
const BAD = { 전화: CLEAN + ' 연락처 010-0000-1234', 주민번호: CLEAN + ' 700101-' + '1000000', 이름: '의뢰인 구찬솔이 ' + CLEAN, 모르는이름: '양도인 남궁휘가 ' + CLEAN, 주소: CLEAN + ' 물건은 가나동 123-4 201호' };
{ const { ctx, sent } = mk(); const free = ctx.AI_REGISTRY_.find((e) => e.provider === 'gemini' && e.clientData === false), paid = ctx.AI_REGISTRY_.find((e) => e.provider === 'claude');
  t('무료 위원을 찾음', !!free);
  for (const k in BAD) { const r = ctx.aiAskMany_([free], BAD[k], 100)[0]; t('막음: ' + k, r && r.gate && !r.ok && !sent.length, JSON.stringify(r)); t('막은 까닭에 낱말을 안 실음: ' + k, !/구찬솔|남궁휘|0000|가나동/.test(r.error), r.error); }
  if (paid) { const r = ctx.aiAskMany_([free, paid], BAD.이름, 100); t('유료가 섞여도 모두 막음', r.length === 2 && r.every((x) => x.gate) && !sent.length); }
  let r = ctx.aiAskMany_([free], CLEAN, 100); t('멀쩡한 글은 나감', sent.length === 1 && r[0].ok, JSON.stringify(r)); sent.length = 0;
  const law = '소득세법 제89조(비과세 양도소득) ① 다음 각 호의 소득에 대해서는 양도소득에 대한 소득세를 과세하지 아니한다. 상속받은 주택으로 1년 이내에 양도하는 경우';
  const ids = [free.id];
  r = ctx.aiAskSlots_({ ids, head: CLEAN, law }); t('AI 회의 칸: 조문 붙여 나감', r.success && sent.length === 1, JSON.stringify(r)); sent.length = 0;
  r = ctx.aiAskSlots_({ ids, head: BAD.이름, law }); t('AI 회의 칸: 이름이면 막고 걸린 말을 알려 줌', r.error && /구찬솔/.test(r.error) && !sent.length, JSON.stringify(r));
  r = ctx.aiAskSlots_({ ids, head: CLEAN, law: law + ' 010-0000-1234' }); t('조문 자리에 번호를 숨겨도 막음', r.error && !sent.length);
  const m = ctx.sysAuditMaskClient_('기한을 확인한다.\n전화 010-0000-1234로 연락한다.'); t('지침 글은 걸린 곳만 가림', m.masked >= 1 && !m.blocked && !/0000-1234/.test(m.text), JSON.stringify(m));
  const files = [{ name: '가.md', role: 'bm', text: '# 가\n상속세 신고기한은 상속개시일이 속하는 달의 말일부터 6개월이다. 문의 010-0000-1234' }];
  const a = ctx.sysAuditRunAi_(files, ['가.md'], {}); t('밤 지침 점검이 끝까지 감', a.ran && sent.length === 1 && !/0000-1234/.test(sent[0].payload), a.status); }
{ const { ctx, sent } = mk({ names: [] }); const free = ctx.AI_REGISTRY_.find((e) => e.provider === 'gemini'); t('고객 이름을 못 읽으면 막음', ctx.aiAskMany_([free], CLEAN, 9)[0].gate && !sent.length); }
{ const { ctx, sent } = mk({ skip: ['NameWords.js', 'FreeGate.js'] }); const free = ctx.AI_REGISTRY_.find((e) => e.provider === 'gemini'); t('가림 검사가 없으면 막음', ctx.aiAskMany_([free], CLEAN, 9)[0].gate && !sent.length); t('없으면 지침도 안 보냄', ctx.sysAuditMaskClient_('가').blocked); }
console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
