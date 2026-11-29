const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const audio = document.getElementById('audio-player');
const titleEl = document.getElementById('now-playing-title');
const artistEl = document.getElementById('now-playing-artist');
const coverArtEl = document.getElementById('cover-art');
const coverPlaceholder = document.getElementById('cover-placeholder');
const playerBg = document.getElementById('player-bg');
const btnPlay = document.getElementById('btn-play');
const seekTouch = document.getElementById('seek-touch');
const seekFill = document.getElementById('seek-fill');
const timeCurrentEl = document.getElementById('time-current');
const timeRemainingEl = document.getElementById('time-remaining');
const statusEl = document.getElementById('status');

const libTitle = document.getElementById('lib-title');
const libBack = document.getElementById('lib-back');
const libContent = document.getElementById('lib-content');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');

let db;
let tracks = [];
let currentIndex = -1;
let isSwitching = false;
let isDraggingSeek = false;
let currentArtworkUrl = null;
let libState = { screen: 'root', filter: null };

const SVG_PLAY = '<svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const SVG_PAUSE = '<svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';

// ================= PASEK POSTĘPU (DOTYKOWY) =================
function updateSeekUI(pct) {
  const clamped = Math.max(0, Math.min(100, pct || 0));
  seekFill.style.width = `${clamped}%`;
}

function seekFromClientX(clientX) {
  const rect = seekTouch.getBoundingClientRect();
  const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  updateSeekUI(pct * 100);
  if (audio.duration && !isNaN(audio.duration)) {
    audio.currentTime = pct * audio.duration;
    timeCurrentEl.textContent = formatTime(audio.currentTime);
    timeRemainingEl.textContent = `-${formatTime(audio.duration - audio.currentTime)}`;
    updatePositionState();
  }
}

seekTouch.addEventListener('pointerdown', (e) => {
  isDraggingSeek = true;
  seekTouch.classList.add('dragging');
  seekTouch.setPointerCapture(e.pointerId);
  seekFromClientX(e.clientX);
});

seekTouch.addEventListener('pointermove', (e) => {
  if (!isDraggingSeek) return;
  seekFromClientX(e.clientX);
});

const stopDragging = () => {
  isDraggingSeek = false;
  seekTouch.classList.remove('dragging');
};
seekTouch.addEventListener('pointerup', stopDragging);
seekTouch.addEventListener('pointercancel', stopDragging);

// ================= PANELE WYSUWANE =================
function openSheet(id) {
  document.getElementById(id).classList.add('open');
}
function closeSheet(id) {
  document.getElementById(id).classList.remove('open');
}
document.querySelectorAll('.sheet-close').forEach(btn => {
  btn.onclick = () => closeSheet(btn.dataset.close);
});
document.querySelectorAll('.sheet-backdrop').forEach(bg => {
  bg.onclick = (e) => { if (e.target === bg) bg.classList.remove('open'); };
});

// ================= NAWIGACJA ZAKŁADEK =================
function switchTab(tab) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(`view-${tab}`).classList.add('active');
  document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');
  if (tab === 'library') renderLibrary();
  if (tab === 'search') renderSearch();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.onclick = () => {
    const tab = btn.dataset.tab;
    if (tab === 'library' && document.getElementById('view-library').classList.contains('active')) {
      libState = { screen: 'root', filter: null };
      renderLibrary();
      return;
    }
    switchTab(tab);
  };
});

// ================= BAZA DANYCH =================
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
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      resolve();
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

function readTags(file) {
  const fallbackName = file.name.replace(/\.[^/.]+$/, '');
  return new Promise((resolve) => {
    if (!window.jsmediatags) {
      return resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        albumArtist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        composer: '',
        track: 999,
        cover: null
      });
    }
    window.jsmediatags.read(file, {
      onSuccess: (tag) => {
        const t = tag.tags || {};
        let coverBlob = null;
        if (t.picture) {
          coverBlob = new Blob([new Uint8Array(t.picture.data)], { type: t.picture.format || 'image/jpeg' });
        }
        const artist = t.artist || 'Nieznany wykonawca';
        const albumArtist =
          (t.TPE2 && t.TPE2.data) ||
          (t.aART && t.aART.data) ||
          t.album_artist ||
          artist;
        const composer =
          (t.TCOM && t.TCOM.data) ||
          (t['©wrt'] && t['©wrt'].data) ||
          t.composer ||
          '';

        resolve({
          title: t.title || fallbackName,
          artist,
          albumArtist,
          album: t.album || 'Bez albumu',
          composer: String(composer).trim(),
          track: parseInt(t.track, 10) || 999,
          cover: coverBlob
        });
      },
      onError: () => resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        albumArtist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        composer: '',
        track: 999,
        cover: null
      })
    });
  });
}

async function saveFiles(fileList) {
  statusEl.textContent = `Dodawanie ${fileList.length} plików...`;
  let count = 0;
  for (const file of fileList) {
    const meta = await readTags(file);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add({
        title: meta.title,
        artist: meta.artist,
        albumArtist: meta.albumArtist,
        album: meta.album,
        composer: meta.composer,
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

function loadTrackList() {
  return new Promise((resolve) => {
    tracks = [];
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        const v = cursor.value;
        const artist = v.artist || 'Nieznany wykonawca';
        tracks.push({
          id: v.id,
          title: v.title || v.name || 'Bez tytułu',
          artist,
          albumArtist: v.albumArtist || artist,
          album: v.album || 'Bez albumu',
          composer: v.composer || '',
          track: v.track || 999,
          hasCover: Boolean(v.hasCover)
        });
        cursor.continue();
      } else {
        tracks.sort((a, b) => a.album.localeCompare(b.album) || a.track - b.track);
        renderLibrary();
        renderSearch();
        resolve();
      }
    };
  });
}

// ================= OKŁADKA I MEDIA SESSION =================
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
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      canvas.getContext('2d').drawImage(img, 0, 0, 512, 512);
      URL.revokeObjectURL(tempUrl);
      canvas.toBlob((resized) => resolve(resized ? URL.createObjectURL(resized) : null), 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(tempUrl); resolve(null); };
    img.src = tempUrl;
  });
}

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

  navigator.mediaSession.setActionHandler('play', () => { audio.play(); updatePositionState(); });
  navigator.mediaSession.setActionHandler('pause', () => { audio.pause(); updatePositionState(); });
  navigator.mediaSession.setActionHandler('nexttrack', () => playTrack((currentIndex + 1) % tracks.length));
  navigator.mediaSession.setActionHandler('previoustrack', () => playTrack((currentIndex - 1 + tracks.length) % tracks.length));
  navigator.mediaSession.setActionHandler('seekto', (d) => {
    audio.currentTime = d.seekTime;
    updatePositionState();
  });
}

// ================= ODTWARZANIE =================
function playTrack(index, openPlayer = false) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const track = tracks[index];

  audio.src = `./local-track/${track.id}`;
  audio.play().catch(() => {});

  titleEl.textContent = track.title;
  artistEl.textContent = track.artist;
  updateSeekUI(0);

  if (track.hasCover) {
    const coverUrl = `./local-cover/${track.id}`;
    coverArtEl.src = coverUrl;
    coverArtEl.style.display = 'block';
    coverPlaceholder.style.display = 'none';
    playerBg.style.backgroundImage = `url('${coverUrl}')`;
  } else {
    coverArtEl.style.display = 'none';
    coverPlaceholder.style.display = 'block';
    playerBg.style.backgroundImage = 'none';
  }

  btnPlay.innerHTML = SVG_PAUSE;
  updateMediaSession(track);
  renderLibrary();
  if (openPlayer) switchTab('player');
}

function formatTime(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ================= MENU 3 KROPEK, AUTORZY I KOLEJKA =================
document.getElementById('btn-more').onclick = () => {
  if (currentIndex < 0 || !tracks[currentIndex]) return;
  document.getElementById('more-sheet-title').textContent = tracks[currentIndex].title;
  openSheet('sheet-more');
};

document.getElementById('opt-go-album').onclick = () => {
  const track = tracks[currentIndex];
  if (!track) return;
  closeSheet('sheet-more');
  libState = { screen: 'albums', filter: track.album };
  switchTab('library');
};

document.getElementById('opt-go-artist').onclick = () => {
  const track = tracks[currentIndex];
  if (!track) return;
  closeSheet('sheet-more');
  libState = { screen: 'artists', filter: track.albumArtist };
  switchTab('library');
};

document.getElementById('opt-credits').onclick = () => {
  const track = tracks[currentIndex];
  if (!track) return;
  closeSheet('sheet-more');
  const box = document.getElementById('credits-content');
  box.innerHTML = `
    <div class="credits-box">
      <div class="credits-label">Utwór</div>
      <div class="credits-value">${track.title}</div>
    </div>
    <div class="credits-box">
      <div class="credits-label">Wykonawca</div>
      <div class="credits-value">${track.artist}</div>
    </div>
    <div class="credits-box">
      <div class="credits-label">Autorzy / Kompozytor (COMPOSER)</div>
      <div class="credits-value">${track.composer || 'Brak danych w metadanych pliku'}</div>
    </div>
  `;
  openSheet('sheet-credits');
};

document.getElementById('btn-queue').onclick = () => {
  const container = document.getElementById('queue-content');
  container.innerHTML = '';

  if (tracks.length === 0 || currentIndex < 0) {
    container.innerHTML = '<p style="color:rgba(255,255,255,0.45);">Brak utworów w kolejce.</p>';
    openSheet('sheet-queue');
    return;
  }

  const nowLabel = document.createElement('div');
  nowLabel.className = 'queue-section-label';
  nowLabel.textContent = 'Teraz odtwarzane';
  container.appendChild(nowLabel);
  renderTrackItems([{ track: tracks[currentIndex], index: currentIndex }], container, () => closeSheet('sheet-queue'));

  const nextLabel = document.createElement('div');
  nextLabel.className = 'queue-section-label';
  nextLabel.textContent = 'Następne w kolejce';
  container.appendChild(nextLabel);

  const upcoming = [];
  for (let i = 1; i < tracks.length; i++) {
    const idx = (currentIndex + i) % tracks.length;
    upcoming.push({ track: tracks[idx], index: idx });
  }
  renderTrackItems(upcoming, container, () => closeSheet('sheet-queue'));
  openSheet('sheet-queue');
};

// ================= BIBLIOTEKA =================
function renderTrackItems(list, container, onPick) {
  const ul = document.createElement('ul');
  ul.className = 'item-list';
  list.forEach(({ track, index }) => {
    const li = document.createElement('li');
    if (index === currentIndex) li.className = 'active';
    const thumb = track.hasCover
      ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
      : `<div class="item-thumb"></div>`;
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${track.artist}</div></div>`;
    li.onclick = () => {
      playTrack(index, !onPick);
      if (onPick) onPick();
    };
    ul.appendChild(li);
  });
  container.appendChild(ul);
}

function renderLibrary() {
  libContent.innerHTML = '';

  if (libState.screen === 'root') {
    libTitle.textContent = 'Biblioteka';
    libBack.style.display = 'none';
    libContent.innerHTML = `
      <ul class="menu-list">
        <li data-go="artists">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5a3 3 0 0 0-6 0v6c0 1.66 1.34 3 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>
          Wykonawcy <span class="chevron">›</span>
        </li>
        <li data-go="playlists">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z"/></svg>
          Playlisty <span class="chevron">›</span>
        </li>
        <li data-go="albums">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
          Albumy <span class="chevron">›</span>
        </li>
        <li data-go="songs">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>
          Utwory <span class="chevron">›</span>
        </li>
      </ul>
    `;
    libContent.querySelectorAll('li').forEach(li => {
      li.onclick = () => {
        libState = { screen: li.dataset.go, filter: null };
        renderLibrary();
      };
    });
    return;
  }

  libBack.style.display = 'flex';

  if (libState.screen === 'playlists') {
    libTitle.textContent = 'Playlisty';
    libContent.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Playlisty dodamy w kolejnej wersji.</p>';
  } else if (libState.screen === 'songs') {
    libTitle.textContent = 'Utwory';
    renderTrackItems(tracks.map((track, index) => ({ track, index })), libContent);
  } else if (libState.screen === 'albums') {
    if (!libState.filter) {
      libTitle.textContent = 'Albumy';
      const albums = new Map();
      tracks.forEach(t => { if (!albums.has(t.album)) albums.set(t.album, t); });
      const ul = document.createElement('ul');
      ul.className = 'item-list';
      albums.forEach((sample, albumName) => {
        const li = document.createElement('li');
        const thumb = sample.hasCover
          ? `<img class="item-thumb" src="./local-cover/${sample.id}" alt="">`
          : `<div class="item-thumb"></div>`;
        li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${albumName}</div><div class="item-sub">${sample.albumArtist}</div></div><span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>`;
        li.onclick = () => { libState.filter = albumName; renderLibrary(); };
        ul.appendChild(li);
      });
      libContent.appendChild(ul);
    } else {
      libTitle.textContent = libState.filter;
      const filtered = tracks.map((track, index) => ({ track, index })).filter(x => x.track.album === libState.filter);
      renderTrackItems(filtered, libContent);
    }
  } else if (libState.screen === 'artists') {
    if (!libState.filter) {
      libTitle.textContent = 'Wykonawcy';
      const artists = [...new Set(tracks.map(t => t.albumArtist))].sort((a, b) => a.localeCompare(b));
      const ul = document.createElement('ul');
      ul.className = 'item-list';
      artists.forEach(artistName => {
        const li = document.createElement('li');
        li.innerHTML = `<div class="item-info"><div class="item-title">${artistName}</div></div><span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>`;
        li.onclick = () => { libState.filter = artistName; renderLibrary(); };
        ul.appendChild(li);
      });
      libContent.appendChild(ul);
    } else {
      libTitle.textContent = libState.filter;
      const filtered = tracks.map((track, index) => ({ track, index })).filter(x => x.track.albumArtist === libState.filter);
      renderTrackItems(filtered, libContent);
    }
  }
}

libBack.onclick = () => {
  if (libState.filter) {
    libState.filter = null;
  } else {
    libState = { screen: 'root', filter: null };
  }
  renderLibrary();
};

// ================= WYSZUKIWARKA =================
function renderSearch() {
  const q = searchInput.value.trim().toLowerCase();
  searchResults.innerHTML = '';
  const list = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) =>
      !q ||
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.albumArtist.toLowerCase().includes(q) ||
      track.album.toLowerCase().includes(q)
    );
  renderTrackItems(list, searchResults);
}

searchInput.addEventListener('input', renderSearch);

// ================= ZDARZENIA AUDIO =================
audio.addEventListener('ended', () => {
  if (!isSwitching) playTrack((currentIndex + 1) % tracks.length);
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    if (!isDraggingSeek) {
      updateSeekUI((audio.currentTime / audio.duration) * 100);
      timeCurrentEl.textContent = formatTime(audio.currentTime);
      timeRemainingEl.textContent = `-${formatTime(audio.duration - audio.currentTime)}`;
    }
    if (!isSwitching && audio.duration - audio.currentTime <= 0.4) {
      isSwitching = true;
      playTrack((currentIndex + 1) % tracks.length);
      setTimeout(() => { isSwitching = false; }, 1500);
    }
  }
});

audio.addEventListener('loadedmetadata', updatePositionState);
audio.addEventListener('playing', () => {
  if (currentIndex >= 0 && tracks[currentIndex]) updateMediaSession(tracks[currentIndex]);
});
audio.addEventListener('play', () => { btnPlay.innerHTML = SVG_PAUSE; updatePositionState(); });
audio.addEventListener('pause', () => { btnPlay.innerHTML = SVG_PLAY; updatePositionState(); });

btnPlay.onclick = () => {
  if (currentIndex === -1 && tracks.length > 0) return playTrack(0);
  audio.paused ? audio.play() : audio.pause();
};
document.getElementById('btn-next').onclick = () => playTrack((currentIndex + 1) % tracks.length);
document.getElementById('btn-prev').onclick = () => playTrack((currentIndex - 1 + tracks.length) % tracks.length);

document.getElementById('btn-add').onclick = () => document.getElementById('file-input').click();
document.getElementById('file-input').onchange = (e) => {
  if (e.target.files.length) saveFiles(e.target.files);
};

document.getElementById('btn-clear').onclick = () => {
  if (!confirm('Wyczyścić całą bibliotekę?')) return;
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  tx.oncomplete = () => {
    audio.pause();
    audio.src = '';
    currentIndex = -1;
    titleEl.textContent = 'Nie odtwarzam';
    artistEl.textContent = 'Wybierz utwór z Biblioteki';
    coverArtEl.style.display = 'none';
    coverPlaceholder.style.display = 'block';
    playerBg.style.backgroundImage = 'none';
    updateSeekUI(0);
    statusEl.textContent = 'Baza wyczyszczona.';
    loadTrackList();
  };
};

// Start
initDB().then(loadTrackList);
