/* ThreeStar 알림 일꾼(서비스 워커) — 2026-12-09. 이 PC 가 보낸 웹 푸시를 받아 알림을 띄우고, 홈 화면 아이콘에 안 읽은 수를 단다.
   알림 내용은 이 기기만 풀 수 있게 암호화되어 오고, 이 파일에는 자료가 없다. 화면을 미리 받아 두거나(캐시) 밖에 묻는 일은 하지 않는다.
   12-09 07시 센터장님 「알림이 왔어. 근데 앱을 열면 새 글이 어디 있는지 안 보이는데, 알림 등이 오면 새 글이 어느 화면인지 보이게 해」
   → 받은 알림을 이 기기 안(캐시 ts-push 의 L, 최근 50건)에 남기고, 알림을 누르면 열린 앱에 「이 알림을 펼쳐라」를 알린다(push.js 의 받은 알림 칸). */
var CN = 'ts-push', NK = 'n', LK = 'L', VER = '12-09 07:30';   /* 판 — 고칠 때마다 바꾼다(앱의 알림 칸 아래에 보임) */
function getN() { return caches.open(CN).then(function (c) { return c.match(NK); }).then(function (r) { return r ? r.text() : '0'; }).then(function (t) { return +t || 0; }, function () { return 0; }); }
function setN(n) { return caches.open(CN).then(function (c) { return c.put(NK, new Response(String(n))); }).catch(function () { }); }
function addL(d, id) {
  return caches.open(CN).then(function (c) {
    return c.match(LK).then(function (r) { return r ? r.json() : []; }).catch(function () { return []; }).then(function (L) {
      if (!(L instanceof Array)) L = [];
      L.unshift({ id: id, t: String(d.t || ''), b: String(d.b || ''), c: String(d.c || ''), u: String(d.u || ''), at: Date.now() });
      return c.put(LK, new Response(JSON.stringify(L.slice(0, 50))));
    });
  }).catch(function () { });
}
function badge(n) { var N = self.navigator; try { if (n > 0 && N.setAppBadge) return N.setAppBadge(n).catch(function () { }); if (N.clearAppBadge) return N.clearAppBadge().catch(function () { }); } catch (e) { } return Promise.resolve(); }
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(Promise.all([self.clients.claim(), caches.open(CN).then(function (c) { return c.put('V', new Response(VER)); }).catch(function () { })])); });
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { b: e.data ? e.data.text() : '' }; }
  var id = String(d.g || ('p' + Date.now()));
  var show = self.registration.showNotification(d.t || 'ThreeStar', { body: d.b || '', tag: id, data: { u: d.u || '', id: id }, icon: 'icon.png' });   /* 알림은 언제나 띄운다(애플 규칙) */
  var cnt = getN().then(function (n) { n += d.n > 0 ? d.n : 0; return setN(n).then(function () { return d.bg === 0 ? badge(0) : badge(n); }); });
  e.waitUntil(Promise.all([show.catch(function () { }), cnt.catch(function () { }), addL(d, id)]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close(); var D = e.notification.data || {}, u = D.u || '', id = D.id || '';
  var url = self.registration.scope + (u ? u + '&' : '?') + 'nid=' + encodeURIComponent(id);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (L) {
    var cl = null; for (var i = 0; i < L.length; i++) if ('focus' in L[i]) { cl = L[i]; break; }
    if (!cl) return self.clients.openWindow ? self.clients.openWindow(url) : null;
    /* 떠 있는 앱 — 그 화면으로 옮기고 받은 알림을 펼치라고 알린다. 3.5초 안에 받았다는 답이 없으면(옛 판 화면) 새 화면으로 다시 연다 */
    return cl.focus().catch(function () { return cl; }).then(function (c) {
      c = c || cl;
      return new Promise(function (res) {
        var ok = false;
        try { var ch = new MessageChannel(); ch.port1.onmessage = function () { ok = true; res(); }; c.postMessage({ open: u, id: id }, [ch.port2]); } catch (x) { }
        setTimeout(function () {
          if (ok) return; var re = function () { return self.clients.openWindow ? self.clients.openWindow(url) : null; };
          res(c.navigate ? c.navigate(url).catch(re) : re());
        }, 3500);
      });
    });
  }));
});
self.addEventListener('message', function (e) { if (e.data === 'seen') e.waitUntil(setN(0).then(function () { return badge(0); })); });
