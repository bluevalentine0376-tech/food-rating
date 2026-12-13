'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

const CATS = [
  { id: 'home', label: '집밥', emoji: '🍳', color: '#F4A261' },
  { id: 'restaurant', label: '식당', emoji: '🍽️', color: '#E76F51' },
  { id: 'store', label: '편의점', emoji: '🏪', color: '#2A9D8F' },
  { id: 'delivery', label: '배달·포장', emoji: '🛵', color: '#8E7DBE' },
  { id: 'cafe', label: '카페·디저트', emoji: '☕', color: '#B5838D' },
  { id: 'etc', label: '기타', emoji: '🍙', color: '#7D8597' }
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const MEALS = [
  { id: 'breakfast', label: '아침' }, { id: 'lunch', label: '점심' },
  { id: 'dinner', label: '저녁' }, { id: 'snack', label: '간식·야식' }
];
const MEAL = Object.fromEntries(MEALS.map(m => [m.id, m]));
const AGAIN = {
  yes: { label: '또 먹을래', emoji: '👍' },
  maybe: { label: '글쎄', emoji: '🤔' },
  no: { label: '다신 안 먹어', emoji: '👎' }
};
const MOODS = ['😋', '😊', '🙂', '😐', '😕', '😢', '😫', '🥳'];
const PRESET_TAGS = ['매콤', '달달', '짭짤', '고소', '담백', '느끼', '새콤', '바삭', '쫄깃', '촉촉', '양 많음', '가성비', '비주얼', '재료 신선', '해장', '혼밥', '친구랑', '가족이랑'];
const STORE_BRANDS = ['CU', 'GS25', '세븐일레븐', '이마트24', '미니스톱'];

/* ---------- 날짜 ---------- */
const pad = n => String(n).padStart(2, '0');
const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const guessMeal = (d = new Date()) => { const h = d.getHours(); return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); const w = '일월화수목금토'[new Date(y, m - 1, d).getDay()]; return `${y}.${pad(m)}.${pad(d)} (${w})`; };
const fmtShort = s => { if (!s) return ''; const [, m, d] = s.split('-').map(Number); return `${m}/${d}`; };
const daysSince = s => Math.floor((new Date(todayStr()) - new Date(s)) / 86400000);
const won = n => Number(n) > 0 ? Number(n).toLocaleString('ko-KR') + '원' : '';

/* ---------- 별 ---------- */
function stars(r, size = '') {
  const v = clamp(Number(r) || 0, 0, 5);
  return `<span class="stars ${size}" aria-label="${v.toFixed(1)}점"><span class="s-bg">★★★★★</span><span class="s-fg" style="width:${v / 5 * 100}%">★★★★★</span></span>`;
}

/* ---------- 메뉴 이름 정규화 & 그룹 ---------- */
const normName = s => String(s || '').toLowerCase().replace(/\s+/g, '');
function groupByName(entries) {
  const map = new Map();
  for (const e of entries) {
    const k = normName(e.name);
    if (!map.has(k)) map.set(k, { key: k, name: e.name, items: [] });
    map.get(k).items.push(e);
  }
  return [...map.values()].map(g => {
    g.items.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    g.count = g.items.length;
    g.avg = g.items.reduce((s, e) => s + (e.rating || 0), 0) / g.count;
    g.last = g.items[0];
    g.name = g.last.name;
    return g;
  });
}
const sameMenu = (name, exceptId) => state.entries.filter(e => normName(e.name) === normName(name) && e.id !== exceptId);

/* ---------- 토스트 / 다이얼로그 ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function confirmBox(msg, okLabel = '확인', danger = false) {
  return new Promise(resolve => {
    const d = document.createElement('div');
    d.className = 'dialog';
    d.innerHTML = `<div class="box"><p>${esc(msg)}</p><div class="btns"><button class="btn" data-v="0">취소</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(okLabel)}</button></div></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b || e.target === d) { d.remove(); resolve(b ? b.dataset.v === '1' : false); }
    });
  });
}

/* ---------- 레이어(화면 위에 뜨는 화면) + 뒤로가기 ---------- */
const layerStack = [];
function openLayer(html, { sheet = false, onClose, onMount } = {}) {
  const el = document.createElement('div');
  el.className = 'layer' + (sheet ? ' sheet' : '');
  el.innerHTML = sheet ? `<div class="sheet-box"><div class="grab"></div>${html}</div>` : html;
  $('#layers').appendChild(el);
  const L = { el, onClose };
  layerStack.push(L);
  history.pushState({ layer: layerStack.length }, '');
  if (sheet) el.addEventListener('click', e => { if (e.target === el) closeLayer(); });
  el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeLayer(); });
  document.body.style.overflow = 'hidden';
  onMount && onMount(el);
  return el;
}
function closeLayer() { if (layerStack.length) history.back(); }
function popLayer() {
  const L = layerStack.pop();
  if (!L) return;
  L.onClose && L.onClose();
  L.el.remove();
  if (!layerStack.length) document.body.style.overflow = '';
}
window.addEventListener('popstate', () => {
  const dlg = $('.dialog');
  if (dlg) {
    const cancel = dlg.querySelector('[data-v="0"]');
    cancel ? cancel.click() : dlg.remove();
    history.pushState({ layer: layerStack.length }, '');
    return;
  }
  popLayer();
});
const lhead = (title, right = '') => `<div class="lhead"><button class="back" data-close>‹</button><div class="title">${esc(title)}</div>${right}</div>`;

/* ---------- 사진 처리 ---------- */
async function loadBitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    return await new Promise((res, rej) => {
      const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = URL.createObjectURL(file);
    });
  }
}
function toBlob(bmp, max, q) {
  const w = bmp.width, h = bmp.height, s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', q));
}
function toSquareThumb(bmp, size) {
  const w = bmp.width, h = bmp.height, m = Math.min(w, h);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(bmp, (w - m) / 2, (h - m) / 2, m, m, 0, 0, size, size);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
}
async function processPhoto(file) {
  const bmp = await loadBitmap(file);
  const full = await toBlob(bmp, 1400, 0.82);
  const thumb = await toSquareThumb(bmp, 300);
  return { id: uid(), full, thumb };
}
const urlCache = new Map();
async function photoURL(id, kind = 'thumb') {
  const key = id + ':' + kind;
  if (urlCache.has(key)) return urlCache.get(key);
  const p = await DB.get('photos', id);
  if (!p || !p[kind]) return null;
  const u = URL.createObjectURL(p[kind]);
  urlCache.set(key, u);
  return u;
}
/* data-photo 속성을 가진 요소에 썸네일을 채움 */
function hydratePhotos(root) {
  $$('[data-photo]', root).forEach(async el => {
    const u = await photoURL(el.dataset.photo, el.dataset.kind || 'thumb');
    if (u) el.innerHTML = `<img src="${u}" alt="">`;
  });
}
const blobToDataURL = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
const dataURLToBlob = async d => (await fetch(d)).blob();

/* ---------- 네이티브 플러그인 ---------- */
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
function plugin(name) {
  if (!isNative()) return null;
  const C = window.Capacitor;
  return (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null);
}
async function getPosition() {
  const G = plugin('Geolocation');
  if (G) {
    try { await G.requestPermissions(); } catch (e) { }
    const p = await G.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  }
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('위치 기능을 쓸 수 없어요'));
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), rej, { enableHighAccuracy: true, timeout: 15000 });
  });
}

/* ---------- 지도 타일 ---------- */
/* OpenStreetMap 기본 지도(API 키 불필요). 타일이 계속 안 뜨면 Esri 지도로 자동 전환 */
const TILE_SOURCES = [
  { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', opt: { maxZoom: 19, attribution: '&copy; OpenStreetMap 기여자' } },
  { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', opt: { maxZoom: 19, attribution: 'Tiles &copy; Esri, OpenStreetMap' } }
];
let tileSourceIdx = 0;
function addTiles(map) {
  let layer, errors = 0, loaded = 0;
  const use = i => {
    if (layer) map.removeLayer(layer);
    errors = 0; loaded = 0;
    const s = TILE_SOURCES[i];
    layer = L.tileLayer(s.url, s.opt).addTo(map);
    layer.on('tileload', () => loaded++);
    layer.on('tileerror', () => {
      errors++;
      if (errors >= 4 && loaded === 0 && tileSourceIdx < TILE_SOURCES.length - 1) {
        tileSourceIdx++; use(tileSourceIdx);
      }
    });
  };
  use(tileSourceIdx);
}
const DEFAULT_CENTER = [37.5665, 126.978];
