// [2026.12.24] 오피스텔·상업용 건물 기준시가 조회 — 세무사님 「오피스텔 기준시가 파일을 넥스 조회 도구로 넣어라」
// 근거: 상증법 §61①3호·시행령 §50③, 소득세법 §99①1호다목·시행령 §164⑩, 국세청 고시 제2025-38호(2026.1.1. 시행) — 드라이브엔 해마다 1.1. 시행분(2005~)을 고시연도 폴더로 둠, 평가기준일·양도일이 든 해의 고시로 찾음
//   제5조① 호별 기준시가 = 호별 단위면적(㎡)당 고시가액 × 건물면적(공부상 전용면적 + 공용면적)
// 자료: 공공데이터포털 「국세청_상업용건물 오피스텔 기준시가」 파일(오픈API 없음)을 tools/officetel-price-build.js로
//   시군구(법정동코드 앞 5자리)마다 나눠 드라이브 「0 NETAX/업무관리자/_오피스텔기준시가/<고시연도>/<시군구>.json.gz」에 둔다
//   — 전국 약 250만 호라 job 서버(10MB 한도)에 못 넣는다. 고시 대상 건물만 있다(고시 제4조 — 아닌 건물은 일반건물 계산).
// 같은 입구: 화면 공시가격 조회(lookupOfficialPrice priceKind 'officetel')·넥스 도구 lookup_official_price 가 함께 쓴다.

var OFCP_DIR_ = '_오피스텔기준시가';

function ofcpYearFolders_() {
  var c = CacheService.getScriptCache(), s = c.get('ofcp_years1');
  if (s) return JSON.parse(s);
  var sub = function (f, n) { var it = f && f.getFoldersByName(n); return it && it.hasNext() ? it.next() : null; };
  var top = sub(sub(getNetaxRootFolder_(), '업무관리자'), OFCP_DIR_), out = {};
  if (top) { var it = top.getFolders(); while (it.hasNext()) { var f = it.next(); if (/^\d{4}$/.test(f.getName())) out[f.getName()] = f.getId(); } }
  try { c.put('ofcp_years1', JSON.stringify(out), 21600); } catch (e) { }
  return out;
}
function ofcpFileId_(yearFolderId, name) {
  var c = CacheService.getScriptCache(), ck = 'ofcp_f1|' + yearFolderId + '|' + name, s = c.get(ck);
  if (s != null) return s;
  var it = DriveApp.getFolderById(yearFolderId).getFilesByName(name), id = it.hasNext() ? it.next().getId() : '';
  try { c.put(ck, id, 21600); } catch (e) { }
  return id;
}
// 그해 파일에 든 시도 코드(앞 2자리) — _색인.json의 시군구 목록에서. 못 읽으면 null(이때는 예전 안내 그대로)
function ofcpSidoList_(yearFolderId) {
  var c = CacheService.getScriptCache(), ck = 'ofcp_sd1|' + yearFolderId, s = c.get(ck);
  if (s != null) return s ? s.split(',') : null;
  var out = null;
  try {
    var id = ofcpFileId_(yearFolderId, '_색인.json');
    if (id) {
      var idx = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')), m = {};
      Object.keys(idx.시군구 || {}).forEach(function (g) { m[String(g).slice(0, 2)] = 1; });
      out = Object.keys(m).sort();
      if (!out.length) out = null;
    }
  } catch (e) { out = null; }
  try { c.put(ck, out ? out.join(',') : '', 21600); } catch (e) { }
  return out;
}
// 고시연도 고르기 — 고시는 그해 1월 1일 이후 상속개시·증여·양도분부터 적용(고시 부칙 제2조). 기준일(또는 연도)이 든 해 이하 중 가장 늦은 판.
function ofcpPickYear_(years, stdr) {
  var want = String(stdr || '').slice(0, 4), have = Object.keys(years).sort();
  if (!have.length) return '';
  if (!/^\d{4}$/.test(want)) return have[have.length - 1];
  var pick = ''; have.forEach(function (y) { if (y <= want) pick = y; });
  return pick;
}
function ofcpNorm_(s) { return String(s == null ? '' : s).replace(/\s+/g, '').replace(/(동|호|층)$/, '').replace(/^0+(?=\d)/, '').toUpperCase(); }

// body: {pnu} 또는 {admCd, mtYn, lnbrMnnm, lnbrSlno} · dong · ho · floor · buildingName · stdrYear(기준연도 또는 기준일 YYYY-MM-DD)
function handleLookupOfficetelPrice(body) {
  body = body || {};
  var pnu = String(body.pnu || '').trim();
  if (!pnu && body.admCd) pnu = assemblePnu_(body.admCd, body.mtYn, body.lnbrMnnm, body.lnbrSlno);
  if (!/^\d{19}$/.test(pnu)) return { error: '소재지(지번)가 필요합니다 — 먼저 주소 검색으로 지번을 고르세요(search_address 결과의 admCd·mtYn·lnbrMnnm·lnbrSlno).' };
  var years = ofcpYearFolders_();
  if (!Object.keys(years).length) return { error: '오피스텔·상업용 건물 기준시가 자료가 드라이브에 아직 없습니다(업무관리자/' + OFCP_DIR_ + '). 홈택스 「기준시가 조회 › 오피스텔 및 상업용건물」에서 확인해 입력해 주세요.' };
  var year = ofcpPickYear_(years, body.stdrYear);
  var stdrY = String(body.stdrYear || '').slice(0, 4);
  if (!year) return { error: stdrY + '년에 적용되는 오피스텔·상업용 건물 기준시가 자료가 없습니다(들어 있는 고시연도: ' + Object.keys(years).sort().join('·') + '). 그해 고시분은 홈택스 「기준시가 조회 › 오피스텔 및 상업용건물」에서 확인해 주세요.' };
  var fid = ofcpFileId_(years[year], pnu.slice(0, 5) + '.json.gz');
  var notFound = { error: '이 지번에는 ' + year + '년 고시 오피스텔·상업용 건물 기준시가가 없습니다 — 고시 대상(오피스텔은 전국, 상업용은 서울·광역시·경기·세종의 연면적 3,000㎡ 이상 또는 구분소유 100호 이상, ' + (year === '2026' ? '국세청 고시 제2025-38호 제3조·제4조' : year + '.1.1. 시행 국세청 고시') + ')이 아니면 일반건물 기준시가(건물)+개별공시지가(토지)로 계산합니다. 지번이 맞는지(본번·부번) 먼저 확인하세요.', 고시연도: year, notListed: true };
  if (!fid) {
    // 2005~2022 공개 파일은 서울·광역시·세종·경기만 있다 — 그해 파일에 그 시도가 통째로 없으면 「이 지번엔 없음」 대신 그렇게 알림
    var sido = ofcpSidoList_(years[year]);
    if (sido && sido.indexOf(pnu.slice(0, 2)) < 0) return { error: year + '년 고시 공개 파일(공공데이터포털)에는 이 시도 자료가 들어 있지 않습니다(들어 있는 시도 코드: ' + sido.join('·') + '). 그해 이 지역이 고시 대상이었는지는 [확인 필요] — 홈택스 「기준시가 조회 › 오피스텔 및 상업용건물」에서 확인해 입력해 주세요.', 고시연도: year, regionMissing: true };
    return notFound;
  }
  var ck = 'ofcp_k1|' + year + '|' + pnu, c = CacheService.getScriptCache(), hit = c.get(ck), blds;
  if (hit) blds = JSON.parse(hit);
  else {
    var all = JSON.parse(Utilities.ungzip(DriveApp.getFileById(fid).getBlob().setContentType('application/x-gzip')).getDataAsString('UTF-8'));
    blds = all[pnu.slice(5, 10) + '|' + pnu.slice(10, 11) + '|' + pnu.slice(11, 15) + '|' + pnu.slice(15, 19)] || null;
    try { c.put(ck, JSON.stringify(blds), 21600); } catch (e) { }
  }
  if (!blds) return notFound;
  var src = '국세청 고시 오피스텔·상업용 건물 기준시가(' + year + '.1.1. 시행) — 공공데이터포털 파일, 호별 기준시가 = ㎡당 고시가액 × (전용+공용면적)';
  var wantB = ofcpNorm_(body.buildingName), wantD = ofcpNorm_(body.dong), wantH = ofcpNorm_(body.ho), wantF = ofcpNorm_(body.floor);
  var rows = [];
  Object.keys(blds).forEach(function (bn) {
    if (wantB && ofcpNorm_(bn).indexOf(wantB) < 0 && wantB.indexOf(ofcpNorm_(bn)) < 0) return;
    blds[bn].r.forEach(function (r) {
      rows.push({ 건물명: bn, 동: r[0], 층구분: r[1], 층: r[2], 호: r[3], 단가: r[4], 전용면적: r[5], 공용면적: r[6], 종류: r[7] === '오' ? '오피스텔' : r[7] === '복' ? '복합건물(2019년 이전 파일 부호 3 — 대부분 오피스텔, 계산은 같음)' : '상업용' });
    });
  });
  if (!rows.length) return { error: '이 지번에 「' + body.buildingName + '」와 이름이 맞는 건물이 없습니다. 이 지번의 건물: ' + Object.keys(blds).join(', '), 고시연도: year };
  var calc = function (x) {
    var area = Math.round((x.전용면적 + x.공용면적) * 10000) / 10000;
    x.건물면적 = area; x.기준시가 = Math.floor(Math.round(x.단가 * area * 100) / 100); // 원 미만 버림
    return x;
  };
  var pick = rows;
  // 지하 표기 — 국세청 파일은 같은 「101」이 지상층·지하층에 따로 있는 건물이 있다(층구분 칸). 「B101」「지하101」「비101」 또는 층 「지하1」이면 지하층으로 좁힘
  var underRe = /^(B|지하|비)-?/, wantUnder = underRe.test(wantH) || underRe.test(wantF);
  if (wantH) {
    var exact = pick.filter(function (x) { return ofcpNorm_(x.호) === wantH; });
    if (!exact.length && underRe.test(wantH)) { var hd = wantH.replace(underRe, ''); exact = pick.filter(function (x) { return /지하/.test(x.층구분) && ofcpNorm_(x.호) === hd; }); }
    pick = exact;
  }
  if (wantUnder && pick.length > 1) { var u = pick.filter(function (x) { return /지하/.test(x.층구분); }); if (u.length) pick = u; }
  if (wantF) wantF = wantF.replace(underRe, '');
  if (wantD && pick.length > 1) {
    var byD = pick.filter(function (x) { var d = ofcpNorm_(String(x.동).replace(/\(.*\)/, '')); return d === wantD || ofcpNorm_(x.동) === wantD; });
    if (byD.length) pick = byD;
  }
  // 층을 「1」처럼 지하 표시 없이 주면 지상층으로 좁힘(지하는 「지하1」·「B1」로 줄 때만)
  if (wantF && !wantUnder && pick.length > 1) { var up = pick.filter(function (x) { return !/지하/.test(x.층구분); }); if (up.length) pick = up; }
  if (wantF && pick.length > 1) { var byF = pick.filter(function (x) { return ofcpNorm_(x.층) === wantF; }); if (byF.length) pick = byF; }
  var bldList = Object.keys(blds).map(function (bn) { return bn + '(' + blds[bn].r.length + '호)'; }).join(', ');
  if (!wantH) {
    var ps = rows.map(function (x) { return x.단가; }).sort(function (a, b) { return a - b; });
    return { error: '호수가 필요합니다 — 오피스텔·상업용 건물 기준시가는 호마다 다릅니다. 이 지번: ' + bldList + ' · ㎡당 고시가액 ' + ps[0].toLocaleString() + '~' + ps[ps.length - 1].toLocaleString() + '원.', 고시연도: year, 건물: bldList, 호목록예시: rows.slice(0, 30).map(function (x) { return (x.동 && !/단일/.test(x.동) ? x.동 + '동 ' : '') + x.호 + '호'; }) };
  }
  if (!pick.length) return { error: '이 지번(' + bldList + ')에 ' + (wantD ? body.dong + '동 ' : '') + body.ho + '호가 없습니다. 호수(지하층은 B·지하 표기가 다를 수 있음)를 확인하세요.', 고시연도: year, 호목록예시: rows.slice(0, 30).map(function (x) { return (x.동 && !/단일/.test(x.동) ? x.동 + '동 ' : '') + x.층구분 + ' ' + x.호 + '호'; }) };
  if (pick.length > 1) return { error: '같은 호수가 ' + pick.length + '곳 있습니다(' + pick.slice(0, 6).map(function (x) { return x.건물명 + ' ' + (/단일/.test(x.동) ? '' : x.동 + '동 ') + x.층구분 + ' ' + x.층 + '층'; }).join(' / ') + ') — 동·건물명·층(지하면 「B101」 또는 층 「지하1」)을 함께 알려 주세요.', 고시연도: year, 후보: pick.slice(0, 20).map(calc) };
  var one = calc(pick[0]);
  return {
    price: one.기준시가, stdrYear: year, 고시연도: year, 단가: one.단가, 전용면적: one.전용면적, 공용면적: one.공용면적, 건물면적: one.건물면적,
    건물명: one.건물명, 동: one.동, 층: one.층구분 + ' ' + one.층, 호: one.호, 종류: one.종류,
    계산: one.단가.toLocaleString() + '원/㎡ × ' + one.건물면적 + '㎡(전용 ' + one.전용면적 + ' + 공용 ' + one.공용면적 + ') = ' + one.기준시가.toLocaleString() + '원(원 미만 버림)',
    출처: src,
    note: (stdrY && stdrY !== year ? stdrY + '년분 자료가 없어 ' + year + '년 고시를 썼습니다 — 기준일이 속한 해의 고시를 확인하세요. ' : '') + '공부상 면적이 다르면 홈택스 조회 화면과 맞대어 확인하세요.'
  };
}
