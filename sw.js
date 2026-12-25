/* SpinPage service worker — the page keeps working without a connection.

   Network first, always: online, every request goes to the network exactly
   as it would without this file (so a deploy is live on the next load, and
   the HTML and the scripts can never come from two different versions),
   and each good response refreshes the copy kept here. Offline, the kept
   copy answers instead. The shell is fetched once at install, so the very
   first visit is enough. Analytics is never touched. */
const CACHE = 'spinpage-shell-v1';
const SHELL = [
    '/',
    '/css/spinpage.css',
    '/js/core.js', '/js/dom.js', '/js/state.js', '/js/audio.js', '/js/fx.js',
    '/js/wheel.js', '/js/events.js', '/js/slots.js', '/js/ui.js', '/js/share.js',
    '/fonts/oswald-latin-wght.woff2', '/fonts/oswald-latin-ext-wght.woff2',
    '/fonts/cinzel-latin-wght.woff2', '/fonts/cinzel-latin-ext-wght.woff2',
    '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png',
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k.startsWith('spinpage-') && k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const req = event.request;
    const url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/_vercel/')) return;
    // The app is one page: with a query string, or as /index.html, it is
    // still the page, and it is kept (and found offline) as '/'.
    const key = req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html') ? '/' : req;
    event.respondWith(
        fetch(req).then(res => {
            if (res.ok && res.type === 'basic') {
                const copy = res.clone();
                caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
            }
            return res;
        }).catch(() =>
            caches.match(key, { ignoreSearch: true }).then(hit => hit || Response.error())
        )
    );
});
