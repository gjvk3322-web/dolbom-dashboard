// 돌봄매트 스케줄러 서비스워커 (2026-09-29)
// 역할: 바뀌지 않는 정적 파일(Firebase SDK·구글 폰트·앱 아이콘·manifest)만 캐시해서 앱이 즉시 뜨게 함.
// 그 외(scheduler*.html, guide.js, iolog.js, ioadmin.js, auth.js, 구글시트 CSV, Firebase, Apps Script, 지오코딩)는
// 이 워커가 전혀 건드리지 않고 브라우저가 평소처럼 네트워크로 받음 → 실시간 예약·배정 반영에 영향 없음.
const CACHE = 'dolbom-static-v2';
const PUSH_CACHE = 'dolbom-push'; // 알림을 눌러 들어온 날짜 표시용 (push.js가 읽고 지움)

function cacheable(url) {
  const u = new URL(url);
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) return true;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return true;
  if (u.origin === self.location.origin) {
    if (/\.(png|ico|webp|woff2?)$/i.test(u.pathname)) return true;
    if (u.pathname.endsWith('/manifest.json')) return true;
  }
  return false;
}

self.addEventListener('install', e => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PUSH_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !cacheable(req.url)) return; // 나머지는 워커가 관여하지 않음
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => fetch(req))
  );
});

// ───────── 새 예약 푸시 알림 (2026-12-19 · 발송은 Apps Script Push.gs, 등록은 push.js) ─────────
// 받은 푸시는 반드시 알림으로 띄움 — 아이폰은 알림 없이 넘긴 푸시가 몇 번 쌓이면 구독을 끊어 버림
self.addEventListener('push', e => {
  let d = {};
  try { const p = e.data ? e.data.json() : {}; d = p.data || p.notification || p || {}; }
  catch (_) { try { d = { body: e.data.text() }; } catch (__) {} }
  e.waitUntil(self.registration.showNotification(d.title || '돌봄매트 스케줄러', {
    body: d.body || '',
    icon: './icon-192.png?v=2026b',
    tag: d.tag || ('dolbom-' + Date.now()), // 건마다 다른 tag → 알림이 서로 덮어쓰지 않고 쌓임
    data: { reg: d.reg || '', date: d.date || '' }
  }));
});

// 알림을 누르면 그 지역 스케줄러를 열고 시공일 카드로 이동
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  const page = d.reg === 'gg' ? 'scheduler-gg.html' : 'scheduler.html';
  const url = new URL('./' + page + (d.date ? '?pd=' + encodeURIComponent(d.date) : ''), self.registration.scope).href;
  e.waitUntil((async () => {
    try {
      const c = await caches.open(PUSH_CACHE);
      await c.put('./__push_last', new Response(JSON.stringify({ date: d.date || '', reg: d.reg || '', t: Date.now() }), { headers: { 'Content-Type': 'application/json' } }));
    } catch (_) {}
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const hit = list.find(c => { try { return new URL(c.url).pathname.endsWith('/' + page); } catch (_) { return false; } });
    if (hit) {
      try { await hit.focus(); } catch (_) {}
      hit.postMessage({ type: 'push-open', date: d.date || '', reg: d.reg || '' });
      return;
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
