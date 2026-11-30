const CACHE_NAME = 'player-shell-v22';
const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './engine.js',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function getRecordFromDB(id) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onsuccess = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        resolve(null);
        return;
      }
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(Number(id));
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => reject(getReq.error);
    };
    req.onerror = () => reject(req.error);
  });
}

function guessMimeType(blob) {
  if (blob.type) return blob.type;
  const name = (blob.name || '').toLowerCase();
  if (name.endsWith('.m4a') || name.endsWith('.mp4')) return 'audio/mp4';
  if (name.endsWith('.flac')) return 'audio/flac';
  if (name.endsWith('.wav')) return 'audio/wav';
  if (name.endsWith('.ogg')) return 'audio/ogg';
  return 'audio/mpeg';
}

async function handleLocalTrack(request, id) {
  const record = await getRecordFromDB(id);
  if (!record || !record.blob) {
    return new Response('Not found', { status: 404 });
  }
  const blob = record.blob;
  const total = blob.size;
  const mimeType = guessMimeType(blob);
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= total || start > end) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${total}` }
        });
      }
      const chunk = blob.slice(start, end + 1);
      return new Response(chunk, {
        status: 206,
        statusText: 'Partial Content',
        headers: {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunk.size),
          'Content-Type': mimeType
        }
      });
    }
  }

  return new Response(blob, {
    status: 200,
    headers: {
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Content-Type': mimeType
    }
  });
}

async function handleLocalCover(id) {
  const record = await getRecordFromDB(id);
  if (!record || !record.cover) {
    return new Response('Not found', { status: 404 });
  }
  const cover = record.cover;
  return new Response(cover, {
    status: 200,
    headers: {
      'Content-Type': cover.type || 'image/jpeg',
      'Content-Length': String(cover.size),
      'Cache-Control': 'public, max-age=31536000'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  const trackMatch = url.pathname.match(/\/local-track\/(\d+)$/);
  if (trackMatch) {
    event.respondWith(handleLocalTrack(event.request, trackMatch[1]));
    return;
  }

  const coverMatch = url.pathname.match(/\/local-cover\/(\d+)$/);
  if (coverMatch) {
    event.respondWith(handleLocalCover(coverMatch[1]));
    return;
  }

  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.ok && (url.origin === self.location.origin || url.hostname.includes('cdnjs.cloudflare.com'))) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
