#!/usr/bin/env node
// [2026-12-31] 사실조사팀 — 서류를 한 번에 읽어 넥스에게 사실만 건네기 · 맥 이름(NFD) 맞추기 · 0개일 때 가까운 이름. AI는 가짜 답(0원), 이름은 모두 가상
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8');
let bad = 0, good = 0; const ok = (c, t) => { if (c) good++; else { bad++; console.log('✗ ' + t); } };
const pick = (s, n) => { const i = s.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('없음 ' + n); const line = s.slice(i + 1, s.indexOf('\n', i + 1)); return /\}\s*(\/\/.*)?$/.test(line) && (line.match(/\{/g) || []).length === (line.match(/\}/g) || []).length ? line : s.slice(i + 1, s.indexOf('\n}', i + 1) + 2); };
let FILES = [], TEXT = {}, SV = {}, LED = { rows: {} }, sent = [], ans = null, teams = [], RV = '# 검토서\n결론';
const T0 = Date.parse('2026-12-30T10:00:00+09:00');
const ctx = vm.createContext({ console, JSON, Math, String, Number, Object, Array, RegExp, Date, DEFAULT_MODEL: 'S',
  caseProcNexAllFiles_: () => FILES, caseProcLoad_: () => JSON.parse(JSON.stringify(SV)), caseProcPatch_: (id, fn) => fn(SV), caseProcAiMask_: s => s, tc_docText_: f => TEXT[f.id] || '', ledgerLoad_: () => LED, ledgerLabel_: p => p, ledgerKbNorm_: () => '',
  caseProcAiText_: j => j, caseProcAiCall_: (m, s, t, msgs) => { sent.push({ m, t, q: msgs[0].content }); return ans(msgs[0].content); }, or_teams_: () => teams, or_aiFor_: (n, a) => ({ model: a === '클AP고' ? 'O' : a ? 'S' : '' }), cpNexReadMark_: (c, f) => { (SV.nexRead = SV.nexRead || {})[f.id] = { m: f.modified }; },
  nrTs_: s => Date.parse(s.replace(' ', 'T') + ':00+09:00'), DriveApp: { getFileById: () => ({ getBlob: () => ({ getDataAsString: () => RV }) }) } });
require('./org-seat-fix.js').put(ctx); vm.runInContext(src('NexFollow.js'), ctx);
['nfc_', 'nfcFile_', 'caseProcNexFindFile_', 'caseProcNexTidyFollow_', 'caseProcNexSimilar_'].forEach(n => vm.runInContext(pick(src('Code.js'), n), ctx));
['ledgerKbFind_', 'ledgerKbNear_'].forEach(n => vm.runInContext(pick(src('CaseLedger.js'), n), ctx));
const C = { id: 'c1', 사건명: '가상사건' }, F = (id, name, dir, o) => Object.assign({ id, name, dir: dir || '', modified: 5, size: 100 }, o);

// ① 이름 — 목록에서 본 그대로 부르면 찾는다
const nm = 'TalkFile_전입세대 확인서(가상시) (1).pdf'; FILES = [F('a', nm.normalize('NFD'), '제출자료'.normalize('NFD')), F('b', '상속세 신고서.pdf'), F('c', '상속세 신고서.pdf', '보고서'), F('d1', '가상갑-3.pdf', '제출자료', { modified: 1 }), F('d2', '가상갑-3.pdf', '제출자료', { modified: 9 }), F('e1', '계약서.pdf', '제출자료'), F('e2', '계약서.pdf', '제출자료', { size: 7 })];
const find = r => ctx.caseProcNexFindFile_(C, r);
ok((find('제출자료/' + nm) || {}).id === 'a' && (find(nm.normalize('NFD')) || {}).id === 'a', '맥 이름 파일을 못 찾음');
ok(find('상속세 신고서.pdf').여러개.includes('(사건 폴더 바로 아래)/상속세 신고서.pdf') && find('(사건 폴더 바로 아래)/상속세 신고서.pdf').id === 'b', '바로 아래 파일을 고를 길이 없음');
ok(find('제출자료/가상갑-3.pdf').id === 'd2', '같은 폴더·같은 이름·같은 크기에서 멈춤'); { const r = find('제출자료/계약서.pdf'); ok(r.여러개.includes('e2') && find('e2').id === 'e2', '크기가 다른 같은 이름을 번호로 못 고름'); }

// ② 사실조사 — 근거 없는 사실은 버리고, 한 번에 부르고, 두 번 읽지 않는다
const long = t => t + '\n' + '계약 일반 조항. '.repeat(120);
FILES = [F('p', '매매계약서.pdf', '제출자료'), F('q', '임대차계약서.pdf', '제출자료'), F('s', '메모.txt', '제출자료'), F('z', '사진스캔.pdf', '제출자료')];
TEXT = { p: long('매도인 가상갑 매매대금 금 500,000,000원'), q: long('임차인 가상을 보증금 금 30,000,000원'), s: '2채 보유' };
LED.rows = { price: { label: '양도가액', v: 480000000, state: '확정' }, q1: { label: '물을 것', v: '', state: '물어볼것' } };
ans = q => ({ won: 90, json: '```json\n' + JSON.stringify({ 서류: [{ 번호: 1, 종류: '매매계약서', 한줄: '가상갑이 팖', 사실: [{ 항목: '양도가액', 값: '5억', 근거: '매매대금 금 500,000,000원', 장부: '다름', 장부값: '4.8억' }, { 항목: '특약', 값: '지어냄', 근거: '잔금은 다음 달' }] }, { 번호: 2, 종류: '임대차계약서', 사실: [{ 항목: '보증금', 값: '3천만', 근거: '보증금 금 30,000,000원', 장부: '새것' }] }] }) + '\n```' });
let r = ctx.ffTool_(C, ['매매계약서.pdf', '임대차계약서.pdf', '메모.txt', '사진스캔.pdf', '없는것.pdf']);
ok(r.ok && sent.length === 1 && !sent[0].t && /양도가액 = 480000000/.test(sent[0].q), '서류를 한 번에·장부와 함께 보내지 않음 ' + sent.length);
ok(/장부와 다름\(장부: 4\.8억\)/.test(r.사실) && !/지어냄/.test(r.사실) && /버린 것 1개/.test(r.사실), '근거 없는 사실이 남음 ' + r.사실);
ok(/2채 보유/.test(r.사실) && !/2채 보유/.test(sent[0].q) && /글자를 읽지 못함/.test(r.사실) && r.못찾음.length === 1, '짧은 글·못 읽은 서류·못 찾은 이름');
ok(SV.nexRead.p && !SV.nexRead.z, '못 읽은 서류를 읽은 것으로 적음');
ctx.ffTool_(C, ['매매계약서.pdf', '임대차계약서.pdf']); ok(sent.length === 1, '같은 서류를 또 읽음'); FILES[0].modified = 6; ctx.ffTool_(C, ['매매계약서.pdf']); ok(sent.length === 2, '바뀐 서류를 다시 읽지 않음');
SV.ff = {}; ans = () => ({ error: '529' }); r = ctx.ffTool_(C, ['매매계약서.pdf']); ok(/file_read로 읽는다/.test(r.사실) && r.문제 === '529' && !SV.ff.p, '실패를 숨김');
ok(ctx.ffModel_() === 'S', '표시가 없을 때 기본 모델이 아님'); teams = [{ name: '사실조사팀', ai: '클AP고' }]; ok(ctx.ffModel_() === 'O', '업무분장표 표시를 따르지 않음');

// ③ 깨우기 전 갖추기 — 「압축파일 보냈습니다」면 풀린 서류까지, 글이 가리키는 장부 값, 검토서 전문
SV = { fileChanges: [{ id: 'p', at: '2026-12-30 10:05' }, { id: 'q', at: '2026-12-20 10:00' }, { id: 's', at: '2026-12-30 10:05', by: '넥스' }] }; ans = q => ({ won: 1, json: '{"서류":[{"번호":1,"종류":"계약서","사실":[]}]}' });
LED.rows.h = { label: '세대 주택 수', v: 2, state: '확정' };
let k = ctx.ffPack_(C, { sv: SV, files: FILES, cur: [], none: [], texts: [{ at: T0, t: '다른 가구원이 소유한 주택은 없습니다' }], review: { id: 'r', name: '종합검토서.md', dir: '보고서' } });
ok(k.files.map(f => f.id).join() === 'p' && /세대 주택 수 = 2 \(확정\)/.test(k.text) && /파일 번호 r · 전문/.test(k.text), '갖춰 줄 것이 빠짐 ' + k.files.map(f => f.id) + k.text.slice(0, 400));

// ④ 장부 사실 0개
LED = { rows: { 'g.spouse': { label: '동거 친족', v: '배우자', state: '확정' } }, kb: { facts: [{ id: 1, k: '동거인', v: '가상병', f: 'x' }, { id: 2, k: '취득 가액', v: '1억', f: 'y' }] } };
r = ctx.ledgerKbFind_(C, { find_kind: '동거친족' }); ok(r.찾음 === 0 && /동거 친족 = 배우자/.test(r.가까운것.장부칸.join()) && /되풀이하지/.test(r.안내), '0개일 때 길을 알려 주지 않음'); ok(ctx.ledgerKbFind_(C, { find_kind: '취득가액' }).찾음 === 1, '띄어쓰기 차이로 못 찾음');
console.log('\n' + (bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + good); process.exit(bad ? 1 : 0);
