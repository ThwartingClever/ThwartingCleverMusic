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
let currentArtworkUrl = null;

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
  const fallbackName = file.name.replace(/\.[^/.]+$/, '');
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

// 5. Pomocnicze funkcje do okładki na ekranie blokady (blob: URL 512x512)
function getTrackCover(id) {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result?.cover || null);
    req.onerror = () => resolve(null);
  });
}

function resizeCoverToBlobUrl(blob) {
  return new Promise((resolve) => {
    const img = new Image();
    const tempUrl = URL.createObjectURL(blob);
    img.onload = () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas.getContext('2d').drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(tempUrl);
      canvas.toBlob((resized) => {
        resolve(resized ? URL.createObjectURL(resized) : null);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve(null);
    };
    img.src = tempUrl;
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

// 7. Ekran blokady z okładką i suwakiem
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

async function updateMediaSession(track) {
  if (!('mediaSession' in navigator) || !track) return;

  let artwork = [];
  if (track.hasCover) {
    const coverBlob = await getTrackCover(track.id);
    if (coverBlob) {
      if (currentArtworkUrl) URL.revokeObjectURL(currentArtworkUrl);
      currentArtworkUrl = await resizeCoverToBlobUrl(coverBlob);
      if (currentArtworkUrl) {
        artwork = [{ src: currentArtworkUrl, sizes: '512x512', type: 'image/jpeg' }];
      }
    }
  }

  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.album,
    artwork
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

// 8. Renderowanie listy pogrupowanej w albumy
function renderList() {
  trackListEl.innerHTML = '';
  let lastAlbum = null;

  tracks.forEach((t, idx) => {
    if (t.album !== lastAlbum) {
      lastAlbum = t.album;
      const header = document.createElement('li');
      header.textContent = `💿 ${t.album}`;
      header.style.fontWeight = 'bold';
      header.style.marginTop = '12px';
      header.style.opacity = '0.7';
      header.style.pointerEvents = 'none';
      trackListEl.appendChild(header);
    }

    const li = document.createElement('li');
    const num = t.track < 999 ? `${t.track}. ` : '';
    li.textContent = `${num}${t.title} — ${t.artist}`;
    if (idx === currentIndex) li.className = 'active';
    li.onclick = () => playTrack(idx);
    trackListEl.appendChild(li);
  });
}

// Zdarzenia odtwarzacza
audio.addEventListener('ended', () => {
  if (!isSwitching) {
    playTrack((currentIndex + 1) % tracks.length);
  }
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    seekBar.value = (audio.currentTime / audio.duration) * 100;
    if (!isSwitching && audio.duration - audio.currentTime <= 0.4) {
      isSwitching = true;
      playTrack((currentIndex + 1) % tracks.length);
      setTimeout(() => { isSwitching = false; }, 1500);
    }
  }
});

audio.addEventListener('loadedmetadata', updatePositionState);

audio.addEventListener('playing', () => {
  if (currentIndex >= 0 && tracks[currentIndex]) {
    updateMediaSession(tracks[currentIndex]);
  }
});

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
    if (coverArtEl) coverArtEl.style.display = 'none';
    statusEl.textContent = 'Baza wyczyszczona.';
    loadTrackList();
  };
};

// Start
initDB().then(loadTrackList);
