import { downloadBook, importBuffer } from './importer.js';
import { h, toast, busy, safeUrl } from './util.js';

const SUGGEST = ['Truyện Kiều', 'Số đỏ', 'Tắt đèn', 'Chí Phèo', 'Lục Vân Tiên', 'Sherlock Holmes', 'Jules Verne'];
let lastQuery = '';
let lastResults = null;

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

async function searchWikisource(q) {
  const u = `https://vi.wikisource.org/w/api.php?action=query&list=search&srnamespace=0&srlimit=25&format=json&origin=*&srsearch=${encodeURIComponent(q)}`;
  const d = await getJSON(u);
  const seen = new Set();
  const out = [];
  for (const hit of d.query?.search || []) {
    if (typeof hit?.title !== 'string') continue;
    const root = hit.title.split('/')[0];
    if (seen.has(root)) continue;
    seen.add(root);
    out.push({
      title: root, author: 'Wikisource', detail: String(hit.snippet || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"'),
      download: `https://ws-export.wmcloud.org/?format=epub&lang=vi&page=${encodeURIComponent(root)}`,
    });
  }
  return out.slice(0, 10);
}

async function searchGutenberg(q) {
  const d = await getJSON(`https://gutendex.com/books/?search=${encodeURIComponent(q)}`);
  // Dữ liệu từ máy chủ bên ngoài: chỉ nhận chữ và link https (ảnh bìa chỉ từ gutenberg.org)
  const https = (u) => (typeof u === 'string' ? safeUrl(u.replace(/^http:\/\//i, 'https://'), { allowDataImage: false }) : null);
  const gbCover = (u) => { const s = https(u); try { return s && /(^|\.)gutenberg\.org$/.test(new URL(s).hostname) ? s : null; } catch { return null; } };
  return (Array.isArray(d.results) ? d.results : []).slice(0, 12).map((b) => {
    const formats = b && typeof b.formats === 'object' && b.formats ? b.formats : {};
    const epub = https(Object.entries(formats).find(([k]) => k.startsWith('application/epub+zip'))?.[1]);
    return epub && typeof b.title === 'string' && {
      title: b.title.slice(0, 300),
      author: (Array.isArray(b.authors) ? b.authors : []).map((a) => String(a?.name || '').split(', ').reverse().join(' ')).join(', '),
      detail: (Array.isArray(b.languages) ? b.languages : []).join(', ').toUpperCase(),
      cover: gbCover(formats['image/jpeg']),
      download: epub,
    };
  }).filter(Boolean);
}

export function renderSearch(view, ctx) {
  const input = h('input', { type: 'search', placeholder: 'Tên sách hoặc tác giả', value: lastQuery, enterkeyhint: 'search' });
  const results = h('div');
  const run = async (q) => {
    q = q.trim();
    if (!q) return;
    lastQuery = q;
    input.value = q;
    input.blur();
    results.replaceChildren(h('div', { class: 'empty' }, h('div', { class: 'spinner' }), 'Đang tìm…'));
    const [ws, gb] = await Promise.all([searchWikisource(q).catch(() => []), searchGutenberg(q).catch(() => [])]);
    lastResults = { q, ws, gb };
    draw();
  };
  const row = (it) => {
    const btn = h('button', { class: 'btn btn-ghost', style: 'padding:7px 12px;font-size:14px' }, 'Tải');
    btn.onclick = async () => {
      const b = busy(`Đang tải “${it.title}”…`);
      try {
        const { buf } = await downloadBook(it.download);
        b.update(0, 'Đang chuyển sang dạng dễ đọc…');
        const book = await importBuffer(buf, it.title + '.epub', (p) => b.update(p), it.download);
        book.title = it.title;
        if (it.author && it.author !== 'Wikisource') book.author = it.author;
        const { db } = await import('./db.js');
        await db.put('books', book);
        b.close();
        toast(`Đã thêm “${book.title}” vào Thư viện`);
        btn.textContent = '✓';
        btn.disabled = true;
      } catch (e) {
        b.close();
        toast(e.message || 'Không tải được', 6000);
      }
    };
    return h('div', { class: 'row' },
      it.cover ? h('img', { class: 'result-cover', src: it.cover, loading: 'lazy', alt: '' }) : h('div', { class: 'result-cover' }),
      h('div', { class: 'grow' },
        h('div', { class: 't', style: 'font-family:var(--serif);font-size:16px' }, it.title),
        it.author ? h('div', { class: 's' }, it.author) : null,
        it.detail ? h('div', { class: 's', style: 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden' }, it.detail) : null),
      btn);
  };
  const draw = () => {
    if (!lastResults) {
      results.replaceChildren(
        h('div', { class: 'section-title' }, 'Gợi ý'),
        h('div', { class: 'chips', style: 'flex-wrap:wrap;margin-top:0' }, SUGGEST.map((s) => h('button', { class: 'chip', onclick: () => run(s) }, s))),
        tips());
      return;
    }
    const { q, ws, gb } = lastResults;
    const parts = [
      h('a', { class: 'btn btn-primary', style: 'width:100%;margin-top:14px;text-decoration:none', href: `https://www.google.com/search?q=${encodeURIComponent(q)}`, target: '_blank', rel: 'noopener noreferrer' }, `🌐  Tìm “${q}” trên Google`),
    ];
    if (ws.length) parts.push(h('div', { class: 'section-title' }, 'Văn học Việt Nam · Wikisource'), h('div', { class: 'list' }, ws.map(row)));
    if (gb.length) parts.push(h('div', { class: 'section-title' }, 'Sách nước ngoài miễn phí · Gutenberg'), h('div', { class: 'list' }, gb.map(row)));
    if (!ws.length && !gb.length) parts.push(h('p', { class: 'muted' }, 'Không thấy trong các kho sách miễn phí. Hãy thử tìm trên Google ở trên.'));
    parts.push(tips());
    results.replaceChildren(...parts);
  };
  const tips = () => h('div', { class: 'card', style: 'margin-top:22px' },
    h('div', { style: 'font-weight:700;margin-bottom:6px' }, '💡 Đọc sách tìm được trên mạng'),
    h('div', { class: 'muted small', style: 'line-height:1.6' },
      '1. Bấm “Tìm trên Google”, mở trang có file PDF.', h('br'),
      '2. Nếu có link file: chạm giữ → Sao chép liên kết → vào Thư viện, dán vào ô link.', h('br'),
      '3. Hoặc tải file về máy (lưu trong mục Tải về của app Tệp) → vào Thư viện bấm “Tải file lên”.'));

  input.onkeydown = (e) => { if (e.key === 'Enter') run(input.value); };
  view.replaceChildren(
    h('h1', { class: 'page-title' }, 'Tìm sách'),
    h('div', { class: 'field' }, input, h('button', { class: 'btn btn-primary', onclick: () => run(input.value) }, 'Tìm')),
    results);
  draw();
}
