// Sinh các PDF thử nghiệm bằng Chromium page.pdf()
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'pdfs');
fs.mkdirSync(OUT, { recursive: true });

const VI = [
  'Buổi sáng hôm ấy trời mưa phùn, những hạt mưa nhỏ li ti bám đầy trên mái nhà và hàng cây trước ngõ.',
  'Hazel đứng lặng bên bờ suối, đôi tai dựng lên nghe ngóng mọi âm thanh của khu rừng đang thức giấc.',
  'Cả bầy thỏ đã đi suốt một đêm dài, chân rã rời và bụng đói cồn cào sau chặng đường gian khổ.',
  'Không ai biết phía trước là gì, nhưng tất cả đều tin rằng ở lại cánh đồng cũ chỉ có cái chết.',
  'Cây sồi già vươn những cành khẳng khiu lên bầu trời xám, như đang cầu xin một điều gì đó.',
  'Mùi máu tanh nồng thoảng qua trong gió khiến Fiver run rẩy, nó nép sát vào anh trai mình.',
  'Bigwig gầm gừ trong cổ họng, sẵn sàng lao vào bất cứ kẻ thù nào dám đến gần nhà của chúng.',
  'Dưới ánh trăng bàng bạc, ngọn đồi hiện ra mờ ảo với những bụi cỏ cao ngang lưng.',
  'Chúng đào hang suốt ba ngày liền, đất cát bám đầy lông nhưng lòng ai cũng phấn chấn lạ thường.',
  'Ông già kể rằng ngày xưa, khi thế giới còn non trẻ, loài thỏ được ban cho đôi chân nhanh nhẹn.',
  'Tiếng chim hót líu lo vang lên từ những tán lá xanh mướt, báo hiệu một ngày mới đã bắt đầu.',
  'Nàng bước chậm rãi trên con đường đất đỏ, tà áo dài bay phấp phới trong làn gió chiều.',
  'Những ngôi nhà mái ngói rêu phong nằm san sát nhau bên dòng sông hiền hòa chảy mãi về xuôi.',
  'Bà ngoại ngồi têm trầu bên hiên, đôi mắt nheo lại nhìn đàn gà con lích chích ngoài sân.',
  'Anh ấy đã chờ đợi khoảnh khắc này suốt mười năm trời, vậy mà giờ đây lại chẳng thốt nên lời.',
  'Gió lạnh tràn về từ phương bắc, mang theo hơi sương buốt giá thấm vào tận xương tủy.',
];
const DIALOG = [
  '“Chúng ta phải đi ngay đêm nay,” Hazel nói, giọng trầm và quả quyết.',
  '– Em sợ lắm, anh ạ. Em thấy cánh đồng đầy máu!',
  '“Ai đó?” Bigwig quát lớn.',
  '– Là tôi đây, đừng sợ.',
  '“Đi thôi.”',
];
let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const para = (n) => Array.from({ length: n }, () => VI[Math.floor(rnd() * VI.length)]).join(' ');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const css = (extra = '') => `<style>
  @page { size: A5; margin: 18mm 15mm 18mm 15mm; }
  body { font-family: "DejaVu Serif"; font-size: 11pt; line-height: 1.45; margin: 0; }
  h1 { font-size: 18pt; text-align: center; margin: 0 0 14pt; page-break-before: always; }
  h1:first-child { page-break-before: auto; }
  p { margin: 0; text-align: justify; }
  ${extra}
</style>`;

function hf(title, num) {
  const n = num === 'plain' ? '<span class="pageNumber"></span>'
    : num === 'dash' ? '- <span class="pageNumber"></span> -'
    : 'Trang <span class="pageNumber"></span>';
  return {
    displayHeaderFooter: true,
    headerTemplate: title ? `<div style="font-family:'DejaVu Serif';font-size:8pt;width:100%;text-align:center;color:#555">${title}</div>` : '<div></div>',
    footerTemplate: `<div style="font-family:'DejaVu Serif';font-size:8pt;width:100%;text-align:center">${n}</div>`,
  };
}

const cases = {};

// 1. Tiểu thuyết A5 căn đều, thụt đầu dòng, không có dòng trống giữa các đoạn
{
  let h = css('p { text-indent: 1.5em; }');
  const exp = [];
  for (let c = 1; c <= 4; c++) {
    h += `<h1>Chương ${c}</h1>`; exp.push({ t: 'h', x: `Chương ${c}` });
    for (let k = 0; k < 9; k++) {
      let t;
      if (k % 4 === 3) t = DIALOG[(c + k) % DIALOG.length];
      else t = para(2 + Math.floor(rnd() * 6));
      h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t });
    }
  }
  cases.novel_indent = { html: h, opts: hf('ĐỒI THỎ', 'plain'), exp };
}

// 2. Đoạn cách nhau dòng trống, không thụt đầu dòng; tiêu đề "1. Tên", "PHẦN MỘT" cùng cỡ chữ
{
  let h = css('p { margin-bottom: 1.45em; } h2 { font-size: 11pt; font-weight: normal; margin: 2.9em 0 1.45em; text-align:left }');
  const exp = [];
  const heads = ['PHẦN MỘT', '1. Cánh đồng cũ', '2. Lên đường', 'PHẦN HAI', '3. Ngọn đồi'];
  for (const hd of heads) {
    h += `<h2>${hd}</h2>`; exp.push({ t: 'h', x: hd });
    for (let k = 0; k < 5; k++) { const t = para(1 + Math.floor(rnd() * 5)); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  }
  cases.blank_sep = { html: h, opts: hf('Đồi Thỏ - Richard Adams', 'dash'), exp };
}

// 3. Trang mục lục + nội dung
{
  let h = css('.toc p { text-align:left; margin: 0; } .toc { page-break-after: always; }');
  const toc = ['MỤC LỤC', 'Lời giới thiệu', 'PHẦN I. CUỘC HÀNH TRÌNH', '1. Tấm bảng', '2. Thỏ chúa', '3. Quyết định của Hazel', 'PHẦN II. ĐỒI WATERSHIP', '4. Bóng tối', '5. Trong rừng', 'Vĩ thanh'];
  h += '<div class="toc">' + toc.map((t) => `<p>${t}</p>`).join('') + '</div>';
  const exp = toc.map((x) => ({ any: x }));
  for (let c = 1; c <= 3; c++) {
    h += `<h1>${c}. Tên chương thứ ${c}</h1>`; exp.push({ t: 'h', x: `${c}. Tên chương thứ ${c}` });
    for (let k = 0; k < 6; k++) { const t = para(3); h += `<p style="text-indent:1.5em">${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  }
  cases.toc = { html: h, opts: hf('ĐỒI THỎ', 'plain'), exp, tocLines: toc };
}

// 4. Thơ (dòng ngắn), khổ thơ cách dòng trống
{
  const poem = [
    ['Trăm năm trong cõi người ta,', 'Chữ tài chữ mệnh khéo là ghét nhau.', 'Trải qua một cuộc bể dâu,', 'Những điều trông thấy mà đau đớn lòng.'],
    ['Lạ gì bỉ sắc tư phong,', 'Trời xanh quen thói má hồng đánh ghen.', 'Cảo thơm lần giở trước đèn,', 'Phong tình cổ lục còn truyền sử xanh.'],
  ];
  let h = css('.st { margin-bottom: 1.45em; } .st p { text-align:left; padding-left: 3em; }');
  h += '<h1>Truyện Kiều</h1>';
  const exp = [{ t: 'h', x: 'Truyện Kiều' }];
  for (let r = 0; r < 6; r++) for (const st of poem) { h += '<div class="st">' + st.map((l) => `<p>${l}</p>`).join('') + '</div>'; }
  for (let r = 0; r < 6; r++) for (const st of poem) for (const l of st) exp.push({ t: 'p', x: l });
  cases.poetry = { html: h, opts: hf('', 'plain'), exp, poemLines: poem.flat() };
}

// 5. Số trang dạng "Trang 12", tiêu đề lớn không có từ khoá, đoạn dài vắt qua trang
{
  let h = css('p { text-indent: 1.5em; } h1 { font-size: 16pt; }');
  const exp = [];
  for (const hd of ['Mùa đông năm ấy', 'Người lữ khách', 'Tiếng chuông chiều']) {
    h += `<h1>${hd}</h1>`; exp.push({ t: 'h', x: hd });
    for (let k = 0; k < 4; k++) { const t = para(10 + Math.floor(rnd() * 8)); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  }
  cases.trang_footer = { html: h, opts: hf('Tuyển tập truyện ngắn', 'trang'), exp };
}

// 6. Tiếng Anh, có ngắt chữ bằng gạch nối
{
  const EN = 'The extraordinarily comprehensive internationalization of telecommunications infrastructure has fundamentally transformed contemporary communication. Notwithstanding considerable counterarguments, representatives acknowledged the incomprehensibility of the administrative responsibilities. Meanwhile the rabbits ran across the field toward the dark line of the woods, where nobody had ever been before.';
  let h = css('p { text-indent: 1.5em; hyphens: manual; } body { font-size: 12pt }');
  const exp = [{ t: 'h', x: 'Chapter One' }];
  h += '<h1>Chapter One</h1>';
  const hy = (s) => s.replace(/\b(\w{4,})(\w{4,})\b/g, (m, a, b) => a + '&shy;' + b);
  for (let k = 0; k < 8; k++) { const t = EN + ' ' + EN; h += `<p>${hy(esc(t))}</p>`; exp.push({ t: 'p', x: t }); }
  h += '<h1>Chapter Two</h1>'; exp.push({ t: 'h', x: 'Chapter Two' });
  for (let k = 0; k < 4; k++) { const t = 'Use ~5 ml of water. Pipes | and braces {like this} appear in text. ' + EN; h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.english = { html: h, opts: hf('Watership Down', 'plain'), exp, noFix: true };
}

// 7. Phông lỗi: à á â ã → { | } ~ (giống PDF "Đồi Thỏ")
{
  const brk = (s) => s.normalize('NFC').replace(/[àáâã]/g, (c) => ({ 'à': '{', 'á': '|', 'â': '}', 'ã': '~' }[c]));
  let h = css('p { text-indent: 1.5em; }');
  const exp = [];
  for (let c = 1; c <= 3; c++) {
    h += `<h1>Chương ${c}</h1>`; exp.push({ t: 'h', x: `Chương ${c}` });
    for (let k = 0; k < 6; k++) { const t = k === 2 ? DIALOG[k % 5] : para(3 + k); h += `<p>${esc(brk(t))}</p>`; exp.push({ t: 'p', x: t }); }
  }
  cases.broken_font = { html: h, opts: hf('', 'plain'), exp };
}

// 8. Tiếng Việt có vài ký tự { } | ~ hợp lệ: không được sửa
{
  let h = css('p { text-indent: 1.5em; } code { font-family: "DejaVu Sans Mono" }');
  const exp = [];
  h += '<h1>Chương 1</h1>'; exp.push({ t: 'h', x: 'Chương 1' });
  const legit = [
    'Trong toán học, tập hợp A = {a, b, c} gồm ba phần tử, còn tập rỗng được ký hiệu là {}.',
    'Lệnh if (x) {return y;} trả về giá trị y khi điều kiện đúng, ví dụ như {name} hay {date}.',
    'Khoảng cách ước chừng ~5 km, giá trị tuyệt đối |x| luôn không âm, và {key: value} là một từ điển.',
    'Mẫu thư: Kính gửi {tên}, cảm ơn {anh|chị} đã đặt hàng ~3 sản phẩm vào {ngày}.',
  ];
  for (let k = 0; k < 10; k++) { const t = k < 4 ? legit[k] : para(4); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.legit_braces = { html: h, opts: hf('', 'plain'), exp };
}

// 9. Thoại liên tiếp, không thụt đầu dòng, không dòng trống
{
  let h = css('');
  const exp = [{ t: 'h', x: 'Chương 1' }];
  h += '<h1>Chương 1</h1>';
  const seq = [para(3), ...DIALOG, para(2), DIALOG[1], DIALOG[3], para(4)];
  for (const t of seq) { h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.dialog_noindent = { html: h, opts: hf('', 'plain'), exp };
}

// 10. Tiêu đề chạy khác nhau trang chẵn/lẻ (tên sách / tên chương), số trang ở góc, trang đầu số La Mã,
// tiêu đề chương 2 dòng, ngắt cảnh "* * *", thơ trích dẫn giữa văn xuôi
{
  const chaps = [['CHƯƠNG MỘT', 'Cuộc hành trình'], ['CHƯƠNG HAI', 'Bóng tối'], ['CHƯƠNG BA', 'Ngọn đồi xanh']];
  let ex = `@page { margin: 20mm 15mm; @bottom-center { content: none } }
    @page front { @bottom-center { content: counter(page, lower-roman); font: 8pt 'DejaVu Serif' } }
    .front { page: front; } h1 { font-size: 15pt } h1 small { display:block; font-size: 13pt; font-weight: normal; margin-top: 4pt }
    p { text-indent: 1.5em } .q { margin: 0.5em 0 0.5em 3em; } .q p { text-indent: 0; text-align: left } .sc { text-align:center; text-indent:0; margin: 0.7em 0 }`;
  chaps.forEach((c, i) => {
    ex += `.c${i} { page: c${i}; }
    @page c${i}:left { @top-left { content: counter(page); font: 8pt 'DejaVu Serif' } @top-center { content: "Watership Down – Đồi Thỏ"; font: italic 8pt 'DejaVu Serif' } }
    @page c${i}:right { @top-right { content: counter(page); font: 8pt 'DejaVu Serif' } @top-center { content: "${c[0]} – ${c[1]}"; font: italic 8pt 'DejaVu Serif' } }`;
  });
  let h = css(ex);
  const exp = [];
  h += '<div class="front"><p class="sc" style="font-size:16pt">LỜI NÓI ĐẦU</p>';
  exp.push({ any: 'LỜI NÓI ĐẦU' });
  for (let k = 0; k < 5; k++) { const t = para(5); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  h += '</div>';
  chaps.forEach((c, i) => {
    h += `<div class="c${i}"><h1>${c[0]}<small>${c[1]}</small></h1>`; exp.push({ t: 'h', x: c[0] + ' ' + c[1] });
    for (let k = 0; k < 12; k++) {
      const t = para(3 + Math.floor(rnd() * 5)); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t });
      if (k === 4) { h += '<p class="sc">* * *</p>'; exp.push({ t: 'p', x: '* * *' }); }
      if (k === 8) { const q = ['Trăm năm trong cõi người ta,', 'Chữ tài chữ mệnh khéo là ghét nhau.']; h += '<div class="q">' + q.map((l) => `<p>${l}</p>`).join('') + '</div>'; q.forEach((l) => exp.push({ t: 'p', x: l })); }
    }
    h += '</div>';
  });
  cases.alt_headers = { html: h, opts: { displayHeaderFooter: false }, exp };
}

// 11. Sách dài (≈80 trang), không có tên chương → chia phần theo độ dài; số trang "Trang 5 / 80"
{
  let h = css('p { text-indent: 1.5em; } @page { @bottom-center { content: "Trang " counter(page) " / " counter(pages); font: 8pt "DejaVu Serif" } @top-center { content: "Tác phẩm dài"; font: 8pt "DejaVu Serif" } }');
  const exp = [];
  for (let k = 0; k < 220; k++) { const t = k % 7 === 6 ? DIALOG[k % 5] : para(2 + Math.floor(rnd() * 6)); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.long_noheads = { html: h, opts: { displayHeaderFooter: false }, exp };
}

// 12. A4 kiểu Word: lề trái căn trái (không căn đều), 12pt, thụt đầu dòng; chú thích cuối trang cỡ nhỏ
{
  let h = css('@page { size: A4; margin: 25mm 25mm } body { font-size: 12pt; line-height: 1.2 } p { text-indent: 1.27cm; text-align: left; margin-bottom: 0 }');
  const exp = [{ t: 'h', x: 'Chương 1' }];
  h += '<h1>Chương 1</h1>';
  for (let k = 0; k < 14; k++) { const t = para(3 + Math.floor(rnd() * 6)); h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.word_ragged = { html: h, opts: { format: 'A4', ...hf('', 'plain') }, exp };
}

// 13. Đoạn cách dòng trống: câu ngắn một dòng, câu thoại viết hoa toàn bộ (không phải tiêu đề)
{
  let h = css('p { margin-bottom: 1.45em; } h2 { font-size: 11pt; margin: 2.9em 0 1.45em; text-align:left }');
  const exp = [];
  h += '<h2>Chương 1</h2>'; exp.push({ t: 'h', x: 'Chương 1' });
  const seq = [para(3), 'Không.', para(2), '“CỨU TÔI VỚI!”', para(4), '– CHẠY ĐI!', para(3), 'Im lặng.', para(2), '1945.', para(3)];
  for (const t of seq) { h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.short_lines = { html: h, opts: hf('', 'plain'), exp };
}

// 14. Sách lập trình tiếng Anh nhiều dấu { } ~ |: không được "sửa"
{
  let h = css('p { text-indent: 1.5em; } body { font-size: 11pt }');
  const exp = [{ t: 'h', x: 'Chapter 1' }];
  h += '<h1>Chapter 1</h1>';
  const lines = ['Templates use {name}, {title} and {date} placeholders; the pipe a|b means either a or b, and ~user expands to home.',
    'Write config{debug} or opts{verbose} to enable logs; filters like name|upper and value|default are common in Jinja templates.',
    'Objects such as {key: value} or {id: 1} are literals, while ~/projects and ~bob refer to home directories of users.'];
  for (let k = 0; k < 12; k++) { const t = lines[k % 3] + ' ' + lines[(k + 1) % 3]; h += `<p>${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.english_code = { html: h, opts: hf('', 'plain'), exp, noFix: true };
}

// 15. Mục lục có dấu chấm dẫn và số trang căn phải; và mục lục căn phải không có dấu chấm
{
  let h = css('.toc { page-break-after: always } .toc div { display:flex; } .toc span.t { flex: 1 } .toc.dots span.t { overflow:hidden; white-space:nowrap } .toc.dots span.t::after { content: " ........................................................................................................" }');
  const entries = [['Lời giới thiệu', 3], ['PHẦN I. CUỘC HÀNH TRÌNH', 5], ['1. Tấm bảng', 7], ['2. Thỏ chúa', 15], ['3. Quyết định của Hazel', 24], ['PHẦN II. ĐỒI WATERSHIP', 31], ['4. Bóng tối', 33], ['5. Trong rừng', 41], ['Vĩ thanh', 50]];
  const exp = [];
  for (const cls of ['toc dots', 'toc']) {
    h += `<div class="${cls}"><p style="text-align:center">MỤC LỤC</p>` + entries.map(([t, n]) => `<div><span class="t">${t}</span><span>${n}</span></div>`).join('') + '</div>';
    exp.push({ any: 'MỤC LỤC' });
    for (const [t, n] of entries) exp.push({ any: cls === "toc" ? `${t} ${n}` : `${t} … ${n}` });
  }
  h += '<h1>Chương 1</h1>'; exp.push({ t: 'h', x: 'Chương 1' });
  for (let k = 0; k < 6; k++) { const t = para(4); h += `<p style="text-indent:1.5em">${esc(t)}</p>`; exp.push({ t: 'p', x: t }); }
  cases.toc_leaders = { html: h, opts: hf('', 'plain'), exp };
}

// 16. Chữ cái đầu chương phóng to (drop cap); tên riêng phiên âm có gạch nối bị ngắt cuối dòng
{
  let h = css('p { text-indent: 1.5em; } p.first { text-indent: 0 } p.first::first-letter { float: left; font-size: 3.2em; line-height: 0.9; padding-right: 4px; }');
  const exp = [];
  const names = 'Đoàn thám hiểm đi qua Ma-rốc, An-giê-ri, Tuy-ni-di rồi tới Ê-ti-ô-pi-a, nơi những người dân Xô-ma-li, Mô-dăm-bích và Ma-đa-gát-xca đang chờ đợi họ bên bờ biển xanh ngắt.';
  for (let c = 1; c <= 2; c++) {
    h += `<h1>Chương ${c}</h1>`; exp.push({ t: 'h', x: `Chương ${c}` });
    for (let k = 0; k < 6; k++) {
      const t = k === 0 ? para(4) : k === 2 ? Array(8).fill(names).join(' ') : para(3);
      h += `<p${k === 0 ? ' class="first"' : ''}>${esc(t)}</p>`; exp.push({ t: 'p', x: t });
    }
  }
  cases.dropcap_names = { html: h, opts: hf('', 'plain'), exp };
}

module.exports = { cases };

if (require.main === module) {
  (async () => {
    const b = await chromium.launch();
    const pg = await b.newPage();
    for (const [name, c] of Object.entries(cases)) {
      await pg.setContent(`<!doctype html><meta charset="utf-8"><body>${c.html}</body>`);
      await pg.pdf({ path: path.join(OUT, name + '.pdf'), format: 'A5', margin: { top: '18mm', bottom: '18mm', left: '15mm', right: '15mm' }, preferCSSPageSize: true, ...c.opts });
      fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ exp: c.exp, noFix: c.noFix, tocLines: c.tocLines, poemLines: c.poemLines }));
    }
    // 10. PDF chỉ có ảnh (scan)
    await pg.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0"><canvas id=c width=800 height=1100></canvas></body>`);
    const url = await pg.evaluate(() => {
      const c = document.getElementById('c'); const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 1100); x.fillStyle = '#000'; x.font = '24px serif';
      for (let i = 0; i < 35; i++) x.fillText('Dòng chữ được quét từ sách giấy số ' + i, 40, 60 + i * 28);
      return c.toDataURL('image/png');
    });
    let h = '';
    for (let i = 0; i < 3; i++) h += `<img src="${url}" style="width:100%;page-break-after:always;display:block">`;
    await pg.setContent(`<!doctype html><body style="margin:0">${h}</body>`);
    await pg.pdf({ path: path.join(OUT, 'scan.pdf'), format: 'A5' });
    fs.writeFileSync(path.join(OUT, 'scan.json'), JSON.stringify({ image: true }));
    await b.close();
    console.log('ok', fs.readdirSync(OUT).join(' '));
  })();
}
