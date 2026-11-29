// Chuyển PDF (trang dàn cố định, chữ dính liền) thành văn bản chảy tự do:
// ghép dòng thành đoạn, bỏ số trang / tiêu đề lặp lại, nhận diện tên chương.
import * as pdfjsLib from '../vendor/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;

export function openPdf(data) {
  return pdfjsLib.getDocument({
    data,
    cMapUrl: new URL('../vendor/cmaps/', import.meta.url).href,
    cMapPacked: true,
    isEvalSupported: false,
  }).promise;
}

const median = (arr) => {
  if (!arr.length) return 0;
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};

function cleanText(s) {
  return s.normalize('NFC')
    .replace(/­/g, '')
    .replace(/[ﬀ-ﬆ]/g, (c) => ({ 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' }[c]))
    .replace(/[\u0000-\u0008\u000B-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Gom các mảnh chữ của một trang thành các dòng
function buildLines(items, pageHeight) {
  const frags = [];
  for (const it of items) {
    if (typeof it.str !== 'string' || !it.str) continue;
    const t = it.transform;
    if (Math.abs(t[1]) > 0.5 || Math.abs(t[2]) > 0.5) continue; // chữ xoay dọc: bỏ
    const size = Math.abs(t[3]) || it.height || 10;
    frags.push({ s: it.str, x: t[4], y: pageHeight - t[5], w: it.width || 0, size });
  }
  frags.sort((a, b) => a.y - b.y || a.x - b.x);

  const groups = [];
  for (const f of frags) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(f.y - g.y) <= Math.max(f.size, g.size) * 0.45) {
      g.items.push(f);
      g.size = Math.max(g.size, f.size);
    } else {
      groups.push({ y: f.y, size: f.size, items: [f] });
    }
  }

  const lines = [];
  for (const g of groups) {
    g.items.sort((a, b) => a.x - b.x);
    let text = '';
    let end = null;
    const sizes = [];
    for (const f of g.items) {
      if (end != null) {
        const gap = f.x - end;
        if (gap > f.size * 0.18 && !/\s$/.test(text) && !/^\s/.test(f.s)) text += ' ';
      }
      text += f.s;
      end = Math.max(end ?? -Infinity, f.x + f.w);
      if (f.s.trim()) sizes.push(f.size);
    }
    text = cleanText(text);
    if (!text) continue;
    lines.push({ text, x: g.items[0].x, xEnd: end, y: g.y, size: median(sizes) || g.size });
  }
  return lines;
}

const HEAD_RE = /^((chương|chuong|phần|phan|hồi|hoi|quyển|quyen|tập|tap|mục|muc|chapter|part|book|lời|loi|phụ lục|vĩ thanh|mở đầu|kết|epilogue|prologue)\b.{0,70}|\d{1,3}\s?[.)]\s+\S.{0,70}|[IVXLC]{1,6}\s?[.)]?(\s+\S.{0,60})?)$/i;
const SENT_END = /[.!?…:;"”’»)\]]$/;
const DIALOG_START = /^[-–—“"«‘]/;
const LETTERS = /\p{L}/gu;
const isAllCaps = (s) => {
  const letters = s.match(LETTERS) || [];
  return letters.length >= 3 && s === s.toUpperCase() && s !== s.toLowerCase();
};

function joinText(a, b) {
  if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b)) return a.slice(0, -1) + b;
  return a + ' ' + b;
}

// Phát hiện chữ bị lỗi phông (TCVN3, VNI…): nhiều ký tự Latin-1 không có trong tiếng Việt
function looksGarbled(text) {
  const letters = (text.match(LETTERS) || []).length;
  if (!letters) return false;
  const odd = (text.match(/[\u0080-¿Ä-ÇËÎÏÐÑÖ-ØÛÜÞßä-çëîïðñö-øûüþÿ]/g) || []).length;
  return odd / letters > 0.04;
}

// Một số PDF tiếng Việt gắn sai mã chữ: à á â ã bị nhận thành { | } ~
const VIET_FIX = { '{': 'à', '|': 'á', '}': 'â', '~': 'ã' };
export function needsVietFix(text) {
  const hits = (text.match(/\p{L}[{|}~]|[{|}~]\p{L}/gu) || []).length;
  const letters = (text.match(LETTERS) || []).length || 1;
  return hits >= 5 && hits / letters > 0.0015;
}
export function fixViet(text) { return text.replace(/[{|}~]/g, (c) => VIET_FIX[c]); }

export async function pdfToBook(pdf, onProgress = () => {}) {
  const pages = [];
  let totalChars = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const lines = buildLines(tc.items, vp.height);
    totalChars += lines.reduce((a, l) => a + l.text.length, 0);
    pages.push({ lines, height: vp.height, width: vp.width });
    page.cleanup();
    if (i % 4 === 0 || i === pdf.numPages) onProgress(i / pdf.numPages);
  }

  const allText = pages.flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  if (needsVietFix(allText)) for (const p of pages) for (const l of p.lines) l.text = fixViet(l.text);
  const sample = pages.slice(0, 30).flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  if (totalChars < pdf.numPages * 40) return { mode: 'image', reason: 'scan' };
  if (looksGarbled(sample)) return { mode: 'image', reason: 'font' };

  removeHeadersFooters(pages);

  // Thông số chung của thân bài
  const weighted = [];
  for (const p of pages) for (const l of p.lines) for (let k = 0; k < Math.min(l.text.length, 80); k += 8) weighted.push(l.size);
  const body = median(weighted) || 10;
  const gaps = [];
  for (const p of pages) {
    for (let i = 1; i < p.lines.length; i++) {
      const a = p.lines[i - 1], b = p.lines[i];
      const d = b.y - a.y;
      if (d > 0 && d < body * 3 && Math.abs(a.size - body) < body * 0.15 && Math.abs(b.size - body) < body * 0.15) gaps.push(d);
    }
  }
  const lineGap = median(gaps) || body * 1.3;

  // Lề trái/phải từng trang (trang chẵn/lẻ có thể khác nhau)
  const geoms = pages.map((p) => {
    const bodyLines = p.lines.filter((l) => Math.abs(l.size - body) < body * 0.2 && l.text.length > 15);
    if (bodyLines.length < 4) return null;
    const counts = new Map();
    for (const l of bodyLines) { const k = Math.round(l.x); counts.set(k, (counts.get(k) || 0) + 1); }
    const left = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const ends = bodyLines.map((l) => l.xEnd).sort((a, b) => a - b);
    const right = ends[Math.floor(ends.length * 0.9)];
    return { left, right };
  });
  const fallback = (parity) => {
    const g = geoms.filter((x, i) => x && i % 2 === parity);
    return g.length ? { left: median(g.map((x) => x.left)), right: median(g.map((x) => x.right)) } : { left: 0, right: pages[0].width };
  };
  const fb = [fallback(0), fallback(1)];

  const blocks = [];
  let cur = null;
  let prev = null;
  let prevWasHeading = false;
  const flush = () => { if (cur) { blocks.push(cur); cur = null; } };

  pages.forEach((p, pi) => {
    const g = geoms[pi] || fb[pi % 2];
    const width = Math.max(g.right - g.left, body * 10);
    p.lines.forEach((line, i) => {
      const before = i > 0 ? line.y - p.lines[i - 1].y : Infinity;
      const after = i < p.lines.length - 1 ? p.lines[i + 1].y - line.y : Infinity;
      const isolated = before > lineGap * 1.6 && after > lineGap * 1.45;
      const short = line.text.length <= 90;
      const big = line.size > body * 1.18;

      let heading = false;
      if (short && big && /\p{L}/u.test(line.text)) heading = true;
      else if (short && isolated && HEAD_RE.test(line.text)) heading = true;
      else if (line.text.length <= 60 && isolated && isAllCaps(line.text)) heading = true;

      if (heading) {
        const last = blocks[blocks.length - 1];
        if (!cur && prevWasHeading && last && last.t === 'h' && before < lineGap * 2.4) {
          last.x += ' ' + line.text;
        } else {
          flush();
          blocks.push({ t: 'h', x: line.text });
        }
        prevWasHeading = true;
        prev = { ...line, right: g.right };
        return;
      }

      let startNew = !cur;
      if (cur && prev) {
        const indent = line.x - g.left;
        const prevShort = prev.right - prev.xEnd > body * 2.5;
        if (i > 0 && before > lineGap * 1.45) startNew = true;
        else if (indent > body * 0.9 && indent < width * 0.5) startNew = true;
        else if (prevShort && (SENT_END.test(prev.text) || DIALOG_START.test(line.text))) startNew = true;
        else if (prev.right - prev.xEnd > width * 0.25) startNew = true;
        else if (SENT_END.test(prev.text) && DIALOG_START.test(line.text)) startNew = true;
      }
      if (startNew) {
        flush();
        cur = { t: 'p', x: line.text };
      } else {
        cur.x = joinText(cur.x, line.text);
      }
      prevWasHeading = false;
      prev = { ...line, right: g.right };
    });
  });
  flush();

  return { mode: 'text', blocks };
}

function removeHeadersFooters(pages) {
  const n = pages.length;
  const key = (t) => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const inZone = (l, p) => l.y < p.height * 0.09 || l.y > p.height * 0.9;
  const counts = new Map();
  for (const p of pages) {
    const seen = new Set();
    for (const l of p.lines) {
      if (!inZone(l, p)) continue;
      const k = key(l.text);
      if (!seen.has(k)) { seen.add(k); counts.set(k, (counts.get(k) || 0) + 1); }
    }
  }
  const limit = Math.max(3, n * 0.2);
  const pageNum = /^[-–—\s]*(trang|page)?\s*[\divxlc]{1,5}\s*([-–—/]|of|trên)?\s*\d*[-–—\s]*$/i;
  for (const p of pages) {
    p.lines = p.lines.filter((l) => !(inZone(l, p) && (pageNum.test(l.text) || (n >= 5 && counts.get(key(l.text)) >= limit))));
  }
}

// Chia thành các phần (chương). Chương quá dài được chia nhỏ để lật trang mượt.
export function toSections(blocks) {
  const headings = blocks.filter((b) => b.t === 'h').length;
  const useHeadings = headings > 0 && headings <= Math.max(3, blocks.length / 4);
  const chapters = [];
  let s = null;
  for (const b of blocks) {
    if (useHeadings && b.t === 'h') {
      if (!s || s.blocks.some((x) => x.t === 'p')) {
        s = { title: b.x, blocks: [b] };
        chapters.push(s);
      } else {
        s.title = s.blocks.length ? s.title + ' · ' + b.x : b.x;
        s.blocks.push(b);
      }
      continue;
    }
    if (!s) { s = { title: 'Mở đầu', blocks: [] }; chapters.push(s); }
    s.blocks.push(b);
  }
  const out = [];
  chapters.forEach((c, ci) => {
    let part = null;
    let chars = 0;
    let n = 0;
    for (const b of c.blocks) {
      if (!part || (chars > 12000 && b.t !== 'h')) {
        n++;
        part = { title: useHeadings ? c.title : `Phần ${out.length + 1}`, toc: useHeadings ? n === 1 : true, chapter: ci, blocks: [] };
        out.push(part);
        chars = 0;
      }
      part.blocks.push(b);
      chars += b.x.length;
    }
  });
  return out.length ? out : [{ title: 'Nội dung', toc: true, chapter: 0, blocks: [{ t: 'p', x: '(Không có nội dung)' }] }];
}

export async function renderPageToCanvas(pdf, pageNo, cssWidth, cssHeight, ratio = window.devicePixelRatio || 2) {
  const page = await pdf.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(cssWidth / base.width, cssHeight / base.height);
  const vp = page.getViewport({ scale: scale * ratio });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  canvas.style.width = Math.floor(vp.width / ratio) + 'px';
  canvas.style.height = Math.floor(vp.height / ratio) + 'px';
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  page.cleanup();
  return canvas;
}
