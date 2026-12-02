// Bộ test hồi quy cho bộ chuyển PDF → chữ dễ đọc. Chạy: (cd web && python3 -m http.server 8765 &) ; node tools/tests/run.js
// So sánh với bản cũ: ORIG=/đường/dẫn/pdfreflow-cũ.js node tools/tests/run.js
// Chạy pdfreflow.js trên các PDF thử nghiệm và so với kết quả mong đợi
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, 'pdfs');
const only = process.argv[2];
const verbose = process.argv.includes('-v');
const norm = (s) => s.normalize('NFC').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  if (process.env.ORIG) await pg.route(/\/js\/pdfreflow\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.ORIG, 'utf8') }));
  await pg.goto('http://localhost:8765/manifest.webmanifest');
  let fails = 0;
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.pdf')).sort()) {
    const name = f.replace('.pdf', '');
    if (only && only !== '-v' && name !== only) continue;
    const meta = JSON.parse(fs.readFileSync(path.join(DIR, name + '.json'), 'utf8'));
    const b64 = fs.readFileSync(path.join(DIR, f)).toString('base64');
    const r = await pg.evaluate(async (b64) => {
      const m = await import('/js/pdfreflow.js?' + Date.now());
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const pdf = await m.openPdf(bytes);
      const res = await m.pdfToBook(pdf);
      const secs = res.mode === 'text' ? m.toSections(res.blocks) : [];
      return { mode: res.mode, reason: res.reason, blocks: (res.blocks || []).map((b) => ({ t: b.t, x: b.x })), secs: secs.map((s) => ({ title: s.title, toc: s.toc, n: s.blocks.length })) };
    }, b64);
    const problems = [];
    if (meta.image) {
      if (r.mode !== 'image') problems.push('expected image mode, got ' + r.mode);
    } else {
      if (r.mode !== 'text') problems.push('mode ' + r.mode + ' ' + r.reason);
      const act = r.blocks.map((x) => (x.t === 'img' ? { t: 'img', x: '[img]' } : { t: x.t, x: norm(x.x) }));
      const exp = meta.exp.map((x) => x.any ? { any: true, x: norm(x.any) } : { t: x.t, x: norm(x.x) });
      // ghép tuần tự
      let i = 0;
      for (const e of exp) {
        const a = act[i];
        if (!a) { problems.push('missing: ' + e.x.slice(0, 60)); continue; }
        if (e.any && e.x.startsWith('__dots__') && a.x.startsWith(e.x.slice(8)) && /^[^.]+[ .]*\.{4,} ?\d+$/.test(a.x)) { i++; continue; }
        if (a.x === e.x && (e.any || a.t === e.t)) { i++; continue; }
        if (a.x === e.x) { problems.push(`type ${a.t}≠${e.t}: ${e.x.slice(0, 60)}`); i++; continue; }
        // tìm trong vài block kế tiếp
        const j = act.findIndex((y, k) => k > i && k < i + 6 && y.x === e.x);
        if (j > 0) { for (let k = i; k < j; k++) problems.push('extra: ' + act[k].t + ' ' + act[k].x.slice(0, 90)); i = j + 1; continue; }
        problems.push(`mismatch exp[${e.t || 'any'}] "${e.x.slice(0, 70)}"\n        got[${a.t}] "${a.x.slice(0, 200)}"`);
        if (a.x.length > e.x.length && a.x.startsWith(e.x)) { /* gộp */ }
        i++;
      }
      for (; i < act.length; i++) problems.push('extra tail: ' + act[i].t + ' ' + act[i].x.slice(0, 90));
      const all = act.map((x) => x.x).join(' ');
      if (!meta.noFix && /[{|}~]/.test(all) && name === 'broken_font') problems.push('broken chars remain');
    }
    if (errs.length) problems.push('page errors: ' + errs.splice(0).join('; '));
    console.log(`${problems.length ? 'FAIL' : 'PASS'} ${name}  mode=${r.mode} blocks=${r.blocks.length} sections=${r.secs.length} [${r.secs.filter((s) => s.toc).map((s) => s.title).join(' | ')}]`);
    for (const p of problems.slice(0, 12)) console.log('   - ' + p);
    if (problems.length > 12) console.log(`   ... ${problems.length - 12} more`);
    if (verbose) for (const x of r.blocks) console.log(`     ${x.t}: ${x.x.slice(0, 110)}`);
    if (problems.length) fails++;
  }
  await b.close();
  console.log(fails ? `${fails} failing` : 'all pass');
})();
