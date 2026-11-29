const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const audio = document.getElementById('audio-player');
const nowPlayingEl = document.getElementById('now-playing');
const trackListEl = document.getElementById('track-list');
const btnPlay = document.getElementById('btn-play');
const seekBar = document.getElementById('seek-bar');
const statusEl = document.getElementById('status');

let db;
let tracks = [];
let currentIndex = -1;
let currentUrl = null;
let preloadedUrl = null;
let preloadedIndex = -1;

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

// 2. Zapisywanie plików do IndexedDB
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

// 3. Wczytanie listy utworów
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

function getTrackBlob(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = reject;
  });
}

// 4. Wczytanie kolejnego utworu Z DYSKU DO RAM z wyprzedzeniem
async function preloadNextTrack() {
  if (tracks.length < 2) return;
  const targetIndex = (currentIndex + 1) % tracks.length;
  if (targetIndex === preloadedIndex && preloadedUrl) return;

  if (preloadedUrl) {
    URL.revokeObjectURL(preloadedUrl);
    preloadedUrl = null;
  }

  const diskBlob = await getTrackBlob(tracks[targetIndex].id);
  if (diskBlob) {
    // Wymusza wczytanie całego pliku do pamięci RAM przed końcem obecnej piosenki
    const buffer = await diskBlob.arrayBuffer();
    const ramBlob = new Blob([buffer], { type: diskBlob.type || 'audio/mpeg' });
    preloadedUrl = URL.createObjectURL(ramBlob);
    preloadedIndex = targetIndex;
  }
}

// 5. Odtwarzanie (synchroniczne dla pre-loadowanego utworu, bez await przed play)
function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;

  if (index === preloadedIndex && preloadedUrl) {
    const oldUrl = currentUrl;
    currentUrl = preloadedUrl;
    preloadedUrl = null;
    preloadedIndex = -1;

    audio.src = currentUrl;
    audio.load();
    audio.play().catch(() => {});

    if (oldUrl) URL.revokeObjectURL(oldUrl);

    afterPlayStarted(index);
  } else {
    // Ręczne kliknięcie innego utworu z listy
    getTrackBlob(tracks[index].id).then(async (diskBlob) => {
      if (!diskBlob) return;
      const buffer = await diskBlob.arrayBuffer();
      const ramBlob = new Blob([buffer], { type: diskBlob.type || 'audio/mpeg' });
      const oldUrl = currentUrl;
      currentUrl = URL.createObjectURL(ramBlob);

      audio.src = currentUrl;
      audio.load();
      audio.play().catch(() => {});

      if (oldUrl) URL.revokeObjectURL(oldUrl);

      afterPlayStarted(index);
    });
  }
}

function afterPlayStarted(index) {
  nowPlayingEl.textContent = tracks[index].name;
  btnPlay.textContent = '⏸ Pauza';
  renderList();
  updateMediaSession(tracks[index].name);
  preloadNextTrack();
}

// 6. Ekran blokady i suwak przewijania
function updatePositionState() {
  if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
    if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(audio.currentTime, audio.duration)
      });
    }
  }
}

function updateMediaSession(title) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: title,
    artist: 'Biblioteka Offline'
  });
  navigator.mediaSession.playbackState = 'playing';

  navigator.mediaSession.setActionHandler('play', () => {
    audio.play();
    navigator.mediaSession.playbackState = 'playing';
    updatePositionState();
  });
  navigator.mediaSession.setActionHandler('pause', () => {
    audio.pause();
    navigator.mediaSession.playbackState = 'paused';
    updatePositionState();
  });
  navigator.mediaSession.setActionHandler('nexttrack', () => {
    playTrack((currentIndex + 1) % tracks.length);
  });
  navigator.mediaSession.setActionHandler('previoustrack', () => {
    playTrack((currentIndex - 1 + tracks.length) % tracks.length);
  });
  navigator.mediaSession.setActionHandler('seekto', (details) => {
    if (details.fastSeek && 'fastSeek' in audio) {
      audio.fastSeek(details.seekTime);
    } else {
      audio.currentTime = details.seekTime;
    }
    updatePositionState();
  });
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

// Zdarzenia jednego odtwarzacza
audio.addEventListener('ended', () => {
  playTrack((currentIndex + 1) % tracks.length);
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    seekBar.value = (audio.currentTime / audio.duration) * 100;
  }
});

audio.addEventListener('loadedmetadata', updatePositionState);

audio.addEventListener('play', () => {
  btnPlay.textContent = '⏸ Pauza';
  updatePositionState();
});

audio.addEventListener('pause', () => {
  btnPlay.textContent = '▶️ Graj';
  updatePositionState();
});

seekBar.addEventListener('input', () => {
  if (audio.duration) {
    audio.currentTime = (seekBar.value / 100) * audio.duration;
    updatePositionState();
  }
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
