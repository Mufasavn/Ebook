// Trình đọc: chia trang như sách giấy, vuốt để lật, giao diện dễ đọc
import { db } from './db.js';
import { openPdf, renderPageToCanvas, needsVietFix, fixViet, learnBrokenMap, applyBrokenMap, normalizeVi } from './pdfreflow.js';
import { addSession, todaySeconds } from './stats.js';
import { tocIcon } from './icons.js';
import { $, h, toast, sheet, confirmBox, textBox, prefs, currentTheme, themeDots, switchEl, stepper, FONTS, THEMES, uid } from './util.js';

const ICON = {
  menu: '<svg viewBox="0 0 24 24"><path d="M3 5.5h18v2.2H3zM3 10.9h18v2.2H3zM3 16.3h18v2.2H3z"/></svg>',
  mark: '<svg viewBox="0 0 24 24"><path d="M6 2.5h12a1 1 0 0 1 1 1V22l-7-4.6L5 22V3.5a1 1 0 0 1 1-1zm1 2v13.8l5-3.3 5 3.3V4.5z"/></svg>',
  markOn: '<svg viewBox="0 0 24 24"><path d="M6 2.5h12a1 1 0 0 1 1 1V22l-7-4.6L5 22V3.5a1 1 0 0 1 1-1z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.8 1.7 1l.4 2.6h4l.4-2.6c.6-.2 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M14 3h7v7h-2.2V6.8l-4.6 4.6-1.6-1.6 4.6-4.6H14zM3 14h2.2v3.2l4.6-4.6 1.6 1.6-4.6 4.6H10V21H3z"/></svg>',
};

let active = null; // phiên đọc đang mở
let opening = null; // đang mở sách (chặn bấm 2 lần liên tiếp → 2 trình đọc chồng nhau)

export function openReader(bookId, onClose, openTab) {
  if (!opening) opening = doOpen(bookId, onClose, openTab).finally(() => { opening = null; });
  return opening;
}

async function doOpen(bookId, onClose, openTab) {
  if (active) await active.close();
  const book = await db.get('books', bookId);
  if (!book) return toast('Không tìm thấy sách');
  const content = book.mode === 'text' ? await db.get('contents', bookId) : null;
  if (book.mode === 'text' && !content?.sections?.length) return toast('Không tìm thấy nội dung sách');
  if (content && book.format === 'pdf') {
    // Sửa lỗi chữ cho sách đã nhập bằng bản cũ
    const all = content.sections.map((s) => s.blocks.map((b) => b.x).join(' ')).join(' ');
    const learned = learnBrokenMap(all);
    if (learned.size || needsVietFix(all) || /[Ðð]/.test(all)) {
      const fix = (t) => { let x = learned.size ? applyBrokenMap(t, learned) : t; if (needsVietFix(x)) x = fixViet(x); return normalizeVi(x); };
      for (const s of content.sections) { s.title = fix(s.title); for (const b of s.blocks) b.x = fix(b.x); }
      await db.put('contents', content);
    }
  }
  const root = $('#reader');
  let closed = false;
  root.textContent = '';
  root.hidden = false;

  const S = {
    book, sections: content?.sections || [], sIdx: book.pos?.s || 0, page: 0, count: 1, step: 0,
    colOf: [], endCol: [], blockStart: [], secStart: [], total: 1, pdf: null, canvases: new Map(),
    marks: await db.byIndex('bookmarks', 'bookId', bookId),
    notes: await db.byIndex('notes', 'bookId', bookId).catch(() => []),
  };
  // Vị trí ký tự để tính % đã đọc
  let acc = 0;
  S.secStart = S.sections.map((s) => { const v = acc; acc += s.blocks.reduce((a, b) => a + b.x.length, 0); return v; });
  S.total = Math.max(acc, 1);
  if (S.sIdx >= S.sections.length) S.sIdx = 0;

  // ----- Khung giao diện -----
  const back = h('button', { class: 'back' }, 'Quay lại');
  const ttl = h('div', { class: 'ttl' }, book.title);
  const right = h('div', { class: 'right' });
  const posEl = h('div', { class: 'pos' });
  const miniPos = h('div', { class: 'r-mini' }); // số trang khi ở chế độ toàn màn hình
  const btnToc = h('button', { html: ICON.menu, 'aria-label': 'Mục lục' });
  const btnMark = h('button', { html: ICON.mark, 'aria-label': 'Lưu trang' });
  const btnSet = h('button', { html: ICON.gear, 'aria-label': 'Cài đặt' });
  const btnFull = h('button', { html: ICON.full, 'aria-label': 'Toàn màn hình' });
  const viewport = h('div', { class: 'r-viewport' });
  const contentEl = h('div', { class: 'r-content' });
  const warm = h('div', { class: 'r-overlay r-warm' });
  const dim = h('div', { class: 'r-overlay r-dim' });
  root.append(
    h('div', { class: 'r-status' }),
    h('div', { class: 'r-top' }, back, ttl, right),
    viewport,
    h('div', { class: 'r-bottom' }, btnToc, posEl, btnMark, btnSet, btnFull),
    miniPos,
    warm, dim,
  );

  // ----- Giao diện / kiểu chữ -----
  function applyStyle() {
    const p = prefs.get();
    const t = currentTheme(p);
    root.dataset.rt = t.id;
    document.body.style.background = t.bg; // phần nền ngoài (nếu có) cùng màu trang sách
    if (t.dark) root.dataset.dark = ''; else delete root.dataset.dark;
    const font = FONTS.find((f) => f.id === p.font) || FONTS[0];
    const st = root.style;
    st.setProperty('--fs', p.fontSize + 'px');
    st.setProperty('--lh', p.lineHeight);
    st.setProperty('--ps', p.paraSpace + 'em');
    st.setProperty('--mg', p.margin + 'px');
    st.setProperty('--vpad', p.vpad + 'px');
    st.setProperty('--font', font.css);
    st.setProperty('--align', p.align);
    root.classList.toggle('immersive', !!p.immersive);
    btnFull.classList.toggle('on', !!p.immersive);
    warm.style.opacity = p.warmth * 0.35;
    dim.style.opacity = p.dim * 0.65;
  }

  // ===== Chế độ chữ =====
  function renderSection() {
    const sec = S.sections[S.sIdx];
    contentEl.textContent = '';
    const frag = document.createDocumentFragment();
    let a = 0;
    S.blockStart = [];
    const indent = prefs.get().indent;
    sec.blocks.forEach((b, i) => {
      S.blockStart.push(a);
      a += b.x.length;
      let el;
      if (b.t === 'img') {
        // Hình minh hoạ: giữ tỉ lệ, vừa khung trang (không bị cắt đôi giữa 2 trang)
        el = document.createElement('img');
        el.className = 'pimg';
        el.alt = '';
        el.decoding = 'async';
        const ratio = b.w && b.h ? b.w / b.h : 1;
        el.style.aspectRatio = `${b.w || 1} / ${b.h || 1}`;
        el.style.width = `min(100%, calc(var(--colh, 70vh) * ${ratio.toFixed(4)}))`;
        if (/^data:image\/(jpeg|png|webp|gif);base64,/.test(b.src || '')) el.src = b.src;
      } else {
        el = document.createElement(b.t === 'h' ? 'h2' : 'p');
        el.textContent = b.x;
      }
      el.dataset.b = i;
      if (indent && b.t === 'p') el.className = 'indent';
      if (b.t === 'n') el.className = 'fn'; // chú thích cuối trang
      frag.append(el);
    });
    if (S.sIdx === S.sections.length - 1) frag.append(h('p', { class: 'chap-end' }, '— Hết —'));
    frag.append(h('span', { class: 'end' }));
    contentEl.append(frag);
  }

  function layout() {
    const p = prefs.get();
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const colW = vw - 2 * p.margin;
    Object.assign(contentEl.style, {
      width: colW + 'px', marginLeft: p.margin + 'px', height: vh + 'px',
      columnWidth: colW + 'px', columnGap: 2 * p.margin + 'px', transition: 'none', transform: 'translate3d(0,0,0)',
    });
    contentEl.style.setProperty('--colh', Math.max(120, vh - 28) + 'px'); // chiều cao tối đa của hình
    S.step = vw;
    const base = contentEl.getBoundingClientRect().left;
    const els = contentEl.querySelectorAll('[data-b]');
    S.colOf = []; S.endCol = []; // trang bắt đầu / kết thúc của từng đoạn
    els.forEach((el) => {
      const rs = el.getClientRects();
      const r = rs[0], z = rs[rs.length - 1];
      S.colOf.push(r ? Math.floor((r.left - base + 2) / S.step) : 0);
      S.endCol.push(z ? Math.floor((z.left - base + 2) / S.step) : 0);
    });
    // Đếm trang theo phần tử chữ cuối cùng (tránh trang trắng ở cuối)
    const last = contentEl.querySelector('.chap-end') || els[els.length - 1];
    const rects = last ? last.getClientRects() : [];
    const lastLeft = rects.length ? rects[rects.length - 1].left : base;
    S.count = Math.max(1, Math.floor((lastLeft - base + 2) / S.step) + 1);
  }

  // Trang của đoạn b; o = số trang tính từ đầu đoạn (đoạn dài kéo qua nhiều trang)
  function pageOfBlock(b, o = 0) {
    const start = Math.min(S.colOf[b] ?? 0, S.count - 1);
    if (!o) return start;
    return Math.min(start + o, S.endCol[b] ?? S.count - 1, S.count - 1);
  }
  // Vị trí trang hiện tại theo đoạn: { b, o } — giữ đúng trang khi mở lại / đổi cỡ chữ
  function here() {
    const b = currentBlock();
    return { b, o: book.mode === 'text' ? Math.max(0, S.page - pageOfBlock(b)) : 0 };
  }
  // Chia lại trang (đổi cỡ chữ, xoay máy, ẩn/hiện thanh công cụ) mà không lật trang:
  // giữ nguyên mốc của trang người dùng đang đọc → xoay đi xoay lại không bị trôi dần
  let pin = null;
  function relayoutKeep() {
    pin = pin || here();
    layout();
    setPage(pageOfBlock(pin.b, pin.o), false);
  }

  // Đoạn đầu tiên còn hiện trên trang pg (kể cả đoạn dài từ trang trước tràn sang)
  // → đổi cỡ chữ, xoay máy, mở lại sách vẫn giữ đúng chỗ đang đọc
  function blockOfPage(pg) {
    for (let i = 0; i < S.endCol.length; i++) if (S.endCol[i] >= pg) return i;
    return Math.max(0, S.endCol.length - 1);
  }

  function loadSection(idx, where, animate, o = 0) {
    S.sIdx = idx;
    renderSection();
    layout();
    let pg = 0;
    if (where === 'end') pg = S.count - 1;
    else if (typeof where === 'number') pg = pageOfBlock(where, o);
    if (animate) {
      contentEl.style.opacity = '0';
      requestAnimationFrame(() => { contentEl.style.transition = 'opacity .25s'; contentEl.style.opacity = '1'; });
    }
    setPage(pg, false);
  }

  // ===== Chế độ ảnh (PDF scan) =====
  let pagesEl;
  async function setupImageMode() {
    const f = await db.get('files', book.id);
    S.pdf = await openPdf(new Uint8Array(await f.blob.arrayBuffer()));
    S.count = S.pdf.numPages;
    pagesEl = h('div', { class: 'r-pages' });
    for (let i = 0; i < S.count; i++) pagesEl.append(h('div', { class: 'r-img-page' }));
    viewport.append(pagesEl);
    layoutImages();
  }

  function layoutImages() {
    S.step = viewport.clientWidth;
    pagesEl.querySelectorAll('.r-img-page').forEach((d) => (d.style.width = S.step + 'px'));
    S.canvases.forEach((c) => c.remove());
    S.canvases.clear();
  }

  async function ensureImages() {
    const want = [S.page - 1, S.page, S.page + 1].filter((i) => i >= 0 && i < S.count);
    for (const [i, c] of S.canvases) if (Math.abs(i - S.page) > 3) { c.remove(); S.canvases.delete(i); }
    for (const i of want) {
      if (S.canvases.has(i)) continue;
      S.canvases.set(i, document.createElement('canvas'));
      try {
        const c = await renderPageToCanvas(S.pdf, i + 1, viewport.clientWidth - 8, viewport.clientHeight - 8);
        if (!S.canvases.has(i)) continue;
        S.canvases.set(i, c);
        pagesEl.children[i].replaceChildren(c);
      } catch { S.canvases.delete(i); }
    }
  }

  // ===== Lật trang =====
  const mover = () => (book.mode === 'text' ? contentEl : pagesEl);

  function setPage(pg, animate) {
    S.page = Math.max(0, Math.min(pg, S.count - 1));
    const el = mover();
    el.style.transition = animate ? 'transform .28s cubic-bezier(.2,.7,.3,1)' : 'none';
    el.style.transform = `translate3d(${-S.page * S.step}px,0,0)`;
    if (book.mode !== 'text') ensureImages();
    onMoved();
  }

  function next() {
    activity();
    if (S.page < S.count - 1) return setPage(S.page + 1, true);
    if (book.mode === 'text' && S.sIdx < S.sections.length - 1) return loadSection(S.sIdx + 1, 'start', true);
    if (!book.finishedAt) { book.finishedAt = Date.now(); saveBook(); }
    toast('Bạn đã đọc hết cuốn sách 🎉');
    setPage(S.page, true);
  }

  function prev() {
    activity();
    if (S.page > 0) return setPage(S.page - 1, true);
    if (book.mode === 'text' && S.sIdx > 0) return loadSection(S.sIdx - 1, 'end', true);
    setPage(0, true);
  }

  function currentBlock() { return book.mode === 'text' ? blockOfPage(S.page) : 0; }

  function progressNow() {
    if (book.mode !== 'text') return S.count > 1 ? S.page / (S.count - 1) : 1;
    const sec = S.sections[S.sIdx];
    const secLen = sec.blocks.reduce((a, b) => a + b.x.length, 0);
    // Trang đầu chương tính là đầu chương (kể cả chương chỉ có 1 trang)
    const within = S.count > 1 ? (S.page / (S.count - 1)) * secLen : 0;
    const isLast = S.sIdx === S.sections.length - 1 && S.page === S.count - 1;
    return isLast ? 1 : Math.min(1, (S.secStart[S.sIdx] + within) / S.total);
  }

  let saveTimer;
  function onMoved() {
    const pct = Math.round(progressNow() * 100);
    posEl.textContent = book.mode === 'text' ? `${S.page + 1}/${S.count} · ${pct}%` : `Trang ${S.page + 1}/${S.count}`;
    miniPos.textContent = posEl.textContent;
    const { b, o } = here();
    book.pos = { s: S.sIdx, b, o, page: S.page };
    book.progress = progressNow();
    if (book.progress >= 1 && !book.finishedAt) book.finishedAt = Date.now();
    btnMark.innerHTML = findMark() ? ICON.markOn : ICON.mark;
    btnMark.classList.toggle('on', !!findMark());
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveBook, 600);
  }

  function saveBook() { return db.put('books', book).catch(() => {}); }

  // ===== Vuốt & chạm =====
  let sx = 0, sy = 0, t0 = 0, dx = 0, decided = false, horiz = false, touching = false;
  const onStart = (e) => {
    if (!S.ready || e.touches.length > 1) return; // trang ảnh chưa tải xong → chưa cho lật
    touching = true;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now();
    dx = 0; decided = false; horiz = false;
  };
  const onMove = (e) => {
    if (!touching) return;
    const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
    if (!decided && (Math.abs(x) > 8 || Math.abs(y) > 8)) { decided = true; horiz = Math.abs(x) > Math.abs(y); }
    if (!horiz) return;
    e.preventDefault();
    dx = x;
    const atStart = S.page === 0 && (book.mode !== 'text' || S.sIdx === 0);
    const atEnd = S.page === S.count - 1 && (book.mode !== 'text' || S.sIdx === S.sections.length - 1);
    const goingNext = (dx < 0) !== !!prefs.get().swipeReverse;
    const resist = (goingNext && atEnd) || (!goingNext && atStart) ? 0.3 : 1;
    const el = mover();
    el.style.transition = 'none';
    el.style.transform = `translate3d(${-S.page * S.step + dx * resist}px,0,0)`;
  };
  const onEnd = () => {
    if (!touching) return;
    touching = false;
    const dt = Date.now() - t0;
    if (horiz) {
      const fast = Math.abs(dx) / Math.max(dt, 1) > 0.35 && Math.abs(dx) > 25;
      if (Math.abs(dx) > S.step * 0.16 || fast) {
        ((dx < 0) !== !!prefs.get().swipeReverse) ? next() : prev();
      } else setPage(S.page, true);
      return;
    }
    if (!decided && dt < 350) tap(sx);
  };
  function tap(x) {
    const sel = window.getSelection();
    if (sel && sel.toString()) { sel.removeAllRanges(); return; }
    const w = viewport.clientWidth;
    const rev = !!prefs.get().swipeReverse;
    if (x < w * 0.28) rev ? next() : prev();
    else if (x > w * 0.72) rev ? prev() : next();
    else { prefs.set({ immersive: !prefs.get().immersive }); }
  }
  viewport.addEventListener('touchstart', onStart, { passive: true });
  viewport.addEventListener('touchmove', onMove, { passive: false });
  viewport.addEventListener('touchend', onEnd);
  viewport.addEventListener('touchcancel', onEnd);
  viewport.addEventListener('click', (e) => { if (S.ready && !('ontouchstart' in window)) tap(e.clientX); });
  const onKey = (e) => {
    // Đang gõ chữ (ghi chú, số trang…) hoặc đang mở bảng → không lật trang
    const t = e.target;
    if (t && (t.closest?.('input, textarea, select, [contenteditable]') || t.isContentEditable)) return;
    if (!S.ready || document.querySelector('#sheets .sheet')) return; // chưa mở xong sách hoặc đang mở bảng
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);

  // ===== Trang đã lưu =====
  function findMark() {
    if (book.mode === 'text') {
      return S.marks.find((m) => m.s === S.sIdx && pageOfBlock(m.b, m.o) === S.page);
    }
    return S.marks.find((m) => m.page === S.page);
  }

  let marking = false; // bấm 🔖 hai lần thật nhanh → không lưu trùng 2 lần
  async function toggleMark() {
    if (marking) return;
    marking = true;
    try { await doToggleMark(); } finally { marking = false; }
  }
  async function doToggleMark() {
    const existing = findMark();
    if (existing) {
      await db.del('bookmarks', existing.id);
      S.marks = S.marks.filter((m) => m.id !== existing.id);
      toast('Đã xoá trang đã lưu');
    } else {
      const pct = Math.round(progressNow() * 100);
      let m;
      if (book.mode === 'text') {
        const { b, o } = here();
        const sec = S.sections[S.sIdx];
        m = { id: uid(), bookId: book.id, s: S.sIdx, b, o, label: `${sec.title} · ${pct}%`, snippet: sec.blocks[b].x.slice(0, 140), createdAt: Date.now() };
      } else {
        m = { id: uid(), bookId: book.id, page: S.page, label: `Trang ${S.page + 1}`, snippet: '', createdAt: Date.now() };
      }
      await db.put('bookmarks', m);
      S.marks.push(m);
      toast('Đã lưu trang 🔖');
    }
    onMoved();
  }

  function jumpTo(m) {
    if (book.mode === 'text') {
      // Sách đã chuyển đổi lại có thể ít chương hơn → không nhảy ra ngoài sách
      const s = Math.min(Math.max(0, m.s | 0), S.sections.length - 1);
      if (s === S.sIdx) setPage(pageOfBlock(m.b, m.o), false);
      else loadSection(s, m.b, true, m.o);
    } else setPage(m.page, false);
    activity();
  }

  // ===== Bảng: Mục lục | Trang đã lưu | Ghi chú =====
  const fmtDate = (t) => new Date(t).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  const byPos = (a, b) => (a.s ?? 0) - (b.s ?? 0) || (a.b ?? a.page ?? 0) - (b.b ?? b.page ?? 0) || (a.o ?? 0) - (b.o ?? 0) || a.createdAt - b.createdAt;

  function hereLocation() {
    const pct = Math.round(progressNow() * 100);
    if (book.mode === 'text') {
      const { b, o } = here();
      const sec = S.sections[S.sIdx];
      return { s: S.sIdx, b, o, label: `${sec.title} · ${pct}%`, snippet: sec.blocks[b].x.slice(0, 140) };
    }
    return { page: S.page, label: `Trang ${S.page + 1}`, snippet: '' };
  }

  function showPanel(tab = 'toc') {
    const tabs = [['toc', 'Mục lục'], ['marks', 'Trang đã lưu'], ['notes', 'Ghi chú']];
    const bar = h('div', { class: 'tabs' });
    const body = h('div');
    const s = sheet(book.title, h('div', {}, bar, body));
    const go = (t) => {
      tab = t;
      bar.replaceChildren(...tabs.map(([id, name]) => h('button', { class: id === tab ? 'on' : '', onclick: () => go(id) },
        name + (id === 'marks' && S.marks.length ? ` (${S.marks.length})` : '') + (id === 'notes' && S.notes.length ? ` (${S.notes.length})` : ''))));
      body.replaceChildren(tab === 'toc' ? tocView(s) : tab === 'marks' ? marksView(s, go) : notesView(s, go));
    };
    go(tab);
  }

  function tocView(s) {
    if (book.mode !== 'text') {
      const input = h('input', { type: 'number', min: 1, max: S.count, placeholder: `1 – ${S.count}`, inputmode: 'numeric', enterkeyhint: 'go' });
      const goPage = () => {
        const n = parseInt(input.value, 10);
        if (n >= 1 && n <= S.count) { s.close(); setPage(n - 1, false); activity(); }
        else toast(`Nhập số trang từ 1 đến ${S.count}`);
      };
      input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); goPage(); } };
      return h('div', {},
        h('div', { class: 'field' }, input, h('button', { class: 'btn btn-primary', onclick: goPage }, 'Đi')),
        h('p', { class: 'muted small' }, 'Sách này là bản scan (ảnh) nên hiển thị nguyên trang.'));
    }
    const list = h('div', { class: 'list' });
    S.sections.forEach((sec, i) => {
      if (!sec.toc) return;
      const cur = sec.chapter === S.sections[S.sIdx].chapter;
      list.append(h('button', { class: 'row' + (cur ? ' toc-cur' : ''), style: 'width:100%;text-align:left' + (cur ? ';color:var(--accent);font-weight:700' : ''), onclick: () => { s.close(); loadSection(i, 'start', true); activity(); } },
        cur ? h('span', { class: 'toc-ic', html: tocIcon(prefs.get().tocIcon).svg }) : null,
        h('div', { class: 'grow', style: 'font-family:var(--serif);font-size:17px' }, sec.title),
        h('span', { class: 'muted small' }, Math.round((S.secStart[i] / S.total) * 100) + '%')));
    });
    setTimeout(() => list.querySelector('.toc-cur')?.scrollIntoView({ block: 'center' }), 50);
    return list;
  }

  function marksView(s, go) {
    const wrap = h('div');
    const items = [...S.marks].sort(byPos);
    wrap.append(h('button', { class: 'btn btn-ghost', style: 'width:100%;margin-bottom:12px', onclick: async () => { await toggleMark(); go('marks'); } },
      findMark() ? '🔖 Bỏ lưu trang đang đọc' : '🔖 Lưu trang đang đọc'));
    if (!items.length) {
      wrap.append(h('p', { class: 'muted' }, 'Chưa có trang nào được lưu. Khi đọc, bấm biểu tượng 🔖 ở thanh dưới để lưu trang.'));
      return wrap;
    }
    const list = h('div', { class: 'list' });
    for (const m of items) {
      list.append(h('div', { class: 'row' },
        h('button', { class: 'grow', style: 'text-align:left', onclick: () => { s.close(); jumpTo(m); } },
          h('div', { class: 't' }, m.label),
          m.snippet ? h('div', { class: 's', style: 'font-family:var(--serif);font-size:14px' }, m.snippet + '…') : null,
          h('div', { class: 's' }, fmtDate(m.createdAt))),
        h('button', { class: 'btn-danger', style: 'font-size:22px;padding:6px 4px 6px 12px', 'aria-label': 'Xoá', onclick: async () => {
          await db.del('bookmarks', m.id);
          S.marks = S.marks.filter((x) => x.id !== m.id);
          onMoved(); go('marks');
        } }, '✕')));
    }
    wrap.append(list, h('button', { class: 'btn btn-danger', style: 'width:100%;margin-top:12px', onclick: async () => {
      if (!(await confirmBox('Xoá tất cả trang đã lưu?', `Xoá ${S.marks.length} trang đã lưu của “${book.title}”.`, 'Xoá tất cả', true))) return;
      for (const m of S.marks) await db.del('bookmarks', m.id);
      S.marks = [];
      onMoved(); go('marks');
    } }, 'Xoá tất cả trang đã lưu'));
    return wrap;
  }

  let noteOpen = false; // chặn mở 2 hộp "Ghi chú mới" khi bấm 2 lần
  function notesView(s, go) {
    const wrap = h('div');
    wrap.append(h('button', { class: 'btn btn-primary', style: 'width:100%;margin-bottom:12px', onclick: async () => {
      if (noteOpen) return;
      noteOpen = true;
      const loc = hereLocation();
      const text = await textBox('Ghi chú mới', '', 'Lưu ghi chú', `Gắn với: ${loc.label}`);
      noteOpen = false;
      if (text) {
        const n = { id: uid(), bookId: book.id, text: text.slice(0, 5000), createdAt: Date.now(), updatedAt: Date.now(), ...loc };
        await db.put('notes', n);
        S.notes.push(n);
        toast('Đã lưu ghi chú 📝');
      }
      go('notes');
    } }, '📝 Thêm ghi chú tại trang này'));
    const items = [...S.notes].sort(byPos);
    if (!items.length) {
      wrap.append(h('p', { class: 'muted' }, 'Chưa có ghi chú nào. Ghi lại cảm nghĩ, câu hay, ý chính… cho cuốn sách này.'));
      return wrap;
    }
    const list = h('div', { class: 'list' });
    for (const n of items) {
      list.append(h('div', { class: 'row', style: 'display:block' },
        h('div', { class: 'note-text' }, n.text),
        h('div', { style: 'display:flex;align-items:center;gap:10px;margin-top:8px' },
          h('button', { class: 'grow small', style: 'text-align:left;color:var(--accent)', onclick: () => { s.close(); jumpTo(n); } }, '↪ ' + n.label),
          h('button', { class: 'small', style: 'color:var(--muted);padding:4px 6px', onclick: async () => {
            const text = await textBox('Sửa ghi chú', n.text, 'Lưu', `Gắn với: ${n.label}`);
            if (text) { n.text = text.slice(0, 5000); n.updatedAt = Date.now(); await db.put('notes', n); }
            go('notes');
          } }, 'Sửa'),
          h('button', { class: 'small btn-danger', style: 'padding:4px 6px', onclick: async () => {
            if (!(await confirmBox('Xoá ghi chú này?', n.text.slice(0, 120), 'Xoá', true))) return go('notes');
            await db.del('notes', n.id);
            S.notes = S.notes.filter((x) => x.id !== n.id);
            go('notes');
          } }, 'Xoá')),
        h('div', { class: 's', style: 'margin-top:2px' }, fmtDate(n.updatedAt || n.createdAt))));
    }
    wrap.append(list);
    return wrap;
  }

  // ===== Cài đặt khi đọc =====
  function showSettings() {
    const p = prefs.get();
    const body = h('div', {});
    const relayout = () => {
      if (book.mode !== 'text') return;
      renderSection(); relayoutKeep();
    };
    const set = (patch, re = true) => { prefs.set(patch); applyStyle(); if (re) relayout(); };
    const row = (label, ctrl, sub) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, label), sub ? h('div', { class: 's' }, sub) : null), ctrl);
    const dots = h('div');
    const drawDots = () => dots.replaceChildren(themeDots(currentTheme().id, (id) => { set({ theme: id, autoTheme: false }, false); drawDots(); autoSw.querySelector('input').checked = false; }));
    drawDots();
    const autoSw = switchEl(p.autoTheme, (v) => { set({ autoTheme: v }, false); drawDots(); });
    const range = (val, min, max, step, on) => { const r = h('input', { type: 'range', min, max, step }); r.value = val; r.oninput = () => on(parseFloat(r.value)); return r; };
    const fontSel = h('select', { onchange: (e) => set({ font: e.target.value }) }, FONTS.map((f) => { const o = h('option', { value: f.id }, f.name); if (f.id === p.font) o.selected = true; return o; }));
    const alignSel = h('select', { onchange: (e) => set({ align: e.target.value }) },
      [['left', 'Căn trái'], ['justify', 'Căn đều hai bên']].map(([v, n]) => { const o = h('option', { value: v }, n); if (v === p.align) o.selected = true; return o; }));
    body.append(
      h('div', { class: 'small muted', style: 'margin-bottom:4px' }, 'Màu nền'),
      dots,
      h('div', { class: 'list', style: 'margin-top:8px' },
        row('Tự đổi theo ngày / đêm', autoSw, `Đêm từ ${p.nightStart}:00 → ${THEMES.find((t) => t.id === p.nightTheme)?.name}`),
        book.mode === 'text' ? [
          row('Phông chữ', fontSel),
          row('Cỡ chữ', stepper(p.fontSize, (v) => v + 'px', (v, d) => { const n = Math.min(34, Math.max(14, v + d)); set({ fontSize: n }); return n; })),
          row('Giãn dòng', stepper(p.lineHeight, (v) => v.toFixed(1), (v, d) => { const n = Math.round(Math.min(2.4, Math.max(1.2, v + d * 0.1)) * 10) / 10; set({ lineHeight: n }); return n; })),
          row('Cách đoạn', stepper(p.paraSpace, (v) => v.toFixed(1), (v, d) => { const n = Math.round(Math.min(2.5, Math.max(0, v + d * 0.1)) * 10) / 10; set({ paraSpace: n }); return n; })),
          row('Lề hai bên', stepper(p.margin, (v) => v + 'px', (v, d) => { const n = Math.min(60, Math.max(12, v + d * 4)); set({ margin: n }); return n; })),
          row('Khoảng trống trên/dưới', stepper(p.vpad, (v) => v + 'px', (v, d) => { const n = Math.min(100, Math.max(0, v + d * 8)); set({ vpad: n }); return n; })),
          row('Căn lề', alignSel),
          row('Thụt đầu dòng', switchEl(p.indent, (v) => set({ indent: v }))),
        ] : null,
        row('Lọc ánh sáng xanh', h('div', { style: 'width:46%' }, range(p.warmth, 0, 1, 0.05, (v) => set({ warmth: v }, false)))),
        row('Giảm sáng thêm', h('div', { style: 'width:46%' }, range(p.dim, 0, 1, 0.05, (v) => set({ dim: v }, false)))),
        row('Đảo chiều vuốt', switchEl(p.swipeReverse, (v) => set({ swipeReverse: v }, false)), p.swipeReverse ? 'Vuốt sang phải → trang sau' : 'Vuốt sang trái → trang sau'),
      ),
    );
    sheet('Giao diện đọc', body);
  }

  // ===== Đếm thời gian đọc =====
  let lastAct = Date.now(), unsaved = 0, sessionSec = 0, sinceBreak = 0;
  const todayBase = await todaySeconds();
  let celebrated = todayBase >= prefs.get().goal * 60;
  function activity() { lastAct = Date.now(); pin = null; } // người dùng tự lật/nhảy trang → bỏ mốc cũ
  const updateRight = () => {
    const m = Math.floor((todayBase + sessionSec) / 60);
    right.textContent = `🔥 ${m}/${prefs.get().goal} phút`;
  };
  async function flush() {
    if (unsaved < 1) return;
    const sec = unsaved;
    unsaved = 0;
    book.readSeconds = (book.readSeconds || 0) + sec;
    await addSession(sec, book);
    await saveBook();
  }
  const ticker = setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - lastAct > 300000) return;
    unsaved++; sessionSec++; sinceBreak++;
    if (unsaved >= 30) flush();
    if (sessionSec % 30 === 0) updateRight();
    const goal = prefs.get().goal * 60;
    if (!celebrated && todayBase + sessionSec >= goal) { celebrated = true; updateRight(); toast(`🎉 Đã đạt mục tiêu ${prefs.get().goal} phút hôm nay!`, 3500); }
    if (prefs.get().eyeBreak && sinceBreak >= 1200) { sinceBreak = 0; eyeBreak(); }
  }, 1000);
  const themeTimer = setInterval(applyStyle, 60000);

  function eyeBreak() {
    let n = 20;
    const count = h('b', { class: 'count' }, n);
    const btn = h('button', { class: 'btn btn-primary', onclick: () => el.remove() }, 'Bỏ qua');
    const el = h('div', { class: 'eyebreak' }, h('div', {},
      h('div', { style: 'font-size:48px' }, '👀'),
      h('h3', { style: 'font-family:var(--serif);margin:6px 0' }, 'Nghỉ mắt một chút'),
      h('div', { class: 'muted', style: 'line-height:1.5' }, 'Bạn đã đọc 20 phút. Hãy nhìn ra xa khoảng 6 mét trong 20 giây để mắt thư giãn.'),
      count, btn));
    root.append(el);
    const t = setInterval(() => { n--; count.textContent = n; if (n <= 0) { clearInterval(t); btn.textContent = 'Đọc tiếp'; } }, 1000);
  }

  // Giữ màn hình sáng khi đọc
  let wake = null;
  async function requestWake() {
    try {
      if (prefs.get().keepAwake && navigator.wakeLock && document.visibilityState === 'visible') {
        const w = await navigator.wakeLock.request('screen');
        if (closed) w.release(); else wake = w; // đã đóng sách trong lúc chờ → không giữ màn hình sáng ở thư viện
      }
    } catch {}
  }
  const onVis = () => {
    if (document.visibilityState === 'hidden') { flush(); saveBook(); } else { activity(); requestWake(); }
  };
  document.addEventListener('visibilitychange', onVis);

  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (book.mode === 'text') relayoutKeep();
      else { layoutImages(); setPage(S.page, false); }
    }, 150);
  };
  window.addEventListener('resize', onResize);
  const onPrefs = () => applyStyle();
  window.addEventListener('prefs', onPrefs);

  async function close() {
    if (closed) return; // bấm "Quay lại" 2 lần
    closed = true;
    clearInterval(ticker); clearInterval(themeTimer); clearTimeout(saveTimer);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('prefs', onPrefs);
    document.removeEventListener('visibilitychange', onVis);
    try { wake && (await wake.release()); } catch {}
    await flush();
    book.lastOpenedAt = book.lastOpenedAt || Date.now();
    await saveBook();
    if (S.pdf) S.pdf.destroy();
    document.body.style.background = '';
    root.hidden = true;
    root.textContent = '';
    active = null;
    onClose && onClose();
  }

  back.onclick = close;
  btnToc.onclick = () => showPanel('toc');
  btnMark.onclick = toggleMark;
  btnSet.onclick = showSettings;
  btnFull.onclick = () => prefs.set({ immersive: !prefs.get().immersive });

  // ----- Bắt đầu -----
  book.lastOpenedAt = Date.now();
  applyStyle();
  updateRight();
  requestWake();
  if (book.mode === 'text') {
    viewport.append(contentEl);
    if (document.fonts?.ready) await document.fonts.ready;
    loadSection(S.sIdx, book.pos?.b || 0, false, book.pos?.o || 0);
  } else {
    try {
      await setupImageMode();
      setPage(book.pos?.page || 0, false);
      if (book.reason === 'font' && !book.warned) {
        toast('PDF dùng phông chữ cũ (TCVN3/VNI) nên hiển thị nguyên trang', 4000);
        book.warned = true;
      }
    } catch {
      toast('Không mở được file PDF');
      await close(); // không để lại trình đọc trống (chạm vào sẽ lỗi)
      return null;
    }
  }
  S.ready = true;
  if (openTab) setTimeout(() => { if (!closed) showPanel(openTab); }, 200);
  saveBook();
  active = { close };
  return active;
}
