// Kiểm tra chất lượng chuyển đổi 1 cuốn sách PDF (dùng trong skill "sua-loi-sach").
// Chạy: (cd web && python3 -m http.server 8765 &) ; node tools/audit-book.js sach.pdf
// In ra: chữ sai chính tả tiếng Việt, chữ dính, ký hiệu lỗi phông, hình (tìm thấy/đã chèn), chữ bị mất, mục lục.
// Ghi chi tiết vào audit.json (thư mục hiện tại).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const file = process.argv[2];
  if (!file) { console.log('Cách dùng: node tools/audit-book.js sach.pdf'); process.exit(1); }
  const b = await chromium.launch(); const pg = await b.newPage();
  pg.on('pageerror', (e) => console.log('LỖI TRANG:', e.message));
  await pg.goto('http://localhost:8765/manifest.webmanifest');
  const b64 = fs.readFileSync(file).toString('base64');
  const r = await pg.evaluate(async (b64) => {
    const m = await import('/js/pdfreflow.js?' + Date.now());
    const lib = await import('/vendor/pdf.min.mjs');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const pdf = await m.openPdf(bytes.slice());
    const raw = []; let imgOps = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const p = await pdf.getPage(n);
      raw.push((await p.getTextContent()).items.map((i) => i.str).join(''));
      const ol = await p.getOperatorList();
      imgOps += ol.fnArray.filter((f) => f === lib.OPS.paintImageXObject || f === lib.OPS.paintInlineImageXObject).length;
    }
    const res = await m.pdfToBook(await m.openPdf(bytes.slice()));
    if (res.mode !== 'text') return { mode: res.mode, reason: res.reason, pages: pdf.numPages };
    const secs = m.toSections(res.blocks);
    const words = (s) => s.normalize('NFC').split(/[\s\-–—.,;:!?()\[\]"“”‘’'…*\/]+/).filter(Boolean);
    const hasVi = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
    const invalid = new Map(), glued = new Map();
    for (const bl of res.blocks) for (const w of words(bl.x)) {
      if (!hasVi.test(w) || /\d/.test(w) || m.viValid(w)) continue;
      let split = false;
      for (let k = 1; k < w.length; k++) if (m.viValid(w.slice(0, k)) && m.viValid(w.slice(k))) { split = true; break; }
      const map = split ? glued : invalid; map.set(w, (map.get(w) || 0) + 1);
    }
    // Chữ bị mất: đoạn 30 ký tự của PDF gốc không có trong kết quả (bỏ qua chữ số – số trang/chú thích)
    const L = (s) => s.normalize('NFC').replace(/[^\p{L}]+/gu, '');
    const outAll = L(res.blocks.map((x) => x.x).join(' '));
    const missing = [];
    raw.forEach((p, i) => { const t = L(p); for (let k = 0; k + 30 <= t.length; k += 60) { const seg = t.slice(k, k + 30); if (!outAll.includes(seg)) missing.push([i + 1, seg]); } });
    return {
      mode: 'text', pages: pdf.numPages, blocks: res.blocks.length, imgOps,
      imgs: res.blocks.filter((x) => x.t === 'img').length, notes: res.blocks.filter((x) => x.t === 'n').length,
      odd: (res.blocks.map((x) => x.x).join(' ').match(/[{|}~^`]/g) || []).length,
      invalid: [...invalid].sort((a, b) => b[1] - a[1]), glued: [...glued].sort((a, b) => b[1] - a[1]),
      missing, toc: secs.filter((s) => s.toc).map((s) => s.title),
      text: res.blocks.map((x) => (x.t === 'img' ? '[HÌNH]' : `[${x.t}] ${x.x}`)),
    };
  }, b64);
  fs.writeFileSync('audit.json', JSON.stringify(r, null, 1));
  if (r.mode !== 'text') { console.log('Sách hiển thị dạng ẢNH (trang gốc). Lý do:', r.reason); await b.close(); return; }
  console.log(`Trang: ${r.pages} · Đoạn: ${r.blocks} · Chú thích: ${r.notes}`);
  console.log(`Hình: PDF có ${r.imgOps} lệnh vẽ ảnh → đã chèn ${r.imgs} hình (hình trang trí lặp lại/nhỏ được bỏ)`);
  console.log(`Ký hiệu lỗi phông còn lại ({|}~^\`): ${r.odd}`);
  console.log(`Chữ sai tiếng Việt (${r.invalid.length}):`, JSON.stringify(r.invalid.slice(0, 40)));
  console.log(`Chữ dính nhau (${r.glued.length}):`, JSON.stringify(r.glued.slice(0, 30)));
  console.log(`Đoạn chữ có thể bị mất (${r.missing.length}, phần lớn là tiêu đề chạy/chú thích đã dời):`, JSON.stringify(r.missing.slice(0, 15)));
  console.log(`Mục lục (${r.toc.length}):`, r.toc.join(' | ').slice(0, 1200));
  console.log('Chi tiết: audit.json (trường "text" là toàn bộ nội dung sau chuyển đổi)');
  await b.close();
})();
