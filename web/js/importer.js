// Nhập sách: PDF / EPUB / TXT → nội dung chữ chảy tự do, lưu vào máy
import { db } from './db.js';
import { openPdf, pdfToBook, toSections, renderPageToCanvas, normalizeVi, fixLegacy, vniDecode } from './pdfreflow.js';
import { uid, confirmBox, prefs } from './util.js';

let jszipPromise;
function loadJSZip() {
  if (!jszipPromise) {
    jszipPromise = new Promise((resolve, reject) => {
      if (window.JSZip) return resolve(window.JSZip);
      const s = document.createElement('script');
      s.src = new URL('../vendor/jszip.min.js', import.meta.url).href;
      s.onload = () => resolve(window.JSZip);
      s.onerror = () => reject(new Error('Không tải được thư viện EPUB'));
      document.head.append(s);
    });
  }
  return jszipPromise;
}

function safeDecode(s) { try { return decodeURIComponent(s); } catch { return s; } }

export function sniff(buf, name = '') {
  const b = new Uint8Array(buf.slice(0, 1024));
  const head = String.fromCharCode(...b.slice(0, 1024));
  if (head.includes('%PDF')) return 'pdf';
  if (b[0] === 0x50 && b[1] === 0x4b) return 'epub';
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'txt') return 'txt';
  if (/^\s*<(!doctype|html)/i.test(head)) return 'html';
  if (ext === 'pdf' || ext === 'epub') return ext;
  return null;
}

function titleFromName(name) {
  return safeDecode(name || 'Sách mới')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_+]+/g, ' ')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim() || 'Sách mới';
}

function usableTitle(t) {
  if (!t) return null;
  t = t.trim();
  if (t.length < 2 || /microsoft word|untitled|\.docx?$|\.pdf$|^document/i.test(t)) return null;
  return t;
}

async function imageToCover(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const w = 300, hgt = Math.round((bmp.height / bmp.width) * 300);
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.min(hgt, 480);
    c.getContext('2d').drawImage(bmp, 0, 0, w, hgt);
    return c.toDataURL('image/jpeg', 0.75);
  } catch { return null; }
}

// Ghép đường dẫn tương đối trong EPUB ("../Images/a.jpg")
function joinPath(dir, href) {
  const parts = (dir + safeDecode(href.split('#')[0])).split('/');
  const out = [];
  for (const p of parts) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
  return out.join('/');
}

// Đọc ảnh trong EPUB → JPEG gọn (tối đa 1000px), bỏ ảnh quá nhỏ (biểu tượng trang trí)
async function epubImage(zip, path) {
  const f = zip.file(path);
  if (!f) return null;
  try {
    const bytes = await f.async('uint8array');
    const type = /\.png$/i.test(path) ? 'image/png' : /\.gif$/i.test(path) ? 'image/gif' : /\.webp$/i.test(path) ? 'image/webp' : /\.svg$/i.test(path) ? 'image/svg+xml' : 'image/jpeg';
    const bmp = await createImageBitmap(new Blob([bytes], { type }));
    if (bmp.width < 40 || bmp.height < 40) return null;
    const k = Math.min(1, 1000 / bmp.width);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return { src: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height };
  } catch { return null; }
}

// Tên sách / tác giả trong thông tin PDF đôi khi viết bằng phông VNI ("EXUPEÙRY" → "EXUPÉRY")
function fixMeta(t) {
  if (typeof t !== 'string') return t;
  t = normalizeVi(fixLegacy(t.normalize('NFC')));
  return t.replace(/\S*[AEIOUYaeiouy][ÙØÛÕÏùøûõï]\S*/g, (w) => vniDecode(w));
}

const textLen = (sections) => sections.reduce((a, s) => a + s.blocks.reduce((x, b) => x + b.x.length, 0), 0);

// ===== EPUB =====
async function epubToBook(buf) {
  const JSZip = await loadJSZip();
  const zip = await JSZip.loadAsync(buf);
  const parse = (str, type) => new DOMParser().parseFromString(str, type);
  const container = parse(await zip.file('META-INF/container.xml').async('string'), 'application/xml');
  const opfPath = container.getElementsByTagName('rootfile')[0].getAttribute('full-path');
  const opf = parse(await zip.file(opfPath).async('string'), 'application/xml');
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const resolve = (href) => {
    const parts = (base + safeDecode(href.split('#')[0])).split('/');
    const out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
    return out.join('/');
  };
  const meta = (tag) => opf.getElementsByTagNameNS('*', tag)[0]?.textContent?.trim();
  const manifest = {};
  for (const it of opf.getElementsByTagNameNS('*', 'item')) {
    manifest[it.getAttribute('id')] = { href: it.getAttribute('href'), type: it.getAttribute('media-type') || '', props: it.getAttribute('properties') || '' };
  }
  const spine = [...opf.getElementsByTagNameNS('*', 'itemref')].map((r) => manifest[r.getAttribute('idref')]).filter((m) => m && /html/.test(m.type));

  const sections = [];
  for (const item of spine) {
    const file = zip.file(resolve(item.href));
    if (!file) continue;
    const src = (await file.async('string')).replace(/<br\s*\/?>/gi, '\n');
    let doc = parse(src, 'application/xhtml+xml');
    if (doc.getElementsByTagName('parsererror').length) doc = parse(src, 'text/html');
    const bodyEl = doc.getElementsByTagName('body')[0];
    if (!bodyEl) continue;
    const blocks = [];
    const push = (t, raw) => {
      for (const piece of raw.split('\n')) {
        const x = normalizeVi(fixLegacy(piece.replace(/\s+/g, ' ').trim()).normalize('NFC'));
        if (x) blocks.push({ t, x });
      }
    };
    const BLOCK = /^(p|div|section|article|blockquote|li|ul|ol|dl|dd|dt|h[1-6]|pre|table|tr|td|figure|figcaption|header|footer|aside|nav|main|center)$/i;
    // Hình minh hoạ: giữ đúng vị trí trong chương
    const chapterPath = resolve(item.href);
    const chapterDir = chapterPath.includes('/') ? chapterPath.slice(0, chapterPath.lastIndexOf('/') + 1) : '';
    const pending = [];
    const addImg = (el) => {
      const href = el.getAttribute('src') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || el.getAttribute('xlink:href') || el.getAttribute('href');
      if (!href || /^(https?:|data:)/i.test(href)) return;
      const ph = { t: 'img', x: '' };
      blocks.push(ph);
      pending.push(epubImage(zip, joinPath(chapterDir, href)).then((d) => (d ? Object.assign(ph, d) : (ph.drop = true))));
    };
    const walk = (el) => {
      for (const ch of el.children) {
        const tag = ch.localName.toLowerCase();
        if (/^(script|style|head)$/.test(tag)) continue;
        if (/^(img|image)$/.test(tag)) { addImg(ch); continue; }
        if (tag === 'svg') { ch.querySelectorAll('image').forEach(addImg); continue; }
        if (/^h[1-6]$/.test(tag)) { push('h', ch.textContent); continue; }
        const hasBlockChild = [...ch.children].some((c) => BLOCK.test(c.localName));
        if (hasBlockChild) walk(ch);
        else { ch.querySelectorAll('img, image').forEach(addImg); push('p', ch.textContent); }
      }
    };
    walk(bodyEl);
    await Promise.all(pending);
    for (let k = blocks.length - 1; k >= 0; k--) if (blocks[k].t === 'img' && (blocks[k].drop || !blocks[k].src)) blocks.splice(k, 1);
    if (!blocks.length) continue;
    const first = blocks.find((b) => b.t === 'h');
    sections.push({ title: first ? first.x : '', blocks });
  }
  // Chia nhỏ chương dài, đặt tên mục lục
  const out = [];
  sections.forEach((s, ci) => {
    let part = null, chars = 0, n = 0;
    for (const b of s.blocks) {
      if (!part || (chars > 12000 && b.t !== 'h')) {
        n++;
        part = { title: s.title || `Phần ${ci + 1}`, toc: n === 1, chapter: ci, blocks: [] };
        out.push(part);
        chars = 0;
      }
      part.blocks.push(b);
      chars += b.x.length;
    }
  });

  let cover = null;
  let coverItem = Object.values(manifest).find((m) => m.props.includes('cover-image'));
  if (!coverItem) {
    const id = [...opf.getElementsByTagNameNS('*', 'meta')].find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content');
    if (id) coverItem = manifest[id];
  }
  if (!coverItem) coverItem = Object.values(manifest).find((m) => m.type.startsWith('image/') && /cover/i.test(m.href));
  if (coverItem && coverItem.type.startsWith('image/')) {
    const f = zip.file(resolve(coverItem.href));
    if (f) cover = await imageToCover(new Blob([await f.async('uint8array')], { type: coverItem.type }));
  }
  return { title: meta('title'), author: meta('creator'), sections: out, cover, mode: 'text' };
}

// ===== TXT =====
function decodeText(buf) {
  const b = new Uint8Array(buf.slice(0, 4));
  // File “Unicode” của Notepad (UTF-16, có BOM)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
  const text = new TextDecoder('utf-8').decode(buf);
  // Không phải UTF-8 (nhiều ký tự lỗi �) → thử bảng mã Windows tiếng Việt
  const bad = (text.match(/\uFFFD/g) || []).length;
  if (bad > 3 && bad > text.length * 0.001) {
    try { return new TextDecoder('windows-1258').decode(buf); } catch {}
  }
  return text;
}

function txtToBook(buf) {
  let text = decodeText(buf);
  text = text.replace(/\r\n?/g, '\n').normalize('NFC');
  // Chỉ ghép dòng theo dòng trống khi file bị ngắt dòng cứng (dòng ngắn đều nhau, kiểu Gutenberg);
  // còn nếu mỗi dòng đã là một đoạn dài thì giữ mỗi dòng một đoạn, kể cả khi có vài dòng trống
  const lens = text.split('\n').map((l) => l.trim().length).filter(Boolean).sort((a, b) => a - b);
  const hardWrapped = lens.length > 0 && lens[Math.floor(lens.length * 0.9)] <= 100;
  const paras = hardWrapped && /\n\s*\n/.test(text) ? text.split(/\n\s*\n+/) : text.split('\n');
  const HEAD = /^(chương|phần|hồi|quyển|chapter|part)\b.{0,60}$/i;
  const blocks = paras.map((p) => normalizeVi(fixLegacy(p.replace(/\s+/g, ' ').trim()).normalize('NFC'))).filter(Boolean)
    .map((x) => ({ t: HEAD.test(x) ? 'h' : 'p', x }));
  return { sections: toSections(blocks), mode: 'text' };
}

// ===== Nhập file =====
export async function importBuffer(buf, name, onProgress = () => {}, sourceUrl = '') {
  const type = sniff(buf, name);
  if (!type || type === 'html') {
    throw new Error(type === 'html'
      ? 'Link này trả về một trang web chứ không phải file sách. Với Google Drive, hãy đặt quyền chia sẻ “Bất kỳ ai có đường liên kết”.'
      : 'File không phải PDF, EPUB hoặc TXT.');
  }
  const blob = new Blob([buf], { type: type === 'pdf' ? 'application/pdf' : type === 'epub' ? 'application/epub+zip' : 'text/plain' });
  let res;
  let pageCount = 0;
  if (type === 'pdf') {
    const pdf = await openPdf(new Uint8Array(buf.slice(0)));
    pageCount = pdf.numPages;
    const info = (await pdf.getMetadata().catch(() => null))?.info || {};
    const r = await pdfToBook(pdf, onProgress);
    let cover = null;
    try {
      const c = await renderPageToCanvas(pdf, 1, 300, 450, 1);
      cover = c.toDataURL('image/jpeg', 0.75);
    } catch {}
    res = {
      title: usableTitle(fixMeta(info.Title)), author: fixMeta(info.Author)?.trim(), cover, mode: r.mode, reason: r.reason,
      sections: r.mode === 'text' ? toSections(r.blocks) : [],
    };
    pdf.destroy();
  } else if (type === 'epub') {
    res = await epubToBook(buf);
  } else {
    res = txtToBook(buf);
  }

  const id = uid();
  const sections = res.sections;
  // File không có chữ nào (EPUB toàn ảnh, TXT rỗng) → báo ngay, không lưu một cuốn sách mở ra trống trơn
  const noText = !sections.length || textLen(sections) === 0 ||
    (sections.length === 1 && sections[0].blocks.length === 1 && sections[0].blocks[0].x === '(Không có nội dung)');
  if (res.mode === 'text' && noText) throw new Error('Không tìm thấy chữ nào trong file này.');
  const book = {
    id,
    title: usableTitle(res.title) || titleFromName(name),
    author: res.author || '',
    format: type,
    mode: res.mode,
    reason: res.reason || '',
    cover: res.cover || null,
    addedAt: Date.now(),
    lastOpenedAt: null,
    pos: { s: 0, b: 0, page: 0 },
    progress: 0,
    totalChars: res.mode === 'text' ? textLen(sections) : 0,
    pageCount,
    readSeconds: 0,
    finishedAt: null,
    source: sourceUrl,
  };
  await db.put('files', { id, blob });
  if (res.mode === 'text') await db.put('contents', { id, sections });
  await db.put('books', book);
  return book;
}

export async function importFile(file, onProgress) {
  return importBuffer(await file.arrayBuffer(), file.name, onProgress);
}

// ===== Tải từ link =====
export function normalizeLink(raw) {
  const u = raw.trim();
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{10,})/) ||
            u.match(/docs\.google\.com\/.*\/d\/([\w-]{10,})/);
  if (m) return `https://drive.usercontent.google.com/download?id=${m[1]}&export=download&confirm=t`;
  if (/dropbox\.com/.test(u)) return u.replace(/([?&])dl=0/, '$1dl=1');
  return u;
}

const PROXIES = [
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
  (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
];

async function tryFetch(url, signal) {
  if (signal?.aborted) return null;
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, 60000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', referrerPolicy: 'no-referrer' });
    if (!r.ok) return null;
    const buf = await r.arrayBuffer();
    return sniff(buf) && sniff(buf) !== 'html' ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

const CANCELLED = 'Đã huỷ tải sách.';

export async function downloadBook(raw, signal) {
  if (!/^https?:\/\//i.test(raw.trim())) throw new Error('Link phải bắt đầu bằng http:// hoặc https://');
  if (/(drive|docs)\.google\.com/i.test(raw) && !/\/d\/[\w-]{10,}|[?&]id=[\w-]{10,}/.test(raw)) {
    throw new Error('Đây là link một trang/thư mục của Google Drive (ví dụ “Được chia sẻ với tôi”), không phải link của file sách. Cách lấy đúng link: mở Google Drive → chạm vào file PDF → bấm ⋮ → Chia sẻ → Sao chép đường liên kết (link có dạng drive.google.com/file/d/…).');
  }
  const url = normalizeLink(raw);
  const name = safeDecode(new URL(raw.trim()).pathname.split('/').pop() || '');
  let buf = await tryFetch(url, signal);
  if (signal?.aborted) throw new Error(CANCELLED);
  if (!buf) {
    let ok = prefs.get().proxyOK;
    if (!ok) {
      ok = await confirmBox('Tải qua máy chủ trung gian?',
        'Trang này không cho app tải trực tiếp. App có thể tải hộ qua một máy chủ trung gian miễn phí (đường link sẽ đi qua máy chủ đó). Đồng ý cho các lần sau?',
        'Đồng ý');
      if (ok) prefs.set({ proxyOK: true });
    }
    if (ok) {
      for (const p of PROXIES) { if (signal?.aborted) throw new Error(CANCELLED); buf = await tryFetch(p(url), signal); if (buf) break; }
    }
  }
  if (!buf) {
    throw new Error('Không tải được sách từ link này. Cách chắc chắn: mở link bằng Safari → Tải về → vào app bấm “Tải file lên” và chọn file trong mục Tải về. Nếu là Google Drive, hãy kiểm tra quyền chia sẻ “Bất kỳ ai có đường liên kết”.');
  }
  return { buf, name };
}
