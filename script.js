// ===== STATE (Trạng thái ứng dụng) =====
let tracks = [];
let currentIndex = -1;
let isPlaying = false;
let isShuffle = false;
let isRepeat = false;
let volume = 0.8;
let isMuted = false;
let likedIds = new Set(JSON.parse(localStorage.getItem('mm_liked') || '[]'));
let currentQuery = '';

const audio = document.getElementById('audio');

// ===== 🌐 VÙNG TÍCH HỢP API ITUNES =====
async function fetchTracks(query, limit = 30) {
  showLoading();
  const base = 'https://itunes.apple.com/search';
  const params = new URLSearchParams({ term: query, media: 'music', limit, lang: 'vi_vn' });

  try {
    const res = await fetch(`${base}?${params}`);
    const data = await res.json();
    
    return (data.results || []).map(t => ({
      id: t.trackId.toString(),
      name: t.trackName,
      artist: t.artistName,
      album: t.collectionName || 'Single',
      duration: t.trackTimeMillis ? t.trackTimeMillis / 1000 : 30,
      url: t.previewUrl, 
      image: t.artworkUrl100 ? t.artworkUrl100.replace('100x100bb', '400x400bb') : '' 
    }));
  } catch (e) {
    console.error("Lỗi tích hợp API iTunes: ", e);
    return [];
  }
}

const fetchByGenre = (genre) => fetchTracks(genre, 20);

// ===== UI HELPER (Hàm bổ trợ giao diện) =====
function showLoading() {
  document.getElementById('content').innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <span>Đang tải nhạc...</span>
    </div>`;
}

const formatTime = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;
const escHtml = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

// Tối ưu hóa gom cụm hàm sinh HTML cho từng dòng bài hát (Tránh lặp lại code)
function generateTrackRow(t, i) {
  const isLiked = likedIds.has(t.id);
  const thumb = t.image
    ? `<div class="track-thumb"><img src="${t.image}" alt="" onerror="this.parentElement.innerHTML='<i class=\"fa-solid fa-music\"></i>'"></div>`
    : `<div class="track-thumb"><i class="fa-solid fa-music"></i></div>`;
  
  return `
    <div class="track-item" id="track-${i}" onclick="playTrack(${i})">
      <span class="track-num">${i + 1}</span>
      <div class="playing-bars"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div>
      ${thumb}
      <div class="track-info">
        <div class="track-name">${escHtml(t.name)}</div>
        <div class="track-artist">${escHtml(t.artist)}</div>
      </div>
      <div class="track-album">${escHtml(t.album)}</div>
      <span class="track-like ${isLiked ? 'liked' : ''}" onclick="toggleLike(event, '${t.id}')" data-id="${t.id}">
        <i class="${isLiked ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
      </span>
      <div class="track-duration">${formatTime(t.duration)}</div>
    </div>`;
}

// ===== UI RENDER (Hiển thị giao diện) =====
function renderTracks(list, title = 'Kết quả') {
  tracks = list;
  const content = document.getElementById('content');

  if (!list || list.length === 0) {
    content.innerHTML = `
      <div class="empty">
        <div class="empty-icon"><i class="fa-solid fa-music"></i></div>
        <p>Không tìm thấy bài hát nào thuộc mục này.<br>Hãy thử từ khoá khác!</p>
      </div>`;
    return;
  }

  content.innerHTML = `
    <div class="section-header" style="margin-bottom:20px">
      <h2 class="section-title">${escHtml(title)}</h2>
      <span class="see-all">${list.length} bài hát</span>
    </div>
    <div class="track-list">${list.map(generateTrackRow).join('')}</div>`;

  highlightCurrent();
}

function renderHome() {
  document.getElementById('content').innerHTML = `
    <div class="hero">
      <div class="hero-title"><i class="fa-solid fa-circle-check"></i> Chào mừng đến MyMusic</div>
      <div class="hero-sub">Khám phá kho âm nhạc Việt Nam và Quốc tế trực tuyến miễn phí</div>
      <div class="hero-tags">
        <div class="tag" onclick="searchGenre('Quân A.P')">👑 Quân A.P</div>
        <div class="tag" onclick="searchGenre('Sơn Tùng M-TP')">🔥 Sơn Tùng M-TP</div>
        <div class="tag" onclick="searchGenre('Nhạc Trẻ Việt Nam')">🇻🇳 V-Pop Hit</div>
        <div class="tag" onclick="searchGenre('Rap Việt')">🎧 Rap Việt</div>
        <div class="tag" onclick="searchGenre('Lofi Việt Nam')">☕ Lofi Chill</div>
      </div>
    </div>
    <div class="loading"><div class="spinner"></div><span>Đang tải nhạc nổi bật...</span></div>`;

  loadFeatured();
}

async function loadFeatured() {
  const content = document.getElementById('content');
  let list = [];
  
  try {
    list = await fetchByGenre('Nhạc Trẻ Việt Nam');
  } catch (err) {
    console.error("Lỗi dòng chảy trang chủ: ", err);
  }

  const hero = content.querySelector('.hero');
  let isBackup = false;

  // Nếu API lỗi hoặc rỗng -> Kích hoạt chế độ dự phòng chống xoay vô hạn
  if (!list || list.length === 0) {
    isBackup = true;
    showToast("⚠️ Không kết nối được API, đang hiển thị danh sách dự phòng.");
    list = [
      { id: "9991", name: "Bông Hoa Đẹp Nhất", artist: "Quân A.P", album: "Single", duration: 30, url: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioVideo125/v4/4a/77/82/4a77826a-939e-26f6-86f3-17b8f972df54/m4a.stream.aac.p.m4a", image: "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/bf/25/11/bf2511eb-bf38-9279-d142-3e3c66f54bf7/cover.jpg/400x400bb.jpg" },
      { id: "9992", name: "Chúng Ta Của Tương Lai", artist: "Sơn Tùng M-TP", album: "Single", duration: 30, url: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioVideo116/v4/e0/b3/f0/e0b3f0ee-8bd8-b5b1-0943-7f8bf44f128e/m4a.stream.aac.p.m4a", image: "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/64/09/b7/6409b7eb-d1cf-fe25-1e4a-9dbbdc26f0aa/859781878065_cover.jpg/400x400bb.jpg" },
      { id: "9993", name: "Ai Chung Tình Được Mãi", artist: "Đinh Tùng Huy", album: "Single", duration: 30, url: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioVideo122/v4/6c/fb/b0/6cfbb01f-0e42-70b5-bb1b-ce08e1e92f25/m4a.stream.aac.p.m4a", image: "https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/80/7e/cb/807ecb0f-7649-6b80-9990-213c3cb45279/cover.jpg/400x400bb.jpg" }
    ];
  }

  tracks = list;
  content.innerHTML = `
    ${hero ? hero.outerHTML : ''}
    <div class="section-header" style="margin-bottom:16px;margin-top:8px">
      <h2 class="section-title">${isBackup ? '🔥 Nhạc Việt thịnh hành (Dự phòng)' : '🔥 Đề xuất cho bạn'}</h2>
      <span class="see-all">${list.length} bài</span>
    </div>
    <div class="track-list">${list.map(generateTrackRow).join('')}</div>`;
  
  highlightCurrent();
}

function showHome() { setActiveNav('menu-home'); renderHome(); }

function showLiked() {
  setActiveNav('menu-liked');
  const liked = tracks.filter(t => likedIds.has(t.id));
  if (liked.length === 0) {
    document.getElementById('content').innerHTML = `
      <div class="empty">
        <div class="empty-icon"><i class="fa-solid fa-heart"></i></div>
        <p>Bạn chưa thích bài hát nào trong danh sách hiện tại.<br>Hãy nhấn nút trái tim trên các bài hát để lưu vào đây!</p>
      </div>`;
  } else {
    renderTracks(liked, '❤️ Bài hát yêu thích');
  }
}

function setActiveNav(activeId) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.id === activeId));
}

// ===== SEARCH ACTIONS =====
async function doSearch() {
  const q = document.getElementById('searchInput').value.trim();
  if (!q) return;
  currentQuery = q;
  setActiveNav('menu-search');
  renderTracks(await fetchTracks(q), `🔍 Kết quả cho "${q}"`);
}

async function searchGenre(genre) {
  document.getElementById('searchInput').value = genre;
  setActiveNav(''); 
  renderTracks(await fetchByGenre(genre), `🎵 Khám phá: ${genre}`);
}

function focusSearch() { setActiveNav('menu-search'); document.getElementById('searchInput').focus(); }

// ===== PLAYER CORE LOGIC (Xử lý phát nhạc) =====
function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const t = tracks[index];

  audio.src = t.url;
  audio.volume = isMuted ? 0 : volume;
  audio.play().then(() => {
    isPlaying = true;
    updatePlayBtn();
    updatePlayerUI(t);
    highlightCurrent();
  }).catch(() => {
    showToast('⚠️ Bản nghe thử bài này bị lỗi, tự động chuyển bài.');
    setTimeout(nextTrack, 1500);
  });
}

function updatePlayerUI(t) {
  document.getElementById('playerName').textContent = t.name;
  document.getElementById('playerArtist').textContent = t.artist;
  document.getElementById('playerThumb').innerHTML = t.image 
    ? `<img src="${t.image}" onerror="this.parentElement.innerHTML='<i class=\"fa-solid fa-music\"></i>'">`
    : '<i class="fa-solid fa-music"></i>';
  updateLikeBtn();
  document.title = `${t.name} – MyMusic`;
}

function updatePlayBtn() {
  document.getElementById('playBtn').innerHTML = `<i class="fa-solid fa-${isPlaying ? 'pause' : 'play'}"></i>`;
}

function togglePlay() {
  if (currentIndex < 0) {
    if (tracks.length > 0) playTrack(0);
    return;
  }
  isPlaying ? audio.pause() : audio.play();
}

function nextTrack() {
  if (tracks.length === 0) return;
  playTrack(isShuffle ? Math.floor(Math.random() * tracks.length) : (currentIndex + 1) % tracks.length);
}

function prevTrack() {
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  if (tracks.length === 0) return;
  playTrack(currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1);
}

function toggleShuffle() {
  isShuffle = !isShuffle;
  document.getElementById('shuffleBtn').classList.toggle('active', isShuffle);
  showToast(isShuffle ? '🔀 Đã bật phát ngẫu nhiên' : '🔀 Đã tắt phát ngẫu nhiên');
}

function toggleRepeat() {
  isRepeat = !isRepeat;
  audio.loop = isRepeat;
  document.getElementById('repeatBtn').classList.toggle('active', isRepeat);
  showToast(isRepeat ? '🔁 Đã bật lặp lại bài hát' : '🔁 Đã tắt lặp lại');
}

// ===== PROGRESS & AUDIO EVENTS =====
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('progressHandle').style.left = pct + '%';
  document.getElementById('currentTime').textContent = formatTime(audio.currentTime);
  document.getElementById('totalTime').textContent = formatTime(audio.duration);
});

audio.addEventListener('ended', () => { if (!isRepeat) nextTrack(); });
audio.addEventListener('play', () => { isPlaying = true; updatePlayBtn(); });
audio.addEventListener('pause', () => { isPlaying = false; updatePlayBtn(); });

function seekTo(e) {
  if (!audio.duration) return;
  const bar = document.getElementById('progressBar');
  audio.currentTime = ((e.clientX - bar.getBoundingClientRect().left) / bar.clientWidth) * audio.duration;
}

// ===== VOLUME CONTROLS =====
function setVolume(e) {
  const bar = document.getElementById('volBar');
  volume = Math.max(0, Math.min(1, (e.clientX - bar.getBoundingClientRect().left) / bar.clientWidth));
  audio.volume = volume;
  isMuted = volume === 0;
  document.getElementById('volFill').style.width = (volume * 100) + '%';
  updateVolIcon();
}

function toggleMute() {
  isMuted = !isMuted;
  audio.volume = isMuted ? 0 : volume;
  updateVolIcon();
}

function updateVolIcon() {
  const icon = document.getElementById('volIcon');
  if (isMuted || volume === 0) icon.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
  else icon.innerHTML = `<i class="fa-solid fa-volume-${volume < 0.5 ? 'low' : 'high'}"></i>`;
}

// ===== LIKE SYSTEM =====
function updateHeartIcon(element, isLiked) {
  element.innerHTML = `<i class="fa-${isLiked ? 'solid' : 'regular'} fa-heart"></i>`;
  element.classList.toggle('liked', isLiked);
}

function toggleLike(e, id) {
  e.stopPropagation();
  const isLiked = likedIds.has(id);
  isLiked ? likedIds.delete(id) : likedIds.add(id);
  
  updateHeartIcon(e.currentTarget, !isLiked);
  showToast(!isLiked ? '❤️ Đã thêm vào mục yêu thích' : 'Đã xoá khỏi mục yêu thích');
  saveLiked();
  if (currentIndex >= 0 && tracks[currentIndex]?.id === id) updateLikeBtn();
}

function toggleLikeCurrent() {
  if (currentIndex < 0) return;
  const id = tracks[currentIndex].id;
  const isLiked = likedIds.has(id);
  
  isLiked ? likedIds.delete(id) : likedIds.add(id);
  updateHeartIcon(document.getElementById('playerLike'), !isLiked);
  showToast(!isLiked ? '❤️ Đã thêm vào mục yêu thích' : 'Đã xoá khỏi mục yêu thích');
  saveLiked();
  
  document.querySelectorAll(`.track-like[data-id="${id}"]`).forEach(el => updateHeartIcon(el, !isLiked));
}

function updateLikeBtn() {
  if (currentIndex >= 0) updateHeartIcon(document.getElementById('playerLike'), likedIds.has(tracks[currentIndex]?.id));
}

const saveLiked = () => localStorage.setItem('mm_liked', JSON.stringify([...likedIds]));
const highlightCurrent = () => document.querySelectorAll('.track-item').forEach((el, i) => el.classList.toggle('playing', i === currentIndex));

// ===== TOAST NOTIFICATION =====
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  if (e.code === 'ArrowRight') nextTrack();
  if (e.code === 'ArrowLeft') prevTrack();
});

// ===== KHỞI CHẠY =====
renderHome();