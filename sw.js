const CACHE = 'player-shell-v19';
const ASSETS = [
  './',
  './index.html',
  './engine.js',
  './manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/jsmediatags/3.9.5/jsmediatags.min.js'
];
const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

function getTrackFromDB(id) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(id);
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => reject(getReq.error);
    };
    req.onerror = () => reject(req.error);
  });
}

async function handleTrackRequest(request, id) {
  const record = await getTrackFromDB(id);
  if (!record || !record.blob) return new Response('Not found', { status: 404 });

  const blob = record.blob;
  const total = blob.size;
  const type = blob.type || 'audio/mpeg';
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
    const chunk = blob.slice(start, end + 1);

    return new Response(chunk, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunk.size),
        'Content-Type': type
      }
    });
  }

  return new Response(blob, {
    status: 200,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(total),
      'Content-Type': type
    }
  });
}

async function handleCoverRequest(id) {
  const record = await getTrackFromDB(id);
  if (!record || !record.cover) return new Response('Not found', { status: 404 });
  return new Response(record.cover, {
    status: 200,
    headers: { 'Content-Type': record.cover.type || 'image/jpeg' }
  });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.includes('/local-track/')) {
    const id = Number(url.pathname.split('/local-track/')[1]);
    e.respondWith(handleTrackRequest(e.request, id));
    return;
  }
  if (url.pathname.includes('/local-cover/')) {
    const id = Number(url.pathname.split('/local-cover/')[1]);
    e.respondWith(handleCoverRequest(id));
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
