import { Engine, bare, BOOKS, cite, place, title, code, translator } from './engine.js';
import * as AI from './ai.js';
import { clean } from './guard.js';
import { GLOSSARY } from './glossary.js';
import { ANSWERS } from './answers.js';
import { CLARIFY, LINKS, dailyVerse } from './guide.js';

const view = document.getElementById('view');
const VERSION = '2.0';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMark = (x) => !!x && typeof x === 'object' && typeof x.u === 'string' && (x.whole === true || [x.a, x.b].every(Number.isInteger)) && (x.note === undefined || typeof x.note === 'string') && (x.in === undefined || Array.isArray(x.in));
const isText = (v) => typeof v === 'string', texts = (v) => Array.isArray(v) && v.every(isText);
const FORM = {
  saved: Array.isArray, recent: texts, books: texts, key: isText, gloss: (v) => typeof v === 'boolean', theme: (v) => ['auto', 'light', 'dark'].includes(v),
  fs: (v) => v >= 10 && v <= 60, reading: (v) => v === null || (typeof v.u === 'string' && Number.isInteger(v.p)),
};
const store = {
  // dữ liệu sai kiểu (hỏng, hoặc bị sửa từ nơi khác) thì dùng mặc định, và giữ lại một bản để còn cứu được
  get(k, d) {
    let raw = null;
    try {
      raw = localStorage.getItem('nikaya.' + k);
      if (raw === null) return d;
      const v = JSON.parse(raw);
      if (FORM[k](v)) {
        const ok = k === 'saved' ? v.filter(isMark) : v;
        if (ok !== v && ok.length !== v.length) localStorage.setItem('nikaya.hong.' + k, raw);
        return ok;
      }
    } catch { /* hỏng */ }
    try { if (raw) localStorage.setItem('nikaya.hong.' + k, raw); } catch { /* đầy */ }
    return d;
  },
  set(k, v) { try { localStorage.setItem('nikaya.' + k, JSON.stringify(v)); return true; } catch { toast('Máy không cho lưu dữ liệu'); return false; } },
};
let E = null, last = null, aiJob = null, tempKey = '';
const getKey = () => tempKey || store.get('key', '');

// ── Tiện ích ──
let tt;
const toastEl = document.getElementById('toast'), sheet = document.getElementById('sheet');
function openSheet(html) { document.body.append(toastEl); sheet.innerHTML = html; sheet.showModal(); }
function toast(msg) {
  const t = toastEl;
  (sheet.open ? sheet : document.body).append(t);      // tấm trượt đang mở nằm trên mọi thứ khác
  t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const a = document.createElement('textarea');
    a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a);
    a.select(); document.execCommand('copy'); a.remove();
  }
  toast('Đã chép, kèm nguồn');
}
const dark = matchMedia('(prefers-color-scheme: dark)');
function applyLook() {
  const t = store.get('theme', 'auto');
  const isDark = t === 'dark' || (t === 'auto' && dark.matches);
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--fs', store.get('fs', 19) + 'px');
  document.querySelector('meta[name=theme-color]').content = isDark ? '#101714' : '#f3f6f1';
}
dark.addEventListener('change', applyLook);

/** Nhớ từ khó đã gạch chân: từ thường gặp một lần mỗi bài, từ khác nhắc lại sau vài đoạn */
function glossMemo() {
  const at = new Map();
  let n = 0;
  return { next: () => n++, ok(g) {
    const last = at.get(g);
    if (last !== undefined && (GLOSSARY[g][0][0] === '*' || n - last < 8)) return false;
    at.set(g, n); return true;
  } };
}
/** Một đoạn kinh → HTML: tô cụm từ tìm thấy, gạch chấm dưới từ khó */
function para(text, terms, attr = '', here = false, memo = null) {
  const head = text.startsWith('# '), verse = text.startsWith('> ');
  const t = head || verse ? text.slice(2) : text;
  const marks = terms?.length ? E.marks(t, terms) : [];
  memo?.next();
  const gloss = memo && !head && store.get('gloss', true) ? E.gloss(t).filter((x) => memo.ok(x[2])) : [];
  const cuts = [...new Set([0, t.length, ...marks.flat(), ...gloss.flatMap((x) => x.slice(0, 2))])].sort((a, b) => a - b);
  let out = '';
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    let h = esc(t.slice(a, b));
    if (marks.some((m) => a >= m[0] && b <= m[1])) h = `<mark>${h}</mark>`;
    const g = gloss.find((x) => a >= x[0] && b <= x[1]);
    out += g ? `<span class="g" data-g="${g[2]}"${a === g[0] ? ' role="button" tabindex="0"' : ''}>${h}</span>` : h;
  }
  const cls = [verse && 'verse', here && 'here'].filter(Boolean).join(' ');
  const at2 = `${cls ? ` class="${cls}"` : ''} ${attr}`;
  return head ? `<h3${at2}>${out}</h3>` : verse ? `<p${at2}>${out}</p>` : `<p${at2}>${out.replace(/\n/g, '<br>')}</p>`;
}
const plainText = (ps) => ps.map((p) => p.replace(/^(# |> )/, '')).join('\n');
const go = (u, p) => `#/doc/${u}${p === undefined ? '' : '/' + p}`;
const askHref = (q) => '#/hoi/' + encodeURIComponent(q);

// ── Trang hỏi ──
const SAMPLES = [
  ['Tâm trạng', ['Làm sao để bớt nóng giận?', 'Người thân mới mất, tôi đau buồn quá', 'Tôi hay lo âu, suy nghĩ nhiều']],
  ['Tình yêu, chia ly', ['Vừa chia tay, làm sao để nguôi ngoai?', 'Vì sao yêu lại khổ?', 'Làm sao để tình yêu bền lâu?', 'Phải xa người mình thương']],
  ['Gia đình, công việc', ['Vợ chồng nên đối xử với nhau thế nào?', 'Phật dạy gì về cách dùng tiền?', 'Chọn bạn thế nào?']],
  ['Nghiệp và sanh tử', ['Vì sao có người giàu, người nghèo?', 'Chết rồi đi về đâu?', 'Cúng cho người đã mất có nhận được không?']],
  ['Tu tập', ['Mới học Phật nên bắt đầu từ đâu?', 'Ngồi thiền hay buồn ngủ thì làm sao?', 'Chánh niệm là gì?']],
];
function askBox(q = '', slim = false) {
  return `<form class="ask ${slim ? 'slim' : ''}" role="search">
    <textarea rows="1" maxlength="500" enterkeyhint="search" aria-label="Câu hỏi hoặc từ cần tra" placeholder="Viết câu hỏi, nỗi băn khoăn, hoặc một từ cần tra">${esc(q)}</textarea>
    <div class="row">${q ? '<button type="button" class="clear" data-act="clear">Xoá</button>' : ''}<button class="btn">Tìm trong kinh</button></div></form>`;
}
function wireAsk() {
  const f = view.querySelector('.ask'), t = f.querySelector('textarea');
  const grow = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  const send = () => {
    const q = t.value.trim().replace(/\s+/g, ' ');
    if (!q) { t.focus(); return; }
    t.blur();
    const h = askHref(q);
    if (location.hash === h) route(); else location.hash = h;
  };
  t.addEventListener('input', grow); grow();
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  f.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  f.querySelector('[data-act=clear]')?.addEventListener('click', () => { t.value = ''; grow(); t.focus(); });
}
function home() {
  const recent = store.get('recent', []), reading = store.get('reading', null);
  const rs = reading && E.byId.get(reading.u);
  view.innerHTML = `<h1>Bạn đang băn khoăn điều gì?</h1>
    <p class="soft" style="margin:0">Hỏi bằng lời thường ngày. App tìm lời kinh Nikaya phù hợp, trích nguyên văn bản dịch của Hòa thượng Thích Minh Châu, kèm nguồn.</p>
    ${askBox()}
    <div id="daily"></div>
    ${rs ? `<div class="group">Đọc tiếp</div><ul class="list"><li><a href="${go(rs.u, reading.p)}"><span class="grow">${esc(title(rs))}</span><span class="end">${code(rs)}</span></a></li></ul>` : ''}
    ${recent.length ? `<div class="group">Đã hỏi gần đây</div><ul class="list">${recent.slice(0, 5).map((q) => `<li><a class="q" href="${esc(askHref(q))}">${esc(q)}</a></li>`).join('')}</ul>` : ''}
    ${SAMPLES.map(([n, qs]) => `<div class="group">${n}</div><ul class="list">${qs.map((q) => `<li><a class="q" href="${esc(askHref(q))}">${esc(q)}</a></li>`).join('')}</ul>`).join('')}`;
  wireAsk();
  drawDaily();
}
let dailySkip = 0;
function drawDaily() {
  const ref = E.byRef('pháp cú ' + dailyVerse(new Date(), dailySkip));
  if (!ref) return;
  const s = ref.s, x = { u: s.u, a: ref.p, b: ref.p, ca: 0, cb: s.p[ref.p].length };
  view.querySelector('#daily').innerHTML = `<div class="group">Lời kinh hôm nay</div><article class="hit" data-x="${esc(JSON.stringify(x))}"><div class="sutta">${passageOf(x).map((p) => para(p, null, '', false, glossMemo())).join('')}</div>
    <div class="src"><span>${esc(title(s))}. ${esc(place(s, passageOf(x)))}</span></div>
    <div class="acts"><a href="${go(s.u, x.a)}">Đọc cả phẩm</a><button data-act="save"></button><button data-act="note"></button><button data-act="copy" aria-label="Chép kèm nguồn">Chép</button><button data-act="another">Kệ khác</button></div><div data-note></div></article>`;
  syncCards();
}

// ── Kết quả ──
function remember(q) { store.set('recent', [q, ...store.get('recent', []).filter((x) => x !== q)].slice(0, 20)); }
const savedKey = (x) => (x.whole ? `${x.u}:*` : `${x.u}:${x.a}:${x.b}:${x.ca}:${x.cb}`);
function passageOf(x) { const s = E.byId.get(x.u); return x.a === x.b ? [s.p[x.a].slice(x.ca, x.cb)] : s.p.slice(x.a, x.b + 1); }
const findSaved = (x) => store.get('saved', []).find((y) => savedKey(y) === savedKey(x));
const isSaved = (x) => !!findSaved(x);
const noteHtml = (x) => { const n = findSaved(x)?.note; return n ? `<div class="mynote"><b>Ghi chú của bạn</b>${esc(n)}</div>` : ''; };
const noteLabel = (x) => (findSaved(x)?.note ? 'Sửa ghi chú' : 'Ghi chú');
function copyText(x) { return `“${plainText(passageOf(x)).replace(/^—/, '')}”\n\n${cite(E.byId.get(x.u), passageOf(x))}. ${translator(E.byId.get(x.u))}.`; }

function hitCard(r, i, terms) {
  const x = r.x, s = r.sutta;
  const memo = glossMemo();
  return `<article class="hit" id="h${i + 1}" data-x="${esc(JSON.stringify(x))}">
    <div class="sutta">${x.ca ? '<span class="soft">…</span>' : ''}${passageOf(x).map((p) => para(p, r.hi || terms, '', false, memo)).join('')}</div>
    <div class="src"><b>${esc(title(s))}</b><span>${esc(place(s, passageOf(x)))} (${code(s)})</span>${s.b === 'vt' ? '<span>Luận giải của ngài Buddhaghosa, không phải lời kinh</span>' : ''}${r.key ? `<span>Bài tiêu biểu về: ${esc(r.key)}</span>` : ''}</div>
    <div class="acts"><a href="${go(s.u, x.a)}">Đọc cả bài</a><button data-act="save" aria-pressed="${isSaved(x)}">${isSaved(x) ? 'Đã lưu' : 'Lưu'}</button><button data-act="note">${noteLabel(x)}</button><button data-act="copy" aria-label="Chép kèm nguồn">Chép</button></div><div data-note>${noteHtml(x)}</div>
    ${r.like.length ? `<div class="like">Lời tương tự ở: ${r.like.slice(0, 5).map((u) => `<a href="${go(u)}">${code(E.byId.get(u))}</a>`).join('')}${r.like.length > 5 ? `và ${r.like.length - 5} bài khác` : ''}</div>` : ''}
  </article>`;
}
const CRISIS_NOTE = `<div class="note warn"><p><b>Nếu bạn đang nghĩ đến việc kết thúc đời mình hoặc làm đau chính mình, xin đừng ở một mình lúc này.</b></p>
  <p>Hãy gọi ngay cho một người thân bạn tin, hoặc gọi cấp cứu <a href="tel:115">115</a>, hoặc đến cơ sở y tế gần nhất. Cơn đau này có người giúp được bạn.</p></div>`;
const ABUSE_NOTE = `<div class="note warn"><p><b>Nếu bạn hoặc ai đó đang bị đánh đập, xâm hại: an toàn là trước hết.</b></p>
  <p>Hãy rời đến nơi an toàn, báo cho người bạn tin, và gọi công an <a href="tel:113">113</a>. Bị thương thì gọi cấp cứu <a href="tel:115">115</a>. Nếu là trẻ em, gọi tổng đài bảo vệ trẻ em <a href="tel:111">111</a>. Bị hại không phải là lỗi của bạn.</p></div>`;

function results(q, opts = {}) {
  aiJob?.abort(); aiJob = null;
  const r = E.search(q, { book: opts.book, extra: opts.extra, pick: opts.pick, limit: 40 });
  if (r.ref) { location.replace(go(r.ref.u, r.para)); return; }
  last = { q, r, book: opts.book, extra: opts.extra, pick: opts.pick, answer: opts.answer, shown: opts.answer ? 10 : 8 };
  const names = r.groups.filter((g) => !g.ai).map((g) => `<strong>${esc(g.n)}</strong>`);
  const how = r.analysis.intents.map((i) => i.n);
  const words = [...new Set(r.terms.filter((t) => t.w >= 0.7).map((t) => t.text))];
  const quiet = r.analysis.topics.length === 0;
  view.innerHTML = `${askBox(q, true)}
    ${r.crisis ? CRISIS_NOTE : ''}${r.abuse ? ABUSE_NOTE : ''}
    ${names.length && !r.crisis ? `<div class="understood">${quiet ? 'Tìm theo chữ' : 'Câu hỏi về'}: ${names.join(', ')}${how.length ? ` <span class="soft">(${how.join(', ')})</span>` : ''}
      ${r.exact ? `<div class="soft small">Cụm “${esc(q)}” có ${r.exact.times.toLocaleString('vi')} lần trong ${r.exact.suttas.toLocaleString('vi')} bài kinh.</div>` : ''}
      <details><summary>Những từ đã tìm trong kinh</summary><div class="small soft">${esc(words.join(', '))}</div></details></div>` : ''}
    ${r.weak ? `<div class="note warn"><p><b>${r.results.length ? 'Chưa thấy lời kinh trả lời rõ câu này.' : 'Không tìm thấy trong kinh.'}</b></p><p>${r.results.length ? 'Dưới đây chỉ là những đoạn có chữ gần giống, có thể không liên quan. ' : ''}Hãy thử hỏi bằng từ khác, hoặc ${store.get('key', '') ? 'bấm nhờ AI bên dưới' : 'hỏi ngắn hơn'}.</p></div>` : ''}
    <div id="gist">${gistBox(r)}</div>${clarifyBox(r)}${r.answer && clarifyBox(r) ? '' : nearBox(r)}${r.crisis || r.abuse ? '' : glossCards(q)}
    <div id="ai"></div>
    ${r.titles.length ? `<div class="group">Bài kinh có tên này</div><ul class="list">${r.titles.map((s) => `<li><a href="${go(s.u)}"><span class="grow">${esc(title(s))}</span><span class="end">${code(s)}</span></a></li>`).join('')}</ul>` : ''}
    ${r.crisis || r.abuse || (!r.results.length && !opts.book) ? '' : `<div class="filters" role="group" aria-label="Lọc theo bộ kinh">${[['', 'Tất cả'], ...Object.entries(BOOKS).map(([k, b]) => [k, b.abbr])].map(([k, n]) => `<button data-book="${k}" aria-pressed="${(opts.book || '') === k}">${n}</button>`).join('')}</div>`}
    ${!r.results.length && opts.book ? '<p class="soft">Bộ này không có đoạn nào phù hợp.</p>' : ''}
    <div id="hits"></div><div id="tail"></div>`;
  wireAsk();
  const on = view.querySelector('.filters [aria-pressed=true]');
  if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 60;
  drawHits(0);
  aiPanel();
}
const sameAsk = (r) => r.abuse || bare(r.answer.q).toLowerCase() === bare(r.analysis.q).toLowerCase();
const gistBox = (r) => (r.answer ? `<div class="gist">${sameAsk(r) ? '' : `<p class="small soft">App hiểu bạn hỏi: “${esc(r.answer.q)}”</p>`}<b>Ý chính</b><p>${esc(r.answer.gist)}</p><span class="small soft">App tóm lược, không phải lời kinh. Xin đọc các đoạn kinh bên dưới.</span></div>` : '');
/** Những câu gần nghĩa đã có lời kinh chọn sẵn */
function nearBox(r) {
  if (!r.near?.length) return '';
  return `<div class="clarify near"><p>${r.answer ? 'Câu hỏi gần với điều này' : 'Có phải bạn muốn hỏi?'}</p><div>${r.near.map((q) => `<a href="${esc(askHref(q))}">${esc(q)}</a>`).join('')}</div></div>`;
}
/** Câu hỏi còn chung chung → hỏi lại bằng vài lựa chọn cụ thể */
function clarifyBox(r) {
  const a = r.analysis;
  if (r.crisis || r.abuse || a.topics.length !== 1 || a.words.length > 7 || a.runs.length) return '';
  const c = CLARIFY[a.topics[0].t.n];
  if (!c || c[1].some(([, q]) => q.toLowerCase() === a.q.toLowerCase())) return '';
  return `<div class="clarify"><p>${esc(c[0])} <span class="soft">Chọn để tìm sát hơn.</span></p><div>${c[1].map(([n, q]) => `<a href="${esc(askHref(q))}">${esc(n)}</a>`).join('')}</div></div>`;
}
function glossCards(q) {
  if (q.split(' ').length > 8) return '';
  return E.glossFor(q).slice(0, 2).map((g) => `<div class="note"><p><b>${esc(glossName(g))}</b>: ${esc(GLOSSARY[g][1])}</p><p class="small soft">Chú thích của app, không phải lời kinh.</p></div>`).join('');
}
const cardData = (h) => JSON.parse(h.dataset.x);
/** Nút Lưu / Ghi chú và ghi chú trên mọi thẻ khớp với dữ liệu đã lưu */
function syncCards() {
  view.querySelectorAll('.hit[data-x]').forEach((h) => {
    const x = cardData(h), on = isSaved(x), b = h.querySelector('[data-act=save]');
    b.textContent = on ? 'Đã lưu' : 'Lưu'; b.setAttribute('aria-pressed', on);
    h.querySelector('[data-act=note]').textContent = noteLabel(x);
    h.querySelector('[data-note]').innerHTML = noteHtml(x);
  });
}
function drawHits(from) {
  const { r } = last, box = view.querySelector('#hits');
  box.insertAdjacentHTML('beforeend', r.results.slice(from, last.shown).map((x, i) => {
    const k = from + i, other = r.answer && !x.answer && r.results[k - 1]?.answer;
    return (other ? '<div class="group">Lời kinh liên quan khác</div>' : '') + hitCard(x, k, r.terms);
  }).join(''));
  box.querySelectorAll('.hit').forEach((h, i) => {
    if (i < from) return;
    const t = h.querySelector('.sutta');
    if (t.scrollHeight > parseFloat(getComputedStyle(t).fontSize) * 18) {
      t.classList.add('clamp');
      t.insertAdjacentHTML('afterend', '<button class="more" data-act="open">Xem hết đoạn</button>');
      // từ khoá nằm dưới chỗ bị che: cuộn đoạn trích tới đó
      const m = t.querySelector('mark');
      if (m && m.offsetTop - t.offsetTop > t.clientHeight * 0.6) {
        const line = parseFloat(getComputedStyle(t).lineHeight), top = t.getBoundingClientRect().top;
        const want = m.getBoundingClientRect().top - top - t.clientHeight * 0.3;
        // dừng đúng đầu một dòng, không cắt ngang chữ
        const ps = [...t.children].filter((x) => x.getBoundingClientRect().top - top <= want).pop() || t.firstElementChild;
        const p0 = ps.getBoundingClientRect().top - top;
        t.scrollTop = Math.round(p0 + Math.floor((want - p0) / line) * line);
      }
    }
  });
  view.querySelector('#tail').innerHTML = (last.shown < r.results.length ? `<button class="btn quiet" data-act="next" style="width:100%">Xem thêm ${last.book === 'vt' ? 'đoạn luận' : 'lời kinh'}</button>` : '')
    + (r.treatise ? '<button class="more" data-book="vt" data-top style="width:100%;margin-top:8px">Xem Thanh Tịnh Đạo giảng về điều này</button>' : '');
}

// ── AI ──
function aiPanel() {
  const box = view.querySelector('#ai'), { r } = last;
  if (r.crisis || r.abuse || last.book) return;
  if (last.answer) { box.innerHTML = last.answer; return; }
  if (!getKey()) return;
  box.innerHTML = '<button class="btn quiet" data-act="ai" style="width:100%;margin:12px 0 0">Nhờ AI tóm tắt từ các lời kinh này</button>';
}
async function runAI() {
  if (last.r.crisis || last.r.abuse) return;
  const key = getKey(), q = last.q, job = aiJob = new AbortController();
  const live = () => aiJob === job && last?.q === q && view.querySelector('#ai');
  const say = (h) => { const b = live(); if (b) b.innerHTML = h; };
  const fail = (e) => { if (e.name !== 'AbortError') say(`<div class="note warn"><p>${esc(e instanceof AI.AIError ? e.message : 'AI gặp lỗi, hãy thử lại sau.')}</p><button class="more" data-act="ai">Thử lại</button></div>`); };
  try {
    const sent = AI.prepare(q);
    say('<div class="ai" aria-live="polite"><p class="soft" style="margin:0">AI đang tìm thêm lời kinh liên quan…</p></div>');
    if (!last.extra) {
      const { phrases: extra, pick } = await AI.expand(key, sent, job.signal, ANSWERS.map((a) => a.q[0]));
      if (!live()) return;
      if (extra.length || pick !== undefined) {       // chỉ vẽ lại danh sách đoạn kinh, không đụng tới ô hỏi người dùng có thể đang gõ
        last = { ...last, extra, pick, r: E.search(q, { extra, pick, limit: 40 }), shown: 8 };
        const gist = view.querySelector('#gist'); if (gist) gist.innerHTML = gistBox(last.r);
        view.querySelector('#hits').innerHTML = ''; drawHits(0);
      }
    }
    say('<div class="ai" aria-live="polite"><p class="soft" style="margin:0">AI đang đọc các đoạn kinh…</p></div>');
    const src = last.r.results.slice(0, 10).map((x) => ({ cite: cite(x.sutta, passageOf(x.x)), text: plainText(passageOf(x.x)) }));
    if (!src.length) throw new AI.AIError('Không có đoạn kinh nào để AI dựa vào.');
    const a = await AI.answer(key, sent, src, job.signal);
    if (!live()) return;
    if (last.shown < src.length) { const f = last.shown; last.shown = src.length; drawHits(f); }
    last.answer = `<section class="ai"><h2>AI tóm tắt</h2>${a.text.split(/\n+/).map((p) => `<p>${esc(p).replace(/\[(\d+)\]/g, '<button class="ref" data-ref="$1" aria-label="Xem đoạn kinh số $1">$1</button>')}</p>`).join('')}
      <div class="small soft">Đây là lời của AI, có thể sai. Bấm số để đọc lời kinh gốc.${a.dropped ? ` App đã bỏ ${a.dropped} đoạn không bám vào lời kinh.` : ''}</div></section>`;
    say(last.answer);
  } catch (e) { fail(e); }
}

// ── Kinh điển ──
const DESC = { dn: '34 bài kinh dài', mn: '152 bài kinh độ dài vừa', sn: 'Kinh xếp theo 56 chủ đề', an: 'Kinh xếp theo số pháp, từ một đến mười một', kn: 'Pháp Cú, Phật Tự Thuyết, Kinh Tập, kệ các Trưởng lão, Chuyện Tiền Thân…', vt: 'Ngài Buddhaghosa soạn, Ni sư Trí Hải dịch. Giảng về giới, định, tuệ' };
function browse(b, ch) {
  const all = E.suttas.filter((s) => s.b === b);
  if (!BOOKS[b]) {
    view.innerHTML = `<h1>Kinh điển</h1><p class="soft" style="margin:0 0 10px">Bản dịch của Hòa thượng Thích Minh Châu. <a class="link" href="#/tudien">Giải nghĩa từ khó</a></p>
      <ul class="list">${Object.entries(BOOKS).map(([k, x]) => `${x.treatise ? '</ul><div class="group">Luận giải (không phải lời kinh)</div><ul class="list">' : ''}<li><a href="#/kinh/${k}"><span class="grow"><b>${x.name}</b><br><span class="soft small">${DESC[k]}</span></span><span class="end">${E.suttas.filter((s) => s.b === k).length} mục</span></a></li>`).join('')}</ul>`;
    return;
  }
  const chaps = [...new Set(all.map((s) => s.c))];
  const top = (href, t) => `<div class="bar"><a href="${href}" aria-label="Quay lại">‹ Lùi</a><div class="t"></div></div><h1>${esc(t)}</h1>`;
  const row = (s) => `<li><a href="${go(s.u)}"><span class="no">${code(s).split(' ')[1]}</span><span class="grow">${esc(title(s))}</span></a></li>`;
  if (chaps.length > 1 && ch === undefined) {
    view.innerHTML = top('#/kinh', BOOKS[b].name) + `<ul class="list">${chaps.map((c, i) => `<li><a href="#/kinh/${b}/${i}"><span class="grow">${esc(c)}</span><span class="end">${all.filter((s) => s.c === c).length}</span></a></li>`).join('')}</ul>`;
    return;
  }
  const c = chaps[+ch || 0], list = chaps.length > 1 ? all.filter((s) => s.c === c) : all;
  let html = '', v = null, open = false;
  for (const s of list) {
    if (s.v !== v) { if (open) html += '</ul>'; v = s.v; html += (v ? `<div class="group">${esc(v)}</div>` : '') + '<ul class="list">'; open = true; }
    html += row(s);
  }
  view.innerHTML = top(chaps.length > 1 ? `#/kinh/${b}` : '#/kinh', chaps.length > 1 ? c : BOOKS[b].name) + html + '</ul>';
}

// ── Đọc một bài ──
function reader(u, p, back) {
  const s = E.byId.get(u);
  if (!s) { view.innerHTML = '<h1>Không có bài kinh này</h1><p><a class="link" href="#/kinh">Xem mục lục kinh điển</a></p>'; return; }
  const near = (d) => { const n = E.suttas[s.i + d]; return n && n.b === s.b ? n : null; };
  const pos = /^\d+$/.test(p ?? '') ? +p : -1;
  // đến từ kết quả tìm: tô lại từ khoá ở đoạn đó
  const hit = last?.r.results.find((r) => r.sutta === s && r.x.a === pos);
  const end = hit ? hit.x.b : pos;
  const memo = glossMemo(), whole = { u, whole: true };
  closePick();
  view.innerHTML = `<div class="bar"><button data-act="back">‹ Lùi</button><div class="t">${code(s)}</div><button data-act="small" aria-label="Chữ nhỏ hơn">A−</button><button data-act="big" aria-label="Chữ to hơn">A+</button></div>
    <div class="reader"><h1>${esc(title(s))}</h1><div class="soft">${esc(place(s))}</div>
    <div class="acts"><button data-act="keep" aria-pressed="${isSaved(whole)}">${isSaved(whole) ? 'Đã lưu bài' : 'Lưu bài'}</button><button data-act="note-whole">${findSaved(whole)?.note ? 'Sửa ghi chú' : 'Ghi chú cho bài'}</button></div><div id="wholenote">${noteHtml(whole)}</div>
    ${relatedBox(s)}
    ${s.p.length ? `<p class="small soft" style="margin:6px 0 0">Chạm vào một đoạn để lưu hoặc ghi chú đoạn đó.</p><div class="sutta">${s.p.map((t, i) => { const h = hit && i >= pos && i <= end; return para(t, h ? hit.hi || last.r.terms : null, `data-p="${i}"`, h, memo); }).join('')}</div>`
    : '<div class="note"><p>Nguồn số hoá để trống phần này, thường vì nội dung lặp lại bài trước. App không tự điền thêm.</p></div>'}
    <p class="small soft" style="margin-top:26px">${s.b === 'vt' ? 'Luận của ngài Buddhaghosa (thế kỷ V), không phải lời kinh. Trưởng lão Nanamoli dịch Pāli sang Anh, Ni sư Thích Nữ Trí Hải dịch Việt.' : 'Hòa thượng Thích Minh Châu dịch.'} Bản số hoá: ${s.f === 'b' ? 'BuddhaSasana (budsas.net)' : 'SuttaCentral'}.${s.l ? ` <a class="link" href="https://chuaphucminh.com/${esc(s.l)}/" target="_blank" rel="noopener">Xem bài này ở trang Chùa Phúc Minh</a>.` : ''}${/^th/.test(s.u) ? ' Phần văn xuôi kể tiểu sử là chú giải; các câu kệ là lời kinh.' : /^ja/.test(s.u) ? ' Đây là truyện tiền thân kể theo chú giải, không phải bài kinh.' : ''}</p>
    <div class="nextprev">${[[-1, 'Bài trước'], [1, 'Bài sau']].map(([d, n]) => near(d) ? `<a href="${go(near(d).u)}" data-replace><span>${n}</span>${esc(title(near(d)))}</a>` : '').join('')}</div></div>`;
  drawMine(u);
  const el = pos > 0 && view.querySelector(`[data-p="${pos}"]`);
  if (back !== undefined) { scrollTo(0, back); return; }      // quay lại: giữ nguyên chỗ đang đọc
  if (el) el.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
  store.set('reading', { u, p: Math.max(0, pos) });
}
let st;
addEventListener('scroll', () => {
  if (!document.body.classList.contains('reading')) return;
  clearTimeout(st);
  st = setTimeout(() => {
    const m = location.hash.match(/^#\/doc\/([^/]+)/);
    if (!m) return;
    const el = [...view.querySelectorAll('[data-p]')].find((x) => x.getBoundingClientRect().bottom > 100);
    if (el) store.set('reading', { u: m[1], p: +el.dataset.p });
  }, 400);
}, { passive: true });

const linkPara = (l) => { const i = l.head ? E.byId.get(l.vt).p.indexOf('# ' + l.head) : 0; return i > 0 ? i : undefined; };
/** Đang đọc kinh: các mục Thanh Tịnh Đạo giảng về điều này; đang đọc luận: các bài kinh liên quan */
function relatedBox(s) {
  const l = LINKS.filter((x) => (s.b === 'vt' ? x.vt === s.u : x.suttas.includes(s.u)));
  if (!l.length) return '';
  const row = (href, name, end) => `<li><a href="${href}"><span class="grow">${esc(name)}</span><span class="end">${esc(end)}</span></a></li>`;
  const html = s.b === 'vt'
    ? l.map((x) => `<div class="group">${esc(x.name)}</div><ul class="list">${x.suttas.map((u) => E.byId.get(u)).map((t) => row(go(t.u), title(t), code(t))).join('')}</ul>`).join('')
    : `<ul class="list">${l.map((x) => row(go(x.vt, linkPara(x)), x.name, code(E.byId.get(x.vt)))).join('')}</ul>`;
  return `<details class="related"><summary>${s.b === 'vt' ? 'Bài kinh liên quan' : `Thanh Tịnh Đạo giảng thêm (${l.length} mục)`}</summary>${html}</details>`;
}
/** Đánh dấu các đoạn đã lưu và hiện ghi chú ngay dưới đoạn */
function drawMine(u) {
  view.querySelectorAll('.mine').forEach((x) => x.classList.remove('mine'));
  view.querySelectorAll('.sutta .mynote').forEach((x) => x.remove());
  for (const x of store.get('saved', [])) {
    if (x.u !== u || x.whole) continue;
    for (let i = x.a; i <= x.b; i++) view.querySelector(`[data-p="${i}"]`)?.classList.add('mine');
    if (x.note) view.querySelector(`[data-p="${x.b}"]`)?.insertAdjacentHTML('afterend', noteHtml(x));
  }
}
// Chạm vào một đoạn khi đọc → thanh Lưu / Ghi chú / Chép
let picked = null;
const pickBar = document.getElementById('pick');
function closePick() { picked = null; pickBar.hidden = true; view.querySelector('.pick')?.classList.remove('pick'); }
function pick(p) {
  const same = p.classList.contains('pick');
  closePick();
  if (same) return;
  const u = decodeURIComponent(location.hash.split('/')[2]), a = +p.dataset.p, s = E.byId.get(u);
  // đoạn này nằm trong một trích đoạn đã lưu thì sửa đúng trích đoạn đó
  picked = store.get('saved', []).find((x) => x.u === u && !x.whole && a >= x.a && a <= x.b) || { u, a, b: a, ca: 0, cb: s.p[a].length };
  p.classList.add('pick');
  drawPick();
}
function drawPick() {
  pickBar.innerHTML = `<button data-pick="save">${isSaved(picked) ? 'Bỏ lưu' : 'Lưu đoạn'}</button><button data-pick="note">${noteLabel(picked)}</button><button data-pick="copy">Chép</button><button data-pick="close" aria-label="Đóng">✕</button>`;
  pickBar.hidden = false;
}
pickBar.addEventListener('click', (e) => {
  const k = e.target.closest('button')?.dataset.pick, x = picked;
  if (!k || !x) return;
  if (k === 'save') { toggle(x); drawMine(x.u); closePick(); }
  if (k === 'note') editNote(x, () => { drawMine(x.u); closePick(); });
  if (k === 'copy') { copy(copyText(x)); closePick(); }
  if (k === 'close') closePick();
});

// ── Tấm trượt: giải nghĩa từ, viết ghi chú ──
const glossName = (g) => { const n = GLOSSARY[g][0].replace('*', '').split('|')[0]; return n[0].toUpperCase() + n.slice(1); };
function showGloss(g) {
  const [names, text, pali] = GLOSSARY[g], other = names.split('|').slice(1);
  openSheet(`<h2>${esc(glossName(g))}</h2><p class="mean">${esc(text)}</p>
    <p class="small soft">${other.length ? `Cũng viết: ${esc(other.join(', '))}. ` : ''}Pāli: <i lang="pi">${esc(pali)}</i>. Chú thích của app, không phải lời kinh.</p>
    <div class="row"><a class="btn quiet" href="${esc(askHref(glossName(g)))}">Tìm trong kinh</a><button class="btn" data-close>Đóng</button></div>`);
}
function editNote(x, done) {
  const old = findSaved(x)?.note || '', s = E.byId.get(x.u);
  openSheet(`<form><h2>Ghi chú</h2><p class="small soft">${esc(title(s))} (${code(s)})${x.whole ? '' : ' – đoạn này cũng được lưu lại'}</p>
    <textarea rows="5" maxlength="5000" aria-label="Nội dung ghi chú" placeholder="Điều bạn muốn nhớ về lời kinh này">${esc(old)}</textarea>
    <div class="row">${old ? '<button type="button" class="btn quiet" data-del>Xoá ghi chú</button>' : ''}<button type="button" class="btn quiet" data-close>Huỷ</button><button class="btn">Lưu ghi chú</button></div></form>`);
  const write = (note) => {
    const list = store.get('saved', []), i = list.findIndex((y) => savedKey(y) === savedKey(x));
    const item = { ...(i < 0 ? x : list[i]), note: note || undefined };
    if (i < 0) list.unshift(item); else list[i] = item;
    if (!store.set('saved', list)) return;
    sheet.close(); toast(note ? 'Đã lưu ghi chú' : 'Đã xoá ghi chú'); done?.();
  };
  sheet.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = sheet.querySelector('textarea').value.trim();
    if (!v && !old) { sheet.querySelector('textarea').focus(); return; }
    write(v);
  });
  sheet.querySelector('[data-del]')?.addEventListener('click', () => write(''));
  const t = sheet.querySelector('textarea'); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
}
sheet.addEventListener('click', (e) => {
  // chạm ra ngoài để đóng, trừ khi đang viết dở ghi chú
  if (e.target.closest('[data-close], a') || (e.target === sheet && !sheet.querySelector('textarea'))) sheet.close();
});
function dictionary() {
  const by = (g) => glossName(g);
  const order = GLOSSARY.map((_, g) => g).sort((a, b) => by(a).localeCompare(by(b), 'vi'));
  view.innerHTML = `<div class="bar"><a href="#/kinh">‹ Lùi</a><div class="t"></div></div><h1>Giải nghĩa từ khó</h1><p class="soft" style="margin:0">Chú thích của app, không phải lời kinh.</p>
    <input id="find" type="search" aria-label="Tìm từ" placeholder="Tìm từ" autocomplete="off">
    <dl class="dict">${order.map((g) => `<div><dt>${esc(by(g))} <i lang="pi">${esc(GLOSSARY[g][2])}</i></dt><dd>${esc(GLOSSARY[g][1])}${GLOSSARY[g][0].includes('|') ? ` <span class="soft small">Cũng viết: ${esc(GLOSSARY[g][0].split('|').slice(1).join(', '))}.</span>` : ''}</dd></div>`).join('')}</dl><p id="none" class="soft" hidden>Chưa có từ này.</p>`;
  const flat = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const rows = [...view.querySelectorAll('.dict > div')].map((d, i) => [d, flat(d.textContent + ' ' + GLOSSARY[order[i]][0])]);
  view.querySelector('#find').addEventListener('input', (e) => {
    const q = flat(e.target.value.trim());
    let n = 0;
    for (const [d, t] of rows) { d.hidden = !t.includes(q); n += !d.hidden; }
    view.querySelector('#none').hidden = n > 0;
  });
}

// ── Đã lưu, sổ tay theo chủ đề ──
// Tên sổ nằm trong 'books'; mỗi đoạn đã lưu ghi các sổ của nó trong x.in
let shelf = '';                 // '' = tất cả, '-' = chưa xếp, còn lại là tên sổ
const books = () => store.get('books', []);
const IDEAS = ['Khi buồn', 'Khi giận', 'Gia đình', 'Tu tập', 'Về cái chết'];
function saved() {
  const all = store.get('saved', []).filter((x) => E.byId.has(x.u) && (x.whole || x.b < E.byId.get(x.u).p.length));
  const names = books();
  if (shelf && shelf !== '-' && !names.includes(shelf)) shelf = '';
  const inShelf = (x, n) => (n === '' ? true : n === '-' ? !x.in?.length : x.in?.includes(n));
  const list = all.filter((x) => inShelf(x, shelf));
  const chip = (n, label) => `<button data-shelf="${esc(n)}" aria-pressed="${shelf === n}">${esc(label)} <span class="n">${all.filter((x) => inShelf(x, n)).length}</span></button>`;
  view.innerHTML = `<h1>Đã lưu</h1>${all.length ? `<div class="filters" role="group" aria-label="Sổ tay">${chip('', 'Tất cả')}${names.map((n) => chip(n, n)).join('')}${names.length ? chip('-', 'Chưa xếp') : ''}</div>
    ${shelf && shelf !== '-' ? '<div class="acts"><button data-act="rename-book">Đổi tên sổ</button><button data-act="del-book">Xoá sổ</button></div>' : ''}
    ${names.length ? '' : '<p class="soft" style="margin:4px 0">Bấm “Xếp vào sổ” để gom các đoạn theo chủ đề, như “Khi buồn” hay “Gia đình”.</p>'}
    ${list.length ? '' : '<p class="soft">Sổ này chưa có đoạn nào.</p>'}` : '<p class="soft">Chưa có gì. Khi gặp lời kinh muốn giữ lại, bấm “Lưu” hoặc “Ghi chú” ở dưới đoạn đó.</p>'}` + list.map((x, i) => {
    const s = E.byId.get(x.u);
    return `<article class="hit" data-saved="${i}">${x.whole ? '' : `<div class="sutta">${passageOf(x).map((p) => para(p)).join('')}</div>`}
      <div class="${x.whole ? '' : 'src'}"><b>${esc(title(s))}</b><span class="soft small" style="display:block">${esc(place(s, x.whole ? null : passageOf(x)))} (${code(s)})</span>${x.in?.length ? `<span class="soft small" style="display:block">Sổ: ${esc(x.in.join(', '))}</span>` : ''}</div>
      ${noteHtml(x)}<div class="acts"><a href="${go(x.u, x.whole ? undefined : x.a)}">Đọc cả bài</a><button data-act="note-saved">${noteLabel(x)}</button><button data-act="file">Xếp vào sổ</button>${x.whole ? '' : '<button data-act="copy-saved" aria-label="Chép kèm nguồn">Chép</button>'}<button data-act="unsave">Bỏ lưu</button></div></article>`;
  }).join('');
  view.savedList = list;
  const on = view.querySelector('.filters [aria-pressed=true]');
  if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 60;
}
/** Chọn sổ cho một đoạn đã lưu (một đoạn có thể nằm trong nhiều sổ) */
function fileInto(x) {
  const names = books(), mine = new Set(findSaved(x)?.in || []);
  const ideas = names.length ? [] : IDEAS;
  const row = (n) => `<label><input type="checkbox" value="${esc(n)}" ${mine.has(n) ? 'checked' : ''}> <span>${esc(n)}</span></label>`;
  openSheet(`<form><h2>Xếp vào sổ</h2><div class="checks">${[...names, ...ideas].map(row).join('')}</div>
    <label class="small soft" for="newbook">Sổ mới</label><input id="newbook" class="field" maxlength="40" autocomplete="off" placeholder="Tên sổ">
    <div class="row"><button type="button" class="btn quiet" data-close>Huỷ</button><button class="btn">Xong</button></div></form>`);
  sheet.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const picked = [...sheet.querySelectorAll('input:checked')].map((c) => c.value), fresh = cleanName(sheet.querySelector('#newbook').value);
    if (fresh && !picked.includes(fresh)) picked.push(fresh);
    const list = store.get('saved', []), at = list.findIndex((y) => savedKey(y) === savedKey(x));
    if (at < 0) { sheet.close(); return; }
    list[at] = { ...list[at], in: picked };
    if (!store.set('books', [...new Set([...names, ...picked])]) || !store.set('saved', list)) return;
    sheet.close(); saved(); toast(picked.length ? 'Đã xếp vào sổ' : 'Đã lấy ra khỏi sổ');
  });
}
const cleanName = (n) => { const t = n.trim().replace(/\s+/g, ' '); return t === '-' ? '' : t; };
function renameBook(old) {
  openSheet(`<form><h2>Đổi tên sổ</h2><input class="field" maxlength="40" autocomplete="off" aria-label="Tên sổ" value="${esc(old)}">
    <div class="row"><button type="button" class="btn quiet" data-close>Huỷ</button><button class="btn">Đổi tên</button></div></form>`);
  const inp = sheet.querySelector('input'); inp.focus();
  sheet.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = cleanName(inp.value);
    if (!n) { inp.focus(); return; }
    const swap = (l) => [...new Set(l.map((y) => (y === old ? n : y)))];        // trùng tên sổ khác thì gộp lại
    if (!store.set('saved', store.get('saved', []).map((x) => (x.in ? { ...x, in: swap(x.in) } : x))) || !store.set('books', swap(books()))) return;
    shelf = n; sheet.close(); saved(); toast('Đã đổi tên sổ');
  });
}
function deleteBook(n) {
  if (!confirm(`Xoá sổ “${n}”? Các đoạn kinh và ghi chú trong sổ vẫn được giữ ở mục Đã lưu.`)) return;
  if (!store.set('saved', store.get('saved', []).map((x) => (x.in ? { ...x, in: x.in.filter((y) => y !== n) } : x))) || !store.set('books', books().filter((y) => y !== n))) return;
  shelf = ''; saved(); toast('Đã xoá sổ');
}
function toggle(x) {
  const list = store.get('saved', []), same = (y) => savedKey(y) === savedKey(x);
  const old = list.find(same), had = !!old;
  if (old?.note && !confirm('Đoạn này có ghi chú của bạn. Bỏ lưu sẽ xoá luôn ghi chú. Bạn chắc chứ?')) return true;
  if (!store.set('saved', had ? list.filter((y) => !same(y)) : [x, ...list])) return had;
  toast(had ? 'Đã bỏ lưu' : 'Đã lưu');
  return !had;
}

// ── Cài đặt ──
function settings() {
  const fs = store.get('fs', 19), th = store.get('theme', 'auto'), key = getKey();
  view.innerHTML = `<h1>Cài đặt</h1>
    <div class="set"><span>Cỡ chữ kinh</span><div class="seg">${[[17, 'Nhỏ'], [19, 'Vừa'], [22, 'Lớn'], [26, 'Rất lớn']].map(([v, n]) => `<button data-fs="${v}" aria-pressed="${fs === v}">${n}</button>`).join('')}</div></div>
    <div class="set"><span>Màu nền</span><div class="seg">${[['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']].map(([v, n]) => `<button data-theme="${v}" aria-pressed="${th === v}">${n}</button>`).join('')}</div></div>
    <div class="set"><span>Gạch chân từ khó</span><div class="seg">${[[true, 'Bật'], [false, 'Tắt']].map(([v, n]) => `<button data-gloss="${v}" aria-pressed="${store.get('gloss', true) === v}">${n}</button>`).join('')}</div></div>
    <p class="sutta" style="margin:10px 0 0">Như vầy tôi nghe. Một thời Thế Tôn ở xứ Kuru.</p>
    <h2>AI tóm tắt (không bắt buộc)</h2>
    ${key ? `<p>Đang bật, khoá kết thúc bằng <b>…${esc(key.slice(-4))}</b>. ${tempKey ? 'Khoá này không lưu, đóng app là mất. ' : ''}Sau khi tìm, bấm “Nhờ AI tóm tắt” ở trang kết quả.</p><button class="btn quiet" data-act="delkey">Xoá khoá khỏi máy này</button>
      <p class="small soft">Nghi khoá bị lộ: vào <a class="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">trang khoá của Google</a> xoá khoá cũ và tạo khoá mới. Không gửi khoá cho bất kỳ ai, kể cả người xưng là hỗ trợ app.</p>`
    : `<p>App tra cứu đầy đủ mà không cần AI. Nếu muốn có thêm phần tóm tắt, bạn dùng khoá Gemini miễn phí của riêng mình:</p>
      <ol class="steps"><li>Mở <a class="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>, đăng nhập Google.</li><li>Bấm tạo khoá (Create API key), rồi chép.</li><li>Dán vào ô dưới đây.</li></ol>
      <form id="keyform"><label class="small soft" for="key">Khoá Gemini</label><input id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"><label class="small" style="display:flex;gap:8px;align-items:center;margin:10px 0"><input id="temp" type="checkbox" style="width:20px;height:20px;flex:none"> Không lưu khoá, chỉ dùng cho lần mở app này</label><button class="btn">Kiểm tra và bật AI</button></form>`}
    <p class="small soft">Khoá chỉ lưu trên máy này. Chỉ khi bạn bấm nhờ AI, câu hỏi và các đoạn kinh tìm được mới gửi tới Google; email, số điện thoại và dãy số dài được che trước khi gửi. Ở gói miễn phí, Google có thể dùng nội dung đó để cải thiện dịch vụ, nên đừng viết điều quá riêng tư.</p>
    <h2>Về bản kinh</h2>
    <p>Lời kinh là bản dịch của Hòa thượng Thích Minh Châu, giữ nguyên văn. Bốn bộ Trường, Trung, Tương Ưng, Tăng Chi lấy từ <a class="link" href="https://suttacentral.net" target="_blank" rel="noopener">SuttaCentral</a>; Tiểu Bộ lấy từ <a class="link" href="https://budsas.net/uni/index.htm" target="_blank" rel="noopener">BuddhaSasana</a>. Bài trong Trường Bộ, Trung Bộ có liên kết tới <a class="link" href="https://chuaphucminh.com" target="_blank" rel="noopener">Chùa Phúc Minh</a> để đối chiếu.</p>
    <p>Trường Bộ, Trung Bộ và Pháp Cú (423 kệ) có đủ. Tương Ưng Bộ có vài mục nguồn để trống; cuối Tăng Chi Bộ thiếu một loạt mục ngắn lặp lại. Tiểu Bộ chỉ gồm các tập do Hòa thượng dịch: Chuyện Thiên Cung, Chuyện Ngạ Quỷ và Chuyện Tiền Thân số 62–67 và từ số 121 là của dịch giả khác nên không đưa vào.</p>
    <p>Thanh Tịnh Đạo là bộ luận của ngài Buddhaghosa, Ni sư Thích Nữ Trí Hải dịch, lấy từ BuddhaSasana. App để riêng, không trộn vào kết quả lời kinh. Bảng phân loại 89 tâm ở cuối chương XVII không đưa vào vì quá rộng so với màn hình điện thoại.</p>
    <p class="small soft">Phiên bản ${VERSION}. Các câu đã hỏi, đoạn đã lưu và ghi chú chỉ nằm trên máy này.</p>
    <button class="btn quiet" data-act="clearq">Xoá các câu đã hỏi</button>`;
  view.querySelector('#keyform')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = view.querySelector('#key'), b = e.target.querySelector('button'), k = inp.value.trim();
    if (!k) { inp.focus(); return; }
    if (!AI.goodKey(k)) { toast('Khoá không đúng dạng. Hãy chép lại từ trang của Google.'); return; }
    const temp = view.querySelector('#temp').checked;
    b.disabled = true; b.textContent = 'Đang kiểm tra…';
    try { await AI.listModels(k); if (temp) tempKey = k;
      if (temp || store.set('key', k)) { toast('Đã bật AI'); if (location.hash === '#/caidat') settings(); } } catch (err) {
      toast(err.message); b.disabled = false; b.textContent = 'Kiểm tra và bật AI';
    }
  });
}

// ── Bấm nút ──
view.addEventListener('keydown', (e) => { if (e.target.dataset?.g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showGloss(+e.target.dataset.g); } });
view.addEventListener('click', (e) => {
  const g = e.target.closest('[data-g]');
  if (g) { showGloss(+g.dataset.g); return; }
  const b = e.target.closest('button, a[data-replace]');
  if (!b) {
    const p = e.target.closest('.reader [data-p]');
    if (p && !e.target.closest('a') && getSelection().isCollapsed && p.tagName !== 'H3') pick(p);
    return;
  }
  if (b.dataset.replace !== undefined) { e.preventDefault(); location.replace(b.getAttribute('href')); return; }
  if (b.dataset.shelf !== undefined) { shelf = b.dataset.shelf; saved(); return; }
  if (b.dataset.book !== undefined) { results(last.q, { book: b.dataset.book || undefined, extra: last.extra, pick: last.pick, answer: last.answer }); if (b.dataset.top !== undefined) scrollTo(0, 0); return; }
  if (b.dataset.fs) { store.set('fs', +b.dataset.fs); applyLook(); settings(); return; }
  if (b.dataset.gloss) { store.set('gloss', b.dataset.gloss === 'true'); settings(); return; }
  if (b.dataset.theme) { store.set('theme', b.dataset.theme); applyLook(); settings(); return; }
  if (b.dataset.ref) {
    const h = view.querySelector('#h' + b.dataset.ref);
    if (h) { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 1800); }
    return;
  }
  const hit = b.closest('.hit'), cur = location.hash.split('/')[2];
  switch (b.dataset.act) {
    case 'open': hit.querySelector('.sutta').classList.remove('clamp'); b.remove(); break;
    case 'save': toggle(cardData(hit)); syncCards(); break;
    case 'note': {
      editNote(cardData(hit), syncCards);
      break;
    }
    case 'note-saved': editNote(view.savedList[+hit.dataset.saved], saved); break;
    case 'file': fileInto(view.savedList[+hit.dataset.saved]); break;
    case 'rename-book': renameBook(shelf); break;
    case 'del-book': deleteBook(shelf); break;
    case 'note-whole': { const x = { u: cur, whole: true }; editNote(x, () => {
      view.querySelector('#wholenote').innerHTML = noteHtml(x); b.textContent = findSaved(x)?.note ? 'Sửa ghi chú' : 'Ghi chú cho bài';
      const k = view.querySelector('[data-act=keep]'); k.textContent = 'Đã lưu bài'; k.setAttribute('aria-pressed', true);
    }); break; }
    case 'copy': copy(copyText(cardData(hit))); break;
    case 'copy-saved': copy(copyText(view.savedList[+hit.dataset.saved])); break;
    case 'unsave': toggle(view.savedList[+hit.dataset.saved]); saved(); break;
    case 'next': { const f = last.shown; last.shown += 8; drawHits(f); break; }
    case 'another': dailySkip++; drawDaily(); break;
    case 'ai': runAI(); break;
    case 'back': if (moved) history.back(); else location.replace('#/'); break;
    case 'small': case 'big': { const v = Math.min(32, Math.max(15, store.get('fs', 19) + (b.dataset.act === 'big' ? 1 : -1))); store.set('fs', v); applyLook(); break; }
    case 'keep': { const x = { u: cur, whole: true }, on = toggle(x); b.textContent = on ? 'Đã lưu bài' : 'Lưu bài'; b.setAttribute('aria-pressed', on); view.querySelector('#wholenote').innerHTML = noteHtml(x); if (!on) view.querySelector('[data-act=note-whole]').textContent = 'Ghi chú cho bài'; break; }
    case 'delkey': tempKey = ''; store.set('key', ''); settings(); toast('Đã xoá khoá'); break;
    case 'clearq': store.set('recent', []); toast('Đã xoá'); break;
  }
});

// ── Điều hướng ──
let moved = false, where = '';
const spots = new Map();
function route() {
  if (!E) return;
  const h = location.hash || '#/';
  const back = spots.get(h);
  where = h;
  const [, tab = '', a, b] = h.split('/');
  aiJob?.abort();
  closePick(); if (sheet.open) sheet.close();
  document.body.classList.toggle('reading', tab === 'doc');
  const cur = { '': 'ask', hoi: 'ask', kinh: 'kinh', luu: 'luu', caidat: 'caidat', tudien: 'kinh' }[tab];
  document.querySelectorAll('#tabs a').forEach((x) => (x.dataset.tab === cur ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
  if (tab === 'doc') { reader(a, b, back); return; }
  if (tab === 'hoi') {
    let q = ''; try { q = clean(decodeURIComponent(h.slice(6))); } catch { /* địa chỉ hỏng */ }
    if (!q.trim()) { location.replace('#/'); return; }
    remember(q);
    const keep = last?.q === q && back !== undefined ? last : null;
    results(q, keep ? { book: keep.book, extra: keep.extra, pick: keep.pick, answer: keep.answer } : {});
    if (keep && last !== keep && keep.shown > last.shown) { const f = last.shown; last.shown = keep.shown; drawHits(f); }
  } else if (tab === 'kinh') browse(a, b);
  else if (tab === 'tudien') dictionary();
  else if (tab === 'luu') saved();
  else if (tab === 'caidat') settings();
  else home();
  scrollTo(0, back || 0);
}
addEventListener('scroll', () => { if (where && where === (location.hash || '#/')) spots.set(where, scrollY); }, { passive: true });
addEventListener('hashchange', () => { moved = true; if (where) spots.set(where, scrollY); if (!history.state?.seen) { spots.delete(location.hash); history.replaceState({ seen: 1 }, ''); } route(); });
history.scrollRestoration = 'manual';
history.replaceState({ seen: 1 }, '');

// ── Khởi động ──
async function start() {
  // Trang lạ nhúng app vào khung để lừa bấm: không chạy
  if (self !== top) { view.textContent = 'Để an toàn, Kinh Nikaya không chạy bên trong trang khác. Hãy mở trực tiếp app.'; document.getElementById('tabs').hidden = true; return; }
  applyLook();
  view.innerHTML = '<div class="load"><img src="icons/icon-192.png" alt=""><div>Đang mở kinh…</div><progress max="1" value="0"></progress><div class="small soft" id="lt"></div></div>';
  const bar = view.querySelector('progress');
  const slow = setTimeout(() => { const t = document.getElementById('lt'); if (t) t.textContent = 'Lần đầu cần tải khoảng 3 MB, sau đó dùng được khi không có mạng.'; }, 1200);
  try {
    const get = async (n) => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw new Error(n); return r.json(); };
    let done = 0;
    const books = await Promise.all(Object.keys(BOOKS).map((b) => get(b).then((d) => { bar.value = ++done / (2 * Object.keys(BOOKS).length); return d; })));
    const eng = new Engine();
    await eng.build(books, (x) => { bar.value = 0.5 + x / 2; });
    E = eng;
    route();
  } catch (e) {
    console.error(e);
    view.innerHTML = '<div class="load"><div><b>Chưa tải được kinh.</b><br>Hãy kiểm tra mạng rồi thử lại.</div><button class="btn" id="re">Thử lại</button></div>';
    document.getElementById('re').onclick = start;
  }
  clearTimeout(slow);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
}
start();
