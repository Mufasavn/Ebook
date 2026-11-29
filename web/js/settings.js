import { db } from './db.js';
import { h, toast, prefs, themeDots, switchEl, stepper, THEMES, FONTS, confirmBox } from './util.js';

export async function renderSettings(view, ctx) {
  const p = prefs.get();
  const set = (patch, redraw = false) => { prefs.set(patch); if (redraw) ctx.refresh(); };
  const row = (label, ctrl, sub) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, label), sub ? h('div', { class: 's' }, sub) : null), ctrl);
  const select = (val, opts, on) => h('select', { onchange: (e) => on(e.target.value) },
    opts.map(([v, n]) => { const o = h('option', { value: v }, n); if (String(v) === String(val)) o.selected = true; return o; }));
  const range = (val, on) => { const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05 }); r.value = val; r.oninput = () => on(parseFloat(r.value)); return r; };
  const hours = (from, to) => Array.from({ length: to - from }, (_, i) => [from + i, String(from + i).padStart(2, '0') + ':00']);

  let usage = '';
  try { const est = await navigator.storage.estimate(); usage = `${(est.usage / 1048576).toFixed(1)} MB`; } catch {}
  const books = await db.all('books');
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;

  // Xem trước kiểu chữ
  const font = FONTS.find((f) => f.id === p.font) || FONTS[0];
  const t = THEMES.find((x) => x.id === (p.autoTheme ? p.dayTheme : p.theme)) || THEMES[0];
  const preview = h('div', { style: `background:${t.bg};color:${t.fg};font-family:${font.css};font-size:${p.fontSize}px;line-height:${p.lineHeight};padding:18px ${Math.max(14, p.margin - 14)}px;border-radius:12px;border:1px solid var(--line)` },
    h('p', { style: `margin:0 0 ${p.paraSpace}em` }, '“Cái gì vậy… em muốn nói cái gì? Anh nghĩ em vừa nói là không có gì nguy hiểm cơ mà?”'),
    h('p', { style: 'margin:0' }, 'Chú bắt đầu khóc thút thít vì sợ hãi.'));

  view.replaceChildren(
    h('h1', { class: 'page-title' }, 'Cài đặt'),

    !standalone ? h('div', { class: 'card', style: 'border-color:var(--accent);margin-bottom:14px' },
      h('div', { style: 'font-weight:700;margin-bottom:6px' }, '📲 Cài app lên màn hình chính'),
      h('div', { class: 'small muted', style: 'line-height:1.6' }, 'Trong Safari, bấm nút Chia sẻ (ô vuông có mũi tên) → “Thêm vào MH chính” → Thêm. App sẽ có biểu tượng riêng, mở toàn màn hình và dùng được khi không có mạng.')) : null,

    h('div', { class: 'section-title' }, 'Mục tiêu & nhắc nhở'),
    h('div', { class: 'list' },
      row('Mục tiêu mỗi ngày', stepper(p.goal, (v) => v + ' phút', (v, d) => { const n = Math.min(180, Math.max(5, v + d * 5)); set({ goal: n }); return n; })),
      row('Nhắc nghỉ mắt mỗi 20 phút', switchEl(p.eyeBreak, (v) => set({ eyeBreak: v })), 'Quy tắc 20-20-20: nhìn xa 6 m trong 20 giây'),
      row('Giữ màn hình sáng khi đọc', switchEl(p.keepAwake, (v) => set({ keepAwake: v })))),

    h('div', { class: 'section-title' }, 'Màu nền khi đọc'),
    h('div', { class: 'list' },
      row('Tự đổi theo ngày / đêm', switchEl(p.autoTheme, (v) => set({ autoTheme: v }, true))),
      p.autoTheme ? [
        h('div', { class: 'row', style: 'display:block' }, h('div', { class: 's', style: 'margin:0 0 6px' }, 'Ban ngày'), themeDots(p.dayTheme, (id) => set({ dayTheme: id }, true), THEMES.filter((x) => !x.dark))),
        h('div', { class: 'row', style: 'display:block' }, h('div', { class: 's', style: 'margin:0 0 6px' }, 'Ban đêm'), themeDots(p.nightTheme, (id) => set({ nightTheme: id }, true), THEMES.filter((x) => x.dark))),
        row('Chuyển sang ban đêm lúc', select(p.nightStart, hours(16, 24), (v) => set({ nightStart: +v }))),
        row('Chuyển sang ban ngày lúc', select(p.dayStart, hours(4, 11), (v) => set({ dayStart: +v }))),
      ] : h('div', { class: 'row', style: 'display:block' }, themeDots(p.theme, (id) => set({ theme: id }, true))),
      row('Lọc ánh sáng xanh', h('div', { style: 'width:45%' }, range(p.warmth, (v) => set({ warmth: v })))),
      row('Giảm sáng thêm', h('div', { style: 'width:45%' }, range(p.dim, (v) => set({ dim: v }))))),
    h('p', { class: 'muted small', style: 'line-height:1.5' }, 'Gợi ý: ban ngày dùng nền Trắng hoặc Giấy; ban đêm dùng Đêm ấm (chữ vàng nhạt, ít ánh sáng xanh) để đỡ mỏi mắt và dễ ngủ.'),

    h('div', { class: 'section-title' }, 'Chữ & trang sách'),
    preview,
    h('div', { class: 'list', style: 'margin-top:12px' },
      row('Phông chữ', select(p.font, FONTS.map((f) => [f.id, f.name]), (v) => set({ font: v }, true))),
      row('Cỡ chữ', stepper(p.fontSize, (v) => v + 'px', (v, d) => { const n = Math.min(34, Math.max(14, v + d)); set({ fontSize: n }, true); return n; })),
      row('Giãn dòng', stepper(p.lineHeight, (v) => v.toFixed(1), (v, d) => { const n = Math.round(Math.min(2.4, Math.max(1.2, v + d * 0.1)) * 10) / 10; set({ lineHeight: n }, true); return n; })),
      row('Cách đoạn', stepper(p.paraSpace, (v) => v.toFixed(1), (v, d) => { const n = Math.round(Math.min(2.5, Math.max(0, v + d * 0.1)) * 10) / 10; set({ paraSpace: n }, true); return n; })),
      row('Lề hai bên', stepper(p.margin, (v) => v + 'px', (v, d) => { const n = Math.min(60, Math.max(12, v + d * 4)); set({ margin: n }, true); return n; })),
      row('Căn lề', select(p.align, [['left', 'Căn trái'], ['justify', 'Căn đều']], (v) => set({ align: v }))),
      row('Thụt đầu dòng', switchEl(p.indent, (v) => set({ indent: v }))),
      row('Đảo chiều vuốt', switchEl(p.swipeReverse, (v) => set({ swipeReverse: v }, true)), p.swipeReverse ? 'Đang dùng: vuốt sang phải → trang sau' : 'Đang dùng: vuốt sang trái → trang sau'),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: async () => {
        if (await confirmBox('Khôi phục kiểu chữ mặc định?', 'Đưa phông, cỡ chữ, giãn dòng, cách đoạn và lề về như ban đầu.', 'Khôi phục')) {
          set({ font: 'times', fontSize: 20, lineHeight: 1.6, paraSpace: 1.1, margin: 34, align: 'left', indent: false }, true);
        }
      } }, 'Khôi phục kiểu chữ mặc định')),

    h('div', { class: 'section-title' }, 'Dữ liệu'),
    h('div', { class: 'list' },
      row('Sách trong máy', h('span', { class: 'muted' }, `${books.length} cuốn${usage ? ' · ' + usage : ''}`)),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: exportBackup }, '⬇︎  Sao lưu dữ liệu ra file'),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: () => importBackup(ctx) }, '⬆︎  Khôi phục từ file sao lưu')),
    h('p', { class: 'muted small', style: 'line-height:1.5' }, 'Sách và thống kê được lưu ngay trong iPhone, không gửi đi đâu. Nên sao lưu thỉnh thoảng (lưu vào iCloud Drive) để không mất dữ liệu nếu xoá app.'),
    h('p', { class: 'muted small', style: 'text-align:center;margin-top:24px' }, 'Đọc Sách · phiên bản web 1.0'),
  );
}

async function exportBackup() {
  const data = {
    app: 'docsach', version: 1, exportedAt: Date.now(), prefs: prefs.get(),
    books: await db.all('books'), contents: await db.all('contents'),
    bookmarks: await db.all('bookmarks'), sessions: await db.all('sessions'),
  };
  const name = `docsach-saoluu-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Sao lưu Đọc Sách' });
      return;
    }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  toast('Đã tạo file sao lưu');
}

function importBackup(ctx) {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.onchange = async () => {
    try {
      const data = JSON.parse(await input.files[0].text());
      if (data.app !== 'docsach') throw new Error();
      for (const store of ['books', 'contents', 'bookmarks', 'sessions']) for (const item of data[store] || []) await db.put(store, item);
      if (data.prefs) prefs.set(data.prefs);
      toast(`Đã khôi phục ${(data.books || []).length} cuốn sách`);
      ctx.refresh();
    } catch {
      toast('File sao lưu không hợp lệ');
    }
  };
  input.click();
}
