// 자동 생성 — 직접 고치지 말 것. 생성: tools/build-lazy.js (켠 묶음: tools/lazy-mods.json)
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음의 지문·받아올 파일·대리. 장치 설명은 gs-backend/Lazy.js
// 이 파일은 job 서버에만 올라간다(하위 폴더라 직결 서버·시험 도구는 읽지 않고 원본 파일을 그대로 쓴다).
var LAZY_BASE_ = "https://job.netax.kr/app/lazy/";
var LAZY_MODS_ = {
  nextools: {"k":"text","h":"11d2cc92502e74a7a856c8244663244d7c8a9a90753db88a5486f2eb1f2aa38b","f":"nextools.11d2cc92502e74a7.txt","c":460105}
};
var LAZY_NAMES_ = {

};
var LAZY_ENGINE_NAMES_ = [];
// 대리의 글(String(함수))은 진짜 함수 글로 — 이음매 점검이 함수 글 속 낱말을 본다
(function () { var g = typeof globalThis !== "undefined" ? globalThis : this; Object.keys(LAZY_NAMES_).forEach(function (m) { LAZY_NAMES_[m].forEach(function (n) { var f = g[n]; if (typeof f === "function") f.toString = function () { return lazyFn_(m, n).toString(); }; }); }); })();
