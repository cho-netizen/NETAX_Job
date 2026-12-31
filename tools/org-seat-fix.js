// 시험에서 쓰는 자리 이름표 — 진짜 이름표는 드라이브 _조직연동_이름표.json. put(ctx)은 OrgSeat.js를 불러 이름표를 끼운다
const fs = require('fs'), vm = require('vm'), path = require('path');
const ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'org-ids.json'), 'utf8'));
const src = () => fs.readFileSync(path.join(__dirname, '../gs-backend/OrgSeat.js'), 'utf8') + '\nOG_IDS_MEMO_ = ' + JSON.stringify({ ids, was: {} }) + ';';
module.exports = { ids, src, put: ctx => { vm.runInContext(src(), ctx); return ctx; } };
