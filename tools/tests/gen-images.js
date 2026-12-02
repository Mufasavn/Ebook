// Tạo mẫu PDF có hình để test: hình giữa các đoạn văn + chữ chạy quanh hình. Chạy: node tools/tests/gen-images.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'pdfs');
const P = (t) => `<p>${t}</p>`;
const long = 'Cậu bé đứng trên hành tinh nhỏ của mình, ngắm nhìn hoàng hôn và nghĩ về bông hồng duy nhất mà cậu đã chăm sóc suốt bao ngày tháng.';
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  const png = await pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d');
    x.fillStyle = '#f6e7c8'; x.fillRect(0, 0, 400, 300); x.fillStyle = '#e8873a'; x.beginPath(); x.arc(200, 150, 110, 0, 7); x.fill(); return c.toDataURL('image/png'); });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A5; margin: 20mm 16mm; } body { font-family: "DejaVu Serif", serif; font-size: 11pt; line-height: 1.3; text-align: justify; }
    p { margin: 0; text-indent: 1.2em; } h2 { font-size: 15pt; margin: 0 0 1em; }
    .center { display: block; width: 60%; margin: 8pt auto; } .left { float: left; width: 40%; margin: 0 10pt 4pt 0; }
  </style></head><body>
    <h2>Chương 1</h2>${P('Đoạn mở đầu kể về một chuyến bay. ' + long)}
    <img class="center" src="${png}">
    ${P('Đoạn sau hình. ' + long)}
    <img class="left" src="${png}">
    ${P('Đoạn chạy quanh hình bên trái. ' + long + ' ' + long + ' ' + long)}
    ${P('Đoạn cuối cùng. ' + long)}
  </body></html>`;
  await pg.setContent(html); await pg.pdf({ path: path.join(OUT, 'images.pdf'), format: 'A5' });
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  fs.writeFileSync(path.join(OUT, 'images.json'), JSON.stringify({ exp: [
    { t: 'h', x: 'Chương 1' }, { t: 'p', x: norm('Đoạn mở đầu kể về một chuyến bay. ' + long) },
    { t: 'img', x: '[img]' }, { t: 'p', x: norm('Đoạn sau hình. ' + long) },
    { t: 'img', x: '[img]' }, { t: 'p', x: norm('Đoạn chạy quanh hình bên trái. ' + long + ' ' + long + ' ' + long) },
    { t: 'p', x: norm('Đoạn cuối cùng. ' + long) },
  ] }, null, 1));
  console.log('ok'); await b.close();
})();
