// 만들어진 파일 — 손으로 고치지 말 것. tools/build-txr-codes.js가 gs-backend/manage/taxcalc.html에서 옮겨 적는다(화면 조립 때).
// 양도 신고서(별지 제84호) 세율구분·자산종류 코드 — 화면 계산기와 같은 함수(서버 NexTaxReturn.js가 씀).
function txrCodeFns_() {
  function numVal(v){
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  function trHoldingYearsSimple_(acqDate, transDate){
    if (!acqDate || !transDate) return 0;
    const a = new Date(acqDate), t = new Date(transDate);
    if (isNaN(a) || isNaN(t)) return 0;
    let years = t.getFullYear() - a.getFullYear();
    if (t.getMonth() < a.getMonth() || (t.getMonth() === a.getMonth() && t.getDate() < a.getDate())) years -= 1;
    return Math.max(0, years);
  }
  function trRateClassCode1_(asset){
    const years = trHoldingYearsSimple_(asset.acquisitionDate, asset.transferDate);
    if (asset.isUnregisteredTransfer) return '30'; // ⑧미등기양도 70%
  
    const isHouseOrUnion = asset.assetType === 'house' || asset.isReconstructionRights; // 주택·조합원입주권
    const isPresale = asset.assetType === 'presale_right'; // 분양권
    const transferDate = asset.transferDate || '';
    // '21.6.1. 이후(현행)/'18.4.1.~'21.5.31./그 이전 3개 시기로 나뉜다(조정대상지역 다주택 가산율이
    // 시기별로 다름 — +10~20%p('18.4.1~) → +20~30%p('21.6.1~)).
    const era = transferDate >= '2021-06-01' ? 'C' : (transferDate >= '2018-04-01' ? 'B' : 'A');
  
    // ⑨~⑪ 비사업용토지(+10%p 가산, 지정지역 특례 미반영)
    if (asset.isNonBusinessLand){
      if (years >= 2) return '11';
      if (years >= 1) return '35';
      return '36';
    }
  
    // 소득세법시행령§167조의3① 등 — 조정대상지역 다주택자 중과(보유기간 1년 이상만 해당,
    // 1년미만은 어차피 단기세율이 더 높거나 같아 중과코드를 따로 쓰지 않음).
    const mhCount = numVal(asset.multiHouseCount) || 0;
    const isMultiHouseCase = isHouseOrUnion && !!asset.isAdjustedArea && mhCount >= 2;
  
    if (era === 'C'){ // '21.6.1. 이후 양도분(현행)
      if (isPresale) return years >= 1 ? '23' : '46'; // ⑦1년이상보유분양권 / ⑥1년미만(주택·조합원입주권·분양권 공통)
      if (isHouseOrUnion){
        if (isMultiHouseCase){
          if (mhCount >= 3){ // 1세대3주택이상(+30%p)
            if (years >= 2) return '49';
            if (years >= 1) return '86';
            return '88';
          }
          // 1세대2주택(+20%p)
          if (years >= 2) return '47';
          if (years >= 1) return '82';
          return '84';
        }
        if (years >= 2) return '10';  // 다주택중과 아니면 일반누진세율
        if (years >= 1) return '39';  // ⑤1년이상2년미만 주택및조합원입주권
        return '46';                  // ⑥1년미만 주택및조합원입주권,분양권
      }
      if (years >= 2) return '10'; // ①일반세율
      if (years >= 1) return '15'; // ②1년이상2년미만(주택·조합원입주권 제외)
      return '20';                 // ③1년미만(주택·조합원입주권 제외)
    }
  
    if (era === 'B'){ // '18.4.1.~'21.5.31. 양도분
      if (isPresale) return '21'; // ⑱조정대상지역내분양권(보유기간 무관 고정 50%)
      if (isHouseOrUnion && isMultiHouseCase){
        if (mhCount >= 3) return years >= 1 ? '55' : '57'; // 1세대3주택(+20%p)
        return years >= 1 ? '51' : '53';                    // 1세대2주택(+10%p)
      }
      if (isHouseOrUnion){
        if (years >= 2) return '10';
        if (years >= 1) return '15';
        return '40'; // ④1년미만 주택및조합원입주권(이 시기는 40%)
      }
      if (years >= 2) return '10';
      if (years >= 1) return '15';
      return '20';
    }
  
    // era A: ~'18.3.31. 양도분 — 지정지역 1세대3주택 특례(⑯⑰)는 데이터 미수집으로 일반코드 적용
    if (isHouseOrUnion){
      if (years >= 2) return '10';
      if (years >= 1) return '15';
      return '40';
    }
    if (years >= 2) return '10';
    if (years >= 1) return '15';
    return '20';
  }
  function trAssetTypeCode1_(asset){
    if (asset.isReconstructionRights) return '24'; // 조합원입주권
    if (asset.assetType === 'presale_right') return '25'; // 분양권
    if (asset.assetType === 'house') return (Number(asset.wholeHouseTransferPrice) || Number(asset.transferPrice) || 0) > 1200000000 ? '02' : '03'; // [2026.10.22 양도-2] 공동명의는 전체 가액으로
    return (asset.assetKind === 'building') ? '04' : '01'; // assetKind 기본값이 land이므로 그 외에는 토지로 본다
  }
  return { rate: trRateClassCode1_, type: trAssetTypeCode1_ };
}
