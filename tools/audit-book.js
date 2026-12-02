// Kiểm tra chất lượng chuyển đổi 1 file PDF: chạy `cd web && python3 -m http.server 8765` rồi `node tools/audit-book.js sach.pdf`
// In ra: chữ sai chính tả tiếng Việt, chữ dính nhau, mục lục; ghi chi tiết vào audit.json
// Kiểm tra toàn bộ cuốn sách: so chữ gốc PDF với chữ app hiển thị
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  pg.on('pageerror', (e) => console.log('ERR', e.message));
  await pg.goto('http://localhost:8765/manifest.webmanifest');
  const b64 = fs.readFileSync(process.argv[2]).toString('base64');
  const r = await pg.evaluate(async (b64) => {
    const m = await import('/js/pdfreflow.js?' + Date.now());
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const pdf = await m.openPdf(bytes.slice());
    const raw = [];
    for (let n = 1; n <= pdf.numPages; n++) { const p = await pdf.getPage(n); const tc = await p.getTextContent(); raw.push(tc.items.map((i) => i.str).join(' ')); }
    const pdf2 = await m.openPdf(bytes.slice());
    const res = await m.pdfToBook(pdf2);
    const secs = m.toSections(res.blocks);
    const words = (s) => s.normalize('NFC').split(/[\s\-–—.,;:!?()\[\]"“”‘’'…*\/]+/).filter(Boolean);
    const invalid = new Map(); const glued = new Map();
    const hasVi = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
    for (const bl of res.blocks) for (const w of words(bl.x)) {
      if (!hasVi.test(w) || /\d/.test(w) || m.viValid(w)) continue;
      // dính 2 âm tiết?
      let split = null;
      for (let k = 1; k < w.length; k++) if (m.viValid(w.slice(0, k)) && m.viValid(w.slice(k))) { split = w.slice(0, k) + ' ' + w.slice(k); break; }
      const map = split ? glued : invalid; map.set(w, (map.get(w) || 0) + 1);
    }
    return { pages: pdf.numPages, blocks: res.blocks, secs: secs.filter((s) => s.toc).map((s) => s.title), raw, invalid: [...invalid].sort((a, b) => b[1] - a[1]), glued: [...glued].sort((a, b) => b[1] - a[1]) };
  }, b64);
  fs.writeFileSync('audit.json', JSON.stringify(r));
  console.log('pages', r.pages, 'blocks', r.blocks.length, 'notes', r.blocks.filter((x) => x.t === 'n').length);
  console.log('INVALID words', r.invalid.length, JSON.stringify(r.invalid.slice(0, 60)));
  console.log('GLUED words', r.glued.length, JSON.stringify(r.glued.slice(0, 40)));
  console.log('TOC', r.secs.length, r.secs.join(' | ').slice(0, 1500));
  await b.close();
})();
