// Chụp màn hình sách trong app (iPhone 13 Pro giả lập) để xem tận mắt: trang đầu, trang có hình, trang có chú thích.
// Chạy: (cd web && python3 -m http.server 8765 &) ; node tools/shot-book.js sach.pdf [thư-mục-ảnh]
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const file = path.resolve(process.argv[2]); const out = path.resolve(process.argv[3] || '.');
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13 Pro'], deviceScaleFactor: 2 });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await pg.goto('http://localhost:8765/');
  await pg.setInputFiles('input[type=file]', file);
  await pg.waitForSelector('#reader .r-content p, #reader .r-img-page canvas', { timeout: 300000 });
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: path.join(out, 'shot-dau.png') });
  const visible = (sel) => pg.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.left >= 0 && r.left < innerWidth; }), sel);
  for (const [sel, name] of [['.r-content img.pimg', 'shot-hinh.png'], ['.r-content p.fn', 'shot-chuthich.png']]) {
    for (let i = 0; i < 600; i++) { if (await visible(sel)) { await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(out, name) }); console.log('Đã chụp', name); break; } await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(30); }
  }
  console.log(errs.length ? 'LỖI: ' + errs.join('\n') : 'Không có lỗi trên trang');
  await b.close();
})();
