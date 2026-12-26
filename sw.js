/* LuckMat PWA. Only stores public application files, never study data. */
'use strict';
const CACHE = 'luckmat-pwa-v1';
const BASE = new URL(self.registration.scope);
const APP_FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'].map(path => new URL(path, BASE).href);
const HOME = APP_FILES[0];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Revalidate the shell on an update instead of precaching stale network copies.
    await cache.addAll(APP_FILES.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('luckmat-pwa-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  // Network-first for navigation so new releases work without erasing any saved study data.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && (url.pathname === BASE.pathname || url.pathname === new URL('./index.html', BASE).pathname)) {
          await cache.put(HOME, response.clone());
          return response;
        }
        if (response.ok) return response;
        if (response.status < 500) return response;
      } catch (_) {}
      return (await cache.match(HOME)) || (await cache.match(APP_FILES[1])) ||
        new Response('LuckMat precisa de uma conexão para o primeiro acesso.', {status: 503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }
  // Explicit application assets only. Never cache or intercept other requests.
  if (APP_FILES.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});
