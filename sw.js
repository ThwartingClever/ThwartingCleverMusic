const CACHE_NAME = 'player-shell-v2.G60';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './engine.js',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/jsmediatags/3.9.5/jsmediatags.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
      if (!database.objectStoreNames.contains('artistPhotos')) {
        database.createObjectStore('artistPhotos', { keyPath: 'artist' });
      }
      if (!database.objectStoreNames.contains('albumCovers')) {
        database.createObjectStore('albumCovers', { keyPath: 'album' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const trackMemoryCache = new Map();

function getRecord(id) {
  if (trackMemoryCache.has(id)) {
    return Promise.resolve(trackMemoryCache.get(id));
  }
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      const res = req.result;
      if (res && res.blob) {
        if (trackMemoryCache.size >= 4) {
          const firstKey = trackMemoryCache.keys().next().value;
          trackMemoryCache.delete(firstKey);
        }
        trackMemoryCache.set(id, res);
      }
      resolve(res);
    };
    req.onerror = () => reject(req.error);
  }));
}

async function serveLocalTrack(request, id) {
  const record = await getRecord(id);
  if (!record || !record.blob) {
    return new Response('Not found', { status: 404 });
  }
  const blob = record.blob;
  const total = blob.size;
  const type = blob.type || 'audio/mpeg';
  const range = request.headers.get('range');

  if (!range) {
    return new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const match = /bytes=(\d*)-(\d*)/.exec(range);
  const start = match && match[1] ? parseInt(match[1], 10) : 0;
  const end = match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` }
    });
  }

  const chunk = blob.slice(start, end + 1, type);
  return new Response(chunk, {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(chunk.size),
      'Accept-Ranges': 'bytes'
    }
  });
}

async function serveLocalCover(id) {
  const record = await getRecord(id);
  if (!record || !record.cover) {
    return new Response('No cover', { status: 404 });
  }
  return new Response(record.cover, {
    status: 200,
    headers: { 'Content-Type': record.cover.type || 'image/jpeg' }
  });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) {
    const trackMatch = url.pathname.match(/\/local-track\/(\d+)$/);
    if (trackMatch) {
      e.respondWith(serveLocalTrack(e.request, parseInt(trackMatch[1], 10)));
      return;
    }
    const coverMatch = url.pathname.match(/\/local-cover\/(\d+)$/);
    if (coverMatch) {
      e.respondWith(serveLocalCover(parseInt(coverMatch[1], 10)));
      return;
    }
  }

  const isAppShell = url.origin === self.location.origin && (
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/style.css') ||
    url.pathname.endsWith('/engine.js')
  );

  if (isAppShell) {
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});
