// VEL 2026 as an installed app. Every request still goes to the server (the lab needs a signed-in session, so nothing
// private is cached); only when the network is down does a page request get a short offline notice instead of an error.
const OFFLINE = '<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VEL 2026</title>'
  + '<body style="font:16px Tahoma,sans-serif;background:#0f141a;color:#e8edf3;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">'
  + '<div><h2>لا يوجد اتصال بالإنترنت</h2><p>المعمل يعمل من الخادم. تحقق من الاتصال ثم أعد المحاولة.</p><p dir="ltr">No internet connection — check it and try again.</p>'
  + '<button onclick="location.reload()" style="font:inherit;padding:10px 18px;border-radius:9px;border:0;background:#2f6fd6;color:#fff">إعادة المحاولة</button></div></body></html>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'content-type': 'text/html; charset=utf-8' } })));
});
