const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const nowPlayingEl = document.getElementById('now-playing');
const trackListEl = document.getElementById('track-list');
const btnPlay = document.getElementById('btn-play');
const seekBar = document.getElementById('seek-bar');
const statusEl = document.getElementById('status');

// Dwa odtwarzacze na zmianę (jeden gra, drugi ma już załadowany kolejny utwór)
let activeAudio = document.getElementById('audio-player');
let inactiveAudio = document.createElement('audio');
inactiveAudio.setAttribute('playsinline', '');
document.body.appendChild(inactiveAudio);

let isSecondUnlocked = false;
let db;
let tracks = [];
let currentIndex = -1;
let activeUrl = null;
let preloadedUrl = null;
let preloadedIndex = -1;

// Odblokowanie drugiego odtwarzacza przy pierwszym kliknięciu użytkownika
function unlockSecondAudio() {
  if (isSecondUnlocked) return;
  isSecondUnlocked = true;
  const silentWav = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  inactiveAudio.src = silentWav;
  inactiveAudio.play().then(() => {
    inactiveAudio.pause();
    inactiveAudio.currentTime = 0;
  }).catch(() => {});
}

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

// 4. Załadowanie kolejnego utworu do nieaktywnego odtwarzacza
async function preloadNextTrack() {
  if (tracks.length < 2) return;
  const targetIndex = (currentIndex + 1) % tracks.length;
  if (targetIndex === preloadedIndex && preloadedUrl) return;

  if (preloadedUrl) URL.revokeObjectURL(preloadedUrl);

  const blob = await getTrackBlob(tracks[targetIndex].id);
  if (blob) {
    preloadedUrl = URL.createObjectURL(blob);
    preloadedIndex = targetIndex;
    inactiveAudio.src = preloadedUrl;
    inactiveAudio.load();
  }
}

// 5. Odtwarzanie (natychmiastowa zamiana odtwarzaczy, jeśli utwór jest gotowy)
async function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;

  if (index === preloadedIndex && preloadedUrl) {
    // Zatrzymaj stary, zamień miejscami i natychmiast odpal gotowy
    activeAudio.pause();
    if (activeUrl) URL.revokeObjectURL(activeUrl);

    const temp = activeAudio;
    activeAudio = inactiveAudio;
    inactiveAudio = temp;

    activeUrl = preloadedUrl;
    preloadedUrl = null;
    preloadedIndex = -1;

    activeAudio.play();
  } else {
    activeAudio.pause();
    const blob = await getTrackBlob(tracks[index].id);
    if (!blob) return;
    if (activeUrl) URL.revokeObjectURL(activeUrl);
    activeUrl = URL.createObjectURL(blob);
    activeAudio.src = activeUrl;
    activeAudio.play();
  }

  nowPlayingEl.textContent = tracks[index].name;
  btnPlay.textContent = '⏸ Pauza';
  renderList();
  updateMediaSession(tracks[index].name);
  preloadNextTrack();
}

// 6. Ekran blokady + suwak czasu (seekto i setPositionState)
function updatePositionState() {
  if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
    if (activeAudio.duration && !isNaN(activeAudio.duration) && isFinite(activeAudio.duration)) {
      navigator.mediaSession.setPositionState({
        duration: activeAudio.duration,
        playbackRate: activeAudio.playbackRate || 1,
        position: Math.min(activeAudio.currentTime, activeAudio.duration)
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
    activeAudio.play();
    navigator.mediaSession.playbackState = 'playing';
    updatePositionState();
  });
  navigator.mediaSession.setActionHandler('pause', () => {
    activeAudio.pause();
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
    if (details.fastSeek && 'fastSeek' in activeAudio) {
      activeAudio.fastSeek(details.seekTime);
    } else {
      activeAudio.currentTime = details.seekTime;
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
    li.onclick = () => {
      unlockSecondAudio();
      playTrack(idx);
    };
    trackListEl.appendChild(li);
  });
}

// Podpięcie zdarzeń do OBU odtwarzaczy
[activeAudio, inactiveAudio].forEach((player) => {
  player.addEventListener('ended', () => {
    if (player !== activeAudio) return;
    playTrack((currentIndex + 1) % tracks.length);
  });

  player.addEventListener('timeupdate', () => {
    if (player !== activeAudio) return;
    if (activeAudio.duration) {
      seekBar.value = (activeAudio.currentTime / activeAudio.duration) * 100;
    }
  });

  player.addEventListener('loadedmetadata', () => {
    if (player === activeAudio) updatePositionState();
  });

  player.addEventListener('play', () => {
    if (player === activeAudio) {
      btnPlay.textContent = '⏸ Pauza';
      updatePositionState();
    }
  });

  player.addEventListener('pause', () => {
    if (player === activeAudio) {
      btnPlay.textContent = '▶️ Graj';
      updatePositionState();
    }
  });
});

seekBar.addEventListener('input', () => {
  if (activeAudio.duration) {
    activeAudio.currentTime = (seekBar.value / 100) * activeAudio.duration;
    updatePositionState();
  }
});

btnPlay.onclick = () => {
  unlockSecondAudio();
  if (currentIndex === -1 && tracks.length > 0) return playTrack(0);
  activeAudio.paused ? activeAudio.play() : activeAudio.pause();
};

document.getElementById('btn-next').onclick = () => {
  unlockSecondAudio();
  playTrack((currentIndex + 1) % tracks.length);
};

document.getElementById('btn-prev').onclick = () => {
  unlockSecondAudio();
  playTrack((currentIndex - 1 + tracks.length) % tracks.length);
};

document.getElementById('file-input').onchange = (e) => {
  if (e.target.files.length) saveFiles(e.target.files);
};

document.getElementById('btn-clear').onclick = () => {
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  tx.oncomplete = () => {
    activeAudio.pause();
    inactiveAudio.pause();
    activeAudio.src = '';
    inactiveAudio.src = '';
    currentIndex = -1;
    nowPlayingEl.textContent = 'Brak utworu';
    statusEl.textContent = 'Baza wyczyszczona.';
    loadTrackList();
  };
};

// Start
initDB().then(loadTrackList);
