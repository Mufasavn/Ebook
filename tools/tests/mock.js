// Kiểm tra pdfToBook với PDF giả lập (tự đặt từng dòng chữ)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// trang: mảng dòng [text, x?, size?]; dòng cách nhau 16pt; lề trái 40, phải 380
const L = (t, o = {}) => ({ t, ...o });
const body = 'Những ngôi nhà mái ngói rêu phong nằm san sát nhau bên dòng sông hiền hòa chảy về';
const tests = {
  viet_hyphen_names: {
    pages: [[L('Đoàn thám hiểm đi qua nhiều nơi xa xôi, từ những vùng đất của người Ma-'), L('rốc cho tới tận Ê-ti-ô-pi-a, nơi những người dân đang chờ đợi họ ở bên bờ biển An-'), L('giê-ri xanh ngắt, cùng với ' + body), L(body), L(body), L('Hết.', { short: true })]],
    expect: (b) => b[0].x.includes('Ma-rốc') && b[0].x.includes('An-giê-ri'),
  },
  english_hyphen: {
    pages: [[L('The extraordinarily comprehensive internationalization of telecommu-'), L('nications infrastructure has fundamentally transformed contemporary well-'), L('known communication patterns across the world, and everybody agrees that'), L('the rabbits ran across the field toward the dark line of the woods there.'), L('the rabbits ran across the field toward the dark line of the woods there.'), L('End.', { short: true })]],
    expect: (b) => b[0].x.includes('telecommunications'),
  },
};

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage();
  pg.on('pageerror', (e) => console.log('pageerror', e.message));
  if (process.env.ORIG) await pg.route(/\/js\/pdfreflow\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.ORIG, 'utf8') }));
  await pg.goto('http://localhost:8765/manifest.webmanifest');
  for (const [name, t] of Object.entries(tests)) {
    const blocks = await pg.evaluate(async (pages) => {
      const m = await import('/js/pdfreflow.js');
      const H = 600;
      const fake = {
        numPages: pages.length,
        async getPage(i) {
          const lines = pages[i - 1];
          return {
            getViewport: () => ({ width: 420, height: H }),
            cleanup() {},
            async getTextContent() {
              const items = [];
              lines.forEach((l, k) => {
                const size = l.size || 11;
                const x = l.x ?? 40;
                // độ rộng: dòng đầy chạm lề phải 380, dòng ngắn theo số ký tự
                const w = l.short ? l.t.length * 5.5 : 380 - x;
                items.push({ str: l.t, transform: [size, 0, 0, size, x, H - (60 + k * 16)], width: w, height: size });
              });
              return { items };
            },
          };
        },
      };
      const r = await m.pdfToBook(fake);
      return r.blocks;
    }, t.pages);
    const ok = t.expect(blocks);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
    if (!ok || process.argv.includes('-v')) for (const x of blocks) console.log('   ' + x.t + ': ' + x.x);
  }
  await b.close();
})();
