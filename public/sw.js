/* Project Cinderella — Audited Relative-Scoped Offline-First Service Worker (v6.4 — Dual-Deploy Safe Audio) */
const SHELL_CACHE = 'cinderella-arabic-shell-v2';
const PACK_CACHE = 'cinderella-arabic-packs-v2';
const AUDIO_CACHE = 'cinderella-audio-v8';
const TTS_CACHE = 'cinderella-tts-v6';
const IS_DEV_HOST =
  self.location.hostname.startsWith('ais-dev-') ||
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1';

const CORE_PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './pwa-192x192.png',
  './apple-touch-icon.png',
  './subjects/arabic-prep1/manifest.json',
  './subjects/arabic-prep1/curriculum.lock.json',
  './subjects/arabic-prep1/skills.json',
  './subjects/arabic-prep1/glossary.json',
  './subjects/arabic-prep1/coach-phrases.json',
  './subjects/arabic-prep1/unit-01.json',
  './subjects/arabic-prep1/unit-02.json',
  './subjects/arabic-prep1/unit-03.json',
  './subjects/arabic-prep1/exam/arabic-prep1-exam1.json',
  './subjects/arabic-prep1/exam/arabic-prep1-exam2.json',
  './subjects/arabic-prep1/exam/arabic-prep1-exam3.json',
  './subjects/arabic-prep1/exam/arabic-prep1-final-a.json',
  './subjects/arabic-prep1/exam/arabic-prep1-final-b.json',
  './subjects/arabic-prep1/exam/arabic-prep1-final-c.json',
  './subjects/arabic-prep1/art/exam1-grammar-map.svg',
  './subjects/arabic-prep1/art/exam2-sahih-map.svg',
  './subjects/arabic-prep1/art/exam3-unit3-map.svg',
  './subjects/arabic-prep1/art/final-a-grammar-map.svg',
  './subjects/arabic-prep1/art/final-b-hamza-map.svg',
  './subjects/arabic-prep1/art/final-c-verbs-map.svg',
  './subjects/arabic-prep1/art/u1-l1-egypt-science.svg',
  './subjects/arabic-prep1/art/u1-l1-nobel-isis.svg',
  './subjects/arabic-prep1/art/u1-l1-zewail-profile.svg',
  './subjects/arabic-prep1/art/u1-l2a-mansi-battles.svg',
  './subjects/arabic-prep1/art/u1-l2a-mansi-birth.svg',
  './subjects/arabic-prep1/art/u1-l2a-mansi-traits.svg',
  './subjects/arabic-prep1/art/u1-l2a-mansi-vocab.svg',
  './subjects/arabic-prep1/art/u1-l2b-autobio.svg',
  './subjects/arabic-prep1/art/u1-l2b-hamza-alif.svg',
  './subjects/arabic-prep1/art/u1-l2b-lazim-mutaadi.svg',
  './subjects/arabic-prep1/art/u1-l2b-test-trick.svg',
  './subjects/arabic-prep1/art/u1-l3a-woman-nile.svg',
  './subjects/arabic-prep1/art/u1-l3a-woman-strength.svg',
  './subjects/arabic-prep1/art/u1-l3a-woman-vocab.svg',
  './subjects/arabic-prep1/art/u1-l3b-lutfiya-hamza.svg',
  './subjects/arabic-prep1/art/u1-l3b-mazid.svg',
  './subjects/arabic-prep1/art/u1-l3b-mujarrad.svg',
  './subjects/arabic-prep1/art/u1-l3b-root-key.svg',
  './subjects/arabic-prep1/art/u1-l4-beauty-spots.svg',
  './subjects/arabic-prep1/art/u1-l4-poem-1-4.svg',
  './subjects/arabic-prep1/art/u1-l4-poem-5-8.svg',
  './subjects/arabic-prep1/art/u1-l4-tashbih-4.svg',
  './subjects/arabic-prep1/art/u2-l1-gem-credibility.svg',
  './subjects/arabic-prep1/art/u2-l1-gem-triangle.svg',
  './subjects/arabic-prep1/art/u2-l1-gem-vision.svg',
  './subjects/arabic-prep1/art/u2-l2a-aqqad-profile.svg',
  './subjects/arabic-prep1/art/u2-l2a-imam-abduh.svg',
  './subjects/arabic-prep1/art/u2-l2a-khabari-inshai.svg',
  './subjects/arabic-prep1/art/u2-l2a-success-pillars.svg',
  './subjects/arabic-prep1/art/u2-l2b-biography.svg',
  './subjects/arabic-prep1/art/u2-l2b-hamza-waw.svg',
  './subjects/arabic-prep1/art/u2-l2b-sahih-trap.svg',
  './subjects/arabic-prep1/art/u2-l2b-sahih-types.svg',
  './subjects/arabic-prep1/art/u2-l3a-farag-elgendy.svg',
  './subjects/arabic-prep1/art/u2-l3a-salah.svg',
  './subjects/arabic-prep1/art/u2-l3a-values-summary.svg',
  './subjects/arabic-prep1/art/u2-l3b-bio-models.svg',
  './subjects/arabic-prep1/art/u2-l3b-hamza-waw-apps.svg',
  './subjects/arabic-prep1/art/u2-l3b-mutal-traps.svg',
  './subjects/arabic-prep1/art/u2-l3b-mutal-types.svg',
  './subjects/arabic-prep1/art/u2-l4-sensory-images.svg',
  './subjects/arabic-prep1/art/u2-l4-shabab-beauty.svg',
  './subjects/arabic-prep1/art/u2-l4-shabab-glory.svg',
  './subjects/arabic-prep1/art/u2-l4-shabab-verses.svg',
  './subjects/arabic-prep1/art/u3-l1-amer-box.svg',
  './subjects/arabic-prep1/art/u3-l1-life-values.svg',
  './subjects/arabic-prep1/art/u3-l1-listening-recap.svg',
  './subjects/arabic-prep1/art/u3-l2a-nafis-bimaristan.svg',
  './subjects/arabic-prep1/art/u3-l2a-nafis-circulation.svg',
  './subjects/arabic-prep1/art/u3-l2a-nafis-vocab.svg',
  './subjects/arabic-prep1/art/u3-l2a-sentence-relations.svg',
  './subjects/arabic-prep1/art/u3-l2b-autobio-card.svg',
  './subjects/arabic-prep1/art/u3-l2b-hamza-ya.svg',
  './subjects/arabic-prep1/art/u3-l2b-zanna-groups.svg',
  './subjects/arabic-prep1/art/u3-l2b-zanna-irab.svg',
  './subjects/arabic-prep1/art/u3-l3a-tafsil-ijmal.svg',
  './subjects/arabic-prep1/art/u3-l3a-tech-contrast.svg',
  './subjects/arabic-prep1/art/u3-l3a-tech-positive.svg',
  './subjects/arabic-prep1/art/u3-l3b-bio-mukhtar.svg',
  './subjects/arabic-prep1/art/u3-l3b-grammar-master.svg',
  './subjects/arabic-prep1/art/u3-l3b-grammar-traps.svg',
  './subjects/arabic-prep1/art/u3-l3b-hamza-all.svg',
  './subjects/arabic-prep1/art/u3-l4-dua-beauty.svg',
  './subjects/arabic-prep1/art/u3-l4-dua-nature.svg',
  './subjects/arabic-prep1/art/u3-l4-dua-peace.svg',
  './subjects/arabic-prep1/art/u3-l4-dua-satisfaction.svg'
];

self.addEventListener('install', (event) => {
  if (IS_DEV_HOST) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(
        CORE_PRECACHE.map((url) =>
          fetch(url, { cache: 'no-cache' })
            .then((res) => (res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  if (IS_DEV_HOST) {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        await self.registration.unregister();
        const winClients = await self.clients.matchAll({ type: 'window' });
        for (const c of winClients) {
          if ('navigate' in c) {
            try { await c.navigate(c.url); } catch {}
          }
        }
      })()
    );
    return;
  }
  const allowed = new Set([SHELL_CACHE, PACK_CACHE, AUDIO_CACHE, TTS_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => (allowed.has(key) ? null : caches.delete(key)))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // NEVER intercept cross-origin requests (e.g. Vercel Hobby fra1 API bridge) or non-GET methods
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // NEVER intercept API routes or Vite dev server modules
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/api/') ||
    url.pathname.includes('/src/') ||
    url.pathname.includes('/@') ||
    url.pathname.includes('/node_modules/') ||
    url.searchParams.has('t') ||
    url.searchParams.has('v')
  ) {
    return;
  }

  // Pre-recorded Egyptian Arabic lesson audio (.m4a): cache-first, NEVER return index.html
  if (url.pathname.endsWith('.m4a')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (audioCache) => {
        const cached = await audioCache.match(req);
        if (cached) {
          const cachedCt = (cached.headers.get('content-type') || '').toLowerCase();
          if (!cachedCt.includes('text/html')) return cached;
          await audioCache.delete(req);
        }
        try {
          const res = await fetch(req);
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && res.status === 200 && !ct.includes('text/html')) {
            audioCache.put(req, res.clone());
            return res;
          }
          if (ct.includes('text/html')) {
            return new Response('Audio not found', { status: 404 });
          }
          return res;
        } catch {
          return new Response('Offline', { status: 503 });
        }
      })
    );
    return;
  }

  // Subject pack JSON: cache-first with background revalidation
  if (url.pathname.includes('/subjects/') && url.pathname.endsWith('.json')) {
    event.respondWith(
      caches.open(PACK_CACHE).then(async (packCache) => {
        const cached = (await packCache.match(req)) || (await caches.match(req));
        const netPromise = fetch(req)
          .then((res) => {
            if (res.ok) packCache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(netPromise);
          return cached;
        }
        const netRes = await netPromise;
        return netRes || new Response(JSON.stringify({ offline: true }), { status: 503 });
      })
    );
    return;
  }

  // HTML navigations: Network-first with offline cache fallback
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok && res.status === 200) {
            const cache = await caches.open(SHELL_CACHE);
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(async () => {
          const fallback = (await caches.match(req)) || (await caches.match('./index.html'));
          return fallback || new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  // Immutable static assets (/assets/*, SVGs, icons, manifest)
  event.respondWith(
    caches.match(req).then(async (cached) => {
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res.ok && res.status === 200) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put(req, res.clone());
        }
        return res;
      } catch {
        return new Response('Offline', { status: 503 });
      }
    })
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];

  if (data.type === 'CACHE_UNIT') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    event.waitUntil(
      (async () => {
        const packCache = await caches.open(PACK_CACHE);
        let cachedCount = 0;
        for (const u of urls) {
          try {
            const res = await fetch(u);
            if (res.ok) {
              await packCache.put(u, res);
              cachedCount++;
            }
          } catch {}
        }
        if (port) port.postMessage({ ok: true, cachedCount });
      })()
    );
  } else if (data.type === 'PURGE_AUDIO_ONLY') {
    event.waitUntil(
      Promise.all([caches.delete(TTS_CACHE), caches.delete(AUDIO_CACHE)]).then(() => {
        if (port) port.postMessage({ ok: true });
      })
    );
  } else if (data.type === 'CHECK_OFFLINE_URLS') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    event.waitUntil(
      (async () => {
        let ready = true;
        for (const u of urls) {
          const hit = await caches.match(u);
          if (!hit) {
            ready = false;
            break;
          }
        }
        if (port) port.postMessage({ ready });
      })()
    );
  }
});
