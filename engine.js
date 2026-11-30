const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';

const audio = document.getElementById('audio-player');
const viewPlayer = document.getElementById('view-player');
const titleEl = document.getElementById('now-playing-title');
const artistEl = document.getElementById('now-playing-artist');
const coverArtEl = document.getElementById('cover-art');
const coverPlaceholder = document.getElementById('cover-placeholder');
const playerBg = document.getElementById('player-bg');
const btnPlay = document.getElementById('btn-play');
const btnLyrics = document.getElementById('btn-lyrics');
const btnQueue = document.getElementById('btn-queue');
const inlineLyricsEl = document.getElementById('inline-lyrics');
const inlineQueueEl = document.getElementById('inline-queue');
const seekTouch = document.getElementById('seek-touch');
const seekFill = document.getElementById('seek-fill');
const timeCurrentEl = document.getElementById('time-current');
const timeRemainingEl = document.getElementById('time-remaining');
const statusEl = document.getElementById('status');

const libHeader = document.getElementById('lib-header');
const libTitle = document.getElementById('lib-title');
const libBack = document.getElementById('lib-back');
const libContent = document.getElementById('lib-content');
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const searchResults = document.getElementById('search-results');

let db;
let tracks = [];
let queue = [];
let queueIndex = -1;
let isSwitching = false;
let currentArtworkUrl = null;
let statusTimer = null;
let libState = { screen: 'root', filter: null, fromArtist: null };

// Tryb ekranu odtwarzania: 'cover' | 'lyrics' | 'queue'
let playerMode = 'cover';
const STORAGE_STATE_KEY = 'playerState_v1';
let longPressPayload = null;
let toastTimer = null;
let lastSavedTime = 0;

// Stan tekstu zsynchronizowanego
let parsedLyrics = [];
let activeLyricIndex = -1;

// Stan relatywnego przesuwania paska
let isDraggingSeek = false;
let dragStartX = 0;
let dragStartPct = 0;
let currentPct = 0;
let pendingSeekPct = null;

const SVG_PLAY = '<svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const SVG_PAUSE = '<svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';

// ================= REAKCJA WIZUALNA NA DOTYK / PRZYTRZYMANIE =================
const PRESSABLE_SELECTOR = '.item-list li, .album-tracklist li, .menu-list li, .sheet-menu li, .album-play-btn, .pill-btn, .more-btn';
let pressedEl = null;
let pressClearTimer = null;
let pressStartX = 0;
let pressStartY = 0;

function clearPressed(delay = 0) {
  if (pressClearTimer) {
    clearTimeout(pressClearTimer);
    pressClearTimer = null;
  }
  if (!pressedEl) return;
  const el = pressedEl;
  if (delay > 0) {
    pressClearTimer = setTimeout(() => {
      el.classList.remove('is-pressed');
      if (pressedEl === el) pressedEl = null;
      pressClearTimer = null;
    }, delay);
  } else {
    el.classList.remove('is-pressed');
    pressedEl = null;
  }
}

document.addEventListener('touchstart', (e) => {
  const target = e.target.closest(PRESSABLE_SELECTOR);
  if (!target) return;
  clearPressed(0);
  pressedEl = target;
  pressStartX = e.touches[0].clientX;
  pressStartY = e.touches[0].clientY;
  pressedEl.classList.add('is-pressed');
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (!pressedEl) return;
  const dx = Math.abs(e.touches[0].clientX - pressStartX);
  const dy = Math.abs(e.touches[0].clientY - pressStartY);
  if (dx > 8 || dy > 8) clearPressed(0);
}, { passive: true });

document.addEventListener('touchend', () => clearPressed(80), { passive: true });
document.addEventListener('touchcancel', () => clearPressed(0), { passive: true });

document.addEventListener('mousedown', (e) => {
  const target = e.target.closest(PRESSABLE_SELECTOR);
  if (!target) return;
  clearPressed(0);
  pressedEl = target;
  pressedEl.classList.add('is-pressed');
});
document.addEventListener('mouseup', () => clearPressed(80));
document.addEventListener('mouseleave', () => clearPressed(0));

function showToast(msg) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function showStatus(msg, autoHide = false) {
  if (statusTimer) clearTimeout(statusTimer);
  statusEl.textContent = msg;
  if (autoHide && msg) {
    statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 3500);
  }
}

function getCurrentTrack() {
  return (queueIndex >= 0 && queueIndex < queue.length) ? queue[queueIndex] : null;
}

function isTrackSingle(track) {
  if (track.isSingleOverride !== null && track.isSingleOverride !== undefined) {
    return Boolean(track.isSingleOverride);
  }
  if (!track.album || track.album === 'Bez albumu') return true;
  if (track.trackTotal === 1) return true;
  const sameAlbumCount = tracks.filter(t => t.album === track.album).length;
  return sameAlbumCount <= 1;
}

// ================= MESH GRADIENT Z OKŁADKI =================
function resetMeshGradient() {
  playerBg.style.setProperty('--c1', 'rgb(32, 34, 44)');
  playerBg.style.setProperty('--c2', 'rgb(20, 22, 30)');
  playerBg.style.setProperty('--c3', 'rgb(28, 30, 38)');
  playerBg.style.setProperty('--c4', 'rgb(14, 15, 20)');
}

function updateMeshGradientFromCover(coverUrl) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 4, 4);
    const data = ctx.getImageData(0, 0, 4, 4).data;

    const sampleRegion = (x0, y0) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y0 + 2; y++) {
        for (let x = x0; x < x0 + 2; x++) {
          const i = (y * 4 + x) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
      }
      r /= n; g /= n; b /= n;

      const avg = (r + g + b) / 3;
      const sat = 1.25;
      r = Math.min(255, Math.max(0, avg + (r - avg) * sat));
      g = Math.min(255, Math.max(0, avg + (g - avg) * sat));
      b = Math.min(255, Math.max(0, avg + (b - avg) * sat));

      const maxBright = 155;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const scale = lum > maxBright ? maxBright / lum : 1;

      return `rgb(${Math.round(r * scale)}, ${Math.round(g * scale)}, ${Math.round(b * scale)})`;
    };

    playerBg.style.setProperty('--c1', sampleRegion(0, 0));
    playerBg.style.setProperty('--c2', sampleRegion(2, 0));
    playerBg.style.setProperty('--c3', sampleRegion(0, 2));
    playerBg.style.setProperty('--c4', sampleRegion(2, 2));
  };
  img.onerror = resetMeshGradient;
  img.src = coverUrl;
}

// ================= TRYB ODTWARZACZA (OKŁADKA / TEKST / KOLEJKA + ANIMACJA FLIP) =================
function setPlayerMode(mode) {
  const nextMode = (playerMode === mode) ? 'cover' : mode;
  if (nextMode === playerMode) return;

  const coverWrap = document.getElementById('cover-wrap');
  const metaRow = document.querySelector('.player-meta-row');
  const bottomBar = document.querySelector('.player-bottom');
  const isPlayerVisible = viewPlayer.classList.contains('active');

  let firstCover, firstMeta, firstBottom;
  if (isPlayerVisible) {
    firstCover = coverWrap.getBoundingClientRect();
    firstMeta = metaRow.getBoundingClientRect();
    firstBottom = bottomBar.getBoundingClientRect();
  }

  playerMode = nextMode;
  viewPlayer.classList.toggle('compact', playerMode !== 'cover');
  btnLyrics.classList.toggle('active', playerMode === 'lyrics');
  btnQueue.classList.toggle('active', playerMode === 'queue');
  inlineLyricsEl.classList.toggle('active', playerMode === 'lyrics');
  inlineQueueEl.classList.toggle('active', playerMode === 'queue');

  if (playerMode === 'lyrics') renderLyrics();
  if (playerMode === 'queue') renderInlineQueue();

  if (isPlayerVisible && firstCover && firstCover.width > 0) {
    const lastCover = coverWrap.getBoundingClientRect();
    const lastMeta = metaRow.getBoundingClientRect();
    const lastBottom = bottomBar.getBoundingClientRect();

    const dxC = firstCover.left - lastCover.left;
    const dyC = firstCover.top - lastCover.top;
    const swC = firstCover.width / lastCover.width;
    const shC = firstCover.height / lastCover.height;

    const dxM = firstMeta.left - lastMeta.left;
    const dyM = firstMeta.top - lastMeta.top;
    const dyB = firstBottom.top - lastBottom.top;

    coverWrap.style.transition = 'none';
    coverWrap.style.transformOrigin = 'top left';
    coverWrap.style.transform = `translate(${dxC}px, ${dyC}px) scale(${swC}, ${shC})`;

    metaRow.style.transition = 'none';
    metaRow.style.transform = `translate(${dxM}px, ${dyM}px)`;

    bottomBar.style.transition = 'none';
    bottomBar.style.transform = `translateY(${dyB}px)`;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const ease = 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1)';
        coverWrap.style.transition = ease;
        coverWrap.style.transform = 'none';

        metaRow.style.transition = ease;
        metaRow.style.transform = 'none';

        bottomBar.style.transition = ease;
        bottomBar.style.transform = 'none';

        setTimeout(() => {
          coverWrap.style.transition = '';
          coverWrap.style.transformOrigin = '';
          coverWrap.style.transform = '';
          metaRow.style.transition = '';
          metaRow.style.transform = '';
          bottomBar.style.transition = '';
          bottomBar.style.transform = '';
        }, 380);
      });
    });
  }
}

document.getElementById('cover-wrap').onclick = () => {
  if (playerMode !== 'cover') setPlayerMode('cover');
};
btnLyrics.onclick = () => setPlayerMode('lyrics');
btnQueue.onclick = () => setPlayerMode('queue');

// ================= TEKST (LYRICS) =================
function extractLyricsFromTags(t) {
  let raw = '';
  if (t.lyrics) {
    raw = typeof t.lyrics === 'string' ? t.lyrics : (t.lyrics.lyrics || '');
  } else if (t.USLT && t.USLT.data) {
    raw = typeof t.USLT.data === 'string' ? t.USLT.data : (t.USLT.data.lyrics || '');
  } else if (t['©lyr'] && t['©lyr'].data) {
    raw = t['©lyr'].data;
  }
  return String(raw || '').trim();
}

function parseLRC(rawText) {
  if (!rawText) return [];
  const lines = rawText.split(/\r?\n/);
  const result = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const line of lines) {
    const matches = [...line.matchAll(timeRegex)];
    if (matches.length === 0) continue;
    const text = line.replace(timeRegex, '').trim();
    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const frac = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) / 1000 : 0;
      result.push({ time: mins * 60 + secs + frac, text: text || '♪' });
    }
  }
  result.sort((a, b) => a.time - b.time);
  return result;
}

function renderLyrics() {
  const track = getCurrentTrack();
  inlineLyricsEl.innerHTML = '';
  parsedLyrics = [];
  activeLyricIndex = -1;

  if (!track) {
    inlineLyricsEl.innerHTML = '<p style="color:rgba(255,255,255,0.45);">Nie odtwarzam żadnego utworu.</p>';
    return;
  }
  if (!track.lyrics) {
    inlineLyricsEl.innerHTML = '<p style="color:rgba(255,255,255,0.45);">Brak tekstu w metadanych pliku (LYRICS).</p>';
    return;
  }

  parsedLyrics = parseLRC(track.lyrics);

  if (parsedLyrics.length > 0) {
    parsedLyrics.forEach((item, idx) => {
      const p = document.createElement('p');
      p.className = 'lyric-line';
      p.dataset.idx = idx;
      p.textContent = item.text;
      p.onclick = () => {
        audio.currentTime = item.time;
        if (audio.paused) audio.play().catch(() => {});
        updatePositionState();
        syncLyrics(audio.currentTime, true);
      };
      inlineLyricsEl.appendChild(p);
    });
    syncLyrics(audio.currentTime, true);
  } else {
    const p = document.createElement('p');
    p.className = 'lyric-plain';
    p.textContent = track.lyrics;
    inlineLyricsEl.appendChild(p);
  }
}

function syncLyrics(currentTime, forceScroll = false) {
  if (parsedLyrics.length === 0 || playerMode !== 'lyrics') return;

  let newIdx = -1;
  for (let i = 0; i < parsedLyrics.length; i++) {
    if (currentTime + 0.15 >= parsedLyrics[i].time) {
      newIdx = i;
    } else {
      break;
    }
  }

  if (newIdx !== activeLyricIndex || forceScroll) {
    if (activeLyricIndex >= 0) {
      const prevEl = inlineLyricsEl.querySelector(`.lyric-line[data-idx="${activeLyricIndex}"]`);
      if (prevEl) prevEl.classList.remove('active');
    }
    activeLyricIndex = newIdx;
    if (activeLyricIndex >= 0) {
      const currEl = inlineLyricsEl.querySelector(`.lyric-line[data-idx="${activeLyricIndex}"]`);
      if (currEl) {
        currEl.classList.add('active');
        const oneBefore = activeLyricIndex > 0
          ? inlineLyricsEl.querySelector(`.lyric-line[data-idx="${activeLyricIndex - 1}"]`)
          : null;
        const targetTop = oneBefore
          ? Math.max(0, oneBefore.offsetTop - 16)
          : Math.max(0, currEl.offsetTop - 16);
        inlineLyricsEl.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    }
  }
}

// ================= KOLEJKA (W MIEJSCU) =================
function renderInlineQueue() {
  inlineQueueEl.innerHTML = '';
  const current = getCurrentTrack();

  const topRow = document.createElement('div');
  topRow.className = 'queue-top-row';
  topRow.innerHTML = '<h3>Kolejka</h3>';

  const upcoming = current ? queue.slice(queueIndex + 1) : [];
  if (upcoming.length > 0) {
    const clearBtn = document.createElement('button');
    clearBtn.className = 'queue-clear-btn';
    clearBtn.textContent = 'Wymaż';
    clearBtn.onclick = () => {
      queue = queue.slice(0, queueIndex + 1);
      savePlaybackState();
      renderInlineQueue();
    };
    topRow.appendChild(clearBtn);
  }
  inlineQueueEl.appendChild(topRow);

  if (!current || upcoming.length === 0) {
    const empty = document.createElement('p');
    empty.style.color = 'rgba(255,255,255,0.45)';
    empty.style.fontSize = '15px';
    empty.textContent = current ? 'Brak kolejnych utworów w kolejce.' : 'Kolejka jest pusta.';
    inlineQueueEl.appendChild(empty);
    return;
  }

  const ul = document.createElement('ul');
  ul.className = 'item-list';
  upcoming.forEach((track, offset) => {
    const targetIdx = queueIndex + 1 + offset;
    const li = document.createElement('li');
    const thumb = track.hasCover
      ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
      : `<div class="item-thumb"></div>`;
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${track.artist}</div></div>`;
    li.onclick = () => {
      queueIndex = targetIdx;
      playCurrent();
    };
    ul.appendChild(li);
  });
  inlineQueueEl.appendChild(ul);
}

// ================= RELATYWNY PASEK POSTĘPU =================
function updateSeekUI(pct) {
  currentPct = Math.max(0, Math.min(100, pct || 0));
  seekFill.style.width = `${currentPct}%`;
}

seekTouch.addEventListener('pointerdown', (e) => {
  if (!audio.duration || isNaN(audio.duration)) return;
  isDraggingSeek = true;
  dragStartX = e.clientX;
  dragStartPct = (audio.currentTime / audio.duration) * 100;
  pendingSeekPct = null;
  seekTouch.classList.add('dragging');
  seekTouch.setPointerCapture(e.pointerId);
});

seekTouch.addEventListener('pointermove', (e) => {
  if (!isDraggingSeek || !audio.duration) return;
  const rect = seekTouch.getBoundingClientRect();
  const deltaX = e.clientX - dragStartX;
  if (Math.abs(deltaX) < 3 && pendingSeekPct === null) return;

  const deltaPct = (deltaX / rect.width) * 100;
  const nextPct = Math.max(0, Math.min(100, dragStartPct + deltaPct));
  pendingSeekPct = nextPct;
  updateSeekUI(nextPct);

  const previewTime = (nextPct / 100) * audio.duration;
  timeCurrentEl.textContent = formatTime(previewTime);
  timeRemainingEl.textContent = `-${formatTime(audio.duration - previewTime)}`;
});

const finishDragging = () => {
  if (!isDraggingSeek) return;
  isDraggingSeek = false;
  seekTouch.classList.remove('dragging');
  if (pendingSeekPct !== null && audio.duration && !isNaN(audio.duration)) {
    audio.currentTime = (pendingSeekPct / 100) * audio.duration;
    updatePositionState();
  }
  pendingSeekPct = null;
};

seekTouch.addEventListener('pointerup', finishDragging);
seekTouch.addEventListener('pointercancel', finishDragging);

// ================= PANELE WYSUWANE + BLOKADA TŁA I GEST ZAMYKANIA =================
function openSheet(id) {
  clearPressed(0);
  document.getElementById(id).classList.add('open');
  document.body.classList.add('modal-open');
}
function closeSheet(id) {
  document.getElementById(id).classList.remove('open');
  if (!document.querySelector('.sheet-backdrop.open')) {
    document.body.classList.remove('modal-open');
  }
}

document.querySelectorAll('.sheet-close').forEach(btn => {
  btn.onclick = () => closeSheet(btn.dataset.close);
});

document.querySelectorAll('.sheet-backdrop').forEach(bg => {
  let startY = 0;
  let startedOnBackdrop = false;

  bg.onclick = (e) => {
    if (e.target === bg) closeSheet(bg.id);
  };

  bg.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
    startedOnBackdrop = (e.target === bg);
  }, { passive: true });

  bg.addEventListener('touchmove', (e) => {
    const dy = e.touches[0].clientY - startY;
    const sheet = bg.querySelector('.sheet');
    if (startedOnBackdrop) {
      e.preventDefault();
      if (Math.abs(dy) > 28) closeSheet(bg.id);
    } else if (sheet && sheet.scrollTop <= 0 && dy > 45) {
      e.preventDefault();
      closeSheet(bg.id);
    }
  }, { passive: false });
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
      libState = { screen: 'root', filter: null, fromArtist: null };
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

const ID3_GENRES = [
  'Blues','Classic Rock','Country','Dance','Disco','Funk','Grunge','Hip-Hop','Jazz','Metal',
  'New Age','Oldies','Other','Pop','R&B','Rap','Reggae','Rock','Techno','Industrial',
  'Alternative','Ska','Death Metal','Pranks','Soundtrack','Euro-Techno','Ambient','Trip-Hop',
  'Vocal','Jazz+Funk','Fusion','Trance','Classical','Instrumental','Acid','House','Game',
  'Sound Clip','Gospel','Noise','AlternRock','Bass','Soul','Punk','Space','Meditative',
  'Instrumental Pop','Instrumental Rock','Ethnic','Gothic','Darkwave','Techno-Industrial',
  'Electronic','Pop-Folk','Eurodance','Dream','Southern Rock','Comedy','Cult','Gangsta',
  'Top 40','Christian Rap','Pop/Funk','Jungle','Native American','Cabaret','New Wave',
  'Psychadelic','Rave','Showtunes','Trailer','Lo-Fi','Tribal','Acid Punk','Acid Jazz',
  'Polka','Retro','Musical','Rock & Roll','Hard Rock'
];

function decodeGenre(t) {
  let raw = t.genre || (t.TCON && t.TCON.data) || (t['©gen'] && t['©gen'].data) || (t.gnre && t.gnre.data) || '';
  if (Array.isArray(raw)) raw = raw[raw.length - 1];
  const str = String(raw || '').trim();
  if (!str) return '';
  const match = str.match(/^\(?(\d+)\)?$/);
  if (match) {
    const num = parseInt(match[1], 10);
    if (t.gnre && ID3_GENRES[num - 1]) return ID3_GENRES[num - 1];
    if (ID3_GENRES[num]) return ID3_GENRES[num];
  }
  return str;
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
        genre: '',
        composer: '',
        lyrics: '',
        track: 999,
        trackTotal: null,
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
        const genre = decodeGenre(t);
        const lyrics = extractLyricsFromTags(t);

        let trackNum = 999;
        let trackTotal = null;
        if (t.track) {
          const parts = String(t.track).split('/');
          trackNum = parseInt(parts[0], 10) || 999;
          if (parts[1]) trackTotal = parseInt(parts[1], 10) || null;
        }

        resolve({
          title: t.title || fallbackName,
          artist,
          albumArtist,
          album: t.album || 'Bez albumu',
          genre,
          composer: String(composer).trim(),
          lyrics,
          track: trackNum,
          trackTotal,
          cover: coverBlob
        });
      },
      onError: () => resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        albumArtist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        genre: '',
        composer: '',
        lyrics: '',
        track: 999,
        trackTotal: null,
        cover: null
      })
    });
  });
}

async function saveFiles(fileList) {
  showStatus(`Dodawanie ${fileList.length} plików...`, false);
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
        genre: meta.genre,
        composer: meta.composer,
        lyrics: meta.lyrics,
        track: meta.track,
        trackTotal: meta.trackTotal,
        isSingleOverride: null,
        cover: meta.cover,
        hasCover: Boolean(meta.cover),
        blob: file
      });
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    count++;
    showStatus(`Zapisano ${count} / ${fileList.length}...`, false);
  }
  showStatus(`Dodano ${fileList.length} utworów.`, true);
  await loadTrackList();
}

function updateTrackSingleOverride(id, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const record = getReq.result;
      if (record) {
        record.isSingleOverride = value;
        store.put(record);
      }
    };
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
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
          genre: v.genre || '',
          composer: v.composer || '',
          lyrics: v.lyrics || '',
          track: v.track || 999,
          trackTotal: v.trackTotal || null,
          isSingleOverride: v.isSingleOverride !== undefined ? v.isSingleOverride : null,
          hasCover: Boolean(v.hasCover)
        });
        cursor.continue();
      } else {
        tracks.sort((a, b) => a.album.localeCompare(b.album) || a.track - b.track);
        if (queue.length === 0) restorePlaybackState();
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
  navigator.mediaSession.setActionHandler('nexttrack', playNext);
  navigator.mediaSession.setActionHandler('previoustrack', playPrev);
  navigator.mediaSession.setActionHandler('seekto', (d) => {
    audio.currentTime = d.seekTime;
    updatePositionState();
  });
}

// ================= KOLEJKA, ZAPAMIĘTYWANIE STANU I ODTWARZANIE =================
function savePlaybackState() {
  try {
    if (queue.length === 0 || queueIndex < 0) {
      localStorage.removeItem(STORAGE_STATE_KEY);
      return;
    }
    const payload = {
      queueIds: queue.map(t => t.id),
      queueIndex,
      currentTime: audio.currentTime || 0,
      duration: (audio.duration && !isNaN(audio.duration)) ? audio.duration : 0
    };
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function restorePlaybackState() {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.queueIds) || saved.queueIds.length === 0) return;

    const restoredQueue = saved.queueIds
      .map(id => tracks.find(t => t.id === id))
      .filter(Boolean);
    if (restoredQueue.length === 0) return;

    queue = restoredQueue;
    queueIndex = Math.max(0, Math.min(saved.queueIndex || 0, queue.length - 1));
    const track = getCurrentTrack();
    if (!track) return;

    titleEl.textContent = track.title;
    artistEl.textContent = track.artist;

    if (track.hasCover) {
      const coverUrl = `./local-cover/${track.id}`;
      coverArtEl.src = coverUrl;
      coverArtEl.style.display = 'block';
      coverPlaceholder.style.display = 'none';
      updateMeshGradientFromCover(coverUrl);
    } else {
      coverArtEl.style.display = 'none';
      coverPlaceholder.style.display = 'block';
      resetMeshGradient();
    }

    const savedTime = saved.currentTime || 0;
    const savedDur = saved.duration || 0;
    if (savedDur > 0) {
      updateSeekUI((savedTime / savedDur) * 100);
      timeCurrentEl.textContent = formatTime(savedTime);
      timeRemainingEl.textContent = `-${formatTime(Math.max(0, savedDur - savedTime))}`;
    } else {
      updateSeekUI(0);
    }

    audio.src = `./local-track/${track.id}`;
    audio.addEventListener('loadedmetadata', () => {
      if (savedTime > 0 && audio.duration && savedTime < audio.duration) {
        audio.currentTime = savedTime;
      }
      updatePositionState();
    }, { once: true });
    audio.load();
    btnPlay.innerHTML = SVG_PLAY;
  } catch (_) {}
}

function playNextInQueue(payload) {
  if (!payload || !payload.tracks || payload.tracks.length === 0) return;
  if (!getCurrentTrack()) {
    startQueue(payload.tracks, 0, false);
    showToast(payload.isAlbum ? 'Odtwarzam album' : 'Odtwarzam');
    return;
  }
  queue.splice(queueIndex + 1, 0, ...payload.tracks);
  savePlaybackState();
  if (playerMode === 'queue') renderInlineQueue();
  showToast(payload.isAlbum ? 'Album odtworzę jako następny' : 'Odtworzę jako następne');
}

function addToQueue(payload) {
  if (!payload || !payload.tracks || payload.tracks.length === 0) return;
  if (!getCurrentTrack()) {
    startQueue(payload.tracks, 0, false);
    showToast(payload.isAlbum ? 'Odtwarzam album' : 'Odtwarzam');
    return;
  }
  queue.push(...payload.tracks);
  savePlaybackState();
  if (playerMode === 'queue') renderInlineQueue();
  showToast(payload.isAlbum ? 'Dodano album do kolejki' : 'Dodano do kolejki');
}

document.getElementById('opt-play-next').onclick = () => {
  closeSheet('sheet-track-actions');
  playNextInQueue(longPressPayload);
};

document.getElementById('opt-add-queue').onclick = () => {
  closeSheet('sheet-track-actions');
  addToQueue(longPressPayload);
};

function startQueue(list, startIndex = 0, openPlayer = false) {
  if (!list || list.length === 0) return;
  queue = [...list];
  queueIndex = Math.max(0, Math.min(startIndex, queue.length - 1));
  playCurrent(openPlayer);
}

function playCurrent(openPlayer = false) {
  const track = getCurrentTrack();
  if (!track) return;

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
    updateMeshGradientFromCover(coverUrl);
  } else {
    coverArtEl.style.display = 'none';
    coverPlaceholder.style.display = 'block';
    resetMeshGradient();
  }

  btnPlay.innerHTML = SVG_PAUSE;
  savePlaybackState();
  updateMediaSession(track);
  renderLibrary();
  if (playerMode === 'lyrics') renderLyrics();
  if (playerMode === 'queue') renderInlineQueue();
  if (openPlayer) switchTab('player');
}

function playNext() {
  if (queue.length === 0) return;
  if (queueIndex + 1 < queue.length) {
    queueIndex++;
    playCurrent();
  } else {
    audio.pause();
    btnPlay.innerHTML = SVG_PLAY;
    savePlaybackState();
  }
}

function playPrev() {
  if (queue.length === 0) return;
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    updatePositionState();
    savePlaybackState();
    return;
  }
  if (queueIndex > 0) {
    queueIndex--;
    playCurrent();
  } else {
    audio.currentTime = 0;
    updatePositionState();
    savePlaybackState();
  }
}

function formatTime(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ================= MENU 3 KROPEK I AUTORZY =================
document.getElementById('btn-more').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  document.getElementById('more-sheet-title').textContent = track.title;
  const singleNow = isTrackSingle(track);
  document.getElementById('opt-toggle-single').textContent = singleNow
    ? '💿 Przenieś do albumów'
    : '🎵 Oznacz jako singiel';
  openSheet('sheet-more');
};

document.getElementById('opt-go-album').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  libState = { screen: 'albums', filter: track.album, fromArtist: null };
  switchTab('library');
};

document.getElementById('opt-go-artist').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  libState = { screen: 'artists', filter: track.albumArtist, fromArtist: null };
  switchTab('library');
};

document.getElementById('opt-credits').onclick = () => {
  const track = getCurrentTrack();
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

document.getElementById('opt-toggle-single').onclick = async () => {
  const track = getCurrentTrack();
  if (!track) return;
  const newVal = !isTrackSingle(track);
  track.isSingleOverride = newVal;
  const inTracks = tracks.find(t => t.id === track.id);
  if (inTracks) inTracks.isSingleOverride = newVal;
  await updateTrackSingleOverride(track.id, newVal);
  closeSheet('sheet-more');
  renderLibrary();
};

// ================= BIBLIOTEKA =================
function attachLongPress(el, payload, onTap) {
  let timer = null;
  let startX = 0;
  let startY = 0;
  let longFired = false;

  el.addEventListener('contextmenu', (e) => e.preventDefault());

  el.addEventListener('touchstart', (e) => {
    longFired = false;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    timer = setTimeout(() => {
      longFired = true;
      longPressPayload = payload;
      if (navigator.vibrate) navigator.vibrate(15);
      document.getElementById('track-action-title').textContent = payload.title;
      openSheet('sheet-track-actions');
    }, 460);
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!timer) return;
    if (Math.abs(e.touches[0].clientX - startX) > 10 || Math.abs(e.touches[0].clientY - startY) > 10) {
      clearTimeout(timer);
      timer = null;
    }
  }, { passive: true });

  const cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  el.addEventListener('touchend', cancel);
  el.addEventListener('touchcancel', cancel);

  el.onclick = (e) => {
    if (longFired) {
      e.preventDefault();
      e.stopPropagation();
      longFired = false;
      return;
    }
    onTap();
  };
}

function renderTrackItems(list, container, onPick) {
  const current = getCurrentTrack();
  const ul = document.createElement('ul');
  ul.className = 'item-list';
  list.forEach((track, idx) => {
    const li = document.createElement('li');
    if (current && current.id === track.id) li.className = 'active';
    const thumb = track.hasCover
      ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
      : `<div class="item-thumb"></div>`;
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${track.artist}</div></div>`;
    attachLongPress(li, { title: track.title, tracks: [track], isAlbum: false }, () => {
      if (onPick) {
        onPick(track, idx);
      } else {
        startQueue(list, idx, true);
      }
    });
    ul.appendChild(li);
  });
  container.appendChild(ul);
}

function renderAlbumList(albumTracksPool, container, fromArtist = null) {
  const albums = new Map();
  albumTracksPool.forEach(t => {
    if (!isTrackSingle(t) && !albums.has(t.album)) {
      albums.set(t.album, t);
    }
  });
  if (albums.size === 0) return false;

  const ul = document.createElement('ul');
  ul.className = 'item-list';
  albums.forEach((sample, albumName) => {
    const li = document.createElement('li');
    const thumb = sample.hasCover
      ? `<img class="item-thumb" src="./local-cover/${sample.id}" alt="">`
      : `<div class="item-thumb"></div>`;
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${albumName}</div><div class="item-sub">${sample.albumArtist}</div></div><span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>`;
    li.onclick = () => {
      libState = { screen: 'albums', filter: albumName, fromArtist };
      renderLibrary();
    };
    ul.appendChild(li);
  });
  container.appendChild(ul);
  return true;
}

function renderLibrary() {
  libContent.innerHTML = '';
  libHeader.style.display = 'flex';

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
        libState = { screen: li.dataset.go, filter: null, fromArtist: null };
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
    const singles = tracks.filter(t => isTrackSingle(t));
    if (singles.length === 0) {
      libContent.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Brak singli. Możesz oznaczyć utwór jako singiel w menu •••.</p>';
    } else {
      renderTrackItems(singles, libContent);
    }
  } else if (libState.screen === 'albums') {
    if (!libState.filter) {
      libTitle.textContent = 'Albumy';
      const hasAlbums = renderAlbumList(tracks, libContent, null);
      if (!hasAlbums) {
        libContent.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Brak albumów.</p>';
      }
    } else {
      libHeader.style.display = 'none';
      const albumTracks = tracks
        .filter(t => t.album === libState.filter)
        .sort((a, b) => a.track - b.track);
      const sample = albumTracks[0];
      if (!sample) return;

      const hero = document.createElement('div');
      hero.className = 'album-hero';
      const coverHtml = sample.hasCover
        ? `<img class="album-hero-cover" src="./local-cover/${sample.id}" alt="">`
        : `<div class="album-hero-cover"></div>`;
      const albumGenre = (albumTracks.find(t => t.genre) || {}).genre || '';
      const genreHtml = albumGenre ? `<p class="album-hero-genre">${albumGenre}</p>` : '';

      hero.innerHTML = `
        ${coverHtml}
        <h2 class="album-hero-title">${sample.album}</h2>
        <p class="album-hero-artist">${sample.albumArtist}</p>
        ${genreHtml}
        <button class="album-play-btn" id="btn-play-album">▶ Odtwórz</button>
      `;
      libContent.appendChild(hero);

      const playAlbumBtn = document.getElementById('btn-play-album');
      attachLongPress(
        playAlbumBtn,
        { title: sample.album, tracks: albumTracks, isAlbum: true },
        () => startQueue(albumTracks, 0, true)
      );

      const current = getCurrentTrack();
      const ul = document.createElement('ul');
      ul.className = 'album-tracklist';
      albumTracks.forEach((track, idx) => {
        const li = document.createElement('li');
        if (current && current.id === track.id) li.className = 'active';
        const num = track.track < 999 ? track.track : idx + 1;
        const sub = track.artist !== sample.albumArtist ? `<div class="item-sub">${track.artist}</div>` : '';
        li.innerHTML = `
          <span class="track-num">${num}</span>
          <div class="item-info">
            <div class="item-title">${track.title}</div>
            ${sub}
          </div>
        `;
        attachLongPress(li, { title: track.title, tracks: [track], isAlbum: false }, () => startQueue(albumTracks, idx, true));
        ul.appendChild(li);
      });
      libContent.appendChild(ul);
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
        li.onclick = () => { libState = { screen: 'artists', filter: artistName, fromArtist: null }; renderLibrary(); };
        ul.appendChild(li);
      });
      libContent.appendChild(ul);
    } else {
      libTitle.textContent = libState.filter;
      const artistTracks = tracks.filter(t => t.albumArtist === libState.filter);
      const artistAlbumTracks = artistTracks.filter(t => !isTrackSingle(t));
      const artistSingles = artistTracks.filter(t => isTrackSingle(t));

      if (artistAlbumTracks.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'lib-section-label';
        lbl.textContent = 'Albumy';
        libContent.appendChild(lbl);
        renderAlbumList(artistAlbumTracks, libContent, libState.filter);
      }

      if (artistSingles.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'lib-section-label';
        lbl.textContent = 'Single';
        libContent.appendChild(lbl);
        renderTrackItems(artistSingles, libContent);
      }
    }
  }
}

libBack.onclick = () => {
  if (libState.screen === 'albums' && libState.fromArtist) {
    libState = { screen: 'artists', filter: libState.fromArtist, fromArtist: null };
  } else if (libState.filter) {
    libState.filter = null;
  } else {
    libState = { screen: 'root', filter: null, fromArtist: null };
  }
  renderLibrary();
};

// ================= WYSZUKIWARKA =================
function renderSearch() {
  const raw = searchInput.value;
  searchClear.style.display = raw.length > 0 ? 'flex' : 'none';
  const q = raw.trim().toLowerCase();
  searchResults.innerHTML = '';
  const list = tracks.filter(track =>
    !q ||
    track.title.toLowerCase().includes(q) ||
    track.artist.toLowerCase().includes(q) ||
    track.albumArtist.toLowerCase().includes(q) ||
    track.album.toLowerCase().includes(q)
  );
  renderTrackItems(list, searchResults);
}

searchInput.addEventListener('input', renderSearch);
searchClear.onclick = () => {
  searchInput.value = '';
  renderSearch();
  searchInput.focus();
};

// ================= ZDARZENIA AUDIO =================
audio.addEventListener('ended', () => {
  if (!isSwitching) playNext();
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    if (!isDraggingSeek) {
      updateSeekUI((audio.currentTime / audio.duration) * 100);
      timeCurrentEl.textContent = formatTime(audio.currentTime);
      timeRemainingEl.textContent = `-${formatTime(audio.duration - audio.currentTime)}`;
    }
    syncLyrics(audio.currentTime);
    if (Math.abs(audio.currentTime - lastSavedTime) >= 3) {
      lastSavedTime = audio.currentTime;
      savePlaybackState();
    }
    if (!isSwitching && queueIndex + 1 < queue.length && audio.duration - audio.currentTime <= 0.4) {
      isSwitching = true;
      playNext();
      setTimeout(() => { isSwitching = false; }, 1500);
    }
  }
});

audio.addEventListener('loadedmetadata', updatePositionState);
audio.addEventListener('playing', () => {
  const track = getCurrentTrack();
  if (track) updateMediaSession(track);
});
audio.addEventListener('play', () => { btnPlay.innerHTML = SVG_PAUSE; updatePositionState(); });
audio.addEventListener('pause', () => { btnPlay.innerHTML = SVG_PLAY; updatePositionState(); savePlaybackState(); });

btnPlay.onclick = () => {
  if (!getCurrentTrack()) return;
  audio.paused ? audio.play() : audio.pause();
};
document.getElementById('btn-next').onclick = playNext;
document.getElementById('btn-prev').onclick = playPrev;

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
    queue = [];
    queueIndex = -1;
    localStorage.removeItem(STORAGE_STATE_KEY);
    titleEl.textContent = 'Nie odtwarzam';
    artistEl.textContent = 'Wybierz utwór z Biblioteki';
    coverArtEl.style.display = 'none';
    coverPlaceholder.style.display = 'block';
    resetMeshGradient();
    updateSeekUI(0);
    showStatus('Baza wyczyszczona.', true);
    loadTrackList();
  };
};

// Start
initDB().then(loadTrackList);
