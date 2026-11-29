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
  openBook: (id) => openReader(id, () => { if (tab === 'library' || tab === 'habit') show(tab, true); }),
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
persist();
prefs.get();
show('library');
