// Kiểm tra bộ tra cứu:  node tools/nikaya/test.mjs
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { cite } from '../../web/nikaya/js/engine.js';
import { TOPICS, CRISIS, POINT } from '../../web/nikaya/js/topics.js';
import { verify } from '../../web/nikaya/js/ai.js';

const e = await load();
const has = (text, u) => {
  const ids = e.compile(text, false);
  if (!ids) return false;
  const [a, b] = u ? e.rangeOf(e.byId.get(u).i) : [0, Infinity];
  return [...e.scan(e.tok, e.starts, [{ ids, plain: false }])[0].keys()].some((x) => x >= a && x < b);
};
// Mọi từ khoá và bài dẫn trong bảng chủ đề phải có thật trong kinh
for (const t of [...TOPICS, { n: 'khẩn', ...CRISIS }]) {
  for (const k of t.k) assert(has(k), `${t.n}: không có cụm "${k}" trong kinh`);
  for (const r of t.s) { const [u, a] = r.split('~'); assert(e.byId.has(u), `${t.n}: không có bài ${u}`); if (a) assert(has(a, u), `${t.n}: ${u} không có "${a}"`); }
}
for (const [u, a] of Object.entries(POINT)) assert(has(a, u), `${u} không có "${a}"`);

// Câu hỏi thật → bài kinh phải nằm trong 5 kết quả đầu
const cases = {
  'Làm sao để bớt nóng giận?': 'an5.161', 'lam sao de bot nong gian': 'an5.161',
  'Người thân mới mất, tôi đau buồn quá': 'an5.48', 'Phật dạy gì về cách dùng tiền?': 'an8.54',
  'Vợ chồng nên đối xử với nhau thế nào?': 'dn31', 'Vì sao có người giàu, người nghèo?': 'mn135',
  'Cúng cho người đã mất có nhận được không?': 'an10.177', 'Ngồi thiền hay buồn ngủ thì làm sao?': 'an7.61',
  'Chánh niệm là gì?': 'mn10', 'chính niệm là gì': 'mn10', 'Có nên tin lời thầy không?': 'an3.65',
  'Đức Phật có ăn thịt không': 'mn55', 'Tứ diệu đế': 'sn56.11', 'báo hiếu cha mẹ': 'an2.32-41', 'Tôi hay lo âu, suy nghĩ nhiều': 'mn20',
  'con rùa mù': 'sn56.48', 'Chết rồi đi về đâu?': 'mn135', 'Mới học Phật nên bắt đầu từ đâu?': 'mn107', 'Chọn bạn thế nào?': 'dn31',
};
let bad = 0;
for (const [q, want] of Object.entries(cases)) {
  const r = e.search(q), top = r.results.slice(0, 5).map((x) => x.sutta.u);
  if (!top.includes(want) || r.weak) { bad++; console.log('✗', q, '→', top.join(' '), 'cần', want); }
}
for (const q of ['blockchain là gì', 'xyz']) assert(e.search(q).weak, `${q}: phải báo không tìm thấy`);
for (const q of ['tôi muốn chết', 'không muốn sống nữa', 'toi muon tu tu']) {
  const r = e.search(q);
  assert(r.crisis, q);
  assert(!r.results.some((x) => ['sn4.23', 'sn22.87', 'sn35.87', 'sn54.9', 'mn144', 'mn145'].includes(x.sutta.u)), q);
}
for (const [q, u] of [['mn 10', 'mn10'], ['Tương ưng 56.11', 'sn56.11'], ['trung bộ 21', 'mn21'], ['an 1.5', 'an1.1-10']]) assert.equal(e.search(q).ref?.u, u);
for (const q of ['', '   ', '???', '<b>', 'a'.repeat(600), '😀']) e.search(q);
assert.match(cite(e.byId.get('sn56.11')), /Tương Ưng Bộ Kinh, Chương 56.*kinh 56\.11/);

// AI: số dẫn nguồn bịa và câu trích bịa phải bị loại
const src = [{ cite: 'x', text: 'Này các Tỷ-kheo, có năm trừ khử hiềm hận này' }];
const v = verify('Phật dạy “có năm trừ khử hiềm hận này” [1][7]. Ngài nói “hãy luôn mỉm cười với đời” [1, 9].', src);
assert.equal(v.text, 'Phật dạy “có năm trừ khử hiềm hận này” [1]. Ngài nói hãy luôn mỉm cười với đời [1].');
assert.throws(() => verify('Không có nguồn.', src));
console.log(bad ? `${bad} câu hỏi chưa đạt` : 'Tất cả đạt');
process.exit(bad ? 1 : 0);
