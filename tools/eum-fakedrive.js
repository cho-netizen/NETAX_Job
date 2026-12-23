// [2026-12-23 차례 5] 시험용 가짜 드라이브(폴더·파일) — eum-report-check.js와 시험 서버가 같이 쓴다. 넣는 법: require('./eum-fakedrive.js')(ctx)
module.exports = function (ctx) {
  let id = 0; const N = {};
  const it = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  function node(o) {
    o.id = o.id || (o.dir ? 'DX' : 'FX') + (++id); N[o.id] = o; o.kids = [];
    if (o.up) N[o.up].kids.push(o.id);
    return api(o.id);
  }
  function api(k) {
    const o = N[k]; if (!o) throw new Error('파일을 찾을 수 없음: ' + k);
    const base = { getId: () => k, getName: () => o.name, getParents: () => it(o.up ? [api(o.up)] : []), setTrashed: () => {} };
    return o.dir ? Object.assign(base, {
      createFolder: n => node({ dir: 1, name: n, up: k }), createFile: b => node({ name: b.name, mime: b.mime, b64: b.b64, up: k }),
      getFiles: () => it(o.kids.filter(x => !N[x].dir).map(api)), getFolders: () => it(o.kids.filter(x => N[x].dir).map(api)),
      getFoldersByName: n => it(o.kids.filter(x => N[x].dir && N[x].name === n).map(api)) })
      : Object.assign(base, { getMimeType: () => o.mime, getSize: () => o.size || Buffer.from(o.b64 || '', 'base64').length,
        getBlob: () => ({ getBytes: () => Buffer.from(o.b64 || '', 'base64'), getContentType: () => o.mime }),
        makeCopy: (n, f) => node({ name: n, mime: o.mime, b64: o.b64, size: o.size, up: f.getId() }) });
  }
  ctx.__fdA = api; ctx.__fdDir = (n, up, fix) => N[fix] ? api(fix) : node({ dir: 1, name: n, up: up || '', id: fix });
  require('vm').runInContext("DriveApp = { getFileById: __fdA, getFolderById: __fdA }; getOrCreateSubfolder_ = function (p, n) { var i = p.getFoldersByName(n); return i.hasNext() ? i.next() : p.createFolder(n); }; reportFolderOf_ = function (r) { return getOrCreateSubfolder_(r, '보고서'); }; getConsultSharedFolder_ = function () { return __fdDir('1 상담사건', '', 'DCONS'); }; Utilities.newBlob = function (b, m, n) { return { name: n, b64: b, mime: m }; }; Utilities.base64Decode = function (x) { return x; };", ctx);
  return { N, dir: ctx.__fdDir, file: (name, up, b64, mime) => node({ name, up, b64, mime: mime || 'application/pdf' }).getId() };
};
