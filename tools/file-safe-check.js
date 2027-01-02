#!/usr/bin/env node
// [2027-01-02 성능정비 09] 받은 파일 검사 시험 — 올리기 전 점검(change-check.js)이 저절로 돌린다. 지어낸 파일만 쓰고 실제로 실행되는 내용은 없다.
//  ① 실행 파일·이름 속이기·매크로·압축 안 실행 파일 가르기 ② 멀쩡한 서류(은행 웹 엑셀·머리말 앞에 글이 붙은 PDF 등)는 그대로
//  ③ 저장하는 자리 다섯과 서류 읽는 AI마다 이어져 있는지 ④ 이음챗·메일 저장을 실제 함수로 돌려 보기
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(R, f), 'utf8').replace(/\r\n/g, '\n');
const bad = []; let n = 0; const ok = (c, m) => { n++; if (!c) bad.push(m); };
const cut = (f, name) => { const s = rd(f), i = s.search(new RegExp('^function ' + name + '\\(', 'm')); if (i < 0) throw new Error('함수를 못 찾음: ' + name); return s.slice(i, s.indexOf('\n}', i) + 2); };
const sg = (b) => Array.from(b).map((x) => (x > 127 ? x - 256 : x)), B = (s) => Buffer.from(s, 'latin1');
const U = { newBlob: (x, mime, name) => ({ x, mime, name, getDataAsString: () => Buffer.from(x.map((v) => v & 255)).toString('latin1') }), base64Decode: (s) => sg(Buffer.from(s, 'base64')) };
const C = vm.createContext({ Utilities: U, console, Math, JSON, String, Number, Array, RegExp, Date });
vm.runInContext(rd('FileSafe.js'), C);

// 지어낸 파일
const zip = (names) => { const u16 = (v) => String.fromCharCode(v & 255, v >> 8); return 'PK\x03\x04' + '\0'.repeat(26) + names.map((x) => { const b = Buffer.from(x).toString('latin1'); return 'PK\x01\x02' + '\0'.repeat(24) + u16(b.length) + '\0'.repeat(16) + b; }).join(''); };
const ole = (x) => '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1' + '\0'.repeat(500) + Array.from(x).join('\0') + '\0';
const exe = 'MZ' + '\0'.repeat(58) + '\x80\0\0\0' + '\0'.repeat(64) + 'PE\0\0';
const see = (name, s) => C.fsafeLook_(name, sg(B(s))).kind;
[
  ['계약서.exe', 'x', 'run'], ['계약서.pdf.exe', 'x', 'run'], ['계약서.exe. ', 'x', 'run'], ['계약\u202efdp.hwp', 'x', 'run'], ['바로가기.lnk', 'x', 'run'],
  ['계약서.pdf', exe, 'run'], ['엑셀.xlsx', exe, 'run'], ['사진.jpg', 'L\0\0\0\x01\x14\x02\0', 'run'], ['사진.png', '\x7fELF', 'run'],
  ['계약서.pdf', '<!DOCTYPE html><html>', 'diff'], ['사진.jpg', ' <svg xmlns', 'diff'], ['계약서.pdf', zip(['a.txt']), 'diff'],
  ['자료.zip', zip(['등본.pdf', '폴더/설치.exe']), 'zip'], ['자료.zip', zip(['등본.pdf', '계약서.hwp']), ''],
  ['장부.xlsx', zip(['xl/workbook.xml', 'xl/vbaProject.bin']), 'warn'], ['장부.xlsx', zip(['xl/workbook.xml']), ''],
  ['장부.xls', ole('_VBA_PROJECT'), 'warn'], ['장부.xls', ole('Workbook'), ''], ['서식.hwp', ole('BIN0001.eps'), 'warn'], ['서식.hwp', ole('BIN0001.png'), ''],
  ['동작.pdf', '%PDF-1.7 /S /Launch /F', 'warn'],
  ['거래내역.xls', '<html><table><tr><td>입금', ''], ['거래내역.xls', '<?xml version="1.0"?>', ''], ['등본.pdf', '%PDF-1.4 본문', ''], ['옛것.pdf', 'HEADER LINE\n%PDF-1.4', ''],
  ['잠긴문서.pdf', '<## DRM', ''], ['사진.jpg', '\xff\xd8\xff\xe0', ''], ['이름다름.png', '\xff\xd8\xff\xe0', ''], ['메모.txt', 'MZ세대 상담', ''], ['메모.txt', '', ''], ['서식.hwpx', zip(['Contents/section0.xml']), '']
].forEach(([name, s, want]) => { const k = see(name, s); ok(k === want, '「' + name + '」 판정 ' + (k || '그대로') + ' ≠ ' + (want || '그대로')); });
const big = Buffer.alloc(10 * 1024 * 1024, 65); big.write('%PDF-1.7'); const t = Date.now(); ok(C.fsafeLook_('큰것.pdf', sg(big)).kind === '' && Date.now() - t < 3000, '10MB 검사가 3초를 넘거나 틀림');

// 이어져 있는지
[['EumChat.js', 'eumUpload_'], ['Standalone.js', 'sfUnzipToFolder_'], ['Standalone.js', 'sfMailSave_'], ['Code.js', 'caseProcUnzipAll_']].forEach(([f, x]) => { const s = cut(f, x), a = s.indexOf('fsafeLook_('), b = s.search(/\.createFile\(/); ok(a > 0 && a < b, f + ' ' + x + ' — 저장하기 전에 검사하지 않음'); });
ok(/fsafeRunName_\(body\.name\)[^\n]*return[\s\S]{0,400}newBlob\(bytes, mimeType, body\.name\)/.test(rd('Code.js')), '화면 올리기가 실행 파일을 안 거름');
[['AiLeadLive.js', 'caseProcAiCall_'], ['CrossCheck.js', 'cxCallAi_'], ['Consult.js', 'consult_sumPrompt_']].forEach(([f, x]) => ok(cut(f, x).includes('docGuard_()'), f + ' ' + x + ' — 자료 속 지시 무시가 없음'));
ok((cut('CrossCheck.js', 'cxCallAi_').match(/CX_AI_SYSTEM_ \+ docGuard_\(\)/g) || []).length === 2, '쟁점 묻기 두 갈래 중 하나에 자료 속 지시 무시가 없음');

// 앞으로 새로 만드는 자리도 — 메일 첨부·압축에서 꺼내 저장하는 함수는 검사를, AI에 글을 보내는 함수는 「자료 속 지시 무시」를 지나야 한다
//  빼는 것: callClaude·nxChatRound류(넥스 대화창 — Code.js 「자료 속 지시 무시」가 따로), 고객 글이 아닌 것만 보내는 함수
const AI_OK = /자료 속 지시 무시|docGuard_\(\)/, aiBare = [];
fs.readdirSync(R).filter((f) => /\.js$/.test(f)).forEach((f) => { const s = rd(f), a = [...s.matchAll(/^function ([A-Za-z0-9_]+)\(/gm)]; a.forEach((m, i) => { const b = s.slice(m.index, i + 1 < a.length ? a[i + 1].index : s.length);
  if (/\.createFile\(/.test(b) && /\.getAttachments\(|[uU]nzip_?\(/.test(b)) ok(/fsafeLook_\(/.test(b), f + ' ' + m[1] + ' — 바깥에서 받은 파일을 검사 없이 저장함(FileSafe.js fsafeLook_을 지날 것)');
  if (/anthropic\.com\/v1\/messages'/.test(b) && !AI_OK.test(b)) aiBare.push(m[1]); }); });
// 넥스 대화창은 바로 아래에서 따로 봄 · 상담 요약은 consult_sumPrompt_ 안에 있음 · 밤 지침 점검은 우리 지침만 · 세액 검산은 숫자만 · 홈페이지 글은 우리 글만 · 답 줄이기는 넥스 답만(도구 없음)
const AI_SKIP = ['callClaude', 'consult_sttSummarize_', 'runNightlySystemAudit', 'aiCrossCheck_', 'hpost_outWrite_', 'nxGateAi_'];
ok(aiBare.every((x) => AI_SKIP.includes(x)), '자료 속 지시 무시가 없는 AI 부르기: ' + aiBare.filter((x) => !AI_SKIP.includes(x)).join(', '));
ok(/자료 속 지시 무시/.test(rd('Code.js')), '넥스 대화창의 자료 속 지시 무시가 사라짐');
// 밤 점검 — 링크로 열리는 파일
{ const P = {}; let pub = [['a'.repeat(20), '명함']]; const iter = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => { const x = l[i++]; return { getId: () => x[0], getName: () => x[1] }; } }; };
  C.DriveApp = { searchFiles: () => iter(pub), searchFolders: () => iter([]) }; C.PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => P[k] || null, setProperty: (k, v) => { P[k] = v; } }) };
  const a = C.fsafePublic_(); pub.push(['b'.repeat(20), '등본.pdf']); const b = C.fsafePublic_(), c = C.fsafePublic_();
  ok(a.처음 && !a.새것.length && b.새것.length === 1 && b.새것[0].이름 === '등본.pdf' && !c.새것.length, '링크로 열리는 파일 새것 가르기가 틀림');
  ok(rd('LongRun.js').includes('fsafePublic_()'), '밤 점검이 링크로 열리는 파일을 안 봄'); }

// 실제 함수로 — 이음챗·메일
const made = []; const folder = { createFile: (b) => { made.push(b.name); return { getId: () => 'F' + made.length, getName: () => b.name }; }, getFilesByName: () => ({ hasNext: () => false }) };
const sheetAdd = [];
Object.assign(C, { eumSafeName_: (x) => String(x), EUM_MAX_B64_: 1e9, EUM_OK_EXT_: /\.(pdf|xlsx?|zip|hwp)$/i, eumUpFull_: () => null, eumRoom_: () => ({ sh: 1, room: { 고객ID: 'c', 메모: '{}' } }), eumAskBlocked_: () => false, EUM_ASK_BLOCK_MSG_: '', eumCasesOf_: () => ({ own: [] }),
  eumDocsFind_: () => null, eumLooseFolder_: () => folder, withLockStrict_: (ms, f) => f(), eumRows_: () => ({ rows: [], sh: 1 }), EUM_M_: '', EUM_MH_: [], EUM_R_: '', EUM_RH_: [], eumNow_: () => 1, eumId_: () => 'm1', eumRand_: () => 'r', eumJson_: (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } },
  eumAdd_: (a, b, row) => sheetAdd.push(row), eumPut_() {}, eumRoomMemo_: () => ({}), eumCount_() {}, DriveApp: { getFolderById: () => folder },
  GmailApp: { getMessageById: () => ({ getAttachments: () => [['안내.pdf', '%PDF-1.4'], ['설치.exe', 'x'], ['장부.xlsm', zip(['xl/vbaProject.bin'])]].map(([nm, s]) => ({ getName: () => nm, getSize: () => s.length, getBytes: () => sg(B(s)), copyBlob: () => ({ setName: (x) => ({ name: x }) }) })) }) } });
vm.runInContext(cut('EumChat.js', 'eumUpload_') + '\n' + cut('Standalone.js', 'sfMailSave_'), C);
const up = (name, s) => C.eumUpload_({ pid: 'p' }, { name, b64: B(s).toString('base64') });
ok(!up('계약서.pdf', exe).ok && !up('자료.zip', zip(['a.exe'])).ok && !up('계약서.pdf', '<html>').ok && made.length === 0, '이음챗이 위험한 파일을 저장함');
ok(up('계약서.pdf', '%PDF-1.4').ok && made.length === 1 && !JSON.parse(sheetAdd[0].파일)[0].warn, '이음챗이 멀쩡한 파일을 못 받음');
ok(up('장부.xls', ole('_VBA_PROJECT')).ok && /매크로/.test(JSON.parse(sheetAdd[1].파일)[0].warn), '이음챗 매크로 주의 표시가 없음');
made.length = 0; const ms = C.sfMailSave_({ messageId: 'x', folderId: 'f' });
ok(!ms.error && made.join() === '안내.pdf,장부.xlsm' && /설치\.exe/.test(ms.blocked.join()) && /매크로/.test(ms.caution.join()), '메일 첨부 저장: ' + JSON.stringify(ms));

// 1만 개를 쉬지 않고 보낼 때 — 한 분 150개, 모두 600개에서 멈추고 알림은 한 번씩, 닿은 뒤에는 세지 않는다
{ const cnt = {}, cache = {}, tell = []; let bumps = 0;
  Object.assign(C, { eumDayBump_: (g, k) => { bumps++; return (cnt[g + k] = (cnt[g + k] || 0) + 1); }, eumDayKey_: () => 'd', tg_sys_: (x) => tell.push(x), eumRoom_: (p) => ({ room: { 이름: p } }), CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; } }) } });
  vm.runInContext('var EUM_UP_DAY_ = 150, EUM_UP_DAY_ALL_ = 600;\n' + cut('EumChat.js', 'eumUpFull_'), C);
  const send = (p) => { let k = 0; for (let i = 0; i < 10000; i++) if (!C.eumUpFull_(p)) k++; return k; };
  ok(send('가') === 150 && tell.length === 1 && bumps < 400, '한 분 1만 개: 150개에서 안 멈추거나 알림·셈이 되풀이됨');
  const rest = ['나', '다', '라', '마', '바'].map(send).reduce((a, b) => a + b, 0); ok(rest === 450 && tell.some((x) => /600개/.test(x)), '모두 합쳐 600개에서 안 멈춤: ' + rest); }
ok(/EUM_UP_DAY_ = 150, EUM_UP_DAY_ALL_ = 600/.test(rd('EumChat.js')) && cut('EumChat.js', 'eumUpload_').includes('eumUpFull_('), '파일 수 한도가 이어져 있지 않음');
console.log(bad.length ? '실패 ' + bad.length + '/' + n + '\n - ' + bad.join('\n - ') : '받은 파일 검사 통과 ' + n + '개'); process.exit(bad.length ? 1 : 0);
