/**
 * Sakinah — Qur'an recitation
 * Qur'an audio: mp3quran.net API
 */
(function() {
'use strict';

const QURAN_API = 'https://api.quran.com/api/v4';
const MP3QURAN_API = 'https://mp3quran.net/api/v3';
const CORS_PROXY = 'https://api.allorigins.win/raw?url=';

function fetchUrl(url) {
  const useProxy = !isTauri() && typeof window !== 'undefined';
  const target = useProxy ? CORS_PROXY + encodeURIComponent(url) : url;
  return fetch(target);
}

const STORAGE_KEY = 'sakinah-state';
const FAVORITES_KEY = 'sakinah-favorites';
const DISCORD_ENABLED_KEY = 'sakinah-discord-enabled';

function isTauri() {
  return typeof window.__TAURI__ !== 'undefined';
}

function updateDiscordPresence() {
  if (!isTauri() || !getDiscordEnabled()) return;
  const surah = chapters[currentSurahIndex];
  const reciter = currentReciter;
  if (!surah || !reciter) return;

  const payload = {
    surah_name: `${surah.name_simple} — ${surah.name_arabic}`,
    reciter_name: reciter.name,
    playing: !quranAudio.paused,
    current_time: quranAudio.currentTime || 0,
    duration: quranAudio.duration || 0
  };

  window.__TAURI__.core.invoke('update_presence', { payload }).catch(() => {});
}

function clearDiscordPresence() {
  if (!isTauri() || !getDiscordEnabled()) return;
  window.__TAURI__.core.invoke('clear_presence').catch(() => {});
}

function getDiscordEnabled() {
  try {
    const v = localStorage.getItem(DISCORD_ENABLED_KEY);
    return v === null || v === 'true';
  } catch (_) {
    return true;
  }
}

function setDiscordEnabled(enabled) {
  try {
    localStorage.setItem(DISCORD_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch (_) {}
}

const quranAudio = document.getElementById('quranAudio');
const btnPlay = document.getElementById('btnPlay');
const btnPrev = document.getElementById('btnPrev');
const btnNext = document.getElementById('btnNext');
const progress = document.getElementById('progress');
const volume = document.getElementById('volume');
const currentTimeEl = document.getElementById('currentTime');
const durationEl = document.getElementById('duration');
const surahNameEl = document.getElementById('surahName');
const reciterNameEl = document.getElementById('reciterName');
const btnSurahSelect = document.getElementById('btnSurahSelect');
const btnReciterSelect = document.getElementById('btnReciterSelect');
const surahSelectLabel = document.getElementById('surahSelectLabel');
const reciterSelectLabel = document.getElementById('reciterSelectLabel');
const reciterStar = document.getElementById('reciterStar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const sidebar = document.getElementById('sidebar');
const sidebarTitle = document.getElementById('sidebarTitle');
const sidebarList = document.getElementById('sidebarList');
const btnSidebarClose = document.getElementById('btnSidebarClose');
const btnTheme = document.getElementById('btnTheme');
const btnRepeat = document.getElementById('btnRepeat');
const speedSelect = document.getElementById('speedSelect');
const sleepSelect = document.getElementById('sleepSelect');
const sleepCountdown = document.getElementById('sleepCountdown');
const btnDiscord = document.getElementById('btnDiscord');

let chapters = [];
let reciters = [];
let currentSurahIndex = 0;
let currentReciter = null;
let repeatOne = false;
let sleepTimerId = null;
let favoriteReciters = new Set();
let savedPlayhead = null;
let lastPlayheadSave = 0;
let lastDiscordUpdate = 0;

function pad(num) {
  return String(num).padStart(3, '0');
}

function formatTime(seconds) {
  if (!isFinite(seconds) || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

async function fetchChapters() {
  const res = await fetchUrl(`${QURAN_API}/chapters`);
  const data = await res.json();
  chapters = data.chapters || [];
  return chapters;
}

async function fetchReciters() {
  const res = await fetchUrl(`${MP3QURAN_API}/reciters?language=eng`);
  const data = await res.json();
  reciters = (data.reciters || []).filter(r => {
    const moshaf = r.moshaf?.find(m => m.moshaf_type === 11 && m.surah_total >= 114);
    return !!moshaf;
  });
  return reciters;
}

function getAudioUrl(reciter, surahNumber) {
  const moshaf = reciter.moshaf?.find(m => m.moshaf_type === 11);
  if (!moshaf || !moshaf.server) return null;
  const server = moshaf.server.replace(/\/$/, '');
  return `${server}/${pad(surahNumber)}.mp3`;
}

function updateSelectorLabels() {
  const surah = chapters[currentSurahIndex];
  const reciter = currentReciter;
  if (surah) surahSelectLabel.textContent = `${surah.id}. ${surah.name_simple}`;
  if (reciter) {
    reciterSelectLabel.textContent = reciter.name;
    if (reciterStar) reciterStar.classList.toggle('visible', favoriteReciters.has(reciter.id));
  }
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.reciters)) favoriteReciters = new Set(data.reciters);
  } catch (_) {}
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify({
      reciters: [...favoriteReciters]
    }));
  } catch (_) {}
}

function toggleFavoriteReciter(reciterId) {
  if (favoriteReciters.has(reciterId)) favoriteReciters.delete(reciterId);
  else favoriteReciters.add(reciterId);
  saveFavorites();
}

const STAR_ICON = '<svg class="star-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
const STAR_FILLED_ICON = '<svg class="star-icon star-filled" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

function createSidebarItem(content, isSelected, onSelect) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sidebar-item' + (isSelected ? ' selected' : '');
  btn.setAttribute('role', 'option');
  btn.setAttribute('aria-selected', isSelected);
  btn.innerHTML = content;
  btn.addEventListener('click', onSelect);
  li.appendChild(btn);
  return li;
}

function createSidebarItemWithStar(content, isSelected, isFavorite, onSelect, onFavorite) {
  const li = document.createElement('li');
  const row = document.createElement('div');
  row.className = 'sidebar-item-row';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sidebar-item' + (isSelected ? ' selected' : '');
  btn.setAttribute('role', 'option');
  btn.setAttribute('aria-selected', isSelected);
  btn.innerHTML = content;
  btn.addEventListener('click', onSelect);
  const starBtn = document.createElement('button');
  starBtn.type = 'button';
  starBtn.className = 'btn-star';
  starBtn.setAttribute('aria-label', isFavorite ? 'Remove from favorites' : 'Add to favorites');
  starBtn.innerHTML = isFavorite ? STAR_FILLED_ICON : STAR_ICON;
  starBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onFavorite();
  });
  row.appendChild(btn);
  row.appendChild(starBtn);
  li.appendChild(row);
  return li;
}

function openSidebar(type) {
  document.body.style.overflow = 'hidden';
  sidebarTitle.textContent = type === 'surah' ? 'Select Surah' : 'Select Reciter';
  sidebarList.innerHTML = '';
  sidebar.setAttribute('aria-label', type === 'surah' ? 'Select Surah' : 'Select Reciter');

  const renderSurahList = () => {
    sidebarList.innerHTML = '';
    chapters.forEach((c, i) => {
      const li = createSidebarItem(
        `<span class="surah-num">${c.id}</span><span>${c.name_simple}</span>`,
        i === currentSurahIndex,
        () => {
          currentSurahIndex = i;
          loadSurah();
          saveState();
          closeSidebar();
          updateSelectorLabels();
        }
      );
      sidebarList.appendChild(li);
    });
  };

  const renderReciterList = () => {
    sidebarList.innerHTML = '';
    const favReciters = reciters.filter(r => favoriteReciters.has(r.id));
    const restReciters = reciters.filter(r => !favoriteReciters.has(r.id));

    const addSection = (title, list) => {
      if (list.length === 0) return;
      const header = document.createElement('li');
      header.className = 'sidebar-section-header';
      header.textContent = title;
      sidebarList.appendChild(header);
      list.forEach(r => {
        const i = reciters.indexOf(r);
        const isFav = favoriteReciters.has(r.id);
        const li = createSidebarItemWithStar(
          r.name,
          r === currentReciter,
          isFav,
          () => {
            currentReciter = r;
            loadSurah();
            saveState();
            closeSidebar();
            updateSelectorLabels();
          },
          () => {
            toggleFavoriteReciter(r.id);
            renderReciterList();
            updateSelectorLabels();
          }
        );
        sidebarList.appendChild(li);
      });
    };

    if (favReciters.length > 0) addSection('Favorites', favReciters);
    addSection(favReciters.length > 0 ? 'All Reciters' : 'Reciters', favReciters.length > 0 ? restReciters : reciters);
  };

  if (type === 'surah') renderSurahList();
  else renderReciterList();

  sidebarOverlay.classList.add('open');
  sidebar.classList.add('open');
  sidebar.setAttribute('aria-hidden', 'false');
  sidebarOverlay.setAttribute('aria-hidden', 'false');
  btnSurahSelect.setAttribute('aria-expanded', type === 'surah');
  btnReciterSelect.setAttribute('aria-expanded', type === 'reciter');

  requestAnimationFrame(() => {
    const selected = sidebarList.querySelector('.sidebar-item.selected');
    if (selected) selected.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

function closeSidebar() {
  document.body.style.overflow = '';
  sidebarOverlay.classList.remove('open');
  sidebar.classList.remove('open');
  sidebar.setAttribute('aria-hidden', 'true');
  sidebarOverlay.setAttribute('aria-hidden', 'true');
  btnSurahSelect.setAttribute('aria-expanded', 'false');
  btnReciterSelect.setAttribute('aria-expanded', 'false');
}

function updateDisplay() {
  const surah = chapters[currentSurahIndex];
  const reciter = currentReciter;
  if (surah) surahNameEl.textContent = `${surah.name_simple} — ${surah.name_arabic}`;
  if (reciter) reciterNameEl.textContent = reciter.name;
  updateSelectorLabels();
}

function loadSurah(forceResume = false) {
  const surah = chapters[currentSurahIndex];
  const reciter = currentReciter;
  if (!surah || !reciter) return;

  const url = getAudioUrl(reciter, surah.id);
  if (!url) return;

  const wasPlaying = !quranAudio.paused || forceResume;
  quranAudio.pause();
  quranAudio.src = url;
  quranAudio.load();
  quranAudio.playbackRate = parseFloat(speedSelect.value);
  updateDisplay();
  progress.value = 0;
  currentTimeEl.textContent = '0:00';
  durationEl.textContent = '0:00';
  btnPlay.classList.remove('playing');
  updateDiscordPresence();

  if (wasPlaying) {
    const onCanPlay = () => {
      quranAudio.removeEventListener('canplay', onCanPlay);
      quranAudio.play().then(() => {
        btnPlay.classList.add('playing');
      }).catch(() => {});
    };
    quranAudio.addEventListener('canplay', onCanPlay);
  }
}

function playPause() {
  if (!quranAudio.src) return;
  if (quranAudio.paused) {
    quranAudio.play();
    btnPlay.classList.add('playing');
  } else {
    quranAudio.pause();
    btnPlay.classList.remove('playing');
    saveState();
  }
  updateDiscordPresence();
}

function prevSurah() {
  if (currentSurahIndex > 0) {
    currentSurahIndex--;
    loadSurah();
  }
}

function nextSurah(andPlay = false) {
  if (currentSurahIndex < chapters.length - 1) {
    currentSurahIndex++;
    loadSurah(andPlay);
  }
}

function onTimeUpdate() {
  const pct = quranAudio.duration ? (quranAudio.currentTime / quranAudio.duration) * 100 : 0;
  progress.value = pct;
  currentTimeEl.textContent = formatTime(quranAudio.currentTime);
  savePlayheadThrottled();
  const now = Date.now();
  if (now - lastDiscordUpdate >= 5000) {
    lastDiscordUpdate = now;
    updateDiscordPresence();
  }
}

function onLoadedMetadata() {
  durationEl.textContent = formatTime(quranAudio.duration);
  if (savedPlayhead != null) {
    const seekTo = Math.min(savedPlayhead, quranAudio.duration || 0);
    quranAudio.currentTime = seekTo;
    progress.value = quranAudio.duration ? (seekTo / quranAudio.duration) * 100 : 0;
    currentTimeEl.textContent = formatTime(seekTo);
    savedPlayhead = null;
  }
}

function onEnded() {
  if (repeatOne) {
    quranAudio.currentTime = 0;
    quranAudio.play();
    return;
  }
  btnPlay.classList.remove('playing');
  nextSurah(true);
}

function onProgressInput(e) {
  const pct = parseFloat(e.target.value) / 100;
  if (quranAudio.duration) {
    quranAudio.currentTime = pct * quranAudio.duration;
  }
}

// Sleep timer
function startSleepTimer(minutes) {
  clearSleepTimer();
  if (!minutes) return;
  const endAt = Date.now() + minutes * 60 * 1000;
  sleepCountdown.textContent = `${minutes} min`;
  sleepTimerId = setInterval(() => {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 60000));
    sleepCountdown.textContent = left ? `${left} min` : '';
    if (left <= 0) {
      clearSleepTimer();
      quranAudio.pause();
      btnPlay.classList.remove('playing');
      sleepSelect.value = '';
    }
  }, 10000);
}

function clearSleepTimer() {
  if (sleepTimerId) clearInterval(sleepTimerId);
  sleepTimerId = null;
  sleepCountdown.textContent = '';
}

// Persistence
function saveState() {
  try {
    const playhead = quranAudio.src && isFinite(quranAudio.currentTime)
      ? Math.min(quranAudio.currentTime, quranAudio.duration || Infinity)
      : 0;
    const state = {
      surahIndex: currentSurahIndex,
      reciterIndex: reciters.findIndex(r => r === currentReciter),
      playhead,
      volume: volume.value,
      speed: speedSelect.value,
      repeatOne,
      dark: document.documentElement.classList.contains('dark'),
      discordEnabled: getDiscordEnabled()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}
}

function savePlayheadThrottled() {
  const now = Date.now();
  if (now - lastPlayheadSave < 5000) return;
  lastPlayheadSave = now;
  saveState();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    if (typeof state.surahIndex === 'number' && state.surahIndex >= 0 && state.surahIndex < chapters.length) {
      currentSurahIndex = state.surahIndex;
    }
    if (typeof state.reciterIndex === 'number' && state.reciterIndex >= 0 && state.reciterIndex < reciters.length) {
      currentReciter = reciters[state.reciterIndex];
    }
    if (state.volume != null) volume.value = state.volume;
    if (state.speed) speedSelect.value = state.speed;
    if (state.repeatOne) {
      repeatOne = true;
      btnRepeat.setAttribute('aria-pressed', 'true');
    }
    quranAudio.volume = volume.value / 100;
    quranAudio.playbackRate = parseFloat(speedSelect.value);
    if (state.dark) document.documentElement.classList.add('dark');
    if (state.discordEnabled !== undefined) setDiscordEnabled(state.discordEnabled !== false);
    if (typeof state.playhead === 'number' && state.playhead > 0) {
      savedPlayhead = state.playhead;
    }
  } catch (_) {}
}

// Init
async function init() {
  try {
    await Promise.all([fetchChapters(), fetchReciters()]);
  } catch (err) {
    console.error('Failed to load data:', err);
    surahSelectLabel.textContent = 'Error loading';
    reciterSelectLabel.textContent = 'Error loading';
    return;
  }

  currentSurahIndex = 0;
  currentReciter = reciters[0] || null;
  loadFavorites();
  loadState();
  loadSurah();

  btnSurahSelect.addEventListener('click', () => openSidebar('surah'));
  btnReciterSelect.addEventListener('click', () => openSidebar('reciter'));
  btnSidebarClose.addEventListener('click', closeSidebar);
  sidebarOverlay.addEventListener('click', closeSidebar);

  btnPlay.addEventListener('click', playPause);
  btnPrev.addEventListener('click', prevSurah);
  btnNext.addEventListener('click', nextSurah);

  progress.addEventListener('input', onProgressInput);

  quranAudio.addEventListener('timeupdate', onTimeUpdate);
  quranAudio.addEventListener('loadedmetadata', onLoadedMetadata);
  quranAudio.addEventListener('ended', onEnded);

  volume.addEventListener('input', (e) => {
    quranAudio.volume = e.target.value / 100;
    saveState();
  });
  quranAudio.volume = volume.value / 100;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('open')) { closeSidebar(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.isContentEditable) return;
    if (e.code === 'Space') { e.preventDefault(); playPause(); }
    if (e.code === 'ArrowLeft') { e.preventDefault(); quranAudio.currentTime = Math.max(0, quranAudio.currentTime - 10); }
    if (e.code === 'ArrowRight') { e.preventDefault(); quranAudio.currentTime = Math.min(quranAudio.duration || 0, quranAudio.currentTime + 10); }
  });

  btnTheme.addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    saveState();
  });

  btnRepeat.addEventListener('click', () => {
    repeatOne = !repeatOne;
    btnRepeat.setAttribute('aria-pressed', repeatOne);
    saveState();
  });

  speedSelect.addEventListener('change', (e) => {
    quranAudio.playbackRate = parseFloat(e.target.value);
    saveState();
  });

  sleepSelect.addEventListener('change', (e) => {
    const mins = parseInt(e.target.value, 10);
    startSleepTimer(mins || 0);
  });

  if (btnDiscord && isTauri()) {
    btnDiscord.style.display = '';
    btnDiscord.setAttribute('aria-pressed', getDiscordEnabled());
    btnDiscord.addEventListener('click', () => {
      const next = !getDiscordEnabled();
      setDiscordEnabled(next);
      btnDiscord.setAttribute('aria-pressed', next);
      if (next) updateDiscordPresence();
      else clearDiscordPresence();
    });
  }

  window.addEventListener('beforeunload', () => {
    saveState();
    if (isTauri()) clearDiscordPresence();
  });
  window.addEventListener('pagehide', () => {
    saveState();
    if (isTauri()) clearDiscordPresence();
  });

}

init();
})();
