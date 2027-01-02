// [2027-01-02] 인터넷이 끊겨 화면을 못 열 때 보이는 안내 한 장 — m/sw.js와 app-sw.js가 함께 쓴다.
// 화면은 늘 인터넷에서 새로 받고(보관본을 쓰지 않으므로 옛 화면이 나올 일이 없다), 받지 못했을 때만 이 글을 보인다.
const NX_OFFLINE_HTML = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>연결이 끊겼습니다</title></head>'
  + '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1b3d;font-family:sans-serif;color:#1f2937">'
  + '<div style="background:#fff;border-radius:14px;padding:28px 24px;margin:16px;max-width:360px;text-align:center;line-height:1.7;font-size:16px;word-break:keep-all">'
  + '<b style="font-size:19px;color:#0d1b3d">연결이 끊겼습니다</b><p style="margin:12px 0 18px">인터넷이 이어지면 저절로 다시 엽니다.</p>'
  + '<button onclick="location.reload()" style="width:100%;min-height:48px;border:0;border-radius:10px;background:#0d1b3d;color:#fff;font-size:16px;font-weight:700">다시 열기</button></div>'
  + '<script>function t(){fetch("/m/manifest.json?net="+Date.now(),{method:"HEAD",cache:"no-store"}).then(function(r){if(r.ok)location.reload()},function(){})}addEventListener("online",t);setInterval(t,5000)</scr' + 'ipt></body></html>';
function nxOffline_(request) {
  return fetch(request).catch(() => new Response(NX_OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }));
}
