const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const audio = document.getElementById('audio-player');
const nowPlayingEl = document.getElementById('now-playing');
const coverArtEl = document.getElementById('cover-art');
const trackListEl = document.getElementById('track-list');
const btnPlay = document.getElementById('btn-play');
const seekBar = document.getElementById('seek-bar');
const statusEl = document.getElementById('status');

let db;
let tracks = [];
let currentIndex = -1;
let isSwitching = false;

// 1. Inicjalizacja bazy IndexedDB
function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
      }
      resolve();
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// 2. Odczyt tagów i okładki z pliku
function readTags(file) {
  const fallbackName = file.name.replace(/\.[^/.]+\$/, '');
  return new Promise((resolve) => {
    if (!window.jsmediatags) {
      return resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        track: 999,
        cover: null
      });
    }
    window.jsmediatags.read(file, {
      onSuccess: (tag) => {
        const t = tag.tags || {};
        let coverBlob = null;
        if (t.picture) {
          const bytes = new Uint8Array(t.picture.data);
          coverBlob = new Blob([bytes], { type: t.picture.format || 'image/jpeg' });
        }
        resolve({
          title: t.title || fallbackName,
          artist: t.artist || 'Nieznany wykonawca',
          album: t.album || 'Bez albumu',
          track: parseInt(t.track, 10) || 999,
          cover: coverBlob
        });
      },
      onError: () => resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        track: 999,
        cover: null
      })
    });
  });
}

// 3. Zapisywanie plików wraz z metadanymi i okładką
async function saveFiles(fileList) {
  statusEl.textContent = `Odczytywanie tagów i zapisywanie (${fileList.length} plików)...`;
  let count = 0;
  for (const file of fileList) {
    const meta = await readTags(file);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add({
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        track: meta.track,
        cover: meta.cover,
        hasCover: Boolean(meta.cover),
        blob: file
      });
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    count++;
    statusEl.textContent = `Zapisano ${count} / ${fileList.length}...`;
  }
  statusEl.textContent = `Dodano ${fileList.length} utworów.`;
  await loadTrackList();
}

// 4. Wczytanie listy i sortowanie: Album -> Numer utworu
function loadTrackList() {
  return new Promise((resolve) => {
    tracks = [];
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        const v = cursor.value;
        tracks.push({
          id: v.id,
          title: v.title || v.name || 'Bez tytułu',
          artist: v.artist || 'Nieznany wykonawca',
          album: v.album || 'Bez albumu',
          track: v.track || 999,
          hasCover: Boolean(v.hasCover)
        });
        cursor.continue();
      } else {
        tracks.sort((a, b) => a.album.localeCompare(b.album) || a.track - b.track);
        renderList();
        resolve();
      }
    };
  });
}

// 5. Pomocnicze funkcje do okładki na ekranie blokady
function getTrackCover(id) {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result?.cover || null);
    req.onerror = () => resolve(null);
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

// 6. Odtwarzanie
function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const track = tracks[index];

  audio.src = `./local-track/${track.id}`;
  audio.play().catch(() => {});

  nowPlayingEl.textContent = `${track.title} — ${track.artist}`;
  if (track.hasCover && coverArtEl) {
    coverArtEl.src = `./local-cover/${track.id}`;
    coverArtEl.style.display = 'block';
  } else if (coverArtEl) {
    coverArtEl.style.display = 'none';
  }

  btnPlay.textContent = '⏸ Pauza';
  renderList();
  updateMediaSession(track);
}

// 7. Ekran blokady z okładką (Data URL) i suwakiem
function updatePositionState() {
  if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
    if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
      navigator.media
