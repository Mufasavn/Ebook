import { db, deleteBook } from './db.js';
import { importFile, importBuffer, downloadBook } from './importer.js';
import { h, toast, busy, actionSheet, confirmBox, promptBox } from './util.js';

const PALETTES = [['#8e5b3b', '#4e2f1f'], ['#2f5d62', '#1b3335'], ['#6b4e8c', '#372650'], ['#9c3d3d', '#521f1f'], ['#3d5a80', '#1f2f45'], ['#5c7a3a', '#2f3f1d']];

export function coverEl(book) {
  const box = h('div', { class: 'cover' });
  // Ảnh bìa chỉ nhận ảnh nhúng sẵn (data:image) do app tự tạo — không tải ảnh từ mạng
  const cover = typeof book.cover === 'string' && /^data:image\/(png|jpe?g|gif|webp);/i.test(book.cover) ? book.cover : null;
  if (cover) box.append(h('img', { src: cover, alt: '', loading: 'lazy' }));
  else {
    const seed = [...String(book.title || '')].reduce((a, c) => a + c.codePointAt(0), 0);
    const [a, b] = PALETTES[seed % PALETTES.length];
    box.append(h('div', { class: 'gen', style: `background:linear-gradient(135deg,${a},${b})` }, h('b', {}, book.title), book.author ? h('small', {}, book.author) : null));
  }
  if (book.finishedAt) box.append(h('span', { class: 'done' }, '✓ Xong'));
  return box;
}

let filter = 'all';

export async function renderLibrary(view, ctx) {
  const books = (await db.all('books')).sort((a, b) => (b.lastOpenedAt || b.addedAt) - (a.lastOpenedAt || a.addedAt));

  // ----- Thêm sách: tải file lên + dán link -----
  const fileInput = h('input', { type: 'file', accept: '.pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain', multiple: true, hidden: true });
  fileInput.onchange = async () => {
    const files = [...fileInput.files];
    fileInput.value = '';
    let last = null;
    for (const f of files) {
      const b = busy(`Đang chuyển “${f.name}” sang dạng dễ đọc…`);
      try { last = await importFile(f, (p) => b.update(p)); }
      catch (e) { toast(e.message || 'Không nhập được file', 5000); }
      finally { b.close(); }
    }
    if (last) {
      toast(`Đã thêm “${last.title}”`);
      ctx.refresh();
      if (files.length === 1) ctx.openBook(last.id);
    }
  };
  const linkInput = h('input', { type: 'url', placeholder: 'Dán link sách PDF…', inputmode: 'url', autocapitalize: 'off', autocorrect: 'off' });
  const doLink = async () => {
    const url = linkInput.value.trim();
    if (!url) { linkInput.focus(); return toast('Hãy dán link file PDF vào ô trước'); }
    linkInput.blur();
    const ctrl = new AbortController();
    const b = busy('Đang tải sách về…', { onCancel: () => ctrl.abort() });
    try {
      const { buf, name } = await downloadBook(url, ctrl.signal);
      b.update(0, 'Đang chuyển sang dạng dễ đọc…');
      const book = await importBuffer(buf, name, (p) => b.update(p), url);
      b.close();
      linkInput.value = '';
      toast(`Đã thêm “${book.title}”`);
      ctx.refresh();
      ctx.openBook(book.id);
    } catch (e) {
      b.close();
      toast(e.message || 'Không tải được sách', 7000);
    }
  };
  linkInput.onkeydown = (e) => { if (e.key === 'Enter') doLink(); };

  const importCard = h('div', { class: 'card import-card' },
    h('h3', {}, 'Thêm sách'),
    h('p', { class: 'muted small' }, 'PDF, EPUB hoặc TXT – app tự chuyển sang chữ to, giãn dòng, dễ đọc.'),
    h('button', { class: 'btn btn-primary upload-btn', onclick: () => fileInput.click(), html: '<svg viewBox="0 0 24 24"><path d="M11 16V7.8l-3.3 3.3-1.6-1.6L12 3.6l5.9 5.9-1.6 1.6L13 7.8V16zM4 18h16v2.4H4z"/></svg><span>Tải file lên</span>' }),
    fileInput,
    h('div', { class: 'or' }, 'hoặc nhập link'),
    h('div', { class: 'field' }, linkInput, h('button', { class: 'btn btn-ghost', onclick: doLink }, 'Tải về')),
    h('p', { class: 'muted small', style: 'margin:8px 0 0' }, 'Hỗ trợ link Google Drive (cần thêm khoá API trong Cài đặt, 1 lần), Dropbox và link file .pdf trực tiếp.'),
    h('details', { style: 'margin-top:10px' },
      h('summary', { class: 'small', style: 'color:var(--accent);font-weight:600' }, 'Thêm sách vừa tải trong Safari / Zalo / Messenger?'),
      h('div', { class: 'muted small', style: 'line-height:1.6;margin-top:6px' },
        '1. Đang xem sách, bấm nút Chia sẻ → “Lưu vào Tệp” → Lưu.', h('br'),
        '2. Quay lại đây, bấm “Tải file lên” → sách nằm trên cùng ở mục Gần đây.', h('br'),
        'Mẹo: chạm giữ nút tải → “Sao chép liên kết” rồi dán vào ô link ở trên còn nhanh hơn.')),
  );

  view.replaceChildren(h('h1', { class: 'page-title' }, 'Thư viện'), importCard);

  if (!books.length) {
    view.append(h('div', { class: 'empty' }, h('div', { class: 'big' }, '📚'), h('p', {}, 'Thư viện còn trống. Bấm “Tải file lên” hoặc dán link sách để bắt đầu.')));
    return;
  }

  // ----- Đang đọc -----
  const reading = books.find((b) => b.lastOpenedAt && !b.finishedAt);
  if (reading) {
    view.append(h('div', { class: 'card continue' },
      h('div', { class: 'cover-wrap', style: 'width:74px;flex:none' }, coverEl(reading)),
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'kicker' }, 'ĐANG ĐỌC'),
        h('h4', {}, reading.title),
        h('div', { class: 'muted small' }, `${Math.round((reading.progress || 0) * 100)}% · đã đọc ${Math.round((reading.readSeconds || 0) / 60)} phút`),
        h('button', { class: 'btn btn-primary', style: 'margin-top:10px;padding:9px 16px', onclick: () => ctx.openBook(reading.id) }, 'Đọc tiếp'))));
  }

  // ----- Lọc + lưới sách -----
  const grid = h('div', { class: 'grid' });
  const chips = h('div', { class: 'chips' });
  const FILTERS = [['all', 'Tất cả'], ['reading', 'Đang đọc'], ['done', 'Đã đọc xong']];
  const draw = () => {
    chips.replaceChildren(...FILTERS.map(([id, name]) => h('button', { class: 'chip' + (filter === id ? ' active' : ''), onclick: () => { filter = id; draw(); } }, name)));
    const list = books.filter((b) => filter === 'all' || (filter === 'done' ? b.finishedAt : b.lastOpenedAt && !b.finishedAt));
    grid.replaceChildren(...list.map((b) => h('div', { class: 'book' },
      h('div', { onclick: () => ctx.openBook(b.id) }, coverEl(b)),
      h('button', { class: 'more', 'aria-label': 'Tuỳ chọn', onclick: () => bookMenu(b, ctx) }, '⋯'),
      h('div', { class: 'title', onclick: () => ctx.openBook(b.id) }, b.title),
      b.author ? h('div', { class: 'author' }, b.author) : null,
      b.lastOpenedAt && !b.finishedAt ? h('div', { class: 'progress' }, h('i', { style: `width:${Math.round((b.progress || 0) * 100)}%` })) : null,
    )));
    if (!list.length) grid.append(h('p', { class: 'muted', style: 'grid-column:1/-1' }, 'Không có sách nào.'));
  };
  draw();
  view.append(chips, grid);
}

async function bookMenu(book, ctx) {
  const marks = await db.byIndex('bookmarks', 'bookId', book.id);
  const notes = await db.byIndex('notes', 'bookId', book.id).catch(() => []);
  const save = async () => { await db.put('books', book); ctx.refresh(); };
  actionSheet(book.title, [
    { label: '📖  Đọc', onClick: () => ctx.openBook(book.id) },
    { label: `🔖  Trang đã lưu${marks.length ? ` (${marks.length})` : ''}`, onClick: () => ctx.openBook(book.id, 'marks') },
    { label: `📝  Ghi chú${notes.length ? ` (${notes.length})` : ''}`, onClick: () => ctx.openBook(book.id, 'notes') },
    { label: book.finishedAt ? '↩︎  Đánh dấu chưa đọc xong' : '✓  Đánh dấu đã đọc xong', onClick: () => { book.finishedAt = book.finishedAt ? null : Date.now(); save(); } },
    { label: '⏮  Đọc lại từ đầu', onClick: () => { book.pos = { s: 0, b: 0, page: 0 }; book.progress = 0; book.finishedAt = null; save(); } },
    ...(book.format !== 'txt' ? [{ label: '🔄  Chuyển đổi lại (sửa lỗi chữ, đoạn văn)', onClick: () => reprocess(book, ctx) }] : []),
    { label: '✏️  Đổi tên', onClick: async () => {
      const t = await promptBox('Đổi tên sách', book.title);
      if (t) { book.title = t; save(); }
    } },
    ...(marks.length ? [{ label: `🔖  Xoá ${marks.length} trang đã lưu`, danger: true, onClick: async () => {
      if (await confirmBox('Xoá trang đã lưu?', `Xoá tất cả ${marks.length} trang đã lưu của cuốn này.`, 'Xoá', true)) {
        await db.delWhere('bookmarks', 'bookId', book.id);
        toast('Đã xoá các trang đã lưu');
      }
    } }] : []),
    { label: '🗑  Xoá sách', danger: true, onClick: async () => {
      if (await confirmBox('Xoá sách?', `Xoá “${book.title}” khỏi máy. Thống kê thời gian đọc vẫn được giữ lại.`, 'Xoá sách', true)) {
        await deleteBook(book.id);
        toast('Đã xoá sách');
        ctx.refresh();
      }
    } },
  ]);
}

// Xử lý lại sách từ file gốc bằng bộ chuyển đổi mới nhất
async function reprocess(book, ctx) {
  const f = await db.get('files', book.id);
  if (!f) return toast('Không còn file gốc của sách này');
  const b = busy('Đang chuyển đổi lại…');
  try {
    const buf = await f.blob.arrayBuffer();
    const nb = await importBuffer(buf, book.title + '.' + book.format, (p) => b.update(p), book.source);
    Object.assign(nb, { title: book.title, author: book.author || nb.author, readSeconds: book.readSeconds, lastOpenedAt: book.lastOpenedAt, finishedAt: book.finishedAt, addedAt: book.addedAt });
    await db.put('books', nb);
    await deleteBook(book.id);
    toast('Đã chuyển đổi lại sách');
    ctx.refresh();
  } catch (e) {
    toast(e.message || 'Không chuyển đổi được', 5000);
  } finally {
    b.close();
  }
}
