// Tiện ích chung: tạo phần tử, thông báo, bảng trượt, cài đặt
export const $ = (s, r = document) => r.querySelector(s);

// Chỉ cho phép link/ảnh an toàn: https, http (chỉ cho href), blob:, data:image, đường dẫn trong app.
// Chặn javascript:, data:text/html… dù dữ liệu đến từ sách, file sao lưu hay kết quả tìm kiếm.
export function safeUrl(u, { allowHttp = false, allowDataImage = true } = {}) {
  if (typeof u !== 'string') return null;
  const s = u.trim();
  if (!s) return null;
  if (allowDataImage && /^data:image\/(png|jpe?g|gif|webp|avif);/i.test(s)) return s;
  let url;
  try { url = new URL(s, location.href); } catch { return null; }
  if (url.protocol === 'https:' || url.protocol === 'blob:') return s;
  if (url.protocol === 'http:' && (allowHttp || url.origin === location.origin)) return s;
  return null;
}
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'poster']);

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (let [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (URL_ATTRS.has(k)) { v = safeUrl(v, { allowHttp: k === 'href' }); if (v == null) continue; }
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'html') el.innerHTML = v; // CHỈ dùng cho icon SVG viết sẵn trong mã — không bao giờ cho dữ liệu từ sách/mạng
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

export function busy(text, { onCancel } = {}) {
  const label = h('div', { class: 'small' }, text);
  const bar = h('i');
  const cancel = onCancel ? h('button', { class: 'btn btn-plain', style: 'margin-top:12px;width:100%', onclick: () => onCancel() }, 'Huỷ') : null;
  const el = h('div', { class: 'busy' }, h('div', {}, h('div', { class: 'spinner' }), label, h('div', { class: 'bar' }, bar), cancel));
  document.body.append(el);
  return {
    update(p, t) { if (p != null) bar.style.width = Math.round(p * 100) + '%'; if (t) label.textContent = t; },
    close() { el.remove(); },
  };
}

export function sheet(title, body, { onClose, onBackdrop } = {}) {
  const root = $('#sheets');
  const back = h('div', { class: 'sheet-backdrop' });
  const closeBtn = h('button', { class: 'btn-plain', style: 'font-size:16px;font-family:var(--sans);font-weight:600' }, 'Đóng');
  const el = h('div', { class: 'sheet' }, h('div', { class: 'grab' }), h('h3', {}, h('span', {}, title), closeBtn), body);
  const close = () => { back.remove(); el.remove(); onClose && onClose(); };
  let downFocus = null; // ô đang gõ lúc bắt đầu chạm (trước khi trình duyệt bỏ focus)
  back.onpointerdown = () => { downFocus = document.activeElement; };
  back.onclick = () => { if (!(onBackdrop && onBackdrop(downFocus))) close(); };
  closeBtn.onclick = close;
  root.append(back, el);
  return { close, el };
}

export function actionSheet(title, actions) {
  const s = sheet(title, h('div', { class: 'actions' }, actions.map((a) =>
    h('button', { class: 'btn' + (a.danger ? ' btn-danger' : ''), onclick: () => { s.close(); a.onClick(); } }, a.label)
  )));
  return s;
}

export function confirmBox(title, message, okLabel = 'Đồng ý', danger = false) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const s = sheet(title, h('div', {},
      h('p', { class: 'muted', style: 'margin-top:0;line-height:1.5' }, message),
      h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), style: 'width:100%;margin-top:6px' + (danger ? ';border:1.5px solid currentColor' : ''), onclick: () => { finish(true); s.close(); } }, okLabel),
      h('button', { class: 'btn btn-plain', style: 'width:100%;margin-top:6px', onclick: () => s.close() }, 'Huỷ'),
    ), { onClose: () => finish(false) });
  });
}

// Chạm ra ngoài khi bàn phím đang mở (iPhone) chỉ để ẩn bàn phím → không đóng hộp, không mất chữ đang gõ
function keepTyping(field, focused) {
  if (focused !== field && document.activeElement !== field) return false;
  field.blur();
  return true;
}

export function promptBox(title, value = '', okLabel = 'Lưu') {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const input = h('input', { value, style: 'width:100%', enterkeyhint: 'done' });
    const ok = () => { finish(input.value.trim()); s.close(); };
    // Phím Enter / "Xong" trên bàn phím cũng lưu
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ok(); } };
    const s = sheet(title, h('div', {},
      h('div', { class: 'field' }, input),
      h('button', { class: 'btn btn-primary', style: 'width:100%;margin-top:12px', onclick: ok }, okLabel),
    ), { onClose: () => finish(null), onBackdrop: (f) => keepTyping(input, f) });
    setTimeout(() => input.focus(), 250);
  });
}

export function textBox(title, value = '', okLabel = 'Lưu', hint = '') {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const area = h('textarea', { rows: 6, maxlength: 5000, placeholder: 'Viết ghi chú…',
      style: 'width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-size:16px;line-height:1.5;resize:vertical' });
    area.value = value;
    const s = sheet(title, h('div', {},
      hint ? h('div', { class: 'muted small', style: 'margin:-6px 0 10px' }, hint) : null,
      area,
      h('button', { class: 'btn btn-primary', style: 'width:100%;margin-top:12px', onclick: () => { finish(area.value.trim()); s.close(); } }, okLabel),
    ), { onClose: () => finish(null), onBackdrop: (f) => keepTyping(area, f) });
    setTimeout(() => area.focus(), 250);
  });
}

// ===== Cài đặt (lưu trên máy) =====
const DEFAULTS = {
  theme: 'white', autoTheme: true, dayTheme: 'white', nightTheme: 'warm', nightStart: 19, dayStart: 6,
  font: 'times', fontSize: 20, lineHeight: 1.6, paraSpace: 1.1, margin: 34, vpad: 40, align: 'left', indent: false,
  warmth: 0, dim: 0, swipeReverse: false, immersive: false,
  goal: 20, eyeBreak: true, keepAwake: true, proxyOK: false, tocIcon: 'sparkle',
};
// Kiểm tra từng cài đặt: chỉ nhận khoá đã biết, đúng kiểu, trong khoảng hợp lệ.
// (Giá trị lạ từ file sao lưu hay localStorage bị bỏ qua → không thể chèn CSS/HTML.)
const NUM = {
  nightStart: [0, 23, true], dayStart: [0, 23, true], fontSize: [10, 60, false], lineHeight: [1, 3, false],
  paraSpace: [0, 3, false], margin: [0, 100, false], vpad: [0, 120, false], warmth: [0, 1, false], dim: [0, 1, false], goal: [1, 600, true],
};
const BOOL = ['autoTheme', 'indent', 'swipeReverse', 'immersive', 'eyeBreak', 'keepAwake', 'proxyOK'];
export function sanitizePrefs(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  const themeIds = THEMES.map((t) => t.id);
  for (const k of Object.keys(input)) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, k)) continue;
    const v = input[k];
    if (k in NUM) {
      const [lo, hi, int] = NUM[k];
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      out[k] = Math.min(hi, Math.max(lo, int ? Math.round(v) : v));
    } else if (BOOL.includes(k)) {
      if (typeof v === 'boolean') out[k] = v;
    } else if (k === 'theme' || k === 'dayTheme' || k === 'nightTheme') {
      if (themeIds.includes(v)) out[k] = v;
    } else if (k === 'font') {
      if (FONTS.some((f) => f.id === v)) out[k] = v;
    } else if (k === 'align') {
      if (v === 'left' || v === 'justify') out[k] = v;
    } else if (k === 'tocIcon') {
      if (['sparkle', 'book', 'flame', 'moon', 'heart', 'butterfly', 'bunny'].includes(v)) out[k] = v;
    }
  }
  return out;
}

let cache;
export const prefs = {
  get() {
    if (!cache) {
      try { cache = { ...DEFAULTS, ...sanitizePrefs(JSON.parse(localStorage.getItem('prefs') || '{}')) }; }
      catch { cache = { ...DEFAULTS }; }
    }
    return cache;
  },
  set(patch) {
    cache = { ...prefs.get(), ...sanitizePrefs(patch) };
    try { localStorage.setItem('prefs', JSON.stringify(cache)); } catch {}
    window.dispatchEvent(new CustomEvent('prefs'));
  },
};

export const THEMES = [
  { id: 'white', name: 'Trắng', bg: '#ffffff', fg: '#1d1d1d', dark: false },
  { id: 'paper', name: 'Giấy', bg: '#f6efdf', fg: '#3e3326', dark: false },
  { id: 'green', name: 'Xanh dịu', bg: '#e4eddc', fg: '#2d3a2a', dark: false },
  { id: 'night', name: 'Đêm', bg: '#1f1f21', fg: '#c4c4c6', dark: true },
  { id: 'warm', name: 'Đêm ấm', bg: '#1c1a17', fg: '#cbb99b', dark: true },
  { id: 'black', name: 'Đen', bg: '#000000', fg: '#8e8e8e', dark: true },
];

export const FONTS = [
  { id: 'times', name: 'Times New Roman', css: '"Times New Roman", Times, serif' },
  { id: 'charter', name: 'Charter', css: 'Charter, "Bitstream Charter", Georgia, serif' },
  { id: 'georgia', name: 'Georgia', css: 'Georgia, serif' },
  { id: 'palatino', name: 'Palatino', css: 'Palatino, "Palatino Linotype", serif' },
  { id: 'newyork', name: 'New York', css: 'ui-serif, "New York", Georgia, serif' },
  { id: 'sans', name: 'San Francisco', css: '-apple-system, "SF Pro Text", "Helvetica Neue", sans-serif' },
];

export function currentTheme(p = prefs.get(), date = new Date()) {
  let id = p.theme;
  if (p.autoTheme) {
    const hr = date.getHours();
    const day = p.dayStart < p.nightStart ? hr >= p.dayStart && hr < p.nightStart : !(hr >= p.nightStart && hr < p.dayStart);
    id = day ? p.dayTheme : p.nightTheme;
  }
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function themeDots(selected, onPick, list = THEMES) {
  return h('div', { class: 'theme-dots' }, list.map((t) =>
    h('button', { class: 'theme-dot' + (t.id === selected ? ' sel' : ''), onclick: () => onPick(t.id) },
      h('i', { style: `background:${t.bg};color:${t.fg}` }, 'Aa'), t.name)
  ));
}

export function switchEl(checked, onChange) {
  const input = h('input', { type: 'checkbox' });
  input.checked = !!checked;
  input.onchange = () => onChange(input.checked);
  return h('label', { class: 'switch' }, input, h('span'));
}

export function stepper(value, fmt, onStep) {
  const b = h('b', {}, fmt(value));
  let v = value;
  const step = (d) => { v = onStep(v, d); b.textContent = fmt(v); };
  return h('span', { class: 'stepper' },
    h('button', { onclick: () => step(-1) }, '−'), b, h('button', { onclick: () => step(1) }, '+'));
}

export function fmtDuration(sec) {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`;
}

export function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
