// [2027-01-01] 검토서 → 제미나이 전용창 시험 — 가짜 드라이브·지어낸 검토서로 「가린 글 마련 → 답 되돌리기 → 사건에 저장」을 끝까지. 바깥으로 아무것도 보내지 않는다.
// 쓰는 법: node tools/gem-send-check.js [--text]  (--text = 제미나이에 갈 글을 보여 준다)
const fs = require('fs'), vm = require('vm'), path = require('path'), G = path.join(__dirname, '..', 'gs-backend');
const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8');
const c = { console: { log() {}, error() {} }, Utilities: { formatDate: () => '2027-01-01 13:00' } }; vm.createContext(c);
const pick = (re) => { const m = re.exec(code); if (!m) throw new Error('못 찾음 ' + re); return m[0].replace(/^const /, 'var '); };
vm.runInContext([/^(?:var|const) CPF_SURNAME_ = .*$/m, /^(?:var|const) CPF_SURNAME2_ = .*$/m, /^const REPORT_SFORM_LABELS_ = .*$/m].map(pick).join('\n')
  + '\n' + pick(/^const REPORT_KINDS_ = \[[\s\S]*?^\]\.concat\(.*$/m) + '\n' + pick(/^function reportKindOf_\(x\) \{[\s\S]*?^\}/m), c);
['NameWords.js', 'FreeGate.js', 'GemHow.js', 'GemMask.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8').replace(/^(const|let) /gm, 'var '), c));
// 가짜 드라이브
let files = {}, seq = 0, store = null, logs = [];
const F = (name, text) => { const id = 'f' + (++seq); files[id] = { id, name, text, t: seq }; return id; };
const wrap = (x) => ({ getId: () => x.id, getName: () => x.name, getLastUpdated: () => new Date(x.t), getBlob: () => ({ getDataAsString: () => x.text }) });
const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => wrap(a[i++]) }; };
const dir = { getFiles: () => iter(Object.values(files)), getFilesByName: (n) => iter(Object.values(files).filter((x) => x.name === n)) };
Object.assign(c, {
  job_findCase_: (id) => (id === 'c1' || id === 'c2' ? { id, 폴더ID: 'D' } : null), DriveApp: { getFolderById: () => ({}) }, reportFolderOf_: () => dir,
  readFileIfExists_: (d, n) => { const x = Object.values(files).find((y) => y.name === n); return x ? x.text : null; },
  toolSaveFileToFolder: (p, n, t) => { const x = Object.values(files).find((y) => y.name === n); if (x) x.text = t; else F(n, t); return { success: true }; },
  caseProcLog_: (id, e) => logs.push(e), withLock_: (ms, fn) => fn(), freeGateNames_: () => ['한도윤', '서지안', '박서준'],
  sv_readJson_: () => (store ? { j: JSON.parse(store) } : null), sv_writeJson_: (n, j) => { store = JSON.stringify(j); }
});
let ok = 0, bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗ ' + n, a); } }, t = (n, v) => eq(n, !!v, true);
const DOC = `# 종합검토서

## 1. 사실
- 의뢰인 한도윤은 배우자 서지안과 함께 산다. 세대원은 둘이다.
- 한도윤은 2016. 4. 12. 서울 마포구 성산동 123-45 아파트를 6억 2천만원에 취득하여 2026. 11. 30. 18억원에 윤태호에게 양도하였다.
- 취득 당시 조정대상지역이 아니었다. 거주기간은 2019. 3. 1.부터 2022. 2. 28.까지 3년이다.
- 서지안은 2021. 8. 20. 경기 용인시 수지구 풍덕천동 77-1 오피스텔을 3억원에 취득하여 (주)한빛테크에 사무실로 임대 중이다. 전입한 사람은 없다.

## 2. 검토
- 오피스텔은 업무용이므로 주택으로 보지 않는다. 따라서 1세대 1주택 비과세(소득세법 §89①3호)를 적용한다.
- 양도차익 11억 8천만원 가운데 12억원 초과분은 3억 9,333만원이다.
- 장기보유특별공제는 보유 10년 40%, 거주 3년 12%를 합한 52%를 적용한다.

## 3. 결론
- 1세대 1주택 고가주택으로 신고한다. 과세대상 양도소득금액은 1억 8,880만원이다.
`;
const id = F('종합검토서.md', DOC); F('개별검토서_자경감면.md', DOC.replace('18억', '17억')); F('제미나이의견_옛것.md', 'x'); F('신고서.pdf', 'x');
files[id].t = 99;
const r = c.gk_({ action: 'gk_ready', caseId: 'c1' });
if (process.argv.includes('--text')) { console.log(r.send || r); process.exit(); }
t('가린 글이 나옴', r.success && r.ok); eq('가장 새 검토서를 고름', r.doc.name, '종합검토서.md'); t('원래 이름은 화면에 안 보냄', r.n > 3 && !/한도윤|서지안/.test(JSON.stringify(r)));
t('이름·주소·회사가 안 나감', !/한도윤|서지안|윤태호|성산동|풍덕천|한빛테크|123-45|77-1/.test(r.send)); t('금액·날짜·조문은 그대로', /18억원/.test(r.send) && /2026\. 11\. 30\./.test(r.send) && /§89\(1\)3호/.test(r.send));
t('시키는 말과 검토서가 차례로', r.send.indexOf('[사건 ') === 0 && r.send.indexOf('반박하라') > 0 && r.send.indexOf('반박하라') < r.send.indexOf('## 1. 사실'));
const code1 = /\[사건 (\w+)/.exec(r.send)[1], tag = (w) => { const m = JSON.parse(store).cases.c1.map, k = Object.keys(m).find((x) => m[x].w.join().indexOf(w) >= 0); return code1 + k; };
// 저장
const ans = '### 1. 오피스텔의 주택 여부\n- ' + tag('서지안') + '이 가진 오피스텔을 임차인이 주거로 쓰면 2주택이다.\n\n| 볼 것 | 까닭 |\n| --- | --- |\n| 전입 | 확인 필요 |';
const s = c.gk_({ action: 'gk_save', caseId: 'c1', fileId: id, answer: ans, mode: 'Carbon' }); t('저장됨', s.success); t('이름이 돌아옴', /서지안이 가진/.test(s.text));
const sv = () => Object.values(files).find((x) => x.name === '제미나이의견_종합검토서.md').text; t('파일에 적힘', /^# 제미나이 의견/.test(sv()) && /## 2027-01-01 13:00 · Carbon/.test(sv()) && /\| 전입 \|/.test(sv())); eq('검토서는 그대로', files[id].text, DOC); eq('작업 기록 한 줄', logs.length, 1);
c.gk_({ action: 'gk_save', caseId: 'c1', fileId: id, answer: '두 번째 의견입니다. 결론은 그대로 두어도 됩니다.', mode: 'Carbon' }); t('새 의견이 위, 옛 의견도 남음', sv().indexOf('두 번째') < sv().indexOf('오피스텔의 주택') && (sv().match(/^# 제미나이/gm) || []).length === 1);
// 막을 것
const oth = code1 === 'Q55' ? 'Q56' : 'Q55';
t('다른 사건 이름이 섞이면 저장 안 함', !c.gk_({ action: 'gk_save', caseId: 'c1', fileId: id, answer: oth + '사람1은 2주택자이므로 비과세가 안 됩니다.' }).success); t('없는 이름이 섞이면 저장 안 함', !c.gk_({ action: 'gk_save', caseId: 'c1', fileId: id, answer: code1 + '사람99는 2주택자이므로 비과세가 안 됩니다.' }).success);
t('빈 답은 저장 안 함', !c.gk_({ action: 'gk_save', caseId: 'c1', fileId: id, answer: '  ' }).success); t('이름표 없는 사건은 저장 안 함', !c.gk_({ action: 'gk_save', caseId: 'c2', fileId: id, answer: '이 답은 이름표가 없는 사건의 답입니다. 저장되면 안 됩니다.' }).success);
t('다른 폴더 파일은 거절', !c.gk_({ action: 'gk_ready', caseId: 'c1', fileId: 'zzz' }).success); t('없는 사건은 거절', !c.gk_({ action: 'gk_ready', caseId: 'none' }).success);
const g = F('개별검토서_고발.md', DOC + '\n조세범 처벌법에 따라 고발된 사건이다.'); let q = c.gk_({ action: 'gk_ready', caseId: 'c1', fileId: g }); t('고발 사건은 글이 안 나옴', q.success && !q.ok && !q.send && q.stop.length);
q = c.gk_({ action: 'gk_ready', caseId: 'c1', fileId: g, allow: q.stop }); t('대표가 풀면 나옴', q.ok && q.send);
const L = F('개별검토서_긴것.md', '가'.repeat(60001)); q = c.gk_({ action: 'gk_ready', caseId: 'c1', fileId: L }); t('너무 긴 글은 막음', !q.ok && /너무 깁니다/.test(q.why));
console.log((bad ? '✗ 실패 ' + bad + ' · ' : '✓ ') + '통과 ' + ok); process.exit(bad ? 1 : 0);
