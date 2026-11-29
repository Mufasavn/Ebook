import { db } from './db.js';
import { dailyTotals, currentStreak, longestStreak, dayKey } from './stats.js';
import { h, prefs, stepper, fmtDuration } from './util.js';

let year = new Date().getFullYear();

export async function renderHabit(view, ctx) {
  const sessions = await db.all('sessions');
  const books = await db.all('books');
  const p = prefs.get();
  const goal = p.goal * 60;
  const daily = dailyTotals(sessions);
  const todaySec = daily.get(dayKey(Date.now())) || 0;
  const frac = Math.min(1, todaySec / goal);
  const R = 52, C = 2 * Math.PI * R;

  const today = h('div', { class: 'card today' },
    h('div', { class: 'ring', html: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="60" cy="60" r="${R}" fill="none" stroke="var(--flame)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg>` },
      h('div', { class: 'c' }, h('b', {}, Math.floor(todaySec / 60)), h('span', { class: 'muted small' }, `/ ${p.goal} phút`))),
    h('div', { style: 'flex:1' },
      h('div', { style: 'font-weight:700;font-size:17px' }, 'Hôm nay'),
      h('div', { class: 'small', style: `margin:6px 0 10px;color:${frac >= 1 ? 'var(--good)' : 'var(--muted)'}` },
        frac >= 1 ? 'Hoàn thành mục tiêu! 🎉' : `Còn ${Math.max(0, Math.ceil((goal - todaySec) / 60))} phút để giữ chuỗi ngày đọc 🔥`),
      h('div', { class: 'small muted', style: 'margin-bottom:4px' }, 'Mục tiêu mỗi ngày'),
      stepper(p.goal, (v) => v + ' phút', (v, d) => { const n = Math.min(180, Math.max(5, v + d * 5)); prefs.set({ goal: n }); setTimeout(() => ctx.refresh(), 0); return n; })));

  const streak = h('div', { class: 'tiles' },
    h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '🔥'), h('b', {}, currentStreak(daily, goal)), h('span', { class: 'muted small' }, 'ngày liên tiếp')),
    h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '🏆'), h('b', {}, longestStreak(daily, goal)), h('span', { class: 'muted small' }, 'kỷ lục chuỗi ngày')));

  // 7 ngày
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push(d); }
  const maxMin = Math.max(p.goal * 1.3, ...days.map((d) => (daily.get(d.getTime()) || 0) / 60));
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const week = h('div', { class: 'card', style: 'margin-top:12px' },
    h('div', { style: 'font-weight:700;margin-bottom:8px' }, '7 ngày qua'),
    h('div', { class: 'bars' },
      h('div', { class: 'goal', style: `bottom:${22 + (p.goal / maxMin) * 100}px` }),
      days.map((d) => {
        const m = (daily.get(d.getTime()) || 0) / 60;
        return h('div', { class: 'b' }, h('span', {}, m >= 1 ? Math.round(m) : ''), h('i', { class: m >= p.goal ? 'ok' : '', style: `height:${(m / maxMin) * 100}px` }), WD[d.getDay()]);
      })));

  // Năm
  const years = [...new Set([new Date().getFullYear(), ...sessions.map((s) => new Date(s.date).getFullYear())])].sort((a, b) => b - a);
  const inYear = sessions.filter((s) => new Date(s.date).getFullYear() === year);
  const total = inYear.reduce((a, s) => a + s.seconds, 0);
  const dayEntries = [...daily.entries()].filter(([k]) => new Date(k).getFullYear() === year);
  const daysRead = dayEntries.filter(([, v]) => v > 0).length;
  const daysGoal = dayEntries.filter(([, v]) => v >= goal).length;
  const finished = books.filter((b) => b.finishedAt && new Date(b.finishedAt).getFullYear() === year).length;
  const months = Array.from({ length: 12 }, (_, m) => inYear.filter((s) => new Date(s.date).getMonth() === m).reduce((a, s) => a + s.seconds, 0) / 3600);
  const maxH = Math.max(1, ...months);

  const yearSel = h('select', { style: 'background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px', onchange: (e) => { year = +e.target.value; ctx.refresh(); } },
    years.map((y) => { const o = h('option', { value: y }, y); if (y === year) o.selected = true; return o; }));

  // Lịch đọc (heatmap)
  const heat = h('div', { class: 'heat' });
  const start = new Date(year, 0, 1);
  const offset = (start.getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) heat.append(h('i', { style: 'visibility:hidden' }));
  for (let d = new Date(start); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
    const v = daily.get(d.getTime()) || 0;
    heat.append(h('i', { style: v > 0 ? `background:color-mix(in srgb, var(--flame) ${Math.round(25 + 75 * Math.min(1, v / goal))}%, transparent)` : '' }));
  }

  const byBook = new Map();
  for (const s of inYear) byBook.set(s.title, (byBook.get(s.title) || 0) + s.seconds);
  const top = [...byBook.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  view.replaceChildren(...[
    h('h1', { class: 'page-title' }, 'Thói quen đọc'),
    today, streak, week,
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, h('div', { class: 'section-title' }, 'Thống kê năm'), yearSel),
    h('div', { class: 'tiles', style: 'margin-top:0' },
      h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '⏱'), h('b', {}, total < 3600 ? Math.round(total / 60) + '′' : (total / 3600).toLocaleString('vi-VN', { maximumFractionDigits: 1 })), h('span', { class: 'muted small' }, total < 3600 ? 'phút đọc' : 'giờ đọc')),
      h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '📚'), h('b', {}, finished), h('span', { class: 'muted small' }, 'cuốn đã đọc xong')),
      h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '📅'), h('b', {}, daysRead), h('span', { class: 'muted small' }, 'ngày có đọc sách')),
      h('div', { class: 'card tile' }, h('span', { class: 'ic' }, '🎯'), h('b', {}, daysGoal), h('span', { class: 'muted small' }, 'ngày đạt mục tiêu'))),
    h('div', { class: 'card', style: 'margin-top:12px' },
      h('div', { style: 'font-weight:700;margin-bottom:8px' }, 'Số giờ đọc theo tháng'),
      h('div', { class: 'bars', style: 'gap:4px' }, months.map((v, i) =>
        h('div', { class: 'b' }, h('span', {}, v >= 0.1 ? v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : ''), h('i', { class: 'ok', style: `height:${(v / maxH) * 100}px` }), 'T' + (i + 1))))),
    h('div', { class: 'card', style: 'margin-top:12px' },
      h('div', { style: 'font-weight:700;margin-bottom:10px' }, `Lịch đọc sách ${year}`),
      heat,
      h('div', { class: 'muted small', style: 'margin-top:8px' }, 'Ô càng đậm là ngày đọc càng nhiều.')),
    top.length ? h('div', { class: 'card', style: 'margin-top:12px' },
      h('div', { style: 'font-weight:700;margin-bottom:6px' }, 'Đọc nhiều nhất'),
      top.map(([t, s]) => h('div', { style: 'display:flex;justify-content:space-between;gap:10px;padding:6px 0' },
        h('span', { style: 'font-family:var(--serif);overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, t),
        h('span', { class: 'muted small', style: 'white-space:nowrap' }, fmtDuration(s))))) : null,
  ].filter(Boolean));
}
