const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const audio = document.getElementById('audio-player');
const nowPlayingEl = document.getElementById('now-playing');
const trackListEl = document.getElementById('track-list');
const btnPlay = document.getElementById('btn-play');
const seekBar = document.getElementById('seek-bar');
const statusEl = document.getElementById('status');

let db;
let tracks = [];       // Lista metadanych (id, name)
let currentIndex = -1;
let currentUrl = null; // URL aktualnego pliku w RAM
let nextUrl = null;    // Pre-loadowany URL kolejnego pliku
let nextIndexPreloaded = -1;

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
        navigator.storage.persist(); // Prośba do iOS o niekasowanie danych
      }
      resolve();
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// 2. Zapisywanie plików do IndexedDB (po kolei, bez zapychania RAM)
async function saveFiles(fileList) {
  statusEl.textContent = `Zapisywanie ${fileList.length} plików...`;
  for (const file of fileList) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add({
        name: file.name.replace(/\.[^/.]+$/, ''),
        blob: file
      });
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
  }
  statusEl.textContent = `Dodano ${fileList.length} utworów.`;
  await loadTrackList();
}

// 3. Wczytanie samej listy utworów (bez ładowania całych plików audio do RAM)
function loadTrackList() {
  return new Promise((resolve) => {
    tracks = [];
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        tracks.push({ id: cursor.value.id, name: cursor.value.name });
        cursor.continue();
      } else {
        renderList();
        resolve();
      }
    };
  });
}

// 4. Pobranie jednego pliku (Blob) z bazy
function getTrackBlob(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = reject;
  });
}

// 5. Pre-loading kolejnego utworu (kluczowe pod iOS w tle)
async function preloadNextTrack() {
  if (tracks.length < 2) return;
  const targetIndex = (currentIndex + 1) % tracks.length;
  if (targetIndex === nextIndexPreloaded && nextUrl) return;

  if (nextUrl) URL.revokeObjectURL(nextUrl);

  const blob = await getTrackBlob(tracks[targetIndex].id);
  if (blob) {
    nextUrl = URL.createObjectURL(blob);
    nextIndexPreloaded = targetIndex;
  }
}

// 6. Odtwarzanie utworu
async function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;

  let urlToPlay;
  // Jeśli utwór był już przygotowany w pamięci, użyj go natychmiast (0 ms opóźnienia)
  if (index === nextIndexPreloaded && nextUrl) {
    urlToPlay = nextUrl;
    nextUrl = null;
    nextIndexPreloaded = -1;
  } else {
    const blob = await getTrackBlob(tracks[index].id);
    if (!blob) return;
    urlToPlay = URL.createObjectURL(blob);
  }

  // Zwolnij pamięć po poprzednim utworze
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = urlToPlay;

  audio.src = currentUrl;
  await audio.play();

  nowPlayingEl.textContent = tracks[index].name;
  btnPlay.textContent = '⏸ Pauza';
  renderList();
  updateMediaSession(tracks[index].name);

  // Od razu przygotuj następny utwór w tle
  preloadNextTrack();
}

// 7. Ekran blokady i przyciski na słuchawkach
function updateMediaSession(title) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: title,
    artist: 'Biblioteka Offline'
  });
  navigator.mediaSession.setActionHandler('play', () => audio.play());
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('nexttrack', () => playTrack((currentIndex + 1) % tracks.length));
  navigator.mediaSession.setActionHandler('previoustrack', () => playTrack((currentIndex - 1 + tracks.length) % tracks.length));
}

function renderList() {
  trackListEl.innerHTML = '';
  tracks.forEach((t, idx) => {
    const li = document.createElement('li');
    li.textContent = `${idx + 1}. ${t.name}`;
    if (idx === currentIndex) li.className = 'active';
    li.onclick = () => playTrack(idx);
    trackListEl.appendChild(li);
  });
}

// Obsługa zdarzeń
audio.addEventListener('ended', () => {
  playTrack((currentIndex + 1) % tracks.length);
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    seekBar.value = (audio.currentTime / audio.duration) * 100;
  }
});

audio.addEventListener('play', () => { btnPlay.textContent = '⏸ Pauza'; });
audio.addEventListener('pause', () => { btnPlay.textContent = '▶️ Graj'; });

seekBar.addEventListener('input', () => {
  if (audio.duration) audio.currentTime = (seekBar.value / 100) * audio.duration;
});

btnPlay.onclick = () => {
  if (currentIndex === -1 && tracks.length > 0) return playTrack(0);
  audio.paused ? audio.play() : audio.pause();
};

document.getElementById('btn-next').onclick = () => playTrack((currentIndex + 1) % tracks.length);
document.getElementById('btn-prev').onclick = () => playTrack((currentIndex - 1 + tracks.length) % tracks.length);

document.getElementById('file-input').onchange = (e) => {
  if (e.target.files.length) saveFiles(e.target.files);
};

document.getElementById('btn-clear').onclick = () => {
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  tx.oncomplete = () => {
    audio.pause();
    audio.src = '';
    currentIndex = -1;
    nowPlayingEl.textContent = 'Brak utworu';
    statusEl.textContent = 'Baza wyczyszczona.';
    loadTrackList();
  };
};

// Start
initDB().then(loadTrackList);