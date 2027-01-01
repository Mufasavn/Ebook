// Kiểm tra bộ tra cứu:  node tools/nikaya/test.mjs
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { cite } from '../../web/nikaya/js/engine.js';
import { TOPICS, CRISIS, POINT } from '../../web/nikaya/js/topics.js';
import { GLOSSARY } from '../../web/nikaya/js/glossary.js';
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

// Tiểu Bộ nhập từ budsas: đủ mục, không lặp tên do đọc nhầm tiêu đề
const kn = (k) => e.suttas.filter((s) => new RegExp(`^${k}\\d`).test(s.u));
for (const [k, n] of [['dhp', 26], ['ud', 80], ['it', 112], ['snp', 72], ['thig', 73], ['ja', 120]]) assert.equal(kn(k).length, n, k);
assert.equal(new Set(e.suttas.map((s) => s.u)).size, e.suttas.length, 'mã bài bị trùng');
assert.equal(kn('thag').filter((s) => s.t.includes('Uruvelà Kassapa')).length, 1);

// Giải nghĩa: mỗi cách viết phải có trong kinh, không trùng mục, cụm dài thắng cụm ngắn
const seen = new Map();
for (const [names, text, pali] of GLOSSARY) {
  assert(text && pali, names);
  for (const n of names.replace('*', '').split('|')) {
    assert(has(n), `giải nghĩa: "${n}" không có trong kinh`);
    const k = e.compile(n, false).join(); assert(!seen.has(k), `giải nghĩa trùng: ${n} / ${seen.get(k)}`); seen.set(k, n);
  }
}
const gl = (t) => e.gloss(t).map(([a, b]) => t.slice(a, b));
assert.deepEqual(gl('sống không phóng dật, như lý tác ý'), ['không phóng dật', 'như lý tác ý']);
assert.equal(e.glossFor('trao hoi la gi').length, 1);

// Câu hỏi thật → bài kinh phải nằm trong 5 kết quả đầu
const cases = {
  'Làm sao để bớt nóng giận?': 'an5.161', 'lam sao de bot nong gian': 'an5.161',
  'Người thân mới mất, tôi đau buồn quá': 'an5.48', 'Phật dạy gì về cách dùng tiền?': 'an8.54',
  'Vợ chồng nên đối xử với nhau thế nào?': 'dn31', 'Vì sao có người giàu, người nghèo?': 'mn135',
  'Cúng cho người đã mất có nhận được không?': 'an10.177', 'Ngồi thiền hay buồn ngủ thì làm sao?': 'an7.61',
  'Chánh niệm là gì?': 'mn10', 'chính niệm là gì': 'mn10', 'Có nên tin lời thầy không?': 'an3.65',
  'Đức Phật có ăn thịt không': 'mn55', 'Tứ diệu đế': 'sn56.11', 'báo hiếu cha mẹ': 'an2.32-41', 'Tôi hay lo âu, suy nghĩ nhiều': 'mn20',
  'con rùa mù': 'sn56.48', 'Chết rồi đi về đâu?': 'mn135', 'Mới học Phật nên bắt đầu từ đâu?': 'mn107', 'Chọn bạn thế nào?': 'dn31',
  // tình yêu, chia ly
  'Tôi vừa chia tay người yêu, đau khổ quá': 'mn87', 'that tinh buon qua': 'mn87', 'Làm sao để quên người yêu cũ?': 'sn42.11', 'Người yêu cũ lấy chồng': 'sn42.11',
  'Yêu đơn phương thì phải làm sao?': 'sn42.11', 'bị người yêu bỏ rơi': 'mn87', 'níu kéo người yêu': 'mn87', 'Vợ chồng ly hôn, tôi rất đau lòng': 'mn87',
  'Vì sao yêu lại khổ?': 'mn87', 'Ghen tuông trong tình yêu': 'an4.200', 'Người yêu phản bội tôi': 'an5.174', 'Chồng tôi ngoại tình': 'sn55.7',
  'Phải xa người mình thương': 'sn15.3', 'Yêu xa nhớ nhung': 'an5.57', 'ái biệt ly khổ': 'sn56.11', 'Sợ mất người mình yêu': 'an5.57', 'chia ly': 'sn15.3',
  'Làm sao để tình yêu bền lâu?': 'an4.55', 'Chọn người yêu thế nào?': 'an4.55', 'duyên nợ vợ chồng': 'an4.55', 'Vợ chồng có gặp lại nhau kiếp sau không?': 'an4.55',
  'Mẹ tôi mới mất, tôi nhớ mẹ quá': 'an5.48', 'Con tôi mất, tôi không chịu nổi': 'thig63', 'Vợ tôi qua đời': 'an5.48', 'cháu tôi mất': 'ud8.8', 'Vì sao yêu thì sầu lo sợ hãi': 'dhp16', 'do ái sinh sầu ưu': 'dhp16', 'chó của tôi chết, tôi buồn': 'an5.48',
};
let bad = 0;
for (const [q, want] of Object.entries(cases)) {
  const r = e.search(q), top = r.results.slice(0, 5).map((x) => x.sutta.u);
  if (!top.includes(want) || r.weak) { bad++; console.log('✗', q, '→', top.join(' '), 'cần', want); }
}
for (const q of ['blockchain là gì', 'xyz']) assert(e.search(q).weak, `${q}: phải báo không tìm thấy`);
for (const q of ['tôi muốn chết', 'không muốn sống nữa', 'toi muon tu tu', 'Chia tay rồi tôi không muốn sống nữa']) {
  const r = e.search(q);
  assert(r.crisis, q);
  assert(!r.results.some((x) => ['sn4.23', 'sn22.87', 'sn35.87', 'sn54.9', 'mn144', 'mn145'].includes(x.sutta.u)), q);
}
for (const [q, u] of [['mn 10', 'mn10'], ['Tương ưng 56.11', 'sn56.11'], ['trung bộ 21', 'mn21'], ['an 1.5', 'an1.1-10'], ['Pháp cú 212', 'dhp16'], ['kinh pháp cú kệ số 5', 'dhp1'], ['phật tự thuyết 8.8', 'ud8.8'], ['trưởng lão ni kệ 63', 'thig63']]) assert.equal(e.search(q).ref?.u, u);
for (const q of ['', '   ', '???', '<b>', 'a'.repeat(600), '😀']) e.search(q);
assert.match(cite(e.byId.get('sn56.11')), /Tương Ưng Bộ Kinh, Chương 56.*kinh 56\.11/);

assert.match(cite(e.byId.get('dhp16'), ['> 210. “Chớ', '> 211. “Do']), /Tiểu Bộ Kinh, Pháp Cú, kệ 210–211/);

// AI: số dẫn nguồn bịa và câu trích bịa phải bị loại
const src = [{ cite: 'x', text: 'Này các Tỷ-kheo, có năm trừ khử hiềm hận này' }];
const v = verify('Phật dạy “có năm trừ khử hiềm hận này” [1][7]. Ngài nói “hãy luôn mỉm cười với đời” [1, 9].', src);
assert.equal(v.text, 'Phật dạy “có năm trừ khử hiềm hận này” [1]. Ngài nói hãy luôn mỉm cười với đời [1].');
assert.throws(() => verify('Không có nguồn.', src));
console.log(bad ? `${bad} câu hỏi chưa đạt` : 'Tất cả đạt');
process.exit(bad ? 1 : 0);
