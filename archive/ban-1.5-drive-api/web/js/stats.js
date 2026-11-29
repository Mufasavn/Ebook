import { db } from './db.js';

export const dayKey = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

export async function addSession(seconds, book) {
  if (seconds < 1) return;
  await db.put('sessions', { date: Date.now(), seconds, bookId: book.id, title: book.title });
}

export function dailyTotals(sessions) {
  const m = new Map();
  for (const s of sessions) { const k = dayKey(s.date); m.set(k, (m.get(k) || 0) + s.seconds); }
  return m;
}

const prevDay = (k) => { const d = new Date(k); d.setDate(d.getDate() - 1); return d.getTime(); };
const nextDay = (k) => { const d = new Date(k); d.setDate(d.getDate() + 1); return d.getTime(); };

export function currentStreak(daily, goalSec) {
  let k = dayKey(Date.now());
  if ((daily.get(k) || 0) < goalSec) k = prevDay(k); // hôm nay chưa đạt → tính tới hôm qua
  let n = 0;
  while ((daily.get(k) || 0) >= goalSec) { n++; k = prevDay(k); }
  return n;
}

export function longestStreak(daily, goalSec) {
  const days = [...daily.entries()].filter(([, v]) => v >= goalSec).map(([k]) => k).sort((a, b) => a - b);
  let best = 0, cur = 0, prev = null;
  for (const d of days) {
    cur = prev != null && nextDay(prev) === d ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

export async function todaySeconds() {
  const all = await db.all('sessions');
  const k = dayKey(Date.now());
  return all.filter((s) => dayKey(s.date) === k).reduce((a, s) => a + s.seconds, 0);
}
