import { db } from './db.js';
import { h, toast, prefs, themeDots, switchEl, stepper, THEMES, FONTS, confirmBox, sanitizePrefs, safeUrl } from './util.js';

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

  view.replaceChildren(...[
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
      row('Khoảng trống trên/dưới', stepper(p.vpad, (v) => v + 'px', (v, d) => { const n = Math.min(100, Math.max(0, v + d * 8)); set({ vpad: n }, true); return n; })),
      row('Căn lề', select(p.align, [['left', 'Căn trái'], ['justify', 'Căn đều']], (v) => set({ align: v }))),
      row('Thụt đầu dòng', switchEl(p.indent, (v) => set({ indent: v }))),
      row('Đảo chiều vuốt', switchEl(p.swipeReverse, (v) => set({ swipeReverse: v }, true)), p.swipeReverse ? 'Đang dùng: vuốt sang phải → trang sau' : 'Đang dùng: vuốt sang trái → trang sau'),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: async () => {
        if (await confirmBox('Khôi phục kiểu chữ mặc định?', 'Đưa phông, cỡ chữ, giãn dòng, cách đoạn và lề về như ban đầu.', 'Khôi phục')) {
          set({ font: 'times', fontSize: 20, lineHeight: 1.6, paraSpace: 1.1, margin: 34, vpad: 40, align: 'left', indent: false }, true);
        }
      } }, 'Khôi phục kiểu chữ mặc định')),

    h('div', { class: 'section-title' }, 'Tải sách từ Google Drive'),
    driveKeyCard(),
    h('div', { class: 'section-title' }, 'Dữ liệu'),
    h('div', { class: 'list' },
      row('Sách trong máy', h('span', { class: 'muted' }, `${books.length} cuốn${usage ? ' · ' + usage : ''}`)),
      row('Cho tải qua máy chủ trung gian', switchEl(p.proxyOK, (v) => set({ proxyOK: v })), 'Chỉ dùng khi trang gốc chặn tải trực tiếp. Tắt để luôn hỏi lại trước khi gửi link qua máy chủ khác.'),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: exportBackup }, '⬇︎  Sao lưu dữ liệu ra file'),
      h('button', { class: 'row btn-plain', style: 'width:100%', onclick: () => importBackup(ctx) }, '⬆︎  Khôi phục từ file sao lưu')),
    h('p', { class: 'muted small', style: 'line-height:1.5' }, 'Sách và thống kê được lưu ngay trong iPhone, không gửi đi đâu. Nên sao lưu thỉnh thoảng (lưu vào iCloud Drive) để không mất dữ liệu nếu xoá app.'),
    h('p', { class: 'muted small', style: 'text-align:center;margin-top:24px' }, 'Đọc Sách · phiên bản 1.5'),
  ].filter(Boolean));
}

async function exportBackup() {
  const data = {
    app: 'docsach', version: 1, exportedAt: Date.now(), prefs: prefs.get(),
    books: await db.all('books'), contents: await db.all('contents'),
    bookmarks: await db.all('bookmarks'), notes: await db.all('notes'), sessions: await db.all('sessions'),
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

// ===== Kiểm tra file sao lưu =====
// File sao lưu có thể bị sửa (hoặc do người khác gửi) → chỉ nhận đúng các trường app dùng,
// đúng kiểu dữ liệu; mọi thứ khác bị bỏ.
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const ID = /^[\w-]{1,64}$/;

function cleanBook(b) {
  if (!isObj(b) || typeof b.id !== 'string' || !ID.test(b.id)) return null;
  const pos = isObj(b.pos) ? b.pos : {};
  const cover = typeof b.cover === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(b.cover) ? b.cover : null;
  return {
    id: b.id, title: str(b.title, 500) || 'Sách', author: str(b.author, 500),
    format: ['pdf', 'epub', 'txt'].includes(b.format) ? b.format : 'txt',
    mode: b.mode === 'image' ? 'image' : 'text', reason: str(b.reason, 500), cover,
    addedAt: num(b.addedAt, Date.now()), lastOpenedAt: numOrNull(b.lastOpenedAt),
    pos: { s: Math.max(0, num(pos.s) | 0), b: Math.max(0, num(pos.b) | 0), page: Math.max(0, num(pos.page) | 0) },
    progress: Math.min(1, Math.max(0, num(b.progress))), totalChars: Math.max(0, num(b.totalChars)),
    pageCount: Math.max(0, num(b.pageCount) | 0), readSeconds: Math.max(0, num(b.readSeconds)),
    finishedAt: numOrNull(b.finishedAt), warned: !!b.warned, source: safeUrl(b.source, { allowHttp: true, allowDataImage: false }) || '',
  };
}
function cleanContent(c) {
  if (!isObj(c) || typeof c.id !== 'string' || !ID.test(c.id) || !Array.isArray(c.sections)) return null;
  const sections = c.sections.filter(isObj).map((s) => ({
    title: str(s.title, 500), toc: !!s.toc, chapter: num(s.chapter) | 0,
    blocks: (Array.isArray(s.blocks) ? s.blocks : []).filter((b) => isObj(b) && typeof b.x === 'string').map((b) => ({ t: b.t === 'h' ? 'h' : 'p', x: b.x.slice(0, 100000) })),
  })).filter((s) => s.blocks.length);
  return sections.length ? { id: c.id, sections } : null;
}
function cleanMark(m) {
  if (!isObj(m) || typeof m.id !== 'string' || !ID.test(m.id) || typeof m.bookId !== 'string' || !ID.test(m.bookId)) return null;
  const out = { id: m.id, bookId: m.bookId, label: str(m.label, 300), snippet: str(m.snippet, 300), createdAt: num(m.createdAt, Date.now()) };
  if (typeof m.page === 'number') out.page = Math.max(0, m.page | 0);
  else { out.s = Math.max(0, num(m.s) | 0); out.b = Math.max(0, num(m.b) | 0); }
  return out;
}
function cleanNote(n) {
  if (!isObj(n) || typeof n.id !== 'string' || !ID.test(n.id) || typeof n.bookId !== 'string' || !ID.test(n.bookId)) return null;
  const out = { id: n.id, bookId: n.bookId, text: str(n.text, 5000), label: str(n.label, 300), snippet: str(n.snippet, 300),
    createdAt: num(n.createdAt, Date.now()), updatedAt: num(n.updatedAt, Date.now()) };
  if (!out.text) return null;
  if (typeof n.page === 'number') out.page = Math.max(0, n.page | 0);
  else { out.s = Math.max(0, num(n.s) | 0); out.b = Math.max(0, num(n.b) | 0); }
  return out;
}
function cleanSession(x) {
  if (!isObj(x)) return null;
  const date = numOrNull(x.date), seconds = numOrNull(x.seconds);
  if (date == null || seconds == null || seconds < 0 || seconds > 86400) return null;
  const out = { date, seconds, bookId: str(x.bookId, 64), title: str(x.title, 500) };
  if (Number.isInteger(x.id) && x.id > 0) out.id = x.id;
  return out;
}
const CLEAN = { books: cleanBook, contents: cleanContent, bookmarks: cleanMark, notes: cleanNote, sessions: cleanSession };

function importBackup(ctx) {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.onchange = async () => {
    try {
      const f = input.files[0];
      if (!f || f.size > 500 * 1048576) throw new Error();
      const data = JSON.parse(await f.text());
      if (!isObj(data) || data.app !== 'docsach') throw new Error();
      let nBooks = 0;
      for (const store of Object.keys(CLEAN)) {
        if (!Array.isArray(data[store])) continue;
        for (const raw of data[store]) {
          const item = CLEAN[store](raw);
          if (!item) continue;
          await db.put(store, item);
          if (store === 'books') nBooks++;
        }
      }
      if (isObj(data.prefs)) {
        const { proxyOK, ...rest } = sanitizePrefs(data.prefs); // quyền dùng máy chủ trung gian không khôi phục từ file
        prefs.set(rest);
      }
      toast(`Đã khôi phục ${nBooks} cuốn sách`);
      ctx.refresh();
    } catch {
      toast('File sao lưu không hợp lệ');
    }
  };
  input.click();
}

// Khoá API Google Drive: Drive chặn trang web tải file trực tiếp, chỉ cho phép qua Drive API có khoá
function driveKeyCard() {
  const cur = prefs.get().driveKey;
  const input = h('input', { type: 'text', placeholder: 'Dán khoá API (AIza…)', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', value: cur });
  const status = h('div', { class: 'small', style: `margin-top:8px;color:${cur ? 'var(--good)' : 'var(--muted)'}` },
    cur ? '✓ Đã có khoá – dán link Google Drive vào Thư viện là tải được.' : 'Chưa có khoá – link Google Drive sẽ chưa tải được.');
  const save = () => {
    const v = input.value.trim();
    if (v && !/^[A-Za-z0-9_-]{20,80}$/.test(v)) return toast('Khoá không hợp lệ. Khoá thường bắt đầu bằng “AIza…”');
    prefs.set({ driveKey: v });
    status.style.color = v ? 'var(--good)' : 'var(--muted)';
    status.textContent = v ? '✓ Đã lưu khoá – dán link Google Drive vào Thư viện là tải được.' : 'Đã xoá khoá.';
    toast(v ? 'Đã lưu khoá API' : 'Đã xoá khoá API');
  };
  const step = (n, ...t) => h('li', { style: 'margin-bottom:8px' }, ...t);
  return h('div', { class: 'card' },
    h('div', { class: 'small muted', style: 'line-height:1.5;margin-bottom:10px' },
      'Google Drive không cho trang web tải file trực tiếp. Thêm một “khoá API” miễn phí (làm 1 lần, khoảng 5 phút) để app tải được link Drive.'),
    h('div', { class: 'field' }, input, h('button', { class: 'btn btn-primary', onclick: save }, 'Lưu')),
    status,
    h('details', { style: 'margin-top:12px' },
      h('summary', { style: 'color:var(--accent);font-weight:600' }, 'Hướng dẫn tạo khoá API (miễn phí)'),
      h('ol', { class: 'small', style: 'line-height:1.55;padding-left:20px;margin:10px 0 0' },
        step(1, 'Mở ', h('b', {}, 'console.cloud.google.com'), ' bằng Safari, đăng nhập tài khoản Google, đồng ý điều khoản.'),
        step(2, 'Bấm ', h('b', {}, 'Select a project → New Project'), ', đặt tên “DocSach” → ', h('b', {}, 'Create'), '.'),
        step(3, 'Ô tìm kiếm phía trên: gõ ', h('b', {}, 'Google Drive API'), ' → chọn → bấm ', h('b', {}, 'Enable'), '.'),
        step(4, 'Vào ', h('b', {}, 'APIs & Services → Credentials → + Create credentials → API key'), '. Sao chép khoá (bắt đầu bằng AIza…).'),
        step(5, 'Nên làm để an toàn: bấm vào khoá vừa tạo → ', h('b', {}, 'Application restrictions: Websites'), ' → thêm ', h('b', {}, 'https://mufasavn.github.io/*'),
          '; mục ', h('b', {}, 'API restrictions: Restrict key → Google Drive API'), ' → ', h('b', {}, 'Save'), '.'),
        step(6, 'Quay lại đây, dán khoá vào ô trên → ', h('b', {}, 'Lưu'), '.')),
      h('div', { class: 'small muted', style: 'line-height:1.5;margin-top:6px' },
        'Không cần thẻ thanh toán. Khoá chỉ lưu trong iPhone của bạn. File trên Drive cần chia sẻ “Bất kỳ ai có đường liên kết”.')),
  );
}
