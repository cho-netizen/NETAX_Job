'use strict';
// 시험용 가짜 — 낱말을 뜻 묶음으로 바꿔 숫자를 만든다(진짜 모델 아님, 이미지에는 들어가지 않음). 길이 잘 이어지는지만 본다
const G = [['부담부증여', '떠안', '전세 낀', '임대보증금', '채무 인수'], ['증여', '물려', '넘기'], ['퇴직금', '퇴사', '그만둔 직원'], ['세무조사', '조사관', '조사 통지'], ['상속', '돌아가', '사망'], ['농지', '논', '밭']];
module.exports = async (t) => {
  const v = new Array(1024).fill(0.001);
  G.forEach((g, i) => { g.forEach((w) => { v[i] += String(t).split(w).length - 1; }); });
  return require('./embed.js').pack(v);
};
