// [2026-12-17] 서식 자동채움 시험 — gs-backend/SformFill.js를 가짜 사건 정보로 돌려 본다.
//  ① 칸 갈래 가르기 ② 사건 정보가 다 있는 가상 사건: 채움 칸은 모두 채워지는가 ③ 정보가 빈 가상 사건: 채움 칸은 모두 장부에 청하는가
//  ④ 616장 전체: 칸 표시 수·갈래별 수(그 밖 = 칸 지도가 아직 모르는 칸) ⑤ 관청 칸은 빈칸 · 사람 칸·셈 칸은 표시 그대로
// 돌리기: node tools/sform-fill-check.js        (--all 이면 서식마다 줄)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'gs-backend', 'SformFill.js'), 'utf8');
const RR = (a, b) => a + '-' + b; // 시험용 가짜 번호 — 저장소에 주민번호 모양 글자를 두지 않음(올리기 전 점검)
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('✗ ' + m); } };

function makeCtx(full) {
  const asked = [];
  const ctx = {
    console, asked,
    Utilities: { formatDate: () => '2026-12-17' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'TAX_AGENT_RRN_ENC' && full ? 'enc' : null), setProperty() {}, deleteProperty() {} }) },
    client_decryptRRN_: (e) => (e === 'enc' ? '7001011234567' : e === 'cenc' ? '8508081234560' : ''),
    client_encryptRRN_: (d) => 'enc',
    CLIENT_HEADERS: ['id', '성명', '전화번호', '구분', '사업자번호', '메모', '등록일', '수정일', '추가연락처', '주소', '주민등록번호암호화'],
    client_getSheets_: () => ({ clients: { getDataRange: () => ({ getValues: () => [ctx.CLIENT_HEADERS, ['C1', '홍길동', '010-1111-2222', '개인', full ? '123-45-67890' : '', '', '', '', '', '서울 종로구 세종대로 209', full ? 'cenc' : '']] }) } }),
    client_colMap_: (h) => { const o = {}; h.forEach((k, i) => o[k] = i); return o; },
    eumAdmSignPrefill0_: () => (full ? { success: true, name: '홍길동', birth: '1985.08.08', addr: '서울 종로구 세종대로 209', phone: '010-1111-2222', regNo: '850808-1******' } : { success: true, name: '홍길동', birth: '', addr: '', phone: '', regNo: '' }),
    poaAgent_: () => (full ? { name: '조종호', firm: '이음세무컨설팅', addr: '경기도 안양시 동안구 시민대로 273', phone: '031-000-0000', birth: '1970.01.01', bizNo: '112-36-31504', qual: '세무사' } : { name: '조종호', firm: '이음세무컨설팅', addr: '', phone: '', birth: '', bizNo: '112-36-31504', qual: '세무사' }),
    getTaxAgentSettings_: () => ({ taxAgentMgmtNo: full ? 'M-1234' : '' }),
    ledgerLoad_: () => ({ rows: full ? {
      '기준일': { v: '2026-06-15', state: '확정' }, 'a0.assetLocation': { v: '서울 강남구 테헤란로 1', state: '확정' }, 'a0.assetArea': { v: '84.9', state: '확정' },
      'a0.acquisitionDate': { v: '2019-03-20', state: '확정' }, 'a0.acquisitionPrice': { v: 400000000, state: '확정' }, 'c0.totalPrice': { v: 600000000, state: '확정' },
      'c0.buyer.name': { v: '김매수', state: '확정' }, 'c0.buyer.address': { v: '부산 해운대구 1', state: '확정' }, 'c0.buyer.regNo': { v: RR('900101', '1234567'), state: '확정' },
      'seller.name': { v: '홍길동', state: '확정' }, 'g.giftDonorName': { v: '홍아버지', state: '확정' }, 'g.giftDonorAddress': { v: '서울 중구 1', state: '확정' }, 'g.giftDonorRegNo': { v: RR('500101', '1234567'), state: '확정' },
      'i.deceasedName': { v: '홍할아버지', state: '확정' }
    } : {} }),
    ledgerAsk_: (cid, o) => { asked.push(o); return { ok: true }; }
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return ctx;
}
const C = { id: 'K1', 고객ID: 'C1', 고객명: '홍길동', 사건명: '홍길동 양도', 세목: '양도', 업무유형: '신고', 기준일: '2026-06-15', 법정일: '2026-08-31' };

// ① 갈래
{
  const x = makeCtx(true);
  const k = (n) => x.sfClassify_(n);
  t(k('접수번호').kind === 'office', '접수번호 = 관청');
  t(k('신청인 (양도자) 성명').field === 'name' && k('신청인 (양도자) 성명').party === 'seller', '신청인(양도자) 성명 = 양도인 성명');
  t(k('세무대리인 주민등록번호').party === 'agent' && k('세무대리인 주민등록번호').field === 'regNo', '세무대리인 주민번호 = 대리인');
  t(k('근로자 성명').kind === 'person', '근로자 성명 = 사람이 적음');
  t(k('쟁점').kind === 'write', '쟁점 = 서술');
  t(k('양도소득금액').kind === 'derive', '금액 = 셈');
  t(k('작성일').field === 'today', '작성일 = 오늘');
}
// ② 정보가 다 있는 사건
{
  const x = makeCtx(true);
  const md = ['| **성명** | ⚠[확인필요: 신청인 성명] | **주민등록번호** | ⚠[확인필요: 신청인 주민등록번호] |',
    '| **주소** | ⚠[확인필요: 신청인 주소] | **전화번호** | ⚠[확인필요: 전화번호] |',
    '| **대리인 성명** | ⚠[확인필요: 세무대리인 성명] | **대리인 주민등록번호** | ⚠[확인필요: 세무대리인 주민등록번호] |',
    '| **관리번호** | ⚠[확인필요: 세무대리인 관리번호] | **소재지** | ⚠[확인필요: 소재지] |',
    '| **양수인** | ⚠[확인필요: 양수인 성명] | **양도일** | ⚠[확인필요: 양도일] |',
    '| **양도가액** | ⚠[확인필요: 양도가액] | **접수번호** | ⚠[확인필요: 접수번호] |',
    '| **소재지(2)** | ⚠[확인필요: 소재지 (2)] | **서명** | ⚠[확인필요: 신고인 서명] |'].join('\n');
  const r = x.sfFill_(md, C, { form: '시험', ask: true });
  t(r.md.includes('| 홍길동 |') && r.md.includes('8508081234560'.slice(0, 6) + '-1234560'), '신청인 성명·주민번호 전부');
  t(r.md.includes(RR('700101', '1234567')), '세무대리인 주민번호 채움(세무사님 「대리인정보도 채워도 된다」)');
  t(r.md.includes('M-1234') && r.md.includes('조종호'), '대리인 관리번호·성명');
  t(r.md.includes('서울 강남구 테헤란로 1') && r.md.includes('김매수') && r.md.includes('2026. 6. 15.') && r.md.includes('600,000,000'), '자산·양수인·날짜·금액 모양');
  t(!r.md.includes('확인필요: 접수번호'), '관청 칸은 빈칸');
  t(r.md.includes('⚠[확인필요: 신고인 서명]'), '서명 칸은 표시 그대로');
  t(r.md.includes('⚠[확인필요: 소재지 (2)]') && !x.asked.length, '둘째 자산 칸은 값이 없으면 표시만(묻지 않음) · 다 있는 사건은 물을 것 0');
}
// ③ 정보가 빈 사건 — 채움 칸은 장부에 청한다
{
  const x = makeCtx(false);
  const md = '| ⚠[확인필요: 신청인 주소] | ⚠[확인필요: 세무대리인 전화번호] | ⚠[확인필요: 세무대리인 주민등록번호] | ⚠[확인필요: 소재지] | ⚠[확인필요: 양수인 성명] | ⚠[확인필요: 양도소득금액] |';
  const r = x.sfFill_(md, Object.assign({}, C, { 기준일: '' }), { form: '시험', ask: true });
  const paths = x.asked.map(a => a.path);
  t(paths.includes('sf.client.addr') && paths.includes('sf.agent.phone') && paths.includes('sf.agent.regNo') && paths.includes('a0.assetLocation') && paths.includes('c0.buyer.name'), '빠진 정보 다섯 모두 장부에 청함: ' + paths.join(','));
  t(!paths.some(p => /양도소득금액/.test(p)) && r.left.derive.length === 1, '셈 칸은 장부에 묻지 않고 셈 목록으로');
  t(x.asked.every(a => /서식 「시험」 칸/.test(a.question)), '물음 글에 서식·칸 이름');
}
// ③-2 토지·건물 면적 — 장부 자산 면적 하나를 두 칸에 같이 넣지 않는다
{
  const md = '| **면적 토지** | ⚠[확인필요: 면적 (㎡) 토지] | **면적 건물** | ⚠[확인필요: 면적 (㎡) 건물] |';
  const x = makeCtx(true); // 자산 종류 모름(토지+건물) — 둘 다 따로 청함
  const r = x.sfFill_(md, C, { form: '시험', ask: true });
  const p = x.asked.map(a => a.path);
  t(!r.md.includes('84.9') && p.includes('sf.a0.토지면적') && p.includes('sf.a0.건물면적'), '토지+건물 자산: 두 면적 칸 모두 따로 청함 ' + p.join(','));
  const y = makeCtx(true); const L = y.ledgerLoad_(); L.rows['a0.assetKind'] = { v: 'land', state: '확정' }; y.ledgerLoad_ = () => L;
  const r2 = y.sfFill_(md, C, { form: '시험', ask: true });
  t((r2.md.match(/84\.9/g) || []).length === 1 && /면적 토지\*\* \| 84\.9/.test(r2.md) && y.asked.some(a => a.path === 'sf.a0.건물면적'), '토지 자산: 토지 칸만 장부 면적, 건물 칸은 청함');
}
// ④ 616장 전체
{
  const dir = path.join(root, 'gs-backend', 'templates', '보고서'), x = makeCtx(true);
  const sum = { forms: 0, keys: 0, fill: 0, filled: 0, office: 0, derive: 0, write: 0, person: 0, other: 0, missing: 0 }; const miss = {};
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.md')) continue; const md = fs.readFileSync(dir + '/' + f, 'utf8'); if (!/<!--\s*서식표/.test(md)) continue;
    x.asked.length = 0; const r = x.sfFill_(md, C, { ask: false }); sum.forms++; sum.keys += r.total; sum.filled += r.filled.length; sum.office += r.office;
    ['derive', 'write', 'person', 'other', 'missing'].forEach(k => sum[k] += r.left[k].length);
    r.left.missing.forEach(k => miss[k] = (miss[k] || 0) + 1);
    if (process.argv.includes('--all')) console.log(f, r.요약);
  }
  console.log('616장 전체:', JSON.stringify(sum));
  const top = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 15); if (top.length) console.log('정보가 다 있는 사건에서도 못 채운 채움 칸(상위):', top.map(x => x[0] + '×' + x[1]).join(' / '));
  t(sum.forms >= 600, '서식표 600장 넘게 읽음(' + sum.forms + ')');
}
console.log((bad ? '✗' : '✓') + ' 통과 ' + ok + ' / 실패 ' + bad);
process.exitCode = bad ? 1 : 0;
