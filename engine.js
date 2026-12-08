const DB_NAME = 'OfflineMusicDB';
const STORE_NAME = 'tracks';
const APP_VERSION = 'v1.G60';
const META_VERSION = 51;
let isBackfillingMeta = false;

const audio = document.getElementById('audio-player');
let unmuteTimer = null;

function safeUnmuteAudio() {
  if (unmuteTimer) {
    clearTimeout(unmuteTimer);
    unmuteTimer = null;
  }
  audio.muted = false;
}
const viewPlayer = document.getElementById('view-player');
const playerBottom = document.getElementById('player-bottom');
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

const libCurrLayer = document.getElementById('lib-curr-layer');
const libCurrInner = libCurrLayer ? libCurrLayer.querySelector('.lib-layer-inner') : null;
const libBg = document.getElementById('lib-bg');
const libHeader = document.getElementById('lib-header');
const libTitle = document.getElementById('lib-title');
const libContent = document.getElementById('lib-content');

const libPrevLayer = document.getElementById('lib-prev-layer');
const libPrevInner = libPrevLayer ? libPrevLayer.querySelector('.lib-layer-inner') : null;
const libPrevBg = document.getElementById('lib-prev-bg');
const libPrevTitle = document.getElementById('lib-prev-title');
const libPrevContent = document.getElementById('lib-prev-content');
const libPrevDim = document.getElementById('lib-prev-dim');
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
let libHistory = [];

// Tryb ekranu odtwarzania: 'cover' | 'lyrics' | 'queue'
let playerMode = 'cover';
const STORAGE_STATE_KEY = 'playerState_v1';
const STORAGE_ALBUM_COVERS_KEY = 'albumCovers_v1';
const STORAGE_PRODUCERS_KEY = 'alwaysShowProducers_v1';
const STORAGE_HIDE_SELF_PRODUCER_KEY = 'hideSelfProducer_v1';
const STORAGE_SHOW_GENRE_KEY = 'showGenre_v1';
const STORAGE_HIDE_PLAY_BTN_KEY = 'hidePlayBtn_v1';
const STORAGE_MERGE_EPS_KEY = 'mergeEpsWithAlbums_v1';
const STORAGE_HIDE_ALBUM_ARTIST_FEAT_KEY = 'hideAlbumArtistOnFeats_v1';
const STORAGE_LABEL_ALBUM_KEY = 'artistLabelAlbum_v1';
const STORAGE_LABEL_EP_KEY = 'artistLabelEp_v1';
const STORAGE_LABEL_SINGLE_KEY = 'artistLabelSingle_v1';
let alwaysShowProducers = localStorage.getItem(STORAGE_PRODUCERS_KEY) === '1';
let hideSelfProducer = localStorage.getItem(STORAGE_HIDE_SELF_PRODUCER_KEY) !== '0';
let showGenre = localStorage.getItem(STORAGE_SHOW_GENRE_KEY) !== '0';
let hidePlayBtn = localStorage.getItem(STORAGE_HIDE_PLAY_BTN_KEY) === '1';
let mergeEpsWithAlbums = localStorage.getItem(STORAGE_MERGE_EPS_KEY) === '1';
let separateEpsInLibrary = !mergeEpsWithAlbums;
let hideAlbumArtistOnFeats = localStorage.getItem(STORAGE_HIDE_ALBUM_ARTIST_FEAT_KEY) === '1';
let artistLabelAlbum = localStorage.getItem(STORAGE_LABEL_ALBUM_KEY) || 'Albumy';
let artistLabelEp = localStorage.getItem(STORAGE_LABEL_EP_KEY) || 'Minialbumy';
let artistLabelSingle = localStorage.getItem(STORAGE_LABEL_SINGLE_KEY) || 'Single';
if (artistLabelSingle === "7''") {
  artistLabelSingle = '7"';
  localStorage.setItem(STORAGE_LABEL_SINGLE_KEY, artistLabelSingle);
}


const DEFAULT_ACCENT_COLOR = '#fa2d48';
const STORAGE_ACCENT_COLOR_KEY = 'accentColor_v1';
const FAVICON_MASK_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAGqElEQVR42u2dT4glRx3Hf1XV9b+63+4kKIIYQshCFHYTdycIGnXFQ0BRNpfkYBYE0UtuCrkkIOYSCQRW1ktA9CYIQjwJC+pBBVnBHI1BYtaIIeQQl8n86T/VlcP02zwnq7uTvNevX/f3A8UwMIeZ3/dT//rVdBEBAAAAAAAAAAAAgKVhjFEhhG3v/U+897ve+zdns9lT1lqF6ow3dOm9P+29f1Zr/SbnPBHRjcYYSyGEPznnIMGYQg8h3O+9v6SU2j0Set21+ff7RJRms9lzqNwGY61VIYQHutB3joS+T0QlEcXF3r/QojGmRBU3c04/65y7pLU+bug3a2ATQvfen/Xe/2hJoUOADRjetff+nPf+stZ6d8mhQ4CB9nTdbdl+rLXeZ4ytKnQIMCTyPP9IURSXlVK7PYUOAYbCbDbbVkr1HfogBGCY520RY7xeVVVFRC0RmSnlwKcugJTyyaqq2jWGD9aFUooZY/46fyjT03A/qCkgm7IAVVUR51xPuQaTnwLatiUIACAAgAAAAgAIACAAgAAAAgAIACAAWC2MMQgwYVpjzB4EmCYVEXEp5U9RijWOwET0KvX/cfA+EdVa6+i9P7HOAmRwoDearhkiMtZayrLszM7Ozn9QmvGOAJEOzxbW1P0/oNa69t7/0Dl3B8o/XgHqbphPRJSyLEvW2itFUXzVGGNR9nEKELvQIxElIUQyxvzbe/89Y8xHswyz7RgFmA/xJRElznmSUibn3M/yPD+ntUbqIxXgfUO81vpqCOFRY0xAWcctQDlf0Cml3vbefz/P87uVUgzlHL8AtRAiOedezPP8Ia013u4xIQFqIUTK8/yLUkpUbmIClJzz5L3/Nko2TQGi1jpaa0e3h8c25da0RMTrur6WUjqAAFO1YKT/QoSPgycOBIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACLCBtBBgoiiluFLqJASY6h/PuSGirW4U4BBgenysrmuiwzd3YwSYGoyxiykldIQp4r0/oZS68SJn+v9vA010+C4hhhFgBGits5TSr+u6xitypoYxZsta+0fOebqN3j/6EWBKQ/4shPCE1nrxfb8JAox3i0daa+Oc27bWvrAQfDxG+KMXYDRzoJSShBCaMfZxxtjnYowX2rb9elVV1K30Wzq8skVh1T8CAZRSLMuymRDivpTSF2KMD8cYH2qahh95pd9BF7jqGthEAbIsIyll4JyfSSl9LcZ4oa7rew8ODuhI4FXX27MueIOYN1gA51wgovMxxu/EGL9SluVi4G0XOF9oK+nlnHNKKc2nE7DqBVxRFHc55y5prVO3ZVu8l6ek/u75i3R4K8irQgjsAvrYrhVF8YJS6mjoNfV3seONxhiLRJRCCP+01kKAVZLn+WettYtXs5TrCJ3efz9Q0lr/HhdFrHaufyzLsnnBhxD8UQFeHOV0O4RfIoRwvqqqnzdN884qF3IfkJaISAhxDQKsAGtt0TTNb5umOSAiN9SHNG3bvoJt4JJhjFHbtk+XZdkubOMGl323M/k7JuolY4zxWZZF6vfq9mNf9S6ESN77ezAFLBkhxPkYI6fDZ/Q00N6vOOfUNM0bEGD5U8AjG3Aki3PO/5FS2ocAS6Zpmu0h7UZu9it2X39ZVVWCAMvvWp8cuAAt55wYY78a6zpsrYUvy3Lon8ur7unfSxBgNSPAkGtTEREXQvymaZpdCLCabeCQb+JsGWPEOX+2aRoCqxHgCt3+1e19tkiH9wVfl1KO+uj4ureBVxhj7QCfA1RExJVSP6jrGt1/VeR5/qljnM/vs5XGmHqMt4UPa4mtFDfGvDYfcgcS/j5jLBVFcREJ9UBRFN9gjCU6PPUzhM/+ozHmJSklTv/0gbVWWmvfpn7P+f3P3i+lTMaYO5FMv2uBs0KIREQ7awx/VwiRQgifRyJrYDabfbdbEPYtQZyHf/LkyW8hiTUhpaSiKJ7pRoL9nqaDkohqpVTa2tr6JlIYgATe+8cXjoSvSoT5UfNkrU1FUXwG1R/WzuCUtfYv3WgwF+HDLhIjLRw1F0Ik59wvQghbqPhwnxF8WSn1twURFo+N17cQIh752TQPXmt9NYTwYJbhBSGDR2vN8zw/7Zx7Xin1LyFE6p4b3HbjnCel1FvOueettaewx38PtmEySCnlJ4jo00T0pbZtt4nozN7e3n915SzLWinl65zzP3PO/0BEv6uq6uWyLCtEDgAAAAAAAAAAgKnyLl2zJW94cWrCAAAAAElFTkSuQmCC';
let currentAccentColor = localStorage.getItem(STORAGE_ACCENT_COLOR_KEY) || DEFAULT_ACCENT_COLOR;
let faviconMaskImg = null;

function hexToRgba(hex, alpha) {
  const clean = String(hex || DEFAULT_ACCENT_COLOR).replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(250, 45, 72, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function updateDynamicFavicon(hexColor) {
  const favLink = document.getElementById('app-favicon');
  const touchLink = document.getElementById('app-touch-icon');
  if (!favLink && !touchLink) return;

  const isDefault = String(hexColor || '').toLowerCase() === DEFAULT_ACCENT_COLOR;
  if (isDefault && touchLink) {
    touchLink.href = 'apple-touch-icon.png';
  }

  const paint = (img) => {
    try {
      // 1) Browser favicon: transparent background, tinted note
      if (favLink) {
        const fCanvas = document.createElement('canvas');
        fCanvas.width = 128;
        fCanvas.height = 128;
        const fCtx = fCanvas.getContext('2d');
        fCtx.clearRect(0, 0, 128, 128);
        fCtx.drawImage(img, 0, 0, 128, 128);
        fCtx.globalCompositeOperation = 'source-in';
        fCtx.fillStyle = hexColor;
        fCtx.fillRect(0, 0, 128, 128);
        favLink.href = fCanvas.toDataURL('image/png');
      }

      // 2) Phone home screen icon: solid black background + tinted note
      if (touchLink && !isDefault) {
        const size = 180;
        const tmp = document.createElement('canvas');
        tmp.width = size;
        tmp.height = size;
        const tctx = tmp.getContext('2d');
        const pad = Math.round(size * 0.20);
        const drawSize = size - pad * 2;
        tctx.drawImage(img, pad - 2, pad, drawSize, drawSize);
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = hexColor;
        tctx.fillRect(0, 0, size, size);

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(tmp, 0, 0);
        touchLink.href = canvas.toDataURL('image/png');
      }
    } catch (_) {}
  };

  if (faviconMaskImg && faviconMaskImg.complete) {
    paint(faviconMaskImg);
  } else {
    faviconMaskImg = new Image();
    faviconMaskImg.onload = () => paint(faviconMaskImg);
    faviconMaskImg.src = FAVICON_MASK_DATA_URL;
  }
}

function applyAccentColor(hex, persist = true) {
  const validHex = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? String(hex).toLowerCase() : DEFAULT_ACCENT_COLOR;
  currentAccentColor = validHex;
  document.documentElement.style.setProperty('--accent', validHex);
  document.documentElement.style.setProperty('--accent-soft', hexToRgba(validHex, 0.14));
  if (persist) {
    localStorage.setItem(STORAGE_ACCENT_COLOR_KEY, validHex);
  }
  const inputEl = document.getElementById('accent-color-input');
  if (inputEl && inputEl.value.toLowerCase() !== validHex) {
    inputEl.value = validHex;
  }
  const swatchEl = document.getElementById('accent-swatch-preview');
  if (swatchEl) {
    swatchEl.style.backgroundColor = validHex;
  }
  const resetBtn = document.getElementById('btn-reset-accent');
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', validHex === DEFAULT_ACCENT_COLOR);
  }
  updateDynamicFavicon(validHex);
}

const ARTIST_ALIAS_MAP = {
  'juicethekidd': 'Juice WRLD',
  'travi$ scott': 'Travis Scott',
  'ye': 'Kanye West',
  'kevin parker': 'Tame Impala',
  'frank dukes': 'Ging'
};

function resolveArtistAlias(name) {
  const cleaned = String(name || '')
    .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const key = cleaned.toLowerCase();
  return ARTIST_ALIAS_MAP[key] || cleaned;
}

function normalizePersonName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function splitNameList(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/\s*(?:,|&|;|\/|\bfeat\.?\b|\bft\.?\b|\bwith\b)\s*/i)
    .map(s => s.trim())
    .filter(Boolean);
}

function getFormattedProducers(track) {
  if (!track || !alwaysShowProducers) return '';
  const rawComposer = String(track.composer || '').trim();
  if (!rawComposer) return '';

  let producers = splitNameList(rawComposer);
  if (producers.length === 0) return '';

  if (hideSelfProducer) {
    const rawArtistList = [
      ...splitNameList(track.artist),
      ...splitNameList(track.albumArtist),
      String(track.artist || '').trim(),
      String(track.albumArtist || '').trim()
    ];
    const artistNames = new Set();
    rawArtistList.forEach(n => {
      const norm = normalizePersonName(n);
      if (norm) artistNames.add(norm);
      const canon = normalizePersonName(resolveArtistAlias(n));
      if (canon) artistNames.add(canon);
    });

    producers = producers.filter(p => {
      const pNorm = normalizePersonName(p);
      const pCanon = normalizePersonName(resolveArtistAlias(p));
      return !artistNames.has(pNorm) && !artistNames.has(pCanon);
    });
  }

  // Zastosuj aliasy (np. Frank Dukes -> Ging) i usuń duplikaty zachowując kolejność
  const seen = new Set();
  producers = producers
    .map(p => resolveArtistAlias(p))
    .filter(p => {
      const key = normalizePersonName(p);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  if (producers.length === 0) return '';
  if (producers.length === 1) return producers[0];
  if (producers.length === 2) return `${producers[0]} & ${producers[1]}`;
  return `${producers.slice(0, -1).join(', ')} & ${producers[producers.length - 1]}`;
}

function formatTrackArtist(track) {
  if (!track) return '';
  const base = track.artist || '';
  const prod = getFormattedProducers(track);
  if (prod) {
    return `${base} ♬${prod}`;
  }
  return base;
}

function formatNameJoin(list) {
  if (!list || list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} & ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}`;
}

function formatTracklistArtist(track, albumArtist) {
  if (!track) return '';
  let base = String(track.artist || '').trim();
  if (hideAlbumArtistOnFeats && albumArtist && base) {
    const albumKeys = new Set();
    [...splitNameList(albumArtist), String(albumArtist).trim()].forEach(n => {
      const norm = normalizePersonName(n);
      if (norm) albumKeys.add(norm);
      const canon = normalizePersonName(resolveArtistAlias(n));
      if (canon) albumKeys.add(canon);
    });
    const parts = splitNameList(base);
    const filtered = parts.filter(p => {
      const pNorm = normalizePersonName(p);
      const pCanon = normalizePersonName(resolveArtistAlias(p));
      return !albumKeys.has(pNorm) && !albumKeys.has(pCanon);
    });
    if (filtered.length < parts.length) {
      base = formatNameJoin(filtered);
    }
  }
  const prod = getFormattedProducers(track);
  if (prod) {
    return base ? `${base} ♬${prod}` : `♬${prod}`;
  }
  return base;
}
let albumCoversMap = {};
let longPressPayload = null;
let toastTimer = null;
let lastSavedTime = 0;

// Chowanie sterowania podczas przewijania tekstu / kolejki + auto-powrót kolejki
let controlsHideTimer = null;
let queueIdleResetTimer = null;
let isPanelTouching = false;
let lastAutoScrollAt = 0;

function cancelQueueIdleReset() {
  if (queueIdleResetTimer) {
    clearTimeout(queueIdleResetTimer);
    queueIdleResetTimer = null;
  }
}

function scheduleQueueIdleReset() {
  cancelQueueIdleReset();
  if (playerMode !== 'queue' || !inlineQueueEl) return;
  queueIdleResetTimer = setTimeout(() => {
    queueIdleResetTimer = null;
    if (playerMode !== 'queue' || isPanelTouching || !inlineQueueEl) return;
    if (Math.abs(inlineQueueEl.scrollTop - queueSnapTop) > 4) {
      lastAutoScrollAt = Date.now();
      inlineQueueEl.scrollTo({ top: queueSnapTop, behavior: 'smooth' });
      setTimeout(updateQueueEdgeMask, 360);
    }
  }, 3000);
}

function loadAlbumCoversMap() {
  try {
    const raw = localStorage.getItem(STORAGE_ALBUM_COVERS_KEY);
    albumCoversMap = raw ? JSON.parse(raw) : {};
  } catch (_) {
    albumCoversMap = {};
  }
}

function saveAlbumCoversMap() {
  try {
    localStorage.setItem(STORAGE_ALBUM_COVERS_KEY, JSON.stringify(albumCoversMap));
  } catch (_) {}
}

const ALBUM_COVERS_STORE = 'albumCovers';
const customAlbumCoverUrls = new Map();
let activeAlbumForPhoto = null;

function loadCustomAlbumCoversCache() {
  return new Promise((resolve) => {
    if (!db || !db.objectStoreNames.contains(ALBUM_COVERS_STORE)) return resolve();
    const tx = db.transaction(ALBUM_COVERS_STORE, 'readonly');
    const req = tx.objectStore(ALBUM_COVERS_STORE).openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        const { album, blob } = cursor.value;
        if (album && blob && !customAlbumCoverUrls.has(album)) {
          customAlbumCoverUrls.set(album, URL.createObjectURL(blob));
        }
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = () => resolve();
  });
}

function saveCustomAlbumCoverBlob(albumName, blob) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALBUM_COVERS_STORE, 'readwrite');
    tx.objectStore(ALBUM_COVERS_STORE).put({ album: albumName, blob });
    tx.oncomplete = () => {
      const oldUrl = customAlbumCoverUrls.get(albumName);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      customAlbumCoverUrls.set(albumName, URL.createObjectURL(blob));
      resolve();
    };
    tx.onerror = reject;
  });
}

function deleteCustomAlbumCover(albumName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALBUM_COVERS_STORE, 'readwrite');
    tx.objectStore(ALBUM_COVERS_STORE).delete(albumName);
    tx.oncomplete = () => {
      const oldUrl = customAlbumCoverUrls.get(albumName);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      customAlbumCoverUrls.delete(albumName);
      resolve();
    };
    tx.onerror = reject;
  });
}

function getAlbumCoverSrc(albumName, albumTracks) {
  if (customAlbumCoverUrls.has(albumName)) {
    return customAlbumCoverUrls.get(albumName);
  }
  const coverTrack = getAlbumCoverTrack(albumName, albumTracks);
  return (coverTrack && coverTrack.hasCover) ? `./local-cover/${coverTrack.id}` : null;
}

function getAlbumCoverTrack(albumName, albumTracks) {
  if (!albumTracks || albumTracks.length === 0) return null;
  const savedId = albumCoversMap[albumName];
  if (savedId !== undefined) {
    const picked = albumTracks.find(t => t.id === savedId && t.hasCover);
    if (picked) return picked;
  }
  return albumTracks.find(t => t.hasCover) || albumTracks[0];
}

function showToast(msg) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// Reakcja dotykowa (wyszarzenie / podświetlenie) dla przycisków i opcji menu
function bindTouchHighlight(el, className = 'touch-active') {
  if (!el || el.dataset.touchBound) return;
  el.dataset.touchBound = '1';
  let startX = 0, startY = 0;
  el.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    el.classList.add(className);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (Math.abs(e.touches[0].clientX - startX) > 10 || Math.abs(e.touches[0].clientY - startY) > 10) {
      el.classList.remove(className);
    }
  }, { passive: true });
  const clear = () => el.classList.remove(className);
  el.addEventListener('touchend', clear);
  el.addEventListener('touchcancel', clear);
}

function bindStaticHighlights() {
  document.querySelectorAll('.more-btn, .ctrl-btn, .sub-action-btn, .manage-action-btn, .back-btn, .nav-item, .sheet-menu li').forEach(el => {
    bindTouchHighlight(el);
  });
}

// Stan tekstu zsynchronizowanego
let parsedLyrics = [];
let activeLyricIndex = -1;

// Stan relatywnego przesuwania paska
let isDraggingSeek = false;
let dragStartX = 0;
let dragStartPct = 0;
let currentPct = 0;
let pendingSeekPct = null;

const SVG_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>';
const SVG_PAUSE = '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></svg>';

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

function normalizeReleaseType(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return '';
  if (val.includes('single') || val === 'singiel' || val === 'sp') return 'single';
  if (val === 'ep' || val.includes('extended play') || /\bep\b/.test(val)) return 'ep';
  if (val.includes('album') || val === 'lp') return 'album';
  return '';
}

function decodeReleaseType(t) {
  if (!t) return '';
  // Direct tag keys (MP4 / Vorbis / custom)
  const directCandidates = [
    t.RELEASETYPE,
    t.releasetype,
    t['RELEASE TYPE'],
    t['----:com.apple.iTunes:RELEASETYPE'],
    t['----:com.apple.iTunes:MusicBrainz Album Type']
  ];
  for (const c of directCandidates) {
    if (!c) continue;
    const rawVal = typeof c === 'object' ? (c.data || c.value || '') : c;
    const norm = normalizeReleaseType(rawVal);
    if (norm) return norm;
  }

  // ID3v2 TXXX frames (can be single object or array of frames)
  const txxx = t.TXXX;
  if (txxx) {
    const list = Array.isArray(txxx) ? txxx : [txxx];
    for (const frame of list) {
      const data = frame && frame.data ? frame.data : frame;
      const desc = String((data && (data.user_description || data.description)) || '').trim().toLowerCase();
      if (desc === 'releasetype' || desc === 'release type' || desc === 'musicbrainz album type') {
        const val = data.data !== undefined ? data.data : (data.value !== undefined ? data.value : '');
        const norm = normalizeReleaseType(val);
        if (norm) return norm;
      }
    }
  }

  // Scan any other custom tag keys containing 'releasetype'
  for (const key of Object.keys(t)) {
    if (key.toLowerCase().includes('releasetype')) {
      const item = t[key];
      const rawVal = item && typeof item === 'object' ? (item.data || item.value || '') : item;
      const norm = normalizeReleaseType(rawVal);
      if (norm) return norm;
    }
  }
  return '';
}

function isTrackEP(track) {
  if (!track) return false;
  return track.releaseType === 'ep';
}

function isTrackSingle(track) {
  if (!track) return false;
  if (track.isSingleOverride !== null && track.isSingleOverride !== undefined) {
    return Boolean(track.isSingleOverride);
  }
  if (track.releaseType === 'single') return true;
  if (track.releaseType === 'ep' || track.releaseType === 'album') return false;
  if (!track.album || track.album === 'Bez albumu') return true;
  if (track.trackTotal === 1) return true;
  const sameAlbumCount = tracks.filter(t => t.album === track.album).length;
  return sameAlbumCount <= 1;
}

// ================= CHOWANIE STEROWANIA PRZY PRZEWIJANIU =================
let lastControlsShownAt = 0;

function setControlsHidden(hidden) {
  const wasHidden = playerBottom.classList.contains('controls-hidden');
  playerBottom.classList.toggle('controls-hidden', hidden);
  viewPlayer.classList.toggle('controls-hidden', hidden);
  if (wasHidden && !hidden) {
    lastControlsShownAt = Date.now();
  }
}

function showPlayerControls() {
  if (controlsHideTimer) {
    clearTimeout(controlsHideTimer);
    controlsHideTimer = null;
  }
  setControlsHidden(false);
}

function hidePlayerControlsTemporarily() {
  if (playerMode === 'cover') return;
  setControlsHidden(true);
  if (controlsHideTimer) clearTimeout(controlsHideTimer);
  controlsHideTimer = setTimeout(() => {
    if (!isPanelTouching) {
      setControlsHidden(false);
    }
  }, 900);
}

let lyricsUserScrolling = false;
let lyricsResumeTimer = null;

function cancelLyricsResume() {
  if (lyricsResumeTimer) {
    clearTimeout(lyricsResumeTimer);
    lyricsResumeTimer = null;
  }
}

function resetLyricsUserScroll() {
  lyricsUserScrolling = false;
  cancelLyricsResume();
}

function pauseLyricsAutoScroll(scheduleReturn = false) {
  if (playerMode !== 'lyrics') return;
  lyricsUserScrolling = true;
  if (lyricSettleTimer) {
    clearTimeout(lyricSettleTimer);
    lyricSettleTimer = null;
  }
  cancelLyricsResume();
  if (scheduleReturn) {
    lyricsResumeTimer = setTimeout(() => {
      lyricsResumeTimer = null;
      if (playerMode !== 'lyrics' || isPanelTouching) return;
      lyricsUserScrolling = false;
      syncLyrics(audio.currentTime, true, false);
    }, 3000);
  }
}

function setupScrollAutoHide(panelEl) {
  let touchStartY = 0;
  let lastScrollTop = 0;

  panelEl.addEventListener('touchstart', (e) => {
    isPanelTouching = true;
    touchStartY = e.touches[0].clientY;
    lastScrollTop = panelEl.scrollTop;
    if (panelEl === inlineQueueEl) cancelQueueIdleReset();
    if (panelEl === inlineLyricsEl) cancelLyricsResume();
  }, { passive: true });

  panelEl.addEventListener('touchmove', (e) => {
    if (Math.abs(e.touches[0].clientY - touchStartY) > 8) {
      hidePlayerControlsTemporarily();
      if (panelEl === inlineQueueEl) cancelQueueIdleReset();
      if (panelEl === inlineLyricsEl) pauseLyricsAutoScroll(false);
    }
  }, { passive: true });

  const endTouch = () => {
    isPanelTouching = false;
    lastScrollTop = panelEl.scrollTop;
    if (playerBottom.classList.contains('controls-hidden')) {
      if (controlsHideTimer) clearTimeout(controlsHideTimer);
      controlsHideTimer = setTimeout(() => {
        if (!isPanelTouching) setControlsHidden(false);
      }, 850);
    }
    if (panelEl === inlineQueueEl) scheduleQueueIdleReset();
    if (panelEl === inlineLyricsEl && lyricsUserScrolling) pauseLyricsAutoScroll(true);
  };
  panelEl.addEventListener('touchend', endTouch, { passive: true });
  panelEl.addEventListener('touchcancel', endTouch, { passive: true });

  panelEl.addEventListener('wheel', () => {
    if (panelEl === inlineLyricsEl) pauseLyricsAutoScroll(true);
  }, { passive: true });

  panelEl.addEventListener('scroll', () => {
    const curTop = panelEl.scrollTop;
    const moved = Math.abs(curTop - lastScrollTop);
    lastScrollTop = curTop;

    const now = Date.now();
    if (panelEl === inlineLyricsEl) {
      if (panelEl.scrollLeft !== 0) panelEl.scrollLeft = 0;
      updateLyricsEdgeMask();
      if (!isPanelTouching && now - lastAutoScrollAt >= 650 && now - lastControlsShownAt >= 500 && moved >= 1.5) {
        pauseLyricsAutoScroll(true);
      }
    } else if (panelEl === inlineQueueEl) {
      updateQueueEdgeMask();
      if (now - lastAutoScrollAt >= 650) {
        scheduleQueueIdleReset();
      }
    }
    if (!isPanelTouching) {
      if (now - lastAutoScrollAt < 650) return;
      if (now - lastControlsShownAt < 500) return;
      if (moved < 1.5) return;
    }
    hidePlayerControlsTemporarily();
  }, { passive: true });
}

setupScrollAutoHide(inlineLyricsEl);
setupScrollAutoHide(inlineQueueEl);

// ================= MESH GRADIENT Z OKŁADKI =================
const meshColorsCache = new Map();

function applyMeshColors(targetEl, colors) {
  if (!targetEl || !colors) return;
  targetEl.style.setProperty('--c1', colors[0]);
  targetEl.style.setProperty('--c2', colors[1]);
  targetEl.style.setProperty('--c3', colors[2]);
  targetEl.style.setProperty('--c4', colors[3]);
}

function resetMeshGradient(targetEl = playerBg) {
  if (!targetEl) return;
  applyMeshColors(targetEl, [
    'rgb(32, 34, 44)',
    'rgb(20, 22, 30)',
    'rgb(28, 30, 38)',
    'rgb(14, 15, 20)'
  ]);
}

function updateMeshGradientFromCover(coverUrl, targetEl = playerBg) {
  if (!targetEl) return;
  if (!coverUrl) {
    resetMeshGradient(targetEl);
    return;
  }
  if (meshColorsCache.has(coverUrl)) {
    applyMeshColors(targetEl, meshColorsCache.get(coverUrl));
    return;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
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

      const colors = [
        sampleRegion(0, 0),
        sampleRegion(2, 0),
        sampleRegion(0, 2),
        sampleRegion(2, 2)
      ];
      meshColorsCache.set(coverUrl, colors);
      applyMeshColors(targetEl, colors);
    } catch (_) {
      resetMeshGradient(targetEl);
    }
  };
  img.onerror = () => resetMeshGradient(targetEl);
  img.src = coverUrl;
}

// ================= TRYB ODTWARZACZA (OKŁADKA / TEKST / KOLEJKA + NOWA ANIMACJA) =================
let modeAnimTimer = null;

const SVG_TRASH_ICON = '<svg class="sheet-icon stroke-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff453a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

function hasTrackLyrics(track) {
  return Boolean(track && track.lyrics && String(track.lyrics).trim().length > 0);
}

function updateLyricsButtonState() {
  if (!btnLyrics) return;
  const canShow = hasTrackLyrics(getCurrentTrack());
  btnLyrics.disabled = !canShow;
  btnLyrics.classList.toggle('disabled', !canShow);
  if (!canShow && playerMode === 'lyrics') {
    setPlayerMode('cover');
  }
}

function setPlayerMode(mode) {
  if (mode === 'lyrics' && !hasTrackLyrics(getCurrentTrack())) return;
  const nextMode = (playerMode === mode) ? 'cover' : mode;
  if (nextMode === playerMode) return;

  showPlayerControls();
  if (modeAnimTimer) {
    clearTimeout(modeAnimTimer);
    modeAnimTimer = null;
  }

  const playerTop = document.querySelector('.player-top');
  const playerMiddle = document.querySelector('.player-middle');
  const isPlayerVisible = viewPlayer.classList.contains('active');
  const wasCover = (playerMode === 'cover');
  const toCover = (nextMode === 'cover');

  playerTop.classList.remove('anim-mini-in', 'anim-big-in', 'anim-big-out');
  playerMiddle.classList.remove('anim-in');
  inlineLyricsEl.classList.remove('anim-switch-in');
  inlineQueueEl.classList.remove('anim-switch-in');

  const applyModeState = () => {
    playerMode = nextMode;
    viewPlayer.classList.toggle('compact', playerMode !== 'cover');
    updateTitleMarquee();
    btnLyrics.classList.toggle('active', playerMode === 'lyrics');
    btnQueue.classList.toggle('active', playerMode === 'queue');
    inlineLyricsEl.classList.toggle('active', playerMode === 'lyrics');
    inlineQueueEl.classList.toggle('active', playerMode === 'queue');

    if (playerMode === 'lyrics') renderLyrics(true); else resetLyricsUserScroll();
    if (playerMode === 'queue') renderInlineQueue(); else cancelQueueIdleReset();

    if (isPlayerVisible) {
      if (wasCover !== toCover) {
        if (toCover) {
          void playerTop.offsetWidth;
          playerTop.classList.add('anim-big-in');
        } else {
          void playerTop.offsetWidth;
          playerTop.classList.add('anim-mini-in');
          playerMiddle.classList.add('anim-in');
        }
        modeAnimTimer = setTimeout(() => {
          playerTop.classList.remove('anim-mini-in', 'anim-big-in', 'anim-big-out');
          playerMiddle.classList.remove('anim-in');
        }, 420);
      } else if (!wasCover && !toCover) {
        const activePanel = playerMode === 'lyrics' ? inlineLyricsEl : inlineQueueEl;
        void activePanel.offsetWidth;
        activePanel.classList.add('anim-switch-in');
        modeAnimTimer = setTimeout(() => {
          activePanel.classList.remove('anim-switch-in');
        }, 300);
      }
    }
  };

  if (isPlayerVisible && wasCover && !toCover) {
    playerTop.classList.add('anim-big-out');
    modeAnimTimer = setTimeout(applyModeState, 180);
  } else {
    applyModeState();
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

function updateLyricsEdgeMask() {
  if (!inlineLyricsEl) return;
  const st = inlineLyricsEl.scrollTop;
  const maxScroll = Math.max(0, inlineLyricsEl.scrollHeight - inlineLyricsEl.clientHeight);
  inlineLyricsEl.classList.toggle('at-top', st <= 4);
  inlineLyricsEl.classList.toggle('at-bottom', maxScroll <= 4 || st >= maxScroll - 4);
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
      result.push({ time: mins * 60 + secs + frac, text: text || '♪', isEmpty: !text });
    }
  }
  result.sort((a, b) => a.time - b.time);

  // Nie wyświetlaj pustej nutki (♪) jeśli występuje na samym końcu tekstu
  for (let i = result.length - 1; i >= 0; i--) {
    if (result[i].isEmpty) {
      result[i].hiddenEnd = true;
    } else {
      break;
    }
  }
  return result;
}

let lyricMeasureCtx = null;
function measureLyricWidth(str, isBacking = false) {
  if (!lyricMeasureCtx) {
    const c = document.createElement('canvas');
    lyricMeasureCtx = c.getContext('2d');
  }
  lyricMeasureCtx.font = isBacking
    ? '600 20px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif'
    : '700 28px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  return lyricMeasureCtx.measureText(str).width;
}

function getLyricMaxWidth() {
  const w = inlineLyricsEl ? inlineLyricsEl.clientWidth : 0;
  return (w > 140 ? w - 18 : 318);
}

function balanceLyricLine(text, maxWidthPx = getLyricMaxWidth(), isBacking = false) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return clean;
  if (measureLyricWidth(clean, isBacking) <= maxWidthPx) return clean;

  const words = clean.split(' ');
  if (words.length < 3) return clean;

  let bestIdx = -1;
  let bestScore = Infinity;

  for (let i = 1; i < words.length; i++) {
    const rightCount = words.length - i;
    if (rightCount < 2) continue;

    const left = words.slice(0, i).join(' ');
    const right = words.slice(i).join(' ');
    const wLeft = measureLyricWidth(left, isBacking);
    const wRight = measureLyricWidth(right, isBacking);

    if (wLeft > maxWidthPx || wRight > maxWidthPx) continue;

    const ratio = wLeft / (wLeft + wRight);
    let score = Math.abs(ratio - 0.61) * 100;

    if (wLeft < wRight) {
      score += 55 + ((wRight - wLeft) / maxWidthPx) * 40;
    }

    const prevWord = words[i - 1];
    if (/[,;—–-]$/.test(prevWord) && wLeft >= wRight) {
      score -= 10;
    }

    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx > 0) {
    return `${words.slice(0, bestIdx).join(' ')}\n${words.slice(bestIdx).join(' ')}`;
  }

  let cut = 1;
  for (let i = 1; i < words.length - 1; i++) {
    const cand = words.slice(0, i + 1).join(' ');
    if (measureLyricWidth(cand, isBacking) <= maxWidthPx) {
      cut = i + 1;
    } else {
      break;
    }
  }
  if (cut >= words.length - 1 && words.length >= 3) {
    cut = words.length - 2;
  }
  const firstLine = words.slice(0, cut).join(' ');
  const rest = words.slice(cut).join(' ');
  return `${firstLine}\n${balanceLyricLine(rest, maxWidthPx, isBacking)}`;
}

function splitLyricParentheses(rawLine) {
  const str = String(rawLine || '').trim();
  const backing = [];
  const main = str
    .replace(/\(([^()]+)\)/g, (_, inner) => {
      const cleaned = String(inner || '').trim();
      if (cleaned) backing.push(cleaned);
      return ' ';
    })
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return { main, backing };
}

function populateLyricElement(el, rawText, isPlain = false) {
  const { main, backing } = splitLyricParentheses(rawText);
  if (backing.length === 0) {
    el.textContent = isPlain ? rawText : balanceLyricLine(rawText);
    return;
  }
  if (!main) {
    el.classList.add('lyric-backing-only');
    backing.forEach(part => {
      const span = document.createElement('span');
      span.className = 'lyric-backing';
      span.textContent = isPlain ? part : balanceLyricLine(part, getLyricMaxWidth(), true);
      el.appendChild(span);
    });
    return;
  }
  const mainSpan = document.createElement('span');
  mainSpan.className = 'lyric-main';
  mainSpan.textContent = isPlain ? main : balanceLyricLine(main);
  el.appendChild(mainSpan);
  backing.forEach(part => {
    const bSpan = document.createElement('span');
    bSpan.className = 'lyric-backing';
    bSpan.textContent = isPlain ? part : balanceLyricLine(part, getLyricMaxWidth(), true);
    el.appendChild(bSpan);
  });
}

function renderLyrics(instant = true) {
  resetLyricsUserScroll();
  const track = getCurrentTrack();
  inlineLyricsEl.innerHTML = '';
  inlineLyricsEl.scrollTop = 0;
  inlineLyricsEl.scrollLeft = 0;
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
      if (item.hiddenEnd) return;
      const p = document.createElement('p');
      p.className = 'lyric-line';
      p.dataset.idx = idx;
      if (item.isEmpty) {
        p.classList.add('lyric-line-note');
        const note = document.createElement('span');
        note.className = 'lyric-note';
        note.setAttribute('role', 'img');
        note.setAttribute('aria-label', '♪');
        p.appendChild(note);
      } else {
        populateLyricElement(p, item.text, false);
      }
      p.onclick = () => {
        resetLyricsUserScroll();
        showPlayerControls();
        audio.currentTime = item.time;
        if (audio.paused) audio.play().catch(() => {});
        updatePositionState();
        syncLyrics(audio.currentTime, true, false);
      };
      inlineLyricsEl.appendChild(p);
    });
    syncLyrics(audio.currentTime, true, instant);
    requestAnimationFrame(updateLyricsEdgeMask);
  } else {
    const rawLines = String(track.lyrics).split(/\r?\n/);
    rawLines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) {
        const gap = document.createElement('div');
        gap.className = 'lyric-plain-gap';
        inlineLyricsEl.appendChild(gap);
        return;
      }
      const p = document.createElement('p');
      p.className = 'lyric-plain';
      populateLyricElement(p, trimmed, true);
      inlineLyricsEl.appendChild(p);
    });
    requestAnimationFrame(updateLyricsEdgeMask);
  }
}

// Stała kotwica aktywnego wersu (76px od góry kontenera tekstu — bezpiecznie poniżej górnej maski zanikania 54px)
const LYRIC_ANCHOR_OFFSET = 76;
let lyricSettleTimer = null;

function syncLyrics(currentTime, forceScroll = false, instant = false) {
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
    if (lyricSettleTimer) {
      clearTimeout(lyricSettleTimer);
      lyricSettleTimer = null;
    }

    const prevEl = activeLyricIndex >= 0
      ? inlineLyricsEl.querySelector(`.lyric-line[data-idx="${activeLyricIndex}"]`)
      : null;
    const currEl = newIdx >= 0
      ? inlineLyricsEl.querySelector(`.lyric-line[data-idx="${newIdx}"]`)
      : null;

    // Oblicz wysokość, o jaką skurczy się poprzedni wers nad nowym, żeby nowy wers nie wjechał pod górną maskę
    let collapseAbove = 0;
    if (prevEl && prevEl !== currEl && currEl && prevEl.offsetTop < currEl.offsetTop) {
      if (prevEl.classList.contains('lyric-backing-only')) {
        collapseAbove = prevEl.offsetHeight + 20;
      } else {
        prevEl.querySelectorAll('.lyric-backing').forEach(b => {
          if (b.offsetHeight > 0) collapseAbove += b.offsetHeight + 4;
        });
      }
    }

    if (prevEl) prevEl.classList.remove('active');
    activeLyricIndex = newIdx;

    if (currEl) {
      currEl.classList.add('active');
      if (!forceScroll && (isPanelTouching || lyricsUserScrolling)) {
        return;
      }
      const expectedOffsetTop = Math.max(0, currEl.offsetTop - collapseAbove);
      const maxScroll = Math.max(0, inlineLyricsEl.scrollHeight - inlineLyricsEl.clientHeight);
      const targetTop = Math.min(maxScroll, Math.max(0, expectedOffsetTop - LYRIC_ANCHOR_OFFSET));
      lastAutoScrollAt = Date.now();
      if (instant) {
        inlineLyricsEl.scrollTop = targetTop;
        inlineLyricsEl.scrollLeft = 0;
        updateLyricsEdgeMask();
      } else {
        inlineLyricsEl.scrollTo({ top: targetTop, left: 0, behavior: 'smooth' });
        setTimeout(updateLyricsEdgeMask, 320);
      }

      // Po zakończeniu animacji rozwijania/zwijania chórków (340ms) wyrównaj kotwicę, jeśli nastąpił dryf
      const targetIdx = activeLyricIndex;
      lyricSettleTimer = setTimeout(() => {
        lyricSettleTimer = null;
        if (playerMode !== 'lyrics' || isPanelTouching || lyricsUserScrolling || activeLyricIndex !== targetIdx) return;
        const settledMax = Math.max(0, inlineLyricsEl.scrollHeight - inlineLyricsEl.clientHeight);
        const settledTarget = Math.min(settledMax, Math.max(0, currEl.offsetTop - LYRIC_ANCHOR_OFFSET));
        if (Math.abs(inlineLyricsEl.scrollTop - settledTarget) > 4) {
          lastAutoScrollAt = Date.now();
          inlineLyricsEl.scrollTo({ top: settledTarget, left: 0, behavior: 'smooth' });
          setTimeout(updateLyricsEdgeMask, 260);
        }
      }, 370);
    } else if (forceScroll || (!isPanelTouching && !lyricsUserScrolling)) {
      lastAutoScrollAt = Date.now();
      inlineLyricsEl.scrollTop = 0;
      inlineLyricsEl.scrollLeft = 0;
      updateLyricsEdgeMask();
    }
  }
}

// ================= KOLEJKA (W MIEJSCU) =================
let queueSnapTop = 0;

function updateQueueEdgeMask() {
  if (!inlineQueueEl) return;
  const st = inlineQueueEl.scrollTop;
  const atVeryTop = st <= 4;
  const atQueueHeader = queueSnapTop > 0 && Math.abs(st - queueSnapTop) <= 6;
  inlineQueueEl.classList.toggle('at-top', atVeryTop || atQueueHeader);
}

function renderInlineQueue() {
  inlineQueueEl.innerHTML = '';
  const current = getCurrentTrack();
  const previous = (current && queueIndex > 0) ? queue.slice(0, queueIndex) : [];
  const upcoming = current ? queue.slice(queueIndex + 1) : [];

  if (previous.length > 0) {
    const prevSec = document.createElement('div');
    prevSec.className = 'queue-prev-section';
    const prevHead = document.createElement('div');
    prevHead.className = 'queue-prev-heading';
    prevHead.textContent = 'Poprzednie';
    prevSec.appendChild(prevHead);

    const prevUl = document.createElement('ul');
    prevUl.className = 'item-list';
    previous.forEach((track, idx) => {
      const li = document.createElement('li');
      bindTouchHighlight(li);
      const thumb = track.hasCover
        ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
        : `<div class="item-thumb"></div>`;
      const durHtml = track.duration > 0 ? `<span class="track-duration">${formatTime(track.duration)}</span>` : '';
      li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${formatTrackArtist(track)}</div></div>${durHtml}`;
      li.onclick = () => {
        showPlayerControls();
        queueIndex = idx;
        playCurrent();
      };
      prevUl.appendChild(li);
    });
    prevSec.appendChild(prevUl);
    inlineQueueEl.appendChild(prevSec);
  }

  const upcomingSec = document.createElement('div');
  upcomingSec.className = previous.length > 0 ? 'queue-upcoming-section has-prev' : 'queue-upcoming-section';

  const topRow = document.createElement('div');
  topRow.className = 'queue-top-row';
  topRow.innerHTML = '<h3>Kolejka</h3>';

  if (upcoming.length > 0) {
    const clearBtn = document.createElement('button');
    clearBtn.className = 'queue-clear-btn';
    clearBtn.textContent = 'Wymaż';
    bindTouchHighlight(clearBtn);
    clearBtn.onclick = () => {
      queue = queue.slice(0, queueIndex + 1);
      savePlaybackState();
      renderInlineQueue();
    };
    topRow.appendChild(clearBtn);
  }
  upcomingSec.appendChild(topRow);

  if (!current || upcoming.length === 0) {
    const empty = document.createElement('p');
    empty.style.color = 'rgba(255,255,255,0.45)';
    empty.style.fontSize = '15px';
    empty.textContent = current ? 'Brak kolejnych utworów w kolejce.' : 'Kolejka jest pusta.';
    upcomingSec.appendChild(empty);
  } else {
    const ul = document.createElement('ul');
    ul.className = 'item-list';
    upcoming.forEach((track, offset) => {
      const targetIdx = queueIndex + 1 + offset;
      const li = document.createElement('li');
      bindTouchHighlight(li);
      const thumb = track.hasCover
        ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
        : `<div class="item-thumb"></div>`;
      const durHtml = track.duration > 0 ? `<span class="track-duration">${formatTime(track.duration)}</span>` : '';
      li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${formatTrackArtist(track)}</div></div>${durHtml}`;
      li.onclick = () => {
        showPlayerControls();
        queueIndex = targetIdx;
        playCurrent();
      };
      ul.appendChild(li);
    });
    upcomingSec.appendChild(ul);
  }

  inlineQueueEl.appendChild(upcomingSec);

  if (previous.length > 0) {
    const snapToQueue = () => {
      lastAutoScrollAt = Date.now();
      queueSnapTop = Math.max(0, upcomingSec.offsetTop);
      inlineQueueEl.scrollTop = queueSnapTop;
      updateQueueEdgeMask();
    };
    requestAnimationFrame(() => {
      snapToQueue();
      setTimeout(snapToQueue, 80);
      setTimeout(snapToQueue, 220);
    });
  } else {
    queueSnapTop = 0;
    lastAutoScrollAt = Date.now();
    inlineQueueEl.scrollTop = 0;
    updateQueueEdgeMask();
  }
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

// ================= PANELE WYSUWANE + BLOKADA TŁA I PŁYNNY GEST ZAMYKANIA =================
let sheetTitleMeasureCtx = null;

function fitEllipsisNoTrailingSpace(el) {
  if (!el) return;
  const full = el.dataset.fullText !== undefined ? el.dataset.fullText : el.textContent;
  el.dataset.fullText = full;
  el.textContent = full;

  const maxW = el.clientWidth;
  if (!maxW || el.scrollWidth <= maxW) return;

  if (!sheetTitleMeasureCtx) {
    const c = document.createElement('canvas');
    sheetTitleMeasureCtx = c.getContext('2d');
  }
  const cs = window.getComputedStyle(el);
  sheetTitleMeasureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;

  let lo = 1;
  let hi = full.length;
  let best = '';
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const trimmed = full.slice(0, mid).trimEnd();
    if (!trimmed) {
      lo = mid + 1;
      continue;
    }
    const candidate = `${trimmed}…`;
    if (sheetTitleMeasureCtx.measureText(candidate).width <= maxW) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best) el.textContent = best;
}

function setSheetTitle(elId, text) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.dataset.fullText = text;
  el.textContent = text;
}

function openSheet(id) {
  const bg = document.getElementById(id);
  if (!bg) return;
  const sheet = bg.querySelector('.sheet');
  if (bg._closeTimer) {
    clearTimeout(bg._closeTimer);
    bg._closeTimer = null;
  }
  bg.style.transition = '';
  bg.style.opacity = '';
  if (sheet) {
    sheet.style.transition = '';
    sheet.style.transform = '';
  }
  bg.classList.add('open');
  document.body.classList.add('modal-open');

  const h3 = bg.querySelector('.sheet-header h3');
  if (h3) {
    h3.dataset.fullText = h3.dataset.fullText || h3.textContent;
    fitEllipsisNoTrailingSpace(h3);
  }

  requestAnimationFrame(() => {
    void bg.offsetWidth;
    bg.classList.add('visible');
    if (h3) fitEllipsisNoTrailingSpace(h3);
  });
}

function closeSheet(id) {
  const bg = document.getElementById(id);
  if (!bg || !bg.classList.contains('open')) return;
  const sheet = bg.querySelector('.sheet');
  if (bg._closeTimer) clearTimeout(bg._closeTimer);

  bg.style.transition = 'opacity 0.24s ease';
  bg.style.opacity = '0';
  if (sheet) {
    sheet.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
    sheet.style.transform = 'translate3d(0, 100%, 0)';
  }
  bg.classList.remove('visible');
  document.querySelectorAll('.sheet-menu li.touch-active').forEach(li => li.classList.remove('touch-active'));

  bg._closeTimer = setTimeout(() => {
    bg._closeTimer = null;
    bg.classList.remove('open');
    bg.style.transition = '';
    bg.style.opacity = '';
    if (sheet) {
      sheet.style.transition = '';
      sheet.style.transform = '';
    }
    if (!document.querySelector('.sheet-backdrop.open')) {
      document.body.classList.remove('modal-open');
    }
  }, 245);
}

document.querySelectorAll('.sheet-backdrop').forEach(bg => {
  const sheet = bg.querySelector('.sheet');
  let startY = 0;
  let startTime = 0;
  let lastDy = 0;
  let dragging = false;
  let startedOnBackdrop = false;

  bg.onclick = (e) => {
    if (e.target === bg) closeSheet(bg.id);
  };

  bg.addEventListener('touchstart', (e) => {
    if (!bg.classList.contains('open') || e.touches.length !== 1) return;
    startY = e.touches[0].clientY;
    startTime = Date.now();
    lastDy = 0;
    dragging = false;
    startedOnBackdrop = (e.target === bg);
  }, { passive: true });

  bg.addEventListener('touchmove', (e) => {
    if (!bg.classList.contains('open') || !sheet) return;
    const dy = e.touches[0].clientY - startY;

    if (!dragging) {
      if (dy > 8 && (startedOnBackdrop || sheet.scrollTop <= 0)) {
        dragging = true;
        sheet.style.transition = 'none';
        bg.style.transition = 'none';
      } else if (startedOnBackdrop) {
        e.preventDefault();
        return;
      } else {
        return;
      }
    }

    e.preventDefault();
    const clampedDy = Math.max(0, dy);
    lastDy = clampedDy;
    const sheetH = Math.max(200, sheet.offsetHeight || 320);
    const progress = Math.min(1, clampedDy / sheetH);

    sheet.style.transform = `translate3d(0, ${clampedDy}px, 0)`;
    bg.style.opacity = String(Math.max(0, 1 - progress * 0.85));
  }, { passive: false });

  const endDrag = () => {
    if (!dragging || !sheet) return;
    dragging = false;
    const sheetH = Math.max(200, sheet.offsetHeight || 320);
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = lastDy / elapsed;
    const shouldClose = (lastDy > sheetH * 0.28) || (lastDy > 42 && velocity > 0.45);

    if (shouldClose) {
      closeSheet(bg.id);
    } else {
      sheet.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      bg.style.transition = 'opacity 0.24s ease';
      sheet.style.transform = 'translate3d(0, 0, 0)';
      bg.style.opacity = '1';
      setTimeout(() => {
        if (bg.classList.contains('visible')) {
          sheet.style.transition = '';
          sheet.style.transform = '';
          bg.style.transition = '';
          bg.style.opacity = '';
        }
      }, 245);
    }
  };

  bg.addEventListener('touchend', endDrag, { passive: true });
  bg.addEventListener('touchcancel', endDrag, { passive: true });
});

// ================= NAWIGACJA ZAKŁADEK =================

const STORAGE_RECENT_KEY = 'recentlyPlayed_v1';
const miniPlayerEl = document.getElementById('mini-player');
const miniCoverEl = document.getElementById('mini-cover');
const miniCoverPhEl = document.getElementById('mini-cover-ph');
const miniTitleEl = document.getElementById('mini-title');
const miniArtistEl = document.getElementById('mini-artist');
const miniPlayBtnEl = document.getElementById('mini-play-btn');
const homeContentEl = document.getElementById('home-content');

const SVG_MINI_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.75a1.25 1.25 0 0 1 1.9-1.07l11.5 7.25a1.25 1.25 0 0 1 0 2.14l-11.5 7.25A1.25 1.25 0 0 1 6 19.25z"/></svg>';
const SVG_MINI_PAUSE = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>';

function getActiveTabName() {
  const activeNav = document.querySelector('.nav-item.active');
  return activeNav ? activeNav.dataset.tab : 'player';
}

function updateMiniPlayer() {
  if (!miniPlayerEl) return;
  const track = getCurrentTrack();
  const activeTab = getActiveTabName();
  const shouldShow = Boolean(track && activeTab !== 'player');
  miniPlayerEl.classList.toggle('visible', shouldShow);
  document.body.classList.toggle('has-mini-player', shouldShow);
  if (libCurrInner) {
    requestAnimationFrame(() => {
      updateLibScrollLock(libState, libCurrInner);
      syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
    });
  }
  if (!track) return;

  if (miniTitleEl) miniTitleEl.textContent = track.title || '';
  if (miniArtistEl) miniArtistEl.textContent = track.artist || '';
  if (miniCoverEl && miniCoverPhEl) {
    if (track.hasCover) {
      miniCoverEl.src = `./local-cover/${track.id}`;
      miniCoverEl.style.display = 'block';
      miniCoverPhEl.style.display = 'none';
    } else {
      miniCoverEl.style.display = 'none';
      miniCoverPhEl.style.display = 'flex';
    }
  }
  if (miniPlayBtnEl) {
    miniPlayBtnEl.innerHTML = audio.paused ? SVG_MINI_PLAY : SVG_MINI_PAUSE;
  }
}

if (miniPlayerEl) {
  miniPlayerEl.onclick = () => switchTab('player');
}
if (miniPlayBtnEl) {
  miniPlayBtnEl.onclick = (e) => {
    e.stopPropagation();
    if (!getCurrentTrack()) return;
    if (audio.paused) {
      safeUnmuteAudio();
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };
}

function loadRecentlyPlayed() {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function recordRecentlyPlayed(track) {
  if (!track) return;
  const isSingle = isTrackSingle(track);
  const hasSingleAlbum = isSingle && track.album && track.album !== 'Bez albumu';
  const entry = isSingle
    ? (hasSingleAlbum ? { kind: 'single', album: track.album, id: track.id } : { kind: 'single', id: track.id })
    : { kind: 'album', album: track.album };
  const list = loadRecentlyPlayed().filter(item => {
    if (entry.kind === 'single') {
      if (entry.album && item.kind === 'single' && item.album === entry.album) return false;
      return !(item.kind === 'single' && item.id === entry.id);
    }
    return !(item.kind === 'album' && item.album === entry.album);
  });
  list.unshift(entry);
  try {
    localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (_) {}
  if (getActiveTabName() === 'home') renderHome();
}

function renderHome() {
  if (!homeContentEl) return;
  homeContentEl.innerHTML = '';

  const recent = loadRecentlyPlayed();
  const validItems = [];
  for (const item of recent) {
    if (item.kind === 'single') {
      const tr = tracks.find(t => t.id === item.id) || (item.album ? tracks.find(t => isTrackSingle(t) && t.album === item.album) : null);
      if (tr) {
        const hasAlb = Boolean(tr.album && tr.album !== 'Bez albumu');
        const sTracks = hasAlb ? tracks.filter(t => isTrackSingle(t) && t.album === tr.album).sort(compareAlbumTracks) : [tr];
        const primary = sTracks[0] || tr;
        validItems.push({
          kind: 'single',
          title: hasAlb ? primary.album : primary.title,
          sub: primary.albumArtist,
          coverSrc: hasAlb ? getAlbumCoverSrc(primary.album, sTracks) : (primary.hasCover ? `./local-cover/${primary.id}` : null),
          track: primary,
          tracks: sTracks
        });
      }
    } else if (item.kind === 'album') {
      const grp = tracks.filter(t => !isTrackSingle(t) && t.album === item.album).sort(compareAlbumTracks);
      if (grp.length > 0) {
        validItems.push({
          kind: 'album',
          title: item.album,
          sub: grp[0].albumArtist,
          coverSrc: getAlbumCoverSrc(item.album, grp),
          tracks: grp
        });
      }
    }
  }

  const lbl = document.createElement('div');
  lbl.className = 'lib-section-label';
  lbl.style.marginTop = '4px';
  lbl.textContent = 'Ostatnio odtwarzane';
  homeContentEl.appendChild(lbl);

  if (validItems.length === 0) {
    const empty = document.createElement('p');
    empty.style.color = 'rgba(255,255,255,0.45)';
    empty.style.fontSize = '15px';
    empty.textContent = 'Brak ostatnio odtwarzanych utworów.';
    homeContentEl.appendChild(empty);
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'album-grid';
  validItems.forEach(item => {
    const card = document.createElement('div');
    card.className = 'album-grid-card';
    const coverHtml = item.coverSrc
      ? `<img class="album-grid-cover" src="${item.coverSrc}" alt="">`
      : `<div class="album-grid-cover"></div>`;
    card.innerHTML = `
      ${coverHtml}
      <div class="album-grid-title">${item.title}</div>
      <div class="album-grid-sub">${item.sub}</div>
    `;
    if (item.kind === 'album') {
      attachLongPressMenu(
        card,
        { title: item.title, items: item.tracks, track: null, kind: 'album', showCredits: false },
        () => openLibraryFromTab({ screen: 'albums', filter: item.title, fromArtist: null }, 'home')
      );
    } else {
      attachLongPressMenu(
        card,
        { title: item.track.title, items: [item.track], track: item.track, kind: 'track', showCredits: true },
        () => openLibraryFromTab({ screen: 'single', filter: item.track.id, fromArtist: null }, 'home')
      );
    }
    grid.appendChild(card);
  });
  homeContentEl.appendChild(grid);
}

function updateNavBottomFade(tab) {
  const fadeEl = document.getElementById('nav-bottom-fade');
  if (fadeEl) fadeEl.classList.toggle('hidden', tab === 'player');
}

function switchTab(tab) {
  if (tab !== 'search' && document.activeElement === searchInput) {
    searchInput.blur();
  }
  if (tab !== 'search') setKeyboardOpen(false);
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(`view-${tab}`).classList.add('active');
  document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');
  updateNavBottomFade(tab);
  updateMiniPlayer();
  if (tab === 'home') renderHome();
  if (tab === 'player') { showPlayerControls(); updateTitleMarquee(); }
  if (tab === 'manage') renderManageStats();
  if (tab === 'library') renderLibrary();
  if (tab === 'search') renderSearch();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.onclick = () => {
    const tab = btn.dataset.tab;
    if (tab === 'library' && document.getElementById('view-library').classList.contains('active')) {
      libHistory = [];
      libState = { screen: 'root', filter: null, fromArtist: null };
      renderLibrary();
      return;
    }
    switchTab(tab);
  };
});

// ================= STATYSTYKI (ZAKŁADKA ZARZĄDZAJ) =================
function renderManageStats() {
  const songsCount = tracks.length;
  const singlesCount = groupSingleTracks(tracks.filter(t => isTrackSingle(t))).length;
  const albumSet = new Set();
  const artistSet = new Set();
  tracks.forEach(t => {
    if (!isTrackSingle(t)) albumSet.add(t.album);
    if (t.albumArtist) artistSet.add(t.albumArtist);
  });

  const elSongs = document.getElementById('stat-songs');
  const elAlbums = document.getElementById('stat-albums');
  const elArtists = document.getElementById('stat-artists');
  const elSingles = document.getElementById('stat-singles');
  const elVer = document.getElementById('app-version-label');

  if (elSongs) elSongs.textContent = songsCount;
  if (elAlbums) elAlbums.textContent = albumSet.size;
  if (elArtists) elArtists.textContent = artistSet.size;
  if (elSingles) elSingles.textContent = singlesCount;
  if (elVer) elVer.textContent = APP_VERSION;
}

// ================= BAZA DANYCH =================
const ARTIST_PHOTOS_STORE = 'artistPhotos';
const artistPhotoUrls = new Map();
let activeArtistForPhoto = null;


function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
      if (!database.objectStoreNames.contains(ARTIST_PHOTOS_STORE)) {
        database.createObjectStore(ARTIST_PHOTOS_STORE, { keyPath: 'artist' });
      }
      if (!database.objectStoreNames.contains(ALBUM_COVERS_STORE)) {
        database.createObjectStore(ALBUM_COVERS_STORE, { keyPath: 'album' });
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
  if (Array.isArray(raw)) {
    if (raw.length === 2 && typeof raw[0] === 'number' && typeof raw[1] === 'number') {
      raw = (raw[0] << 8) | raw[1];
    } else {
      raw = raw[raw.length - 1];
    }
  }
  const str = String(raw || '').trim();
  if (!str) return '';
  const match = str.match(/^\(?(\d+)\)?$/);
  if (match) {
    let num = parseInt(match[1], 10);
    // Naprawa odwróconych bajtów (endianness) w atomie gnre plików .m4a (np. 3584 = 0x0E00 -> 14)
    if (num > 255 && (num & 0xFF) === 0) {
      num = num >> 8;
    }
    if (t.gnre && num > 0 && ID3_GENRES[num - 1]) return ID3_GENRES[num - 1];
    if (num >= 0 && ID3_GENRES[num]) return ID3_GENRES[num];
    return '';
  }
  return str;
}

const PL_MONTHS_GEN = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'
];
const PL_MONTHS_NOM = [
  'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec',
  'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'
];

function formatReleaseDateDisplay(rawStr) {
  const str = String(rawStr || '').trim();
  if (!str) return '';

  // ISO: YYYY-MM-DD (opcjonalnie z godziną T...)
  let m = str.match(/\b((?:19|20)\d{2})[-./](\d{1,2})[-./](\d{1,2})\b/);
  if (m) {
    const year = m[1];
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${day} ${PL_MONTHS_GEN[month - 1]} ${year}`;
    }
  }

  // DD.MM.YYYY lub DD-MM-YYYY
  m = str.match(/\b(\d{1,2})[-./](\d{1,2})[-./]((?:19|20)\d{2})\b/);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = m[3];
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${day} ${PL_MONTHS_GEN[month - 1]} ${year}`;
    }
  }

  // YYYY-MM
  m = str.match(/\b((?:19|20)\d{2})[-./](\d{1,2})\b/);
  if (m) {
    const year = m[1];
    const month = parseInt(m[2], 10);
    if (month >= 1 && month <= 12) {
      return `${PL_MONTHS_NOM[month - 1]} ${year}`;
    }
  }

  // Sam rok YYYY
  m = str.match(/\b(19|20)\d{2}\b/) || str.match(/\d{4}/);
  return m ? m[0] : '';
}

function decodeReleaseDate(t) {
  let raw = (t.TDRC && t.TDRC.data) || (t['©day'] && t['©day'].data) || t.year || (t.TYER && t.TYER.data) || '';
  if (Array.isArray(raw)) raw = raw[0];
  let str = String(raw || '').trim();

  // ID3v2.3 może trzymać dzień/miesiąc w TDAT (format DDMM) osobno od TYER (YYYY)
  const tdat = t.TDAT && t.TDAT.data ? String(t.TDAT.data).trim() : '';
  if (/^\d{4}$/.test(str) && /^\d{4}$/.test(tdat)) {
    const dd = tdat.slice(0, 2);
    const mm = tdat.slice(2, 4);
    str = `${str}-${mm}-${dd}`;
  }
  return formatReleaseDateDisplay(str);
}

function decodeYear(t) {
  let raw = (t.TDRC && t.TDRC.data) || (t['©day'] && t['©day'].data) || t.year || (t.TYER && t.TYER.data) || '';
  if (Array.isArray(raw)) raw = raw[0];
  const str = String(raw || '').trim();
  const m = str.match(/\b(19|20)\d{2}\b/) || str.match(/\d{4}/);
  return m ? m[0] : '';
}

function readAudioDuration(blob) {
  return new Promise((resolve) => {
    if (!blob) return resolve(0);
    const tempAudio = new Audio();
    const url = URL.createObjectURL(blob);
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      tempAudio.src = '';
      resolve(val && isFinite(val) && !isNaN(val) ? val : 0);
    };
    const timer = setTimeout(() => finish(0), 4000);
    tempAudio.preload = 'metadata';
    tempAudio.onloadedmetadata = () => finish(tempAudio.duration);
    tempAudio.onerror = () => finish(0);
    tempAudio.src = url;
  });
}





function parseReleaseSortKey(releaseDateStr, yearStr) {
  const raw = String(releaseDateStr || '').trim();
  if (raw) {
    // Format: "10 marca 2017"
    const mGen = raw.match(/^(\d{1,2})\s+([a-ząćęłńóśźż]+)\s+(\d{4})$/i);
    if (mGen) {
      const d = parseInt(mGen[1], 10);
      const mIdx = PL_MONTHS_GEN.indexOf(mGen[2].toLowerCase());
      const y = parseInt(mGen[3], 10);
      if (mIdx >= 0 && y > 0) return y * 10000 + (mIdx + 1) * 100 + d;
    }
    // Format: "marzec 2017"
    const mNom = raw.match(/^([a-ząćęłńóśźż]+)\s+(\d{4})$/i);
    if (mNom) {
      const mIdx = PL_MONTHS_NOM.indexOf(mNom[1].toLowerCase());
      const y = parseInt(mNom[2], 10);
      if (mIdx >= 0 && y > 0) return y * 10000 + (mIdx + 1) * 100 + 99;
    }
    const mY = raw.match(/\b(19|20)\d{2}\b/) || raw.match(/\d{4}/);
    if (mY) return parseInt(mY[0], 10) * 10000 + 9999;
  }
  const yStr = String(yearStr || '').trim();
  const mY2 = yStr.match(/\b(19|20)\d{2}\b/) || yStr.match(/\d{4}/);
  if (mY2) return parseInt(mY2[0], 10) * 10000 + 9999;
  return Infinity;
}

function getEarliestReleaseInfo(trackList) {
  let bestKey = Infinity;
  let bestDate = '';
  let bestYear = '';
  (trackList || []).forEach(t => {
    if (!t) return;
    const key = parseReleaseSortKey(t.releaseDate, t.year);
    if (key < bestKey) {
      bestKey = key;
      bestDate = t.releaseDate || t.year || '';
      bestYear = t.year || (String(bestDate).match(/\b(19|20)\d{2}\b/) || [''])[0];
    }
  });
  return { year: bestYear, releaseDate: bestDate };
}

function decodeInstruments(t) {
  if (!t) return '';
  const direct = [
    t.INSTRUMENTS,
    t.instruments,
    t['----:com.apple.iTunes:INSTRUMENTS'],
    t['----:com.apple.iTunes:instruments']
  ];
  for (const c of direct) {
    if (!c) continue;
    const val = typeof c === 'object' ? (c.data || c.value || '') : c;
    const s = String(val || '').trim();
    if (s) return s;
  }
  if (t.TXXX) {
    const list = Array.isArray(t.TXXX) ? t.TXXX : [t.TXXX];
    for (const frame of list) {
      const data = frame && frame.data ? frame.data : frame;
      const desc = String((data && (data.user_description || data.description)) || '').trim().toLowerCase();
      if (desc === 'instruments') {
        const val = data.data !== undefined ? data.data : (data.value !== undefined ? data.value : '');
        const s = String(val || '').trim();
        if (s) return s;
      }
    }
  }
  for (const key of Object.keys(t)) {
    if (key.toLowerCase() === 'instruments' || key.toLowerCase().endsWith(':instruments')) {
      const item = t[key];
      const val = item && typeof item === 'object' ? (item.data || item.value || '') : item;
      const s = String(val || '').trim();
      if (s) return s;
    }
  }
  return '';
}

function decodeRelated(t) {
  if (!t) return '';
  const direct = [
    t.RELATED,
    t.related,
    t['----:com.apple.iTunes:RELATED'],
    t['----:com.apple.iTunes:related']
  ];
  for (const c of direct) {
    if (!c) continue;
    const val = typeof c === 'object' ? (c.data || c.value || '') : c;
    const s = String(val || '').trim();
    if (s) return s;
  }
  if (t.TXXX) {
    const list = Array.isArray(t.TXXX) ? t.TXXX : [t.TXXX];
    for (const frame of list) {
      const data = frame && frame.data ? frame.data : frame;
      const desc = String((data && (data.user_description || data.description)) || '').trim().toLowerCase();
      if (desc === 'related') {
        const val = data.data !== undefined ? data.data : (data.value !== undefined ? data.value : '');
        const s = String(val || '').trim();
        if (s) return s;
      }
    }
  }
  for (const key of Object.keys(t)) {
    if (key.toLowerCase() === 'related' || key.toLowerCase().endsWith(':related')) {
      const item = t[key];
      const val = item && typeof item === 'object' ? (item.data || item.value || '') : item;
      const s = String(val || '').trim();
      if (s) return s;
    }
  }
  return '';
}

function trackMatchesRelatedTarget(track, targetAlbumName, targetArtistName = '') {
  if (!track || !track.related || !targetAlbumName) return false;
  const targetNorm = normalizePersonName(targetAlbumName);
  if (!targetNorm) return false;

  const targetArtistKeys = new Set();
  if (targetArtistName) {
    const aNorm = normalizePersonName(targetArtistName);
    if (aNorm) targetArtistKeys.add(aNorm);
    const aCanon = normalizePersonName(resolveArtistAlias(targetArtistName));
    if (aCanon) targetArtistKeys.add(aCanon);
  }

  const entries = String(track.related)
    .split(/[;,]/)
    .map(s => s.trim())
    .filter(Boolean);

  for (const entry of entries) {
    // 1) Dopasowanie po samej nazwie wydawnictwa
    if (normalizePersonName(entry) === targetNorm) {
      return true;
    }
    // 2) Dopasowanie z doprecyzowaniem wykonawcy: "Wykonawca - Nazwa wydawnictwa"
    const dashMatch = entry.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (dashMatch && targetArtistKeys.size > 0) {
      const artistPart = dashMatch[1].trim();
      const titlePart = dashMatch[2].trim();
      if (normalizePersonName(titlePart) === targetNorm) {
        const pNorm = normalizePersonName(artistPart);
        const pCanon = normalizePersonName(resolveArtistAlias(artistPart));
        if (targetArtistKeys.has(pNorm) || targetArtistKeys.has(pCanon)) {
          return true;
        }
      }
    }
  }
  return false;
}

function renderRelatedSection(targetAlbumName, targetArtistName, container, interactive = true) {
  if (!targetAlbumName || !container) return;
  const targetTitleNorm = normalizePersonName(targetAlbumName);
  const targetArtistNorm = normalizePersonName(targetArtistName);

  const matched = tracks.filter(t => {
    const tReleaseTitle = (t.album && t.album !== 'Bez albumu') ? t.album : t.title;
    const isSameRelease =
      normalizePersonName(tReleaseTitle) === targetTitleNorm &&
      (!targetArtistNorm || normalizePersonName(t.albumArtist) === targetArtistNorm);
    return !isSameRelease && trackMatchesRelatedTarget(t, targetAlbumName, targetArtistName);
  });
  if (matched.length === 0) return;

  // Zbierz unikalne pozycje (albumy, minialbumy i single) — wszystkie w tej samej wielkości obok siebie
  const items = [];
  const seenAlbums = new Set();
  const seenSingles = new Set();

  matched.forEach(t => {
    const artistKey = normalizePersonName(t.albumArtist);
    if (isTrackSingle(t)) {
      const hasAlb = Boolean(t.album && t.album !== 'Bez albumu');
      const sKey = hasAlb ? `album::${t.album.toLowerCase()}::${artistKey}` : `track::${t.id}`;
      if (seenSingles.has(sKey)) return;
      seenSingles.add(sKey);
      const sTracks = hasAlb
        ? tracks.filter(x => isTrackSingle(x) && x.album === t.album && normalizePersonName(x.albumArtist) === artistKey).sort(compareAlbumTracks)
        : [t];
      const primary = sTracks[0] || t;
      const sYear = getEarliestReleaseInfo(sTracks).year;
      items.push({
        kind: 'single',
        title: hasAlb ? primary.album : primary.title,
        sub: sYear || primary.albumArtist,
        coverSrc: hasAlb ? getAlbumCoverSrc(primary.album, sTracks) : (primary.hasCover ? `./local-cover/${primary.id}` : null),
        track: primary,
        tracks: sTracks
      });
    } else {
      const albKey = `${t.album.toLowerCase()}::${artistKey}`;
      if (seenAlbums.has(albKey)) return;
      seenAlbums.add(albKey);
      const grp = tracks.filter(x => !isTrackSingle(x) && x.album === t.album && normalizePersonName(x.albumArtist) === artistKey).sort(compareAlbumTracks);
      const albYear = getEarliestReleaseInfo(grp).year;
      items.push({
        kind: 'album',
        title: t.album,
        sub: albYear || (grp[0] ? grp[0].albumArtist : ''),
        coverSrc: getAlbumCoverSrc(t.album, grp),
        tracks: grp
      });
    }
  });

  if (items.length === 0) return;

  const section = document.createElement('div');
  section.className = 'related-section locked';

  const lbl = document.createElement('div');
  lbl.className = 'lib-section-label';
  lbl.textContent = 'Powiązane';
  section.appendChild(lbl);

  const grid = document.createElement('div');
  grid.className = 'album-grid related-carousel';

  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'album-grid-card';
    const coverHtml = item.coverSrc
      ? `<img class="album-grid-cover" src="${item.coverSrc}" alt="">`
      : `<div class="album-grid-cover"></div>`;
    card.innerHTML = `
      ${coverHtml}
      <div class="album-grid-title">${item.title}</div>
      <div class="album-grid-sub">${item.sub}</div>
    `;
    if (interactive) {
      if (item.kind === 'album') {
        attachLongPressMenu(
          card,
          { title: item.title, items: item.tracks, track: null, kind: 'album', showCredits: false },
          () => pushLibState({ screen: 'albums', filter: item.title, fromArtist: null })
        );
      } else {
        attachLongPressMenu(
          card,
          { title: item.track.title, items: [item.track], track: item.track, kind: 'track', showCredits: true },
          () => pushLibState({ screen: 'single', filter: item.track.id, fromArtist: null })
        );
      }
    }
    grid.appendChild(card);
  });

  section.appendChild(grid);
  container.appendChild(section);
}

function decodeDiscInfo(t) {
  let disc = 1;
  let discRaw = '';
  let discSubtitle = '';
  if (!t) return { disc, discRaw, discSubtitle };

  // 1) DISCNUMBER / TPOS / disk
  const rawDiscCand = (t.TPOS && t.TPOS.data) || (t.disk && t.disk.data) || t.disk || t.disc || t.DISCNUMBER || (t.part_of_a_set && t.part_of_a_set.data) || '';
  if (rawDiscCand && typeof rawDiscCand === 'object') {
    if (typeof rawDiscCand.disc === 'number' && rawDiscCand.disc > 0) {
      disc = rawDiscCand.disc;
      discRaw = String(rawDiscCand.disc);
    } else if (Array.isArray(rawDiscCand) && rawDiscCand.length >= 4) {
      const n = (rawDiscCand[2] << 8) | rawDiscCand[3];
      if (n > 0) {
        disc = n;
        discRaw = String(n);
      }
    }
  } else if (rawDiscCand !== undefined && rawDiscCand !== null && String(rawDiscCand).trim() !== '') {
    discRaw = String(rawDiscCand).trim();
    const numMatch = discRaw.match(/^(\d+)/);
    if (numMatch) {
      disc = parseInt(numMatch[1], 10) || 1;
    }
  }

  // 2) DISCSUBTITLE / TSST / TXXX
  const directSub = [
    t.TSST,
    t.DISCSUBTITLE,
    t.discsubtitle,
    t.SETSUBTITLE,
    t['DISC SUBTITLE'],
    t['SET SUBTITLE'],
    t['----:com.apple.iTunes:DISCSUBTITLE'],
    t['----:com.apple.iTunes:SETSUBTITLE']
  ];
  for (const c of directSub) {
    if (!c) continue;
    const val = typeof c === 'object' ? (c.data || c.value || '') : c;
    const s = String(val || '').trim();
    if (s) {
      discSubtitle = s;
      break;
    }
  }

  if (!discSubtitle && t.TXXX) {
    const list = Array.isArray(t.TXXX) ? t.TXXX : [t.TXXX];
    for (const frame of list) {
      const data = frame && frame.data ? frame.data : frame;
      const desc = String((data && (data.user_description || data.description)) || '').trim().toLowerCase();
      if (desc === 'discsubtitle' || desc === 'disc subtitle' || desc === 'setsubtitle' || desc === 'set subtitle') {
        const val = data.data !== undefined ? data.data : (data.value !== undefined ? data.value : '');
        const s = String(val || '').trim();
        if (s) {
          discSubtitle = s;
          break;
        }
      }
    }
  }

  if (!discSubtitle) {
    for (const key of Object.keys(t)) {
      const kl = key.toLowerCase();
      if (kl.includes('discsubtitle') || kl.includes('setsubtitle')) {
        const item = t[key];
        const val = item && typeof item === 'object' ? (item.data || item.value || '') : item;
        const s = String(val || '').trim();
        if (s) {
          discSubtitle = s;
          break;
        }
      }
    }
  }

  return { disc, discRaw, discSubtitle };
}

function getCustomDiscLabel(track) {
  if (!track) return '';
  if (track.discSubtitle && String(track.discSubtitle).trim()) {
    return String(track.discSubtitle).trim();
  }
  const raw = String(track.discRaw || '').trim();
  if (raw && !/^\d+(?:\s*\/\s*\d+)?$/.test(raw)) {
    return raw;
  }
  return '';
}

function compareAlbumTracks(a, b) {
  const da = a.disc || 1;
  const db = b.disc || 1;
  if (da !== db) return da - db;
  return (a.track || 999) - (b.track || 999);
}

async function readMp4ExtraTags(blob) {
  const out = { releaseType: '', discSubtitle: '', disc: 0, related: '', instruments: '' };
  if (!blob || typeof blob.arrayBuffer !== 'function') return out;
  try {
    // Sprawdź czy plik ma nagłówek MP4/M4A ('ftyp')
    const headBuf = await blob.slice(0, 12).arrayBuffer();
    const headBytes = new Uint8Array(headBuf);
    if (headBytes.length < 12) return out;
    const ftyp = String.fromCharCode(headBytes[4], headBytes[5], headBytes[6], headBytes[7]);
    if (ftyp !== 'ftyp') return out;

    const fullBuf = await blob.arrayBuffer();
    const bytes = new Uint8Array(fullBuf);
    const dv = new DataView(fullBuf);
    const dec = new TextDecoder('utf-8');

    const len = bytes.length;
    for (let i = 4; i < len - 16; i++) {
      // 1) Atom 'disk' (0x64 0x69 0x73 0x6B)
      if (!out.disc && bytes[i] === 0x64 && bytes[i + 1] === 0x69 && bytes[i + 2] === 0x73 && bytes[i + 3] === 0x6b) {
        const atomSize = dv.getUint32(i - 4, false);
        if (atomSize >= 28 && atomSize <= 64 && i - 4 + atomSize <= len) {
          const subType = String.fromCharCode(bytes[i + 8], bytes[i + 9], bytes[i + 10], bytes[i + 11]);
          if (subType === 'data') {
            const dNum = dv.getUint16(i + 22, false);
            if (dNum > 0 && dNum < 100) out.disc = dNum;
          }
        }
      }

      // 2) Atom '----' (0x2D 0x2D 0x2D 0x2D)
      if (bytes[i] === 0x2d && bytes[i + 1] === 0x2d && bytes[i + 2] === 0x2d && bytes[i + 3] === 0x2d) {
        const atomSize = dv.getUint32(i - 4, false);
        if (atomSize < 24 || atomSize > 2048 || i - 4 + atomSize > len) continue;
        const atomEnd = i - 4 + atomSize;
        let pos = i + 4;
        let nameStr = '';
        let dataStr = '';

        while (pos + 8 <= atomEnd) {
          const subSize = dv.getUint32(pos, false);
          if (subSize < 8 || pos + subSize > atomEnd) break;
          const subType = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
          if (subType === 'name' && subSize > 12) {
            nameStr = dec.decode(bytes.subarray(pos + 12, pos + subSize)).trim();
          } else if (subType === 'data' && subSize > 16) {
            dataStr = dec.decode(bytes.subarray(pos + 16, pos + subSize)).trim();
          }
          pos += subSize;
        }

        const nLow = nameStr.toLowerCase();
        if (!out.releaseType && (nLow === 'releasetype' || nLow === 'release type' || nLow === 'musicbrainz album type')) {
          const norm = normalizeReleaseType(dataStr);
          if (norm) out.releaseType = norm;
        } else if (!out.discSubtitle && (nLow === 'discsubtitle' || nLow === 'disc subtitle' || nLow === 'setsubtitle' || nLow === 'set subtitle')) {
          if (dataStr) out.discSubtitle = dataStr;
        } else if (!out.related && nLow === 'related') {
          if (dataStr) out.related = dataStr;
        } else if (!out.instruments && nLow === 'instruments') {
          if (dataStr) out.instruments = dataStr;
        }
      }
    }
  } catch (_) {}
  return out;
}

function readTags(file) {
  const fallbackName = (file.name || 'Bez tytułu').replace(/\.[^/.]+$/, '');
  return new Promise((resolve) => {
    if (!window.jsmediatags) {
      return resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        albumArtist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        genre: '',
        releaseType: '',
        year: '',
        releaseDate: '',
        composer: '',
        lyrics: '',
        track: 999,
        trackTotal: null,
        disc: 1,
        discRaw: '',
        discSubtitle: '',
        related: '',
        instruments: '',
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
        const releaseType = decodeReleaseType(t);
        const discInfo = decodeDiscInfo(t);
        const relatedVal = decodeRelated(t);
        const instrumentsVal = decodeInstruments(t);
        const year = decodeYear(t);
        const releaseDate = decodeReleaseDate(t);
        const lyrics = extractLyricsFromTags(t);

        let trackNum = 999;
        let trackTotal = null;
        if (t.track) {
          const parts = String(t.track).split('/');
          trackNum = parseInt(parts[0], 10) || 999;
          if (parts[1]) trackTotal = parseInt(parts[1], 10) || null;
        }

        const finishResolve = (extra) => resolve({
          title: t.title || fallbackName,
          artist,
          albumArtist: resolveArtistAlias(albumArtist),
          album: t.album || 'Bez albumu',
          genre,
          releaseType: releaseType || (extra && extra.releaseType) || '',
          year,
          releaseDate,
          composer: String(composer).trim(),
          lyrics,
          track: trackNum,
          trackTotal,
          disc: (discInfo.discRaw ? discInfo.disc : ((extra && extra.disc) || discInfo.disc || 1)),
          discRaw: discInfo.discRaw || ((extra && extra.disc) ? String(extra.disc) : ''),
          discSubtitle: discInfo.discSubtitle || (extra && extra.discSubtitle) || '',
          related: relatedVal || (extra && extra.related) || '',
          instruments: instrumentsVal || (extra && extra.instruments) || '',
          cover: coverBlob
        });

        readMp4ExtraTags(file).then(extra => finishResolve(extra));
      },
      onError: () => resolve({
        title: fallbackName,
        artist: 'Nieznany wykonawca',
        albumArtist: 'Nieznany wykonawca',
        album: 'Bez albumu',
        genre: '',
        releaseType: '',
        year: '',
        releaseDate: '',
        composer: '',
        lyrics: '',
        track: 999,
        trackTotal: null,
        disc: 1,
        discRaw: '',
        discSubtitle: '',
        related: '',
        instruments: '',
        cover: null
      })
    });
  });
}

function normalizeTrackKey(title, artist, composer) {
  const normTitle = String(title || '').trim().toLowerCase();
  const normArtist = String(artist || '').trim().toLowerCase();
  const normComposer = String(composer || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${normTitle}::${normArtist}::${normComposer}`;
}

async function saveFiles(fileList) {
  showStatus(`Sprawdzanie ${fileList.length} plików...`, false);
  const existingKeys = new Set(tracks.map(t => normalizeTrackKey(t.title, t.artist, t.composer)));
  let added = 0;
  let skipped = 0;

  for (const file of fileList) {
    const meta = await readTags(file);
    const key = normalizeTrackKey(meta.title, meta.artist, meta.composer);
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }
    existingKeys.add(key);

    const duration = await readAudioDuration(file);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add({
        title: meta.title,
        artist: meta.artist,
        albumArtist: meta.albumArtist,
        album: meta.album,
        genre: meta.genre,
        releaseType: meta.releaseType,
        year: meta.year,
        releaseDate: meta.releaseDate,
        duration,
        composer: meta.composer,
        lyrics: meta.lyrics,
        track: meta.track,
        trackTotal: meta.trackTotal,
        disc: meta.disc,
        discRaw: meta.discRaw,
        discSubtitle: meta.discSubtitle,
        related: meta.related,
        instruments: meta.instruments,
        isSingleOverride: null,
        metaVersion: META_VERSION,
        cover: meta.cover,
        hasCover: Boolean(meta.cover),
        blob: file
      });
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    added++;
    showStatus(`Zapisano ${added} / ${fileList.length}...`, false);
  }

  if (added > 0 && skipped > 0) {
    showStatus(`Dodano ${added} utworów (pominięto ${skipped} duplikatów).`, true);
  } else if (added > 0) {
    showStatus(`Dodano ${added} utworów.`, true);
  } else if (skipped > 0) {
    showStatus(`Pominięto ${skipped} duplikatów (brak nowych utworów).`, true);
  }
  if (added > 0) await loadTrackList();
}

async function refreshMetadataForTracks(ids, showProgress = false) {
  if (isBackfillingMeta || !ids || ids.length === 0) return;
  isBackfillingMeta = true;
  let updated = 0;
  try {
    if (showProgress) showStatus(`Odświeżanie metadanych (0 / ${ids.length})...`, false);
    for (const id of ids) {
      const record = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (!record || !record.blob) continue;

      const [meta, duration] = await Promise.all([
        readTags(record.blob),
        record.duration > 0 ? Promise.resolve(record.duration) : readAudioDuration(record.blob)
      ]);

      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        record.genre = meta.genre;
        record.releaseType = meta.releaseType;
        record.disc = meta.disc;
        record.discRaw = meta.discRaw;
        record.discSubtitle = meta.discSubtitle;
        record.related = meta.related;
        record.instruments = meta.instruments;
        record.year = meta.year;
        record.releaseDate = meta.releaseDate;
        record.duration = duration || record.duration || 0;
        record.metaVersion = META_VERSION;
        store.put(record);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
      updated++;
      if (showProgress) showStatus(`Odświeżanie metadanych (${updated} / ${ids.length})...`, false);
    }
    if (showProgress) showStatus(`Zaktualizowano metadane dla ${updated} utworów.`, true);
  } finally {
    isBackfillingMeta = false;
  }
  if (updated > 0) await loadTrackList();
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

function resetPlayerToEmpty() {
  safeUnmuteAudio();
  audio.pause();
  audio.src = '';
  queue = [];
  queueIndex = -1;
  localStorage.removeItem(STORAGE_STATE_KEY);
  titleEl.textContent = 'Nie odtwarzam';
  updateTitleMarquee();
  artistEl.textContent = 'Wybierz utwór z Biblioteki';
  coverArtEl.style.display = 'none';
  coverPlaceholder.style.display = 'flex';
  resetMeshGradient();
  updateSeekUI(0);
  timeCurrentEl.textContent = '0:00';
  timeRemainingEl.textContent = '-0:00';
  btnPlay.innerHTML = SVG_PLAY;
  updateLyricsButtonState();
  updateMiniPlayer();
  if (playerMode === 'lyrics') renderLyrics(true);
  if (playerMode === 'queue') renderInlineQueue();
}

async function deleteTracksByIds(ids, toastMsg = 'Usunięto z biblioteki') {
  if (!ids || ids.length === 0) return;
  const idSet = new Set(ids);

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    ids.forEach(id => store.delete(id));
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });

  // Aktualizacja kolejki i odtwarzania
  const current = getCurrentTrack();
  const currentDeleted = current && idSet.has(current.id);
  const wasPlaying = !audio.paused;

  let removedBeforeCurrent = 0;
  for (let i = 0; i < queueIndex; i++) {
    if (queue[i] && idSet.has(queue[i].id)) removedBeforeCurrent++;
  }
  queue = queue.filter(t => !idSet.has(t.id));

  if (queue.length === 0) {
    resetPlayerToEmpty();
  } else if (currentDeleted) {
    queueIndex = Math.min(Math.max(0, queueIndex - removedBeforeCurrent), queue.length - 1);
    if (wasPlaying) {
      playCurrent(false);
    } else {
      const nextTrack = getCurrentTrack();
      if (nextTrack) {
        audio.src = `./local-track/${nextTrack.id}`;
        audio.load();
        titleEl.textContent = nextTrack.title;
  updateTitleMarquee();
        artistEl.textContent = formatTrackArtist(nextTrack);
        updateSeekUI(0);
        if (nextTrack.hasCover) {
          const coverUrl = `./local-cover/${nextTrack.id}`;
          coverArtEl.src = coverUrl;
          coverArtEl.style.display = 'block';
          coverPlaceholder.style.display = 'none';
          updateMeshGradientFromCover(coverUrl);
        } else {
          coverArtEl.style.display = 'none';
          coverPlaceholder.style.display = 'flex';
          resetMeshGradient();
        }
        savePlaybackState();
      }
    }
  } else {
    queueIndex = Math.max(0, queueIndex - removedBeforeCurrent);
    savePlaybackState();
  }

  await loadTrackList();

  // Jeśli aktualnie przeglądany album lub artysta został wyczyszczony — cofnij
  if (libState.screen === 'albums' && libState.filter) {
    if (!tracks.some(t => t.album === libState.filter)) {
      libState = libState.fromArtist
        ? { screen: 'artists', filter: libState.fromArtist, fromArtist: null }
        : { screen: 'albums', filter: null, fromArtist: null };
      renderLibrary();
    }
  } else if (libState.screen === 'artists' && libState.filter) {
    if (!tracks.some(t => t.albumArtist === libState.filter)) {
      libState = { screen: 'artists', filter: null, fromArtist: null };
      renderLibrary();
    }
  }

  updateLyricsButtonState();
  if (playerMode === 'queue') renderInlineQueue();
  if (playerMode === 'lyrics') renderLyrics(true);
  showToast(toastMsg);
}

function loadArtistPhotosCache() {
  return new Promise((resolve) => {
    if (!db || !db.objectStoreNames.contains(ARTIST_PHOTOS_STORE)) return resolve();
    const tx = db.transaction(ARTIST_PHOTOS_STORE, 'readonly');
    const req = tx.objectStore(ARTIST_PHOTOS_STORE).openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        const { artist, blob } = cursor.value;
        if (artist && blob && !artistPhotoUrls.has(artist)) {
          artistPhotoUrls.set(artist, URL.createObjectURL(blob));
        }
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = () => resolve();
  });
}

async function loadTrackList() {
  await loadArtistPhotosCache();
  await loadCustomAlbumCoversCache();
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
          albumArtist: resolveArtistAlias(v.albumArtist || artist),
          album: v.album || 'Bez albumu',
          genre: v.genre || '',
          releaseType: v.releaseType || '',
          year: v.year || '',
          releaseDate: v.releaseDate || v.year || '',
          duration: v.duration || 0,
          metaVersion: v.metaVersion || 0,
          composer: v.composer || '',
          lyrics: v.lyrics || '',
          track: v.track || 999,
          trackTotal: v.trackTotal || null,
          disc: v.disc || 1,
          discRaw: v.discRaw || '',
          discSubtitle: v.discSubtitle || '',
          related: v.related || '',
          instruments: v.instruments || '',
          isSingleOverride: v.isSingleOverride !== undefined ? v.isSingleOverride : null,
          hasCover: Boolean(v.hasCover)
        });
        cursor.continue();
      } else {
        tracks.sort((a, b) => a.album.localeCompare(b.album) || compareAlbumTracks(a, b));
        if (queue.length === 0) restorePlaybackState();
        renderHome();
        renderManageStats();
        renderLibrary();
        renderSearch();
        updateMiniPlayer();
        const needsBackfill = tracks
          .filter(t => t.metaVersion < META_VERSION || !t.duration || /^\d+$/.test(String(t.genre || '').trim()))
          .map(t => t.id);
        if (needsBackfill.length > 0 && !isBackfillingMeta) {
          setTimeout(() => refreshMetadataForTracks(needsBackfill, false), 400);
        }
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
    updateTitleMarquee();
    artistEl.textContent = formatTrackArtist(track);

    if (track.hasCover) {
      const coverUrl = `./local-cover/${track.id}`;
      coverArtEl.src = coverUrl;
      coverArtEl.style.display = 'block';
      coverPlaceholder.style.display = 'none';
      updateMeshGradientFromCover(coverUrl);
    } else {
      coverArtEl.style.display = 'none';
      coverPlaceholder.style.display = 'flex';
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
    preloadNextTrack();
    btnPlay.innerHTML = SVG_PLAY;
    updateLyricsButtonState();
    updateMiniPlayer();
  } catch (_) {}
}

function openCreditsModalForTrack(track) {
  if (!track) return;
  const box = document.getElementById('credits-content');
  const instHtml = track.instruments && String(track.instruments).trim()
    ? `
    <div class="credits-box">
      <div class="credits-label">Instrumenty</div>
      <div class="credits-value">${track.instruments}</div>
    </div>`
    : '';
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
      <div class="credits-label">PRODUKCJA</div>
      <div class="credits-value">${track.composer || 'Brak danych w metadanych pliku'}</div>
    </div>
    ${instHtml}
  `;
  openSheet('sheet-credits');
}

function openAlbumCoverPicker(albumName, albumTracks) {
  activeAlbumForPhoto = albumName;
  const picker = document.getElementById('album-cover-picker');
  picker.innerHTML = '';

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'cover-picker-actions';

  const galleryBtn = document.createElement('button');
  galleryBtn.className = 'manage-action-btn primary';
  galleryBtn.style.background = 'rgba(255,255,255,0.06)';
  galleryBtn.style.borderRadius = '12px';
  galleryBtn.style.borderBottom = 'none';
  galleryBtn.innerHTML = '<span class="btn-icon-label"><i class="sheet-icon icon-mask icon-gallery" aria-hidden="true"></i>Wybierz z galerii</span><span>›</span>';
  bindTouchHighlight(galleryBtn);
  galleryBtn.onclick = () => {
    closeSheet('sheet-album-cover');
    document.getElementById('album-photo-input').click();
  };
  actionsWrap.appendChild(galleryBtn);

  if (customAlbumCoverUrls.has(albumName)) {
    const resetBtn = document.createElement('button');
    resetBtn.className = 'manage-action-btn';
    resetBtn.style.background = 'rgba(255,255,255,0.06)';
    resetBtn.style.borderRadius = '12px';
    resetBtn.style.borderBottom = 'none';
    resetBtn.innerHTML = '<span class="btn-icon-label"><svg class="sheet-icon stroke-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>Przywróć okładkę z pliku</span><span>›</span>';
    bindTouchHighlight(resetBtn);
    resetBtn.onclick = async () => {
      closeSheet('sheet-album-cover');
      await deleteCustomAlbumCover(albumName);
      renderLibrary();
      renderSearch();
      showToast('Przywrócono okładkę z pliku');
    };
    actionsWrap.appendChild(resetBtn);
  }

  picker.appendChild(actionsWrap);

  const withCovers = albumTracks.filter(t => t.hasCover);
  const currentCoverTrack = getAlbumCoverTrack(albumName, albumTracks);
  const hasCustom = customAlbumCoverUrls.has(albumName);

  if (withCovers.length > 0) {
    const grid = document.createElement('div');
    grid.className = 'cover-picker-grid';
    withCovers.forEach((track) => {
      const tile = document.createElement('div');
      const isSelected = !hasCustom && currentCoverTrack && currentCoverTrack.id === track.id;
      tile.className = 'cover-picker-tile' + (isSelected ? ' selected' : '');
      bindTouchHighlight(tile);
      tile.innerHTML = `
        <img src="./local-cover/${track.id}" alt="">
        ${isSelected ? '<span class="cover-picker-badge">✓</span>' : ''}
      `;
      tile.onclick = async () => {
        if (customAlbumCoverUrls.has(albumName)) {
          await deleteCustomAlbumCover(albumName);
        }
        albumCoversMap[albumName] = track.id;
        saveAlbumCoversMap();
        closeSheet('sheet-album-cover');
        renderLibrary();
        renderSearch();
        showToast('Zmieniono okładkę albumu');
      };
      grid.appendChild(tile);
    });
    picker.appendChild(grid);
  } else if (!hasCustom) {
    const emptyMsg = document.createElement('p');
    emptyMsg.style.color = 'rgba(255,255,255,0.5)';
    emptyMsg.style.fontSize = '14px';
    emptyMsg.style.margin = '4px 0 0 0';
    emptyMsg.textContent = 'Brak osadzonych okładek w plikach albumu — możesz dodać grafikę z galerii.';
    picker.appendChild(emptyMsg);
  }

  openSheet('sheet-album-cover');
}

function playNextItems(items, labelToast = 'Odtworzę jako następne') {
  if (!items || items.length === 0) return;
  if (!getCurrentTrack()) {
    startQueue(items, 0, false);
    showToast('Odtwarzam');
    return;
  }
  queue.splice(queueIndex + 1, 0, ...items);
  savePlaybackState();
  preloadNextTrack();
  if (playerMode === 'queue') renderInlineQueue();
  showToast(labelToast);
}

function appendItemsToQueue(items, labelToast = 'Dodano do kolejki') {
  if (!items || items.length === 0) return;
  if (!getCurrentTrack()) {
    startQueue(items, 0, false);
    showToast('Odtwarzam');
    return;
  }
  queue.push(...items);
  savePlaybackState();
  preloadNextTrack();
  if (playerMode === 'queue') renderInlineQueue();
  showToast(labelToast);
}

document.getElementById('opt-play-next').onclick = () => {
  const payload = longPressPayload;
  closeSheet('sheet-track-actions');
  if (!payload) return;
  const msg = payload.kind === 'album'
    ? 'Odtworzę album jako następny'
    : payload.kind === 'artist'
      ? 'Odtworzę wykonawcę jako następnego'
      : 'Odtworzę jako następne';
  playNextItems(payload.items, msg);
};

document.getElementById('opt-add-queue').onclick = () => {
  const payload = longPressPayload;
  closeSheet('sheet-track-actions');
  if (!payload) return;
  const msg = payload.kind === 'album'
    ? 'Dodano album do kolejki'
    : payload.kind === 'artist'
      ? 'Dodano wykonawcę do kolejki'
      : 'Dodano do kolejki';
  appendItemsToQueue(payload.items, msg);
};

document.getElementById('opt-long-credits').onclick = () => {
  const payload = longPressPayload;
  closeSheet('sheet-track-actions');
  if (!payload || !payload.track) return;
  openCreditsModalForTrack(payload.track);
};

document.getElementById('opt-long-delete').onclick = () => {
  const payload = longPressPayload;
  closeSheet('sheet-track-actions');
  if (!payload || !payload.items || payload.items.length === 0) return;

  const confirmMsg = payload.kind === 'album'
    ? `Usunąć cały album „${payload.title}” (${payload.items.length} utw.) z biblioteki?`
    : payload.kind === 'artist'
      ? `Usunąć wszystkie utwory wykonawcy „${payload.title}” (${payload.items.length} utw.) z biblioteki?`
      : `Usunąć utwór „${payload.title}” z biblioteki?`;

  if (!confirm(confirmMsg)) return;
  const toastMsg = payload.kind === 'album'
    ? 'Usunięto album'
    : payload.kind === 'artist'
      ? 'Usunięto wykonawcę'
      : 'Usunięto utwór';

  deleteTracksByIds(payload.items.map(t => t.id), toastMsg);
};

function startQueue(list, startIndex = 0, openPlayer = false) {
  if (!list || list.length === 0) return;
  queue = [...list];
  queueIndex = Math.max(0, Math.min(startIndex, queue.length - 1));
  playCurrent(openPlayer);
}

function updateUIForCurrentTrack(track, openPlayer = false) {
  titleEl.textContent = track.title;
  updateTitleMarquee();
  artistEl.textContent = formatTrackArtist(track);
  updateSeekUI(0);

  if (track.hasCover) {
    const coverUrl = `./local-cover/${track.id}`;
    coverArtEl.src = coverUrl;
    coverArtEl.style.display = 'block';
    coverPlaceholder.style.display = 'none';
    updateMeshGradientFromCover(coverUrl);
  } else {
    coverArtEl.style.display = 'none';
    coverPlaceholder.style.display = 'flex';
    resetMeshGradient();
  }

  btnPlay.innerHTML = SVG_PAUSE;
  savePlaybackState();
  updateMediaSession(track);
  renderLibrary();
  updateLyricsButtonState();
  recordRecentlyPlayed(track);
  updateMiniPlayer();
  if (playerMode === 'lyrics') renderLyrics(true);
  if (playerMode === 'queue') renderInlineQueue();
  if (openPlayer) switchTab('player');
}

function playCurrent(openPlayer = false) {
  const track = getCurrentTrack();
  if (!track) return;

  // Wyciszenie i pauza przed podmianą źródła eliminują trzask przy zmianie utworu
  audio.muted = true;
  audio.pause();
  audio.src = `./local-track/${track.id}`;
  audio.load();

  if (unmuteTimer) clearTimeout(unmuteTimer);
  unmuteTimer = setTimeout(safeUnmuteAudio, 350);

  const p = audio.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => safeUnmuteAudio());
  }

  updateUIForCurrentTrack(track, openPlayer);
  preloadNextTrack();
}

function preloadNextTrack() {
  // Rozgrzanie pamięci podręcznej Service Workera (trackMemoryCache) dla kolejnego utworu bez drugiego <audio>
  if (queueIndex + 1 < queue.length) {
    const nextTrack = queue[queueIndex + 1];
    if (nextTrack) {
      fetch(`./local-track/${nextTrack.id}`, { headers: { Range: 'bytes=0-1' } }).catch(() => {});
    }
  }
}

function playNext() {
  if (queue.length === 0) return;
  if (queueIndex + 1 < queue.length) {
    queueIndex++;
    playCurrent();
  } else {
    safeUnmuteAudio();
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

function getEqBarsHtml() {
  const pausedClass = audio.paused ? ' paused' : '';
  return `<span class="eq-bars${pausedClass}" aria-hidden="true"><span></span><span></span><span></span></span>`;
}

function getTrackDisplayDuration(track) {
  const current = getCurrentTrack();
  if (current && current.id === track.id && audio.duration && !isNaN(audio.duration)) {
    return formatTime(Math.max(0, audio.duration - audio.currentTime));
  }
  return track.duration > 0 ? formatTime(track.duration) : '';
}

function updateActiveTrackListUI() {
  const current = getCurrentTrack();
  const remText = (current && audio.duration && !isNaN(audio.duration))
    ? formatTime(Math.max(0, audio.duration - audio.currentTime))
    : null;
  document.querySelectorAll('.album-tracklist li.active .track-duration, .item-list li.active .track-duration').forEach(el => {
    if (remText !== null) el.textContent = remText;
  });
  document.querySelectorAll('.eq-bars').forEach(el => {
    el.classList.toggle('paused', audio.paused);
  });
}

function formatTime(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function pluralPL(n, one, few, many) {
  if (n === 1) return `${n} ${one}`;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

function formatTotalDuration(totalSec) {
  if (!totalSec || isNaN(totalSec) || totalSec <= 0) return '';
  const totalMin = Math.max(1, Math.round(totalSec / 60));
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h} godz. ${m} min` : `${h} godz.`;
}


function saveArtistPhotoBlob(artistName, blob) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ARTIST_PHOTOS_STORE, 'readwrite');
    tx.objectStore(ARTIST_PHOTOS_STORE).put({ artist: artistName, blob });
    tx.oncomplete = () => {
      const oldUrl = artistPhotoUrls.get(artistName);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      artistPhotoUrls.set(artistName, URL.createObjectURL(blob));
      resolve();
    };
    tx.onerror = reject;
  });
}

function deleteArtistPhoto(artistName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ARTIST_PHOTOS_STORE, 'readwrite');
    tx.objectStore(ARTIST_PHOTOS_STORE).delete(artistName);
    tx.oncomplete = () => {
      const oldUrl = artistPhotoUrls.get(artistName);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      artistPhotoUrls.delete(artistName);
      resolve();
    };
    tx.onerror = reject;
  });
}

function resizeImageBlobTo512(blob) {
  return new Promise((resolve) => {
    const img = new Image();
    const tempUrl = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 512, 512);
      URL.revokeObjectURL(tempUrl);
      canvas.toBlob((resized) => resolve(resized || blob), 'image/jpeg', 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(tempUrl); resolve(blob); };
    img.src = tempUrl;
  });
}

function fetchDeezerArtistJsonp(artistName) {
  return new Promise((resolve) => {
    const cbName = 'dzCb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    const script = document.createElement('script');
    const cleanup = () => {
      delete window[cbName];
      if (script.parentNode) script.parentNode.removeChild(script);
    };
    const timer = setTimeout(() => { cleanup(); resolve(null); }, 7000);
    window[cbName] = (data) => {
      clearTimeout(timer);
      cleanup();
      const first = data && data.data && data.data[0];
      const picUrl = first && (first.picture_xl || first.picture_big || first.picture_medium);
      resolve(picUrl || null);
    };
    script.onerror = () => { clearTimeout(timer); cleanup(); resolve(null); };
    script.src = `https://api.deezer.com/search/artist?q=${encodeURIComponent(artistName)}&output=jsonp&callback=${cbName}`;
    document.body.appendChild(script);
  });
}

async function fetchAndSaveArtistPhoto(artistName) {
  const picUrl = await fetchDeezerArtistJsonp(artistName);
  if (!picUrl) return false;
  try {
    const resp = await fetch(picUrl);
    if (!resp.ok) return false;
    const rawBlob = await resp.blob();
    const resized = await resizeImageBlobTo512(rawBlob);
    await saveArtistPhotoBlob(artistName, resized);
    return true;
  } catch (_) {
    return false;
  }
}

function getArtistAvatarSrc(artistName, artistTracks) {
  if (artistPhotoUrls.has(artistName)) return artistPhotoUrls.get(artistName);
  const avatarTrack = getArtistAvatarTrack(artistTracks);
  return avatarTrack ? `./local-cover/${avatarTrack.id}` : null;
}

function getArtistAvatarTrack(artistTracks) {
  const albumNames = [...new Set(artistTracks.filter(t => !isTrackSingle(t)).map(t => t.album))];
  for (const alb of albumNames) {
    const savedId = albumCoversMap[alb];
    if (savedId !== undefined) {
      const found = artistTracks.find(t => t.id === savedId && t.hasCover);
      if (found) return found;
    }
  }
  return artistTracks.find(t => t.hasCover) || null;
}

// ================= MENU OPCJI UTWORU (PRZYTRZYMANIE TYTUŁU / ARTYSTY) I AUTORZY =================
function openCurrentTrackMoreSheet() {
  const track = getCurrentTrack();
  if (!track) return;
  setSheetTitle('more-sheet-title', track.title);
  openSheet('sheet-more');
}

document.getElementById('opt-go-album').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  libHistory = [];
  libState = { screen: 'albums', filter: track.album, fromArtist: null };
  switchTab('library');
};

document.getElementById('opt-go-artist').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  libHistory = [];
  libState = { screen: 'artists', filter: track.albumArtist, fromArtist: null };
  switchTab('library');
};

document.getElementById('opt-credits').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  openCreditsModalForTrack(track);
};

document.getElementById('opt-more-delete').onclick = () => {
  const track = getCurrentTrack();
  if (!track) return;
  closeSheet('sheet-more');
  if (!confirm(`Usunąć utwór „${track.title}” z biblioteki?`)) return;
  deleteTracksByIds([track.id], 'Usunięto utwór');
};

// ================= BIBLIOTEKA =================
function attachLongPressCallback(el, onLongPress, onTap) {
  let timer = null;
  let startX = 0;
  let startY = 0;
  let longFired = false;

  bindTouchHighlight(el);
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  el.addEventListener('touchstart', (e) => {
    longFired = false;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    timer = setTimeout(() => {
      longFired = true;
      el.classList.remove('touch-active');
      if (navigator.vibrate) navigator.vibrate(15);
      onLongPress();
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
    if (onTap) onTap();
  };
}

function attachLongPressMenu(el, payload, onTap) {
  attachLongPressCallback(
    el,
    () => {
      longPressPayload = payload;
      setSheetTitle('track-action-title', payload.title);
      const isArtist = payload.kind === 'artist';
      document.getElementById('opt-play-next').style.display = isArtist ? 'none' : 'flex';
      document.getElementById('opt-add-queue').style.display = isArtist ? 'none' : 'flex';
      document.getElementById('opt-long-credits').style.display = (!isArtist && payload.showCredits) ? 'flex' : 'none';
      const delBtn = document.getElementById('opt-long-delete');
      const delLabel = payload.kind === 'album'
        ? 'Usuń album z biblioteki'
        : isArtist
          ? 'Usuń wykonawcę z biblioteki'
          : 'Usuń z biblioteki';
      delBtn.innerHTML = `${SVG_TRASH_ICON}${delLabel}`;
      openSheet('sheet-track-actions');
    },
    onTap
  );
}


function groupSingleTracks(singlePool) {
  const groups = [];
  const map = new Map();
  (singlePool || []).forEach(t => {
    const hasAlbumName = Boolean(t.album && t.album !== 'Bez albumu');
    const key = hasAlbumName ? `album::${t.album.toLowerCase()}` : `track::${t.id}`;
    if (!map.has(key)) {
      const grp = {
        key,
        title: hasAlbumName ? t.album : t.title,
        isAlbumGroup: hasAlbumName,
        albumName: hasAlbumName ? t.album : '',
        tracks: []
      };
      map.set(key, grp);
      groups.push(grp);
    }
    map.get(key).tracks.push(t);
  });

  groups.forEach(grp => {
    grp.tracks.sort(compareAlbumTracks);
    const primary = grp.tracks[0];
    grp.primaryTrack = primary;
    grp.albumArtist = primary ? primary.albumArtist : '';
    grp.year = getEarliestReleaseInfo(grp.tracks).year;
    grp.coverSrc = grp.isAlbumGroup
      ? getAlbumCoverSrc(grp.albumName, grp.tracks)
      : (primary && primary.hasCover ? `./local-cover/${primary.id}` : null);
  });
  return groups;
}

function renderSingleList(singlePool, container, options = {}) {
  const {
    showYearInsteadOfArtist = false,
    hideDuration = false,
    fromArtist = null,
    interactive = true,
    extraUlClass = '',
    sortByYearDesc = false,
    onSingleClick = null
  } = options;

  let groups = groupSingleTracks(singlePool);
  if (groups.length === 0) return false;

  if (sortByYearDesc) {
    groups.sort((a, b) => {
      const yA = parseInt(a.year || '0', 10);
      const yB = parseInt(b.year || '0', 10);
      if (yB !== yA) return yB - yA;
      return a.title.localeCompare(b.title);
    });
  }

  const current = getCurrentTrack();
  const ul = document.createElement('ul');
  ul.className = extraUlClass ? `item-list ${extraUlClass}` : 'item-list';

  groups.forEach(grp => {
    const li = document.createElement('li');
    const isAct = Boolean(current && grp.tracks.some(t => t.id === current.id));
    if (isAct) li.className = 'active';
    const thumb = grp.coverSrc
      ? `<img class="item-thumb" src="${grp.coverSrc}" alt="">`
      : `<div class="item-thumb"></div>`;

    let subText = '';
    if (showYearInsteadOfArtist) {
      subText = grp.year || '';
    } else {
      subText = grp.albumArtist || '';
    }
    const subHtml = subText ? `<div class="item-sub">${subText}</div>` : '';

    let rightHtml = '';
    if (!hideDuration) {
      rightHtml = '<span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>';
    }

    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${grp.title}</div>${subHtml}</div>${rightHtml}`;

    if (interactive) {
      const payload = grp.tracks.length > 1
        ? { title: grp.title, items: grp.tracks, track: null, kind: 'album', showCredits: false }
        : { title: grp.primaryTrack.title, items: [grp.primaryTrack], track: grp.primaryTrack, kind: 'track', showCredits: true };

      attachLongPressMenu(
        li,
        payload,
        () => {
          if (onSingleClick) {
            onSingleClick(grp);
          } else {
            const nextState = { screen: 'single', filter: grp.primaryTrack.id, fromArtist };
            if (document.getElementById('view-library').classList.contains('active')) {
              pushLibState(nextState);
            } else {
              openLibraryFromTab(nextState, getActiveTabName());
            }
          }
        }
      );
    }
    ul.appendChild(li);
  });

  container.appendChild(ul);
  return true;
}

function renderDiscGroupedTracklist(trackList, sampleAlbumArtist, container, interactive = true) {
  const current = getCurrentTrack();
  let totalDuration = 0;

  const discGroups = [];
  const discMap = new Map();
  trackList.forEach((track, globalIdx) => {
    if (track.duration > 0) totalDuration += track.duration;
    const customLbl = getCustomDiscLabel(track);
    const discNum = track.disc || 1;
    const key = `${discNum}::${customLbl}`;
    if (!discMap.has(key)) {
      const grp = { discNum, customLbl, items: [] };
      discMap.set(key, grp);
      discGroups.push(grp);
    }
    discMap.get(key).items.push({ track, globalIdx });
  });

  discGroups.forEach((grp) => {
    if (grp.customLbl) {
      const discLabel = grp.customLbl;
      const discTracks = grp.items.map(x => x.track);
      const discHeader = document.createElement('div');
      discHeader.className = 'disc-section-header';
      discHeader.textContent = discLabel;
      if (interactive) {
        attachLongPressMenu(
          discHeader,
          { title: discLabel, items: discTracks, track: null, kind: 'album', showCredits: false },
          () => startQueue(discTracks, 0, false)
        );
      }
      container.appendChild(discHeader);
    }

    const ul = document.createElement('ul');
    ul.className = 'album-tracklist';
    grp.items.forEach(({ track, globalIdx }, localIdx) => {
      const li = document.createElement('li');
      const isAct = Boolean(current && current.id === track.id);
      if (isAct) li.className = 'active';
      const num = track.track < 999 ? track.track : localIdx + 1;
      const subText = (track.artist !== sampleAlbumArtist || Boolean(getFormattedProducers(track))) ? formatTracklistArtist(track, sampleAlbumArtist) : '';
      const sub = subText ? `<div class="item-sub">${subText}</div>` : '';
      const dispDur = getTrackDisplayDuration(track);
      const durHtml = dispDur ? `<span class="track-duration">${dispDur}</span>` : '';
      li.innerHTML = `
        <span class="track-num">${isAct ? getEqBarsHtml() : num}</span>
        <div class="item-info">
          <div class="item-title">${track.title}</div>
          ${sub}
        </div>
        ${durHtml}
      `;
      if (interactive) {
        attachLongPressMenu(
          li,
          { title: track.title, items: [track], track, kind: 'track', showCredits: true },
          () => startQueue(trackList, globalIdx, false)
        );
      }
      ul.appendChild(li);
    });
    container.appendChild(ul);
  });

  return totalDuration;
}

function renderTrackItems(list, container, onPick, showCredits = false) {
  const current = getCurrentTrack();
  const ul = document.createElement('ul');
  ul.className = 'item-list';
  list.forEach((track, idx) => {
    const li = document.createElement('li');
    if (current && current.id === track.id) li.className = 'active';
    const thumb = track.hasCover
      ? `<img class="item-thumb" src="./local-cover/${track.id}" alt="">`
      : `<div class="item-thumb"></div>`;
    const durHtml = track.duration > 0 ? `<span class="track-duration">${formatTime(track.duration)}</span>` : '';
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${track.title}</div><div class="item-sub">${formatTrackArtist(track)}</div></div>${durHtml}`;
    attachLongPressMenu(
      li,
      { title: track.title, items: [track], track, kind: 'track', showCredits },
      () => {
        if (onPick) {
          onPick(track, idx);
        } else if (isTrackSingle(track)) {
          const nextSingleState = { screen: 'single', filter: track.id, fromArtist: libState.screen === 'artists' ? libState.filter : null };
          if (document.getElementById('view-library').classList.contains('active')) {
            pushLibState(nextSingleState);
          } else {
            openLibraryFromTab(nextSingleState, getActiveTabName());
          }
        } else {
          startQueue(list, idx, false);
        }
      }
    );
    ul.appendChild(li);
  });
  container.appendChild(ul);
}

function renderAlbumList(albumTracksPool, container, fromArtist = null, onAlbumClick = null) {
  const albumGroups = new Map();
  albumTracksPool.forEach(t => {
    if (!isTrackSingle(t)) {
      if (!albumGroups.has(t.album)) albumGroups.set(t.album, []);
      albumGroups.get(t.album).push(t);
    }
  });
  if (albumGroups.size === 0) return false;

  const ul = document.createElement('ul');
  ul.className = 'item-list';
  albumGroups.forEach((groupTracks, albumName) => {
    const sorted = [...groupTracks].sort(compareAlbumTracks);
    const coverSrc = getAlbumCoverSrc(albumName, sorted);
    const sample = sorted[0];
    const li = document.createElement('li');
    const thumb = coverSrc
      ? `<img class="item-thumb" src="${coverSrc}" alt="">`
      : `<div class="item-thumb"></div>`;
    li.innerHTML = `${thumb}<div class="item-info"><div class="item-title">${albumName}</div><div class="item-sub">${sample.albumArtist}</div></div><span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>`;
    attachLongPressMenu(
      li,
      { title: albumName, items: sorted, track: null, kind: 'album', showCredits: false },
      () => {
        if (onAlbumClick) {
          onAlbumClick(albumName);
        } else {
          libState = { screen: 'albums', filter: albumName, fromArtist };
          renderLibrary();
        }
      }
    );
    ul.appendChild(li);
  });
  container.appendChild(ul);
  return true;
}

function renderAlbumGrid(albumTracksPool, container, fromArtist = null, interactive = true, extraGridClass = '') {
  const albumGroups = new Map();
  albumTracksPool.forEach(t => {
    if (!isTrackSingle(t)) {
      if (!albumGroups.has(t.album)) albumGroups.set(t.album, []);
      albumGroups.get(t.album).push(t);
    }
  });
  if (albumGroups.size === 0) return false;

  const grid = document.createElement('div');
  grid.className = extraGridClass ? `album-grid ${extraGridClass}` : 'album-grid';

  // Sortowanie albumów od najnowszego roku, potem alfabetycznie
  const entries = [...albumGroups.entries()].sort((a, b) => {
    const yearA = parseInt(getEarliestReleaseInfo(a[1]).year || '0', 10);
    const yearB = parseInt(getEarliestReleaseInfo(b[1]).year || '0', 10);
    if (yearB !== yearA) return yearB - yearA;
    return a[0].localeCompare(b[0]);
  });

  entries.forEach(([albumName, groupTracks]) => {
    const sorted = [...groupTracks].sort(compareAlbumTracks);
    const coverSrc = getAlbumCoverSrc(albumName, sorted);
    const albumYear = getEarliestReleaseInfo(sorted).year;
    const card = document.createElement('div');
    card.className = 'album-grid-card';
    const coverHtml = coverSrc
      ? `<img class="album-grid-cover" src="${coverSrc}" alt="">`
      : `<div class="album-grid-cover"></div>`;
    const subText = albumYear || pluralPL(sorted.length, 'utwór', 'utwory', 'utworów');
    card.innerHTML = `
      ${coverHtml}
      <div class="album-grid-title">${albumName}</div>
      <div class="album-grid-sub">${subText}</div>
    `;
    if (interactive) {
      attachLongPressMenu(
        card,
        { title: albumName, items: sorted, track: null, kind: 'album', showCredits: false },
        () => {
          pushLibState({ screen: 'albums', filter: albumName, fromArtist });
        }
      );
    }
    grid.appendChild(card);
  });

  container.appendChild(grid);
  return true;
}

function getDefaultPreviousLibState(state) {
  if (!state || state.screen === 'root') return null;
  if (state.screen === 'single') {
    return state.fromArtist
      ? { screen: 'artists', filter: state.fromArtist, fromArtist: null }
      : { screen: 'songs', filter: null, fromArtist: null };
  }
  if (state.screen === 'albums' && state.fromArtist) {
    return { screen: 'artists', filter: state.fromArtist, fromArtist: null };
  }
  if (state.screen === 'albums' && state.fromEps) {
    return { screen: 'eps', filter: null, fromArtist: null };
  }
  if (state.filter) {
    return { screen: state.screen, filter: null, fromArtist: null };
  }
  return { screen: 'root', filter: null, fromArtist: null };
}

function getPreviousLibEntry() {
  if (libHistory.length > 0) {
    return libHistory[libHistory.length - 1];
  }
  const fallback = getDefaultPreviousLibState(libState);
  return fallback ? { type: 'lib', state: fallback, scrollTop: 0 } : null;
}

function openLibraryFromTab(nextState, fromTab) {
  if (fromTab === 'home' || fromTab === 'search') {
    const srcView = document.getElementById(`view-${fromTab}`);
    libHistory = [{ type: 'tab', tab: fromTab, scrollTop: srcView ? srcView.scrollTop : 0 }];
  } else {
    libHistory = [];
  }
  libState = { ...nextState };
  switchTab('library');
  if (libCurrInner) libCurrInner.scrollTop = 0;
  syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
  if (libCurrLayer) {
    if (pushAnimTimer) clearTimeout(pushAnimTimer);
    libCurrLayer.classList.remove('anim-push-in');
    void libCurrLayer.offsetWidth;
    libCurrLayer.classList.add('anim-push-in');
    pushAnimTimer = setTimeout(() => {
      libCurrLayer.classList.remove('anim-push-in');
      pushAnimTimer = null;
    }, 260);
  }
}

let pushAnimTimer = null;


let relatedUnlockedAt = 0;

function syncRelatedBgCut(innerEl, bgEl, layerEl) {
  if (!bgEl || !layerEl) return;
  const rel = innerEl ? innerEl.querySelector('.related-section:not(.locked)') : null;
  if (!rel || !bgEl.classList.contains('active')) {
    layerEl.classList.remove('has-related');
    bgEl.style.clipPath = '';
    bgEl.style.webkitClipPath = '';
    return;
  }
  layerEl.classList.add('has-related');
  const layerRect = layerEl.getBoundingClientRect();
  const relRect = rel.getBoundingClientRect();
  // Cut mesh gradient right where the 64px top fade finishes turning solid #000
  const fadeZonePx = 64;
  const cutY = Math.max(0, Math.round(relRect.top + fadeZonePx - layerRect.top));
  const layerH = Math.max(1, Math.round(layerRect.height || window.innerHeight));
  const bottomInset = Math.max(0, layerH - cutY);
  const clipVal = bottomInset > 0 ? `inset(0px 0px ${bottomInset}px 0px)` : '';
  bgEl.style.clipPath = clipVal;
  bgEl.style.webkitClipPath = clipVal;
}

function unlockRelatedSection(innerEl, autoScroll = true) {
  if (!innerEl) return false;
  const rel = innerEl.querySelector('.related-section.locked');
  if (!rel) return false;
  rel.classList.remove('locked');
  rel.classList.add('revealing');
  relatedUnlockedAt = Date.now();
  if (navigator.vibrate) navigator.vibrate(10);

  // Staggered card entrance delays
  const cards = rel.querySelectorAll('.album-grid-card');
  cards.forEach((card, idx) => {
    card.style.setProperty('--card-delay', `${90 + Math.min(idx, 6) * 55}ms`);
  });

  syncRelatedBgCut(innerEl, libBg, libCurrLayer);
  if (autoScroll) {
    requestAnimationFrame(() => {
      syncRelatedBgCut(innerEl, libBg, libCurrLayer);
      const maxScroll = Math.max(0, innerEl.scrollHeight - innerEl.clientHeight);
      const target = Math.min(maxScroll, innerEl.scrollTop + Math.min(310, rel.offsetHeight + 48));
      innerEl.scrollTo({ top: target, behavior: 'smooth' });
    });
  }
  setTimeout(() => rel.classList.remove('revealing'), 620);
  return true;
}

function checkAutoRelockRelated(innerEl) {
  if (!innerEl) return;
  if (Date.now() - relatedUnlockedAt < 750) return;
  const rel = innerEl.querySelector('.related-section:not(.locked)');
  if (!rel) return;
  const innerRect = innerEl.getBoundingClientRect();
  const relRect = rel.getBoundingClientRect();
  if (relRect.top > innerRect.bottom + 36) {
    rel.classList.add('locked');
    syncRelatedBgCut(innerEl, libBg, libCurrLayer);
  }
}

function updateLibScrollLock(state, innerEl) {
  if (!innerEl || !state) return;
  if (state.screen === 'root') {
    innerEl.classList.add('no-scroll');
    innerEl.scrollTop = 0;
    return;
  }
  const isListScreen =
    (state.screen === 'artists' && !state.filter) ||
    (state.screen === 'albums' && !state.filter) ||
    state.screen === 'eps' ||
    state.screen === 'songs';

  if (isListScreen) {
    innerEl.classList.remove('no-scroll');
    const fits = innerEl.scrollHeight <= innerEl.clientHeight + 2;
    innerEl.classList.toggle('no-scroll', fits);
    if (fits) innerEl.scrollTop = 0;
  } else {
    innerEl.classList.remove('no-scroll');
  }
}

if (libCurrInner) {
  let gateArmed = false;
  let gateStartY = 0;
  let gateStartX = 0;
  let gateUnlockedInGesture = false;
  let lastWheelBottomAt = 0;

  libCurrInner.addEventListener('touchstart', (e) => {
    gateArmed = false;
    gateUnlockedInGesture = false;
    if (e.touches.length !== 1) return;
    const rel = libCurrInner.querySelector('.related-section.locked');
    if (!rel) return;
    const maxScroll = Math.max(0, libCurrInner.scrollHeight - libCurrInner.clientHeight);
    if (maxScroll - libCurrInner.scrollTop <= 14) {
      gateArmed = true;
      gateStartY = e.touches[0].clientY;
      gateStartX = e.touches[0].clientX;
    }
  }, { passive: true });

  libCurrInner.addEventListener('touchmove', (e) => {
    if (!gateArmed || gateUnlockedInGesture || e.touches.length !== 1) return;
    const dy = gateStartY - e.touches[0].clientY;
    const dx = Math.abs(e.touches[0].clientX - gateStartX);
    if (dx > 36 && dx > dy) {
      gateArmed = false;
      return;
    }
    if (dy >= 48) {
      gateUnlockedInGesture = true;
      gateArmed = false;
      unlockRelatedSection(libCurrInner, false);
    }
  }, { passive: true });

  const finishGateTouch = () => {
    if (gateUnlockedInGesture) {
      const rel = libCurrInner.querySelector('.related-section:not(.locked)');
      if (rel) {
        const innerRect = libCurrInner.getBoundingClientRect();
        const relRect = rel.getBoundingClientRect();
        if (relRect.top > innerRect.bottom - 140) {
          const maxScroll = Math.max(0, libCurrInner.scrollHeight - libCurrInner.clientHeight);
          const target = Math.min(maxScroll, libCurrInner.scrollTop + Math.min(260, rel.offsetHeight + 40));
          libCurrInner.scrollTo({ top: target, behavior: 'smooth' });
        }
      }
    }
    gateArmed = false;
    gateUnlockedInGesture = false;
  };
  libCurrInner.addEventListener('touchend', finishGateTouch, { passive: true });
  libCurrInner.addEventListener('touchcancel', finishGateTouch, { passive: true });

  libCurrInner.addEventListener('wheel', (e) => {
    const rel = libCurrInner.querySelector('.related-section.locked');
    if (!rel || e.deltaY <= 0) return;
    const maxScroll = Math.max(0, libCurrInner.scrollHeight - libCurrInner.clientHeight);
    if (maxScroll - libCurrInner.scrollTop <= 12) {
      const now = Date.now();
      if (lastWheelBottomAt && now - lastWheelBottomAt > 260 && e.deltaY >= 24) {
        lastWheelBottomAt = 0;
        unlockRelatedSection(libCurrInner, true);
      } else if (!lastWheelBottomAt) {
        lastWheelBottomAt = now;
      }
    } else {
      lastWheelBottomAt = 0;
    }
  }, { passive: true });

  libCurrInner.addEventListener('scroll', () => {
    checkAutoRelockRelated(libCurrInner);
    syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
  }, { passive: true });
}

function pushLibState(nextState) {
  libHistory.push({
    type: 'lib',
    state: { ...libState },
    scrollTop: libCurrInner ? libCurrInner.scrollTop : 0
  });
  if (libHistory.length > 40) libHistory.shift();
  libState = { ...nextState };
  renderLibrary();
  if (libCurrInner) libCurrInner.scrollTop = 0;
  syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
  if (libCurrLayer) {
    if (pushAnimTimer) clearTimeout(pushAnimTimer);
    libCurrLayer.classList.remove('anim-push-in');
    void libCurrLayer.offsetWidth;
    libCurrLayer.classList.add('anim-push-in');
    pushAnimTimer = setTimeout(() => {
      libCurrLayer.classList.remove('anim-push-in');
      pushAnimTimer = null;
    }, 260);
  }
}

function renderLibraryInto(state, titleTarget, contentTarget, bgTarget, layerTarget, interactive = true) {
  contentTarget.innerHTML = '';
  titleTarget.style.display = 'block';

  const setMesh = (coverSrc) => {
    if (!bgTarget || !layerTarget) return;
    bgTarget.classList.add('active');
    layerTarget.classList.add('has-mesh');
    if (coverSrc) {
      updateMeshGradientFromCover(coverSrc, bgTarget);
    } else {
      resetMeshGradient(bgTarget);
    }
  };

  const clearMesh = () => {
    if (!bgTarget || !layerTarget) return;
    bgTarget.classList.remove('active');
    layerTarget.classList.remove('has-mesh');
  };

  if (state.screen === 'root') {
    clearMesh();
    titleTarget.textContent = 'Biblioteka';
    contentTarget.innerHTML = `
      <ul class="menu-list">
        <li data-go="artists">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5a3 3 0 0 0-6 0v6c0 1.66 1.34 3 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>
          Wykonawcy <span class="chevron">›</span>
        </li>
        <li data-go="albums">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
          Albumy <span class="chevron">›</span>
        </li>
        ${separateEpsInLibrary ? `
        <li data-go="eps">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/></svg>
          Minialbumy <span class="chevron">›</span>
        </li>` : ''}
        <li data-go="songs">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>
          Single <span class="chevron">›</span>
        </li>
      </ul>
    `;
    if (interactive) {
      contentTarget.querySelectorAll('li').forEach(li => {
        bindTouchHighlight(li);
        li.onclick = () => {
          pushLibState({ screen: li.dataset.go, filter: null, fromArtist: null });
        };
      });
    }
    return;
  }

  if (state.screen === 'playlists') {
    clearMesh();
    titleTarget.textContent = 'Playlisty';
    contentTarget.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Playlisty dodamy w kolejnej wersji.</p>';
  } else if (state.screen === 'songs') {
    clearMesh();
    titleTarget.textContent = 'Single';
    const singles = tracks.filter(t => isTrackSingle(t));
    if (singles.length === 0) {
      contentTarget.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Brak singli.</p>';
    } else {
      renderSingleList(singles, contentTarget, {
        showYearInsteadOfArtist: false,
        hideDuration: false,
        fromArtist: null,
        interactive
      });
    }
  } else if (state.screen === 'single') {
    const anchorTrack = tracks.find(t => t.id === state.filter);
    if (!anchorTrack) {
      if (interactive) {
        libState = { screen: 'songs', filter: null, fromArtist: null };
        renderLibrary();
      }
      return;
    }
    titleTarget.style.display = 'none';
    const hasAlbumName = Boolean(anchorTrack.album && anchorTrack.album !== 'Bez albumu');
    const singleTracks = hasAlbumName
      ? tracks.filter(t => isTrackSingle(t) && t.album === anchorTrack.album).sort(compareAlbumTracks)
      : [anchorTrack];
    const sample = singleTracks[0] || anchorTrack;

    const coverSrc = hasAlbumName
      ? getAlbumCoverSrc(sample.album, singleTracks)
      : (sample.hasCover ? `./local-cover/${sample.id}` : null);
    setMesh(coverSrc);

    const rawGenre = (singleTracks.find(t => t.genre && !/^\d+$/.test(String(t.genre).trim())) || {}).genre || '';
    const genreHtml = (showGenre && rawGenre) ? `<p class="album-hero-genre">${rawGenre}</p>` : '';
    const hero = document.createElement('div');
    hero.className = 'album-hero';
    const coverHtml = coverSrc
      ? `<img class="album-hero-cover" data-role="single-hero-cover" src="${coverSrc}" alt="">`
      : `<div class="album-hero-cover" data-role="single-hero-cover"></div>`;
    const singleAlbumTitle = hasAlbumName ? sample.album : sample.title;
    const playSingleBtnHtml = hidePlayBtn
      ? ''
      : '<button class="album-play-btn" data-role="btn-play-single">▶ Odtwórz</button>';
    hero.innerHTML = `
      ${coverHtml}
      <h2 class="album-hero-title${hidePlayBtn ? ' clickable' : ''}" data-role="single-hero-title">${singleAlbumTitle}</h2>
      <p class="album-hero-artist clickable${genreHtml ? '' : ' no-genre'}" data-role="single-hero-artist">${sample.albumArtist}</p>
      ${genreHtml}
      ${playSingleBtnHtml}
    `;
    contentTarget.appendChild(hero);

    if (interactive) {
      const singleArtistEl = hero.querySelector('[data-role="single-hero-artist"]');
      if (singleArtistEl) {
        bindTouchHighlight(singleArtistEl);
        singleArtistEl.onclick = () => {
          pushLibState({ screen: 'artists', filter: sample.albumArtist, fromArtist: null });
        };
      }

      if (hasAlbumName) {
        const heroCoverEl = hero.querySelector('[data-role="single-hero-cover"]');
        attachLongPressCallback(
          heroCoverEl,
          () => openAlbumCoverPicker(sample.album, singleTracks),
          null
        );
      }

      const playSingleTarget = hidePlayBtn
        ? hero.querySelector('[data-role="single-hero-title"]')
        : hero.querySelector('[data-role="btn-play-single"]');
      if (playSingleTarget) {
        const playPayload = singleTracks.length > 1
          ? { title: singleAlbumTitle, items: singleTracks, track: null, kind: 'album', showCredits: false }
          : { title: sample.title, items: [sample], track: sample, kind: 'track', showCredits: true };
        attachLongPressMenu(
          playSingleTarget,
          playPayload,
          () => startQueue(singleTracks, 0, false)
        );
      }
    }

    const totalDuration = renderDiscGroupedTracklist(singleTracks, sample.albumArtist, contentTarget, interactive);

    const durSummary = formatTotalDuration(totalDuration);
    const countSummary = pluralPL(singleTracks.length, 'utwór', 'utwory', 'utworów');
    const line1 = durSummary ? `${countSummary}, ${durSummary}` : countSummary;
    const dateLine = getEarliestReleaseInfo(singleTracks).releaseDate;

    const footer = document.createElement('div');
    footer.className = 'album-footer-row';
    footer.innerHTML = `
      <span>${line1}</span>
      ${dateLine ? `<span class="album-footer-date">${dateLine}</span>` : ''}
    `;
    contentTarget.appendChild(footer);
    renderRelatedSection(singleAlbumTitle, sample.albumArtist, contentTarget, interactive);
  } else if (state.screen === 'eps') {
    clearMesh();
    titleTarget.textContent = 'Minialbumy';
    const epPool = tracks.filter(t => !isTrackSingle(t) && isTrackEP(t));
    const hasEps = renderAlbumList(epPool, contentTarget, null, interactive ? (albumName) => {
      pushLibState({ screen: 'albums', filter: albumName, fromArtist: null, fromEps: true });
    } : () => {});
    if (!hasEps) {
      contentTarget.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Brak minialbumów.</p>';
    }
  } else if (state.screen === 'albums') {
    if (!state.filter) {
      clearMesh();
      titleTarget.textContent = 'Albumy';
      const albumPool = separateEpsInLibrary ? tracks.filter(t => !isTrackEP(t)) : tracks;
      const hasAlbums = renderAlbumList(albumPool, contentTarget, null, interactive ? (albumName) => {
        pushLibState({ screen: 'albums', filter: albumName, fromArtist: null });
      } : () => {});
      if (!hasAlbums) {
        contentTarget.innerHTML = '<p style="color:rgba(255,255,255,0.45);margin-top:20px;">Brak albumów.</p>';
      }
    } else {
      titleTarget.style.display = 'none';
      const albumTracks = tracks
        .filter(t => t.album === state.filter)
        .sort(compareAlbumTracks);
      const sample = albumTracks[0];
      if (!sample) return;

      const coverSrc = getAlbumCoverSrc(sample.album, albumTracks);
      setMesh(coverSrc);

      const rawGenre = (albumTracks.find(t => t.genre && !/^\d+$/.test(String(t.genre).trim())) || {}).genre || '';
      const genreHtml = (showGenre && rawGenre) ? `<p class="album-hero-genre">${rawGenre}</p>` : '';
      const hero = document.createElement('div');
      hero.className = 'album-hero';
      const coverHtml = coverSrc
        ? `<img class="album-hero-cover" data-role="album-hero-cover" src="${coverSrc}" alt="">`
        : `<div class="album-hero-cover" data-role="album-hero-cover"></div>`;

      const playAlbumBtnHtml = hidePlayBtn
        ? ''
        : '<button class="album-play-btn" data-role="btn-play-album">▶ Odtwórz</button>';
      hero.innerHTML = `
        ${coverHtml}
        <h2 class="album-hero-title${hidePlayBtn ? ' clickable' : ''}" data-role="album-hero-title">${sample.album}</h2>
        <p class="album-hero-artist clickable${genreHtml ? '' : ' no-genre'}" data-role="album-hero-artist">${sample.albumArtist}</p>
        ${genreHtml}
        ${playAlbumBtnHtml}
      `;
      contentTarget.appendChild(hero);

      if (interactive) {
        const albumArtistEl = hero.querySelector('[data-role="album-hero-artist"]');
        if (albumArtistEl) {
          bindTouchHighlight(albumArtistEl);
          albumArtistEl.onclick = () => {
            pushLibState({ screen: 'artists', filter: sample.albumArtist, fromArtist: null });
          };
        }

        const heroCoverEl = hero.querySelector('[data-role="album-hero-cover"]');
        attachLongPressCallback(
          heroCoverEl,
          () => openAlbumCoverPicker(sample.album, albumTracks),
          null
        );

        const playAlbumTarget = hidePlayBtn
          ? hero.querySelector('[data-role="album-hero-title"]')
          : hero.querySelector('[data-role="btn-play-album"]');
        if (playAlbumTarget) {
          attachLongPressMenu(
            playAlbumTarget,
            { title: sample.album, items: albumTracks, track: null, kind: 'album', showCredits: false },
            () => startQueue(albumTracks, 0, false)
          );
        }
      }

      const totalDuration = renderDiscGroupedTracklist(albumTracks, sample.albumArtist, contentTarget, interactive);

      const durSummary = formatTotalDuration(totalDuration);
      const countSummary = pluralPL(albumTracks.length, 'utwór', 'utwory', 'utworów');
      const line1 = durSummary ? `${countSummary}, ${durSummary}` : countSummary;
      const dateLine = getEarliestReleaseInfo(albumTracks).releaseDate;

      const footer = document.createElement('div');
      footer.className = 'album-footer-row';
      footer.innerHTML = `
        <span>${line1}</span>
        ${dateLine ? `<span class="album-footer-date">${dateLine}</span>` : ''}
      `;
      contentTarget.appendChild(footer);
      renderRelatedSection(sample.album, sample.albumArtist, contentTarget, interactive);
    }
  } else if (state.screen === 'artists') {
    if (!state.filter) {
      clearMesh();
      titleTarget.textContent = 'Wykonawcy';
      const artists = [...new Set(tracks.map(t => t.albumArtist))].sort((a, b) => a.localeCompare(b));
      const ul = document.createElement('ul');
      ul.className = 'item-list';
      artists.forEach(artistName => {
        const artistTracks = tracks.filter(t => t.albumArtist === artistName);
        const avatarSrc = getArtistAvatarSrc(artistName, artistTracks);
        const initial = (artistName.trim()[0] || '?').toUpperCase();
        const avatarHtml = avatarSrc
          ? `<img class="artist-avatar" src="${avatarSrc}" alt="">`
          : `<div class="artist-avatar-placeholder">${initial}</div>`;

        const li = document.createElement('li');
        li.innerHTML = `
          ${avatarHtml}
          <div class="item-info">
            <div class="item-title">${artistName}</div>
          </div>
          <span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>
        `;
        if (interactive) {
          attachLongPressMenu(
            li,
            { title: artistName, items: artistTracks, track: null, kind: 'artist', showCredits: false },
            () => { pushLibState({ screen: 'artists', filter: artistName, fromArtist: null }); }
          );
        }
        ul.appendChild(li);
      });
      contentTarget.appendChild(ul);
    } else {
      titleTarget.style.display = 'none';
      const artistName = state.filter;
      const artistTracks = tracks.filter(t => t.albumArtist === artistName);
      const artistAlbumTracks = artistTracks.filter(t => !isTrackSingle(t) && !isTrackEP(t));
      const artistEpTracks = artistTracks.filter(t => !isTrackSingle(t) && isTrackEP(t));
      const artistSingles = artistTracks.filter(t => isTrackSingle(t));
      const artistAlbumNames = new Set(artistAlbumTracks.map(t => t.album));
      const artistEpNames = new Set(artistEpTracks.map(t => t.album));
      const avatarSrc = getArtistAvatarSrc(artistName, artistTracks);
      const initial = (artistName.trim()[0] || '?').toUpperCase();

      setMesh(avatarSrc);

      const hero = document.createElement('div');
      hero.className = 'artist-hero';
      const avatarHtml = avatarSrc
        ? `<img class="artist-hero-avatar" data-role="artist-hero-avatar" src="${avatarSrc}" alt="">`
        : `<div class="artist-hero-avatar-placeholder" data-role="artist-hero-avatar">${initial}</div>`;

      hero.innerHTML = `
        ${avatarHtml}
        <h2 class="artist-hero-name">${artistName}</h2>
      `;
      contentTarget.appendChild(hero);

      if (interactive) {
        const heroAvatarEl = hero.querySelector('[data-role="artist-hero-avatar"]');
        attachLongPressCallback(
          heroAvatarEl,
          () => {
            activeArtistForPhoto = artistName;
            setSheetTitle('artist-photo-sheet-title', artistName);
            document.getElementById('opt-artist-reset').style.display = artistPhotoUrls.has(artistName) ? 'flex' : 'none';
            openSheet('sheet-artist-photo');
          },
          null
        );
      }

      const artistDivider = document.createElement('div');
      artistDivider.className = 'artist-divider';
      contentTarget.appendChild(artistDivider);

      if (artistAlbumTracks.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'lib-section-label';
        lbl.textContent = artistLabelAlbum;
        contentTarget.appendChild(lbl);
        renderAlbumGrid(artistAlbumTracks, contentTarget, artistName, interactive);
      }

      if (artistEpTracks.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'lib-section-label';
        lbl.textContent = artistLabelEp;
        contentTarget.appendChild(lbl);
        renderAlbumGrid(artistEpTracks, contentTarget, artistName, interactive, 'ep-grid');
      }

      const artistSingleGroups = groupSingleTracks(artistSingles);
      if (artistSingleGroups.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'lib-section-label';
        lbl.textContent = artistLabelSingle;
        contentTarget.appendChild(lbl);
        renderSingleList(artistSingles, contentTarget, {
          showYearInsteadOfArtist: true,
          hideDuration: true,
          fromArtist: artistName,
          interactive,
          extraUlClass: 'artist-singles-list',
          sortByYearDesc: true
        });
      }

      const topStatsParts = [];
      if (artistAlbumNames.size > 0) {
        topStatsParts.push(`${artistAlbumNames.size} LP`);
      }
      if (artistEpNames.size > 0) {
        topStatsParts.push(`${artistEpNames.size} EP`);
      }
      if (artistSingleGroups.length > 0) {
        topStatsParts.push(`${artistSingleGroups.length} SP`);
      }
      const tracksLabel = artistTracks.length > 0
        ? pluralPL(artistTracks.length, 'utwór', 'utwory', 'utworów')
        : '';

      if (topStatsParts.length > 0 || tracksLabel) {
        if (artistSingles.length > 0) {
          const singlesUl = contentTarget.querySelector('ul.artist-singles-list');
          if (singlesUl) singlesUl.classList.add('no-tail-line');
        }
        const footerDivider = document.createElement('div');
        footerDivider.className = 'artist-divider artist-footer-divider';
        contentTarget.appendChild(footerDivider);

        const artistFooter = document.createElement('div');
        artistFooter.className = 'artist-footer-summary';
        artistFooter.innerHTML = `
          ${topStatsParts.length > 0 ? `<div>${topStatsParts.join(', ')}</div>` : ''}
          ${tracksLabel ? `<div class="artist-footer-tracks">${tracksLabel}</div>` : ''}
        `;
        contentTarget.appendChild(artistFooter);
      }
    }
  }
}

function renderLibrary() {
  renderLibraryInto(libState, libTitle, libContent, libBg, libCurrLayer, true);
  updateLibScrollLock(libState, libCurrInner);
  syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
  requestAnimationFrame(() => {
    updateLibScrollLock(libState, libCurrInner);
    syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
  });
}

// Interaktywny gest cofania w Bibliotece (w stylu iOS — podgląd poprzedniego ekranu za palcem)
(function setupLibrarySwipeBack() {
  const viewLib = document.getElementById('view-library');
  if (!viewLib || !libCurrLayer || !libPrevLayer) return;

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let lastDx = 0;
  let tracking = false;
  let isSwiping = false;
  let isAnimating = false;
  let pendingPrevEntry = null;
  let underlayTabEl = null;

  function resetLayers() {
    libCurrLayer.style.transition = '';
    libCurrLayer.style.transform = '';
    libCurrLayer.classList.remove('swiping');
    libPrevLayer.style.transition = '';
    libPrevLayer.style.transform = '';
    libPrevLayer.classList.remove('active');
    if (libPrevDim) {
      libPrevDim.style.transition = '';
      libPrevDim.style.opacity = '';
    }
    if (underlayTabEl) {
      underlayTabEl.style.transition = '';
      underlayTabEl.style.transform = '';
      underlayTabEl.classList.remove('swipe-underlay');
      underlayTabEl = null;
    }
    viewLib.classList.remove('swiping-to-tab');
    libPrevContent.innerHTML = '';
    pendingPrevEntry = null;
    isAnimating = false;
  }

  viewLib.addEventListener('touchstart', (e) => {
    if (isAnimating || document.body.classList.contains('modal-open')) {
      tracking = false;
      return;
    }
    const carousel = e.target && e.target.closest ? e.target.closest('.related-carousel') : null;
    if (carousel && (carousel.scrollLeft > 0 || carousel.scrollWidth > carousel.clientWidth + 2)) {
      tracking = false;
      return;
    }
    if (!getPreviousLibEntry()) {
      tracking = false;
      return;
    }
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startTime = Date.now();
    lastDx = 0;
    tracking = true;
    isSwiping = false;
  }, { passive: true });

  viewLib.addEventListener('touchmove', (e) => {
    if (!tracking || isAnimating) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    if (!isSwiping) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        tracking = false;
        return;
      }
      if (dx > 12 && dx > Math.abs(dy) * 1.25) {
        const prevEntry = getPreviousLibEntry();
        if (!prevEntry) {
          tracking = false;
          return;
        }
        isSwiping = true;
        pendingPrevEntry = prevEntry;

        if (prevEntry.type === 'tab') {
          underlayTabEl = document.getElementById(`view-${prevEntry.tab}`);
          if (underlayTabEl) {
            if (prevEntry.tab === 'home') renderHome();
            else if (prevEntry.tab === 'search') renderSearch();
            underlayTabEl.classList.add('swipe-underlay');
            underlayTabEl.scrollTop = prevEntry.scrollTop || 0;
            underlayTabEl.style.transition = 'none';
            underlayTabEl.style.transform = 'translate3d(-28%, 0, 0)';
          }
          viewLib.classList.add('swiping-to-tab');
          libCurrLayer.classList.add('swiping');
          libCurrLayer.style.transition = 'none';
        } else {
          renderLibraryInto(prevEntry.state, libPrevTitle, libPrevContent, libPrevBg, libPrevLayer, false);
          if (libPrevInner) libPrevInner.scrollTop = prevEntry.scrollTop || 0;
          updateLibScrollLock(prevEntry.state, libPrevInner);
          syncRelatedBgCut(libPrevInner, libPrevBg, libPrevLayer);
          libPrevLayer.classList.add('active');
          libCurrLayer.classList.add('swiping');
          libCurrLayer.style.transition = 'none';
          libPrevLayer.style.transition = 'none';
          if (libPrevDim) libPrevDim.style.transition = 'none';
        }
      } else {
        return;
      }
    }

    e.preventDefault();
    const clampedDx = Math.max(0, dx);
    lastDx = clampedDx;
    const width = window.innerWidth || 390;
    const progress = Math.min(1, clampedDx / width);

    libCurrLayer.style.transform = `translate3d(${clampedDx}px, 0, 0)`;
    if (pendingPrevEntry && pendingPrevEntry.type === 'tab') {
      if (underlayTabEl) {
        underlayTabEl.style.transform = `translate3d(${-28 * (1 - progress)}%, 0, 0)`;
      }
    } else {
      libPrevLayer.style.transform = `translate3d(${-28 * (1 - progress)}%, 0, 0)`;
      if (libPrevDim) libPrevDim.style.opacity = String(1 - progress);
    }
  }, { passive: false });

  function finishSwipe() {
    if (!tracking) return;
    tracking = false;
    if (!isSwiping) return;
    isSwiping = false;
    isAnimating = true;

    const width = window.innerWidth || 390;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = lastDx / elapsed;
    const shouldComplete = (lastDx > width * 0.34) || (lastDx > 48 && velocity > 0.45);

    const ease = '0.24s cubic-bezier(0.22, 1, 0.36, 1)';
    libCurrLayer.style.transition = `transform ${ease}`;
    if (pendingPrevEntry && pendingPrevEntry.type === 'tab') {
      if (underlayTabEl) underlayTabEl.style.transition = `transform ${ease}`;
    } else {
      libPrevLayer.style.transition = `transform ${ease}`;
      if (libPrevDim) libPrevDim.style.transition = `opacity ${ease}`;
    }

    if (shouldComplete && pendingPrevEntry) {
      const targetEntry = pendingPrevEntry;
      libCurrLayer.style.transform = 'translate3d(100%, 0, 0)';
      if (targetEntry.type === 'tab') {
        if (underlayTabEl) underlayTabEl.style.transform = 'translate3d(0%, 0, 0)';
      } else {
        libPrevLayer.style.transform = 'translate3d(0%, 0, 0)';
        if (libPrevDim) libPrevDim.style.opacity = '0';
      }

      setTimeout(() => {
        if (libHistory.length > 0) libHistory.pop();
        resetLayers();
        if (targetEntry.type === 'tab') {
          switchTab(targetEntry.tab);
          const tabEl = document.getElementById(`view-${targetEntry.tab}`);
          if (tabEl) tabEl.scrollTop = targetEntry.scrollTop || 0;
        } else {
          libState = targetEntry.state;
          renderLibrary();
          if (libCurrInner) libCurrInner.scrollTop = targetEntry.scrollTop || 0;
          syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
        }
      }, 245);
    } else {
      libCurrLayer.style.transform = 'translate3d(0, 0, 0)';
      if (pendingPrevEntry && pendingPrevEntry.type === 'tab') {
        if (underlayTabEl) underlayTabEl.style.transform = 'translate3d(-28%, 0, 0)';
      } else {
        libPrevLayer.style.transform = 'translate3d(-28%, 0, 0)';
        if (libPrevDim) libPrevDim.style.opacity = '1';
      }

      setTimeout(resetLayers, 245);
    }
  }

  viewLib.addEventListener('touchend', finishSwipe, { passive: true });
  viewLib.addEventListener('touchcancel', finishSwipe, { passive: true });
})();

// ================= WYSZUKIWARKA (WYKONAWCY / ALBUMY / UTWORY) =================
function renderSearch() {
  const raw = searchInput.value;
  searchClear.style.display = raw.length > 0 ? 'flex' : 'none';
  const q = raw.trim().toLowerCase();
  searchResults.innerHTML = '';

  const matchingArtists = [...new Set(tracks.map(t => t.albumArtist))]
    .filter(name => !q || name.toLowerCase().includes(q))
    .sort((a, b) => a.localeCompare(b));

  const matchingAlbumTracks = tracks.filter(t =>
    !isTrackSingle(t) &&
    (!separateEpsInLibrary || !isTrackEP(t)) &&
    (!q || t.album.toLowerCase().includes(q) || t.albumArtist.toLowerCase().includes(q))
  );

  const matchingEpTracks = separateEpsInLibrary
    ? tracks.filter(t =>
        !isTrackSingle(t) &&
        isTrackEP(t) &&
        (!q || t.album.toLowerCase().includes(q) || t.albumArtist.toLowerCase().includes(q))
      )
    : [];

  const matchingSingles = tracks.filter(track =>
    isTrackSingle(track) && (
      !q ||
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.albumArtist.toLowerCase().includes(q) ||
      track.album.toLowerCase().includes(q)
    )
  );

  const matchingTracks = tracks.filter(track =>
    !q ||
    track.title.toLowerCase().includes(q) ||
    track.artist.toLowerCase().includes(q) ||
    track.albumArtist.toLowerCase().includes(q) ||
    track.album.toLowerCase().includes(q)
  );

  let hasAny = false;

  if (matchingArtists.length > 0) {
    hasAny = true;
    const lbl = document.createElement('div');
    lbl.className = 'lib-section-label';
    lbl.textContent = 'Wykonawcy';
    searchResults.appendChild(lbl);

    const ul = document.createElement('ul');
    ul.className = 'item-list';
    matchingArtists.forEach(artistName => {
      const artistTracks = tracks.filter(t => t.albumArtist === artistName);
      const avatarSrc = getArtistAvatarSrc(artistName, artistTracks);
      const initial = (artistName.trim()[0] || '?').toUpperCase();
      const avatarHtml = avatarSrc
        ? `<img class="artist-avatar" src="${avatarSrc}" alt="">`
        : `<div class="artist-avatar-placeholder">${initial}</div>`;
      const li = document.createElement('li');
      li.innerHTML = `${avatarHtml}<div class="item-info"><div class="item-title">${artistName}</div></div><span class="chevron" style="color:rgba(255,255,255,0.3)">›</span>`;
      attachLongPressMenu(
        li,
        { title: artistName, items: artistTracks, track: null, kind: 'artist', showCredits: false },
        () => openLibraryFromTab({ screen: 'artists', filter: artistName, fromArtist: null }, 'search')
      );
      ul.appendChild(li);
    });
    searchResults.appendChild(ul);
  }

  if (matchingAlbumTracks.length > 0) {
    hasAny = true;
    const lbl = document.createElement('div');
    lbl.className = 'lib-section-label';
    lbl.textContent = 'Albumy';
    searchResults.appendChild(lbl);

    renderAlbumList(matchingAlbumTracks, searchResults, null, (albumName) => {
      openLibraryFromTab({ screen: 'albums', filter: albumName, fromArtist: null }, 'search');
    });
  }

  if (matchingEpTracks.length > 0) {
    hasAny = true;
    const lbl = document.createElement('div');
    lbl.className = 'lib-section-label';
    lbl.textContent = 'Minialbumy';
    searchResults.appendChild(lbl);

    renderAlbumList(matchingEpTracks, searchResults, null, (albumName) => {
      openLibraryFromTab({ screen: 'albums', filter: albumName, fromArtist: null, fromEps: true }, 'search');
    });
  }

  if (matchingSingles.length > 0) {
    hasAny = true;
    const lbl = document.createElement('div');
    lbl.className = 'lib-section-label';
    lbl.textContent = 'Single';
    searchResults.appendChild(lbl);

    renderSingleList(matchingSingles, searchResults, {
      showYearInsteadOfArtist: false,
      hideDuration: false,
      fromArtist: null,
      interactive: true
    });
  }

  if (matchingTracks.length > 0) {
    hasAny = true;
    const lbl = document.createElement('div');
    lbl.className = 'lib-section-label';
    lbl.textContent = 'Utwory';
    searchResults.appendChild(lbl);

    renderTrackItems(matchingTracks, searchResults, null, false);
  }

  if (!hasAny) {
    searchResults.innerHTML = '<p class="search-empty">Brak wyników.</p>';
  }
}

function setKeyboardOpen(open) {
  document.body.classList.toggle('keyboard-open', Boolean(open));
}

searchInput.addEventListener('focus', () => setKeyboardOpen(true));
searchInput.addEventListener('blur', () => {
  setTimeout(() => {
    if (document.activeElement !== searchInput) {
      setKeyboardOpen(false);
    }
  }, 120);
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    searchInput.blur();
  }
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    const isFocused = document.activeElement === searchInput;
    const kbHeight = window.innerHeight - window.visualViewport.height;
    if (isFocused && kbHeight > 120) {
      setKeyboardOpen(true);
    } else if (!isFocused && kbHeight <= 120) {
      setKeyboardOpen(false);
    }
  });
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
  if (audio.duration && !isNaN(audio.duration)) {
    if (!isDraggingSeek) {
      updateSeekUI((audio.currentTime / audio.duration) * 100);
      timeCurrentEl.textContent = formatTime(audio.currentTime);
      timeRemainingEl.textContent = `-${formatTime(audio.duration - audio.currentTime)}`;
    }
    updateActiveTrackListUI();
    syncLyrics(audio.currentTime);
    if (Math.abs(audio.currentTime - lastSavedTime) >= 3) {
      lastSavedTime = audio.currentTime;
      savePlaybackState();
    }
    const remaining = audio.duration - audio.currentTime;
    if (!isSwitching && queueIndex + 1 < queue.length && remaining <= 0.2) {
      isSwitching = true;
      playNext();
      setTimeout(() => { isSwitching = false; }, 1200);
    }
  }
});

audio.addEventListener('loadedmetadata', updatePositionState);
audio.addEventListener('playing', () => {
  safeUnmuteAudio();
  const track = getCurrentTrack();
  if (track) updateMediaSession(track);
});
audio.addEventListener('play', () => {
  btnPlay.innerHTML = SVG_PAUSE;
  updatePositionState();
  updateActiveTrackListUI();
  updateMiniPlayer();
});
audio.addEventListener('pause', () => {
  btnPlay.innerHTML = SVG_PLAY;
  updatePositionState();
  savePlaybackState();
  updateActiveTrackListUI();
  updateMiniPlayer();
});

btnPlay.onclick = () => {
  if (!getCurrentTrack()) return;
  if (audio.paused) {
    safeUnmuteAudio();
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
};
document.getElementById('btn-next').onclick = playNext;
document.getElementById('btn-prev').onclick = playPrev;

document.getElementById('btn-add').onclick = () => document.getElementById('file-input').click();
const btnAddFolder = document.getElementById('btn-add-folder');
if (btnAddFolder) btnAddFolder.onclick = () => document.getElementById('folder-input').click();

document.getElementById('opt-artist-fetch').onclick = async () => {
  const artistName = activeArtistForPhoto;
  closeSheet('sheet-artist-photo');
  if (!artistName) return;
  showToast('Szukam zdjęcia...');
  const ok = await fetchAndSaveArtistPhoto(artistName);
  if (ok) {
    renderLibrary();
    renderSearch();
    showToast('Zaktualizowano zdjęcie artysty');
  } else {
    showToast('Nie znaleziono zdjęcia');
  }
};

document.getElementById('opt-artist-gallery').onclick = () => {
  closeSheet('sheet-artist-photo');
  document.getElementById('artist-photo-input').click();
};

document.getElementById('artist-photo-input').onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file || !activeArtistForPhoto) return;
  const resized = await resizeImageBlobTo512(file);
  await saveArtistPhotoBlob(activeArtistForPhoto, resized);
  renderLibrary();
  renderSearch();
  showToast('Zapisano zdjęcie artysty');
};

document.getElementById('album-photo-input').onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file || !activeAlbumForPhoto) return;
  const resized = await resizeImageBlobTo512(file);
  await saveCustomAlbumCoverBlob(activeAlbumForPhoto, resized);
  renderLibrary();
  renderSearch();
  showToast('Zapisano okładkę albumu');
};

document.getElementById('opt-artist-reset').onclick = async () => {
  const artistName = activeArtistForPhoto;
  closeSheet('sheet-artist-photo');
  if (!artistName) return;
  await deleteArtistPhoto(artistName);
  renderLibrary();
  renderSearch();
  showToast('Przywrócono okładkę albumu');
};

document.getElementById('btn-fetch-artists').onclick = async () => {
  const allArtists = [...new Set(tracks.map(t => t.albumArtist).filter(Boolean))];
  const missing = allArtists.filter(a => !artistPhotoUrls.has(a));
  if (missing.length === 0) {
    showStatus('Wszyscy wykonawcy mają już przypisane zdjęcia.', true);
    return;
  }
  showStatus(`Pobieranie zdjęć artystów (0 / ${missing.length})...`, false);
  let done = 0;
  let found = 0;
  for (const artistName of missing) {
    const ok = await fetchAndSaveArtistPhoto(artistName);
    if (ok) found++;
    done++;
    showStatus(`Pobieranie zdjęć artystów (${done} / ${missing.length})...`, false);
  }
  renderLibrary();
  renderSearch();
  showStatus(`Pobrano ${found} nowych zdjęć artystów.`, true);
};

document.getElementById('btn-refresh-meta').onclick = () => {
  if (tracks.length === 0) {
    showStatus('Biblioteka jest pusta.', true);
    return;
  }
  refreshMetadataForTracks(tracks.map(t => t.id), true);
};
function isAudioFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  return /\.(mp3|m4a|aac|flac|wav|ogg|opus|alac|aiff|aif|wma)$/i.test(file.name || '');
}

document.getElementById('file-input').onchange = (e) => {
  if (e.target.files.length) saveFiles(e.target.files);
  e.target.value = '';
};
const folderInputEl = document.getElementById('folder-input');
if (folderInputEl) {
  folderInputEl.onchange = (e) => {
    const audioFiles = Array.from(e.target.files || []).filter(isAudioFile);
    e.target.value = '';
    if (audioFiles.length > 0) {
      saveFiles(audioFiles);
    } else {
      showStatus('W wybranym folderze nie znaleziono plików audio.', true);
    }
  };
}

document.getElementById('btn-clear').onclick = () => {
  if (!confirm('Wyczyścić całą bibliotekę?')) return;
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  tx.oncomplete = () => {
    resetPlayerToEmpty();
    albumCoversMap = {};
    saveAlbumCoversMap();
    showStatus('Baza wyczyszczona.', true);
    loadTrackList();
  };
};

// Przełącznik: Zawsze wyświetlaj producentów + opcja ukrywania producenta będącego wykonawcą
const toggleProducersEl = document.getElementById('toggle-producers');
const rowHideSelfProducerEl = document.getElementById('row-hide-self-producer');
const toggleHideSelfProducerEl = document.getElementById('toggle-hide-self-producer');

function refreshProducersUI() {
  if (rowHideSelfProducerEl) {
    rowHideSelfProducerEl.style.display = alwaysShowProducers ? 'flex' : 'none';
  }
  const cur = getCurrentTrack();
  if (cur) artistEl.textContent = formatTrackArtist(cur);
  renderLibrary();
  renderSearch();
  if (playerMode === 'queue') renderInlineQueue();
}

if (toggleProducersEl) {
  toggleProducersEl.checked = alwaysShowProducers;
  if (rowHideSelfProducerEl) {
    rowHideSelfProducerEl.style.display = alwaysShowProducers ? 'flex' : 'none';
  }
  toggleProducersEl.onchange = () => {
    alwaysShowProducers = toggleProducersEl.checked;
    localStorage.setItem(STORAGE_PRODUCERS_KEY, alwaysShowProducers ? '1' : '0');
    refreshProducersUI();
  };
}

if (toggleHideSelfProducerEl) {
  toggleHideSelfProducerEl.checked = hideSelfProducer;
  toggleHideSelfProducerEl.onchange = () => {
    hideSelfProducer = toggleHideSelfProducerEl.checked;
    localStorage.setItem(STORAGE_HIDE_SELF_PRODUCER_KEY, hideSelfProducer ? '1' : '0');
    refreshProducersUI();
  };
}

const toggleShowGenreEl = document.getElementById('toggle-show-genre');
if (toggleShowGenreEl) {
  toggleShowGenreEl.checked = showGenre;
  toggleShowGenreEl.onchange = () => {
    showGenre = toggleShowGenreEl.checked;
    localStorage.setItem(STORAGE_SHOW_GENRE_KEY, showGenre ? '1' : '0');
    renderLibrary();
  };
}

const toggleHidePlayBtnEl = document.getElementById('toggle-hide-play-btn');
if (toggleHidePlayBtnEl) {
  toggleHidePlayBtnEl.checked = hidePlayBtn;
  toggleHidePlayBtnEl.onchange = () => {
    hidePlayBtn = toggleHidePlayBtnEl.checked;
    localStorage.setItem(STORAGE_HIDE_PLAY_BTN_KEY, hidePlayBtn ? '1' : '0');
    renderLibrary();
  };
}

const toggleMergeEpsEl = document.getElementById('toggle-merge-eps');
if (toggleMergeEpsEl) {
  toggleMergeEpsEl.checked = mergeEpsWithAlbums;
  toggleMergeEpsEl.onchange = () => {
    mergeEpsWithAlbums = toggleMergeEpsEl.checked;
    separateEpsInLibrary = !mergeEpsWithAlbums;
    localStorage.setItem(STORAGE_MERGE_EPS_KEY, mergeEpsWithAlbums ? '1' : '0');
    if (mergeEpsWithAlbums && libState.screen === 'eps') {
      libState = { screen: 'root', filter: null, fromArtist: null };
    }
    renderLibrary();
    renderSearch();
  };
}

const toggleHideAlbumArtistFeatEl = document.getElementById('toggle-hide-album-artist-feat');
if (toggleHideAlbumArtistFeatEl) {
  toggleHideAlbumArtistFeatEl.checked = hideAlbumArtistOnFeats;
  toggleHideAlbumArtistFeatEl.onchange = () => {
    hideAlbumArtistOnFeats = toggleHideAlbumArtistFeatEl.checked;
    localStorage.setItem(STORAGE_HIDE_ALBUM_ARTIST_FEAT_KEY, hideAlbumArtistOnFeats ? '1' : '0');
    renderLibrary();
  };
}

const accentColorInputEl = document.getElementById('accent-color-input');
const btnResetAccentEl = document.getElementById('btn-reset-accent');
if (accentColorInputEl) {
  accentColorInputEl.value = currentAccentColor;
  accentColorInputEl.oninput = () => applyAccentColor(accentColorInputEl.value, true);
  accentColorInputEl.onchange = () => applyAccentColor(accentColorInputEl.value, true);
}
if (btnResetAccentEl) {
  bindTouchHighlight(btnResetAccentEl);
  btnResetAccentEl.onclick = () => {
    applyAccentColor(DEFAULT_ACCENT_COLOR, true);
    showToast('Przywrócono oryginalny kolor');
  };
}
applyAccentColor(currentAccentColor, false);

document.querySelectorAll('.seg-control').forEach(group => {
  const type = group.dataset.labelType;
  const currentVal = type === 'album' ? artistLabelAlbum : (type === 'ep' ? artistLabelEp : artistLabelSingle);
  group.querySelectorAll('.seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.val === currentVal);
    btn.onclick = () => {
      const val = btn.dataset.val;
      group.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (type === 'album') {
        artistLabelAlbum = val;
        localStorage.setItem(STORAGE_LABEL_ALBUM_KEY, val);
      } else if (type === 'ep') {
        artistLabelEp = val;
        localStorage.setItem(STORAGE_LABEL_EP_KEY, val);
      } else {
        artistLabelSingle = val;
        localStorage.setItem(STORAGE_LABEL_SINGLE_KEY, val);
      }
      renderLibrary();
    };
  });
});

// Przytrzymanie tytułu lub artysty w odtwarzaczu otwiera menu opcji utworu
const playerMetaRowEl = document.getElementById('player-meta-row');
if (playerMetaRowEl) {
  attachLongPressCallback(playerMetaRowEl, openCurrentTrackMoreSheet, null);
  let mouseTimer = null;
  playerMetaRowEl.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    mouseTimer = setTimeout(() => {
      mouseTimer = null;
      openCurrentTrackMoreSheet();
    }, 460);
  });
  const clearMouse = () => { if (mouseTimer) { clearTimeout(mouseTimer); mouseTimer = null; } };
  playerMetaRowEl.addEventListener('mouseup', clearMouse);
  playerMetaRowEl.addEventListener('mouseleave', clearMouse);
}


let marqueePauseTimer = null;
let marqueeMoveTimer = null;
let marqueeRunId = 0;

function stopTitleMarquee() {
  marqueeRunId++;
  if (marqueePauseTimer) { clearTimeout(marqueePauseTimer); marqueePauseTimer = null; }
  if (marqueeMoveTimer) { clearTimeout(marqueeMoveTimer); marqueeMoveTimer = null; }
  const wrap = document.getElementById('title-marquee-wrap');
  const trackEl = document.getElementById('title-marquee-track');
  if (wrap) wrap.classList.remove('is-overflowing', 'is-moving', 'is-scrolling');
  if (trackEl) {
    trackEl.style.transition = 'none';
    trackEl.style.transform = 'translate3d(0, 0, 0)';
    const oldDup = trackEl.querySelector('.marquee-dup');
    if (oldDup) oldDup.remove();
  }
}

function updateTitleMarquee() {
  const wrap = document.getElementById('title-marquee-wrap');
  const trackEl = document.getElementById('title-marquee-track');
  if (!wrap || !trackEl || !titleEl) return;

  stopTitleMarquee();
  const runId = marqueeRunId;

  requestAnimationFrame(() => {
    if (runId !== marqueeRunId) return;
    const wrapWidth = wrap.clientWidth;
    const textWidth = titleEl.scrollWidth;
    if (wrapWidth > 0 && textWidth > wrapWidth + 2) {
      const gap = 36;
      const dup = document.createElement('span');
      dup.className = 'marquee-dup';
      dup.textContent = titleEl.textContent;
      trackEl.appendChild(dup);

      const shift = textWidth + gap;
      const durationMs = Math.round(Math.max(5500, Math.min(16000, (shift / 36) * 1000)));
      wrap.classList.add('is-overflowing'); // Prawy gradient, lewa krawędź w 100% ostra

      const runCycle = () => {
        if (runId !== marqueeRunId) return;
        trackEl.style.transition = 'none';
        trackEl.style.transform = 'translate3d(0, 0, 0)';
        wrap.classList.remove('is-moving');

        // Pauza na starcie — lewa krawędź ostra i równa z wykonawcą
        marqueePauseTimer = setTimeout(() => {
          if (runId !== marqueeRunId) return;
          void trackEl.offsetWidth;
          wrap.classList.add('is-moving'); // Lewy gradient pojawia się dopiero przy ruchu
          trackEl.style.transition = `transform ${durationMs}ms linear`;
          trackEl.style.transform = `translate3d(-${shift}px, 0, 0)`;

          marqueeMoveTimer = setTimeout(() => {
            if (runId !== marqueeRunId) return;
            runCycle();
          }, durationMs + 40);
        }, 1800);
      };

      runCycle();
    }
  });
}

window.addEventListener('resize', () => {
  updateTitleMarquee();
  updateLibScrollLock(libState, libCurrInner);
  syncRelatedBgCut(libCurrInner, libBg, libCurrLayer);
});

// Start
updateLyricsButtonState();
updateTitleMarquee();
updateNavBottomFade('player');
loadAlbumCoversMap();
bindStaticHighlights();
initDB().then(loadTrackList);
