import { $, prefs } from './util.js';
import { persist } from './db.js';
import { renderLibrary } from './library.js';
import { renderSearch } from './search.js';
import { renderHabit } from './habit.js';
import { renderSettings } from './settings.js';
import { openReader } from './reader.js';

const VIEWS = { library: renderLibrary, search: renderSearch, habit: renderHabit, settings: renderSettings };
let tab = 'library';

const ctx = {
  refresh: () => show(tab, true),
  openBook: (id, panel) => openReader(id, () => { if (tab === 'library' || tab === 'habit') show(tab, true); }, panel),
};

async function show(name, keepScroll = false) {
  tab = name;
  const view = $('#view');
  const y = keepScroll ? view.scrollTop : 0;
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  try { await VIEWS[name](view, ctx); } catch (e) { console.error(e); view.textContent = 'Có lỗi: ' + e.message; }
  view.scrollTop = y;
}

document.querySelectorAll('#tabbar button').forEach((b) => (b.onclick = () => show(b.dataset.tab)));
window.addEventListener('prefs', () => {});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// iOS 26: app trên màn hình chính đôi khi không phủ hết chiều cao (hở một dải ở dưới).
// Tự đặt chiều cao = toàn màn hình khi chạy như app.
function fitHeight() {
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let hgt = window.innerHeight;
  if (standalone && screen.width && screen.height) {
    const portrait = window.innerHeight >= window.innerWidth;
    const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    hgt = Math.max(hgt, full);
  }
  document.documentElement.style.setProperty('--app-h', hgt + 'px');
}
fitHeight();
window.addEventListener('resize', fitHeight);
window.addEventListener('orientationchange', () => setTimeout(fitHeight, 300));
persist();
prefs.get();
show('library');
