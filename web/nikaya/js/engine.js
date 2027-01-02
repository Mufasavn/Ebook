// Bộ máy tra cứu: chạy hoàn toàn trên máy, không cần mạng.
//   1. Cắt kinh thành đoạn ngắn (~60–150 chữ), đánh số từng chữ.
//   2. Phân tích câu hỏi: ý định, chủ đề, từ khoá → danh sách cụm từ cần tìm trong kinh.
//   3. Quét toàn bộ kinh một lượt, chấm điểm từng đoạn, gộp đoạn trùng lặp.
import { TOPICS, CRISIS, ABUSE, POINT, COMPOUNDS, NOT_DEATH } from './topics.js';
import { GLOSSARY } from './glossary.js';
import { ANSWERS } from './answers.js';
import { SYNONYMS } from './synonyms.js';

export const BOOKS = {
  dn: { name: 'Trường Bộ', abbr: 'Trường Bộ', code: 'DN' },
  mn: { name: 'Trung Bộ', abbr: 'Trung Bộ', code: 'MN' },
  sn: { name: 'Tương Ưng Bộ', abbr: 'Tương Ưng', code: 'SN' },
  an: { name: 'Tăng Chi Bộ', abbr: 'Tăng Chi', code: 'AN' },
  kn: { name: 'Tiểu Bộ', abbr: 'Tiểu Bộ', code: 'KN' },
  vt: { name: 'Thanh Tịnh Đạo', abbr: 'Thanh Tịnh Đạo', code: 'TTĐ', treatise: true },
};

// ── Chuẩn hoá chữ ──
// Cùng một chữ nhưng Bắc – Nam viết khác: kinh dùng "sanh, chánh, tánh, phước", người hỏi hay viết "sinh, chính, tính, phúc"
const SAME = { binh5: 'bênh5', sinh: 'sanh', chinh2: 'chanh2', tinh2: 'tanh2', phuc2: 'phươc2', ti1: 'ti4', khưu: 'kheo', huê5: 'tuê5', chơn: 'chân' };
const SAME_PLAIN = { binh: 'benh', sinh: 'sanh', chinh: 'chanh', phuc: 'phuoc', khuu: 'kheo', hue: 'tue', chon: 'chan' };
const TONES = { '\u0300': '1', '\u0301': '2', '\u0303': '3', '\u0309': '4', '\u0323': '5' };
/** Dấu thanh đưa về cuối chữ (hoà = hòa, thuỵ = thụy), i/y cuối âm tiết coi như một (lí = lý). */
export function normWord(w) {
  let tone = '', base = '';
  for (const ch of w.toLowerCase().normalize('NFD')) {
    if (TONES[ch]) { if (!/[bcdđghklmnpqrstvx]$/.test(base)) tone = TONES[ch]; } else if (ch !== '\u0304' && ch !== '\u0307') base += ch;
  }
  base = base.normalize('NFC');
  if (/^[bcdđghklmnpqrstvx]+y$/.test(base)) base = base.slice(0, -1) + 'i';
  return SAME[base + tone] || base + tone;
}
export const plainWord = (w) => {
  const p = w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const r = /^[bcdghklmnpqrstvx]+y$/.test(p) ? p.slice(0, -1) + 'i' : p;
  return SAME_PLAIN[r] || r;
};
const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const words = (s) => s.normalize('NFC').match(WORD) || [];
const hasMarks = (s) => /[\u0300-\u036fđ]/i.test(s.normalize('NFD').replace(/Đ/g, 'đ'));

export const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const CRISIS_RE = CRISIS.re.map((r) => [
  new RegExp(`(^| )${r.replace(/ \?\$/g, '$')}( |$)`.replace('$)( |$)', '$)')),
  new RegExp(CRISIS.unsure[r] || `(^| )${strip(r)}`),
]);
/** Câu hỏi có dấu hiệu muốn kết thúc đời mình? */
export function isCrisis(q) {
  const t = words(q.toLowerCase()).join(' '), plain = !hasMarks(t);
  return CRISIS_RE.some(([a, b]) => (plain ? b : a).test(t));
}
const ABUSE_RE = [ABUSE.re.map((r) => new RegExp(`(^| )(${r})`)), ABUSE.plain.map((r) => new RegExp(`(^| )(${strip(r)})`))];
/** Người hỏi, hoặc người thân của họ, có thể đang bị đánh đập, xâm hại? */
export function isAbuse(q) {
  const t = words(q.toLowerCase()).join(' ');
  return ABUSE_RE[hasMarks(t) ? 0 : 1].some((r) => r.test(t));
}
// Một âm tiết tiếng Việt viết không dấu, như "tu", "tham", "ma"
const SYLLABLE = /^[bcdghklmnpqrstvx]{0,3}[aeiouy]{1,3}(c|ch|m|n|ng|nh|p|t)?$/;

// Chữ chức năng, không mang nội dung khi tìm
const STOP = new Set(`dạ thưa alo ai à ạ anh bà bạn bao bằng bị biết bởi các cách cái cần cho chỉ chị chúng có con còn của cũng cứ dạy đã đang đây đấy để đến đều đi điều đó đối được đức em gì giải giáo giúp giùm hãy hay hỏi hơn khi kinh không là làm lại lắm lên lúc lý mà mấy mình mỗi một muốn nào này nên nếu ngài ngay ngài nghĩa người như nhưng những nhiều nói ở ông phải phật pháp qua quá ra rằng rất rồi sao sẽ sự ta tại thật thấy thế theo thì thích thích tìm tôi trả trên trong trước từ từng tới và vào vậy về vẫn vì việc với xin xem đạo lời thường gặp hiện nay luôn bài đoạn câu nhờ chút tụi cháu dùng khiến đâu thời khác đúng sai mới vừa bỏ hết chưa đừng bớt ơi vậy hả nhé nha nhau xử`.split(/\s+/).map(normWord));
/** Bỏ lời chào, lời thưa ở hai đầu câu ("Dạ thưa thầy cho con hỏi …ạ") để chỉ còn điều muốn hỏi */
const HELLO = /^(?:chao buoi (?:sang|trua|chieu|toi)|cam on|(?:da|vang|alo|a|oi|hi|hello|xin chao|chao|kinh thua|kinh bach|thua|bach)(?: (?:quy|cac|duc))?(?: (?:thay|su|su co|su phu|co|bac|chu|anh|chi|ban|ad|admin|app|moi nguoi|ca nha|the ton|phat))?|(?:thay|su|ban|ad|app|moi nguoi) oi|(?:lam on |vui long )?(?:cho|xin|xin cho) (?:phep )?(?:con|toi|em|minh|chau|hoi)(?: duoc| xin| muon)*(?: hoi)?(?: la| rang| chut| mot chut)?|(?:con|toi|em|minh|chau) (?:muon|xin|co dieu muon) hoi(?: la| rang)?)(?= |$)/;
const TAIL = / (?:a|da|voi a|vay a|nha|nhe|vay thay|giup (?:con|toi|em|minh)(?: voi)?|xin chi (?:giup|day)|(?:con|toi|em) (?:xin )?cam on(?: thay| a)?)$/;
export function bare(q) {
  let w = words(q);
  for (let i = 0; i < 4; i++) {
    const t = w.map(plainWord).join(' '), h = t.match(HELLO), e = t.match(TAIL);
    const cut = h ? h[0].split(' ').length : 0, end = !h && e ? e[0].trim().split(' ').length : 0;
    if (!(cut || end)) break;
    w = w.slice(cut, w.length - end);
  }
  return w.join(' ');
}
/** Chữ quá thường, trùng nhau cũng không nói lên câu hỏi giống nhau */
const LW = 0.35;
const LIGHT = new Set('giờ bắt tốt ngày hoài chuyện cả thứ dù mãi luôn toàn cách tự nhau đủ ai bị sắp trời năm tháng hôm mai tuần gần'.split(' ').map(normWord));
const STOP_PLAIN = new Set([...STOP].map((w) => plainWord(w.replace(/\d$/, ''))));
const LIGHT_PLAIN = new Set([...LIGHT].map((w) => plainWord(w.replace(/\d$/, ''))));

const INTENTS = [
  { id: 'why', n: 'nguyên nhân', q: 'tại sao|vì sao|sao lại|nguyên nhân|do đâu|lý do|vì đâu', k: 'do nhân gì|do duyên gì|vì sao|nhân gì, duyên gì' },
  { id: 'how', n: 'cách thực hành', q: 'làm sao|làm thế nào|như thế nào để|cách nào|phải làm gì|nên làm gì|làm gì để|làm cách nào|cách để|phương pháp|cách|để bớt|để hết|vượt qua|đối trị|khắc phục|chế ngự|diệt trừ|thoát khỏi|bỏ được|giữ được|giảm', k: 'cần phải|đoạn tận|trừ khử|diệt trừ|tu tập như vậy|cần phải thực hành|vị ấy tu tập|đoạn trừ|vượt qua' },
  { id: 'what', n: 'ý nghĩa', q: 'là gì|nghĩa là|thế nào là|như thế nào là|định nghĩa|khái niệm|ý nghĩa|hiểu thế nào', k: '' },
  { id: 'fruit', n: 'kết quả, lợi ích', q: 'lợi ích|được gì|quả báo|hậu quả|có lợi gì|ích lợi|kết quả|có ích', k: 'quả lớn|lợi ích lớn|được chờ đợi|đưa đến địa ngục|sanh lên thiện thú|nguy hiểm' },
];

// ── Lập chỉ mục ──
const yieldNow = () => new Promise((r) => setTimeout(r));

export class Engine {
  constructor() {
    this.suttas = []; this.byId = new Map(); this.passages = [];
    this.vocab = new Map(); this.raw = new Map(); this.plain = []; this.plainVocab = new Map();
  }

  tokenId(w) {
    let id = this.raw.get(w);
    if (id !== undefined) return id;
    const n = normWord(w);
    id = this.vocab.get(n);
    if (id === undefined) {
      id = this.vocab.size; this.vocab.set(n, id);
      const p = plainWord(w);
      let pid = this.plainVocab.get(p);
      if (pid === undefined) { pid = this.plainVocab.size; this.plainVocab.set(p, pid); }
      this.plain.push(pid);
    }
    this.raw.set(w, id);
    return id;
  }

  /** books: [{id, suttas:[{u,t,c,v,p}]}] */
  async build(books, onProgress) {
    const tok = [], starts = [], ttok = [], tstarts = [];
    const total = books.reduce((n, b) => n + b.suttas.length, 0);
    let last = Date.now();
    for (const b of books) {
      for (const s of b.suttas) {
        const si = this.suttas.length;
        s.b = b.id; s.i = si;
        this.suttas.push(s); this.byId.set(s.u, s);
        tstarts.push(ttok.length);
        for (const w of words(s.t)) ttok.push(this.tokenId(w.toLowerCase()));
        for (const ps of cutPassages(s)) {
          starts.push(tok.length);
          for (const w of words(ps.text)) tok.push(this.tokenId(w.toLowerCase()));
          this.passages.push({ s: si, a: ps.a, b: ps.b, ca: ps.ca, cb: ps.cb });
        }
        if (Date.now() - last > 60) { onProgress?.(this.suttas.length / total); await yieldNow(); last = Date.now(); }
      }
    }
    starts.push(tok.length); tstarts.push(ttok.length);
    this.tok = Uint16Array.from(tok); this.starts = Uint32Array.from(starts);
    this.ttok = Uint16Array.from(ttok); this.tstarts = Uint32Array.from(tstarts);
    if (this.vocab.size > 65535) { this.tok = Uint32Array.from(tok); this.ttok = Uint32Array.from(ttok); }
    this.avg = tok.length / this.passages.length;
    return this;
  }

  passageText(pi) {
    const p = this.passages[pi], s = this.suttas[p.s];
    if (p.a === p.b) return [s.p[p.a].slice(p.ca, p.cb)];
    return s.p.slice(p.a, p.b + 1);
  }

  // ── Phân tích câu hỏi ──
  /** Từ khoá đã chuẩn hoá sẵn, lập một lần cho mỗi cách gõ (có dấu / không dấu) */
  triggers(plain) {
    this.trig ||= {};
    if (this.trig[plain]) return this.trig[plain];
    const fold = plain ? plainWord : normWord, key = (s) => words(s).map(fold);
    const topics = new Map();          // chữ đầu → các cụm, để không phải dò cả bảng
    for (const t of TOPICS) for (const g of t.q) { const k = key(g); if (!topics.has(k[0])) topics.set(k[0], []); topics.get(k[0]).push([k.length, k, t, g]); }
    const syn = new Map();
    SYNONYMS.forEach((g, i) => g.split('|').forEach((x) => { const k = key(x); if (plain && k.length === 1 && STOP_PLAIN.has(k[0])) return; if (!syn.has(k[0])) syn.set(k[0], []); syn.get(k[0]).push([k, i]); }));
    for (const l of syn.values()) l.sort((a, b) => b[0].length - a[0].length);
    return (this.trig[plain] = {
      topics, syn, compounds: COMPOUNDS.map(key), things: new Set(NOT_DEATH.map(fold)), mat: fold(plain ? 'mat' : 'mất'),
      intents: INTENTS.map((it) => [it, it.q.split('|').map(key)]),
    });
  }

  analyze(question, known) {
    const q = question.trim().slice(0, 500);
    const list = words(q);
    const plain = known ?? (!hasMarks(q) && !this.properlyPlain(q));
    const fold = plain ? plainWord : normWord;
    const toks = list.map(fold);
    const used = new Array(toks.length).fill(false);
    const trig = this.triggers(plain);
    const findAt = (ph, free) => {
      const out = [];
      for (let i = 0; i + ph.length <= toks.length; i++) {
        if (ph.every((w, j) => w === toks[i + j] && !(free && used[i + j]))) out.push(i);
      }
      return out;
    };
    const claim = (i, n) => { for (let j = i; j < i + n; j++) used[j] = true; };

    const crisis = isCrisis(q), abuse = isAbuse(q);

    const intents = [];
    for (const [it, keys] of trig.intents) {
      for (const k of keys) {
        if (findAt(k).length) { if (!intents.includes(it)) intents.push(it); }
      }
    }

    // Chủ đề: cụm dài khớp trước, chữ đã thuộc một cụm thì không khớp lại cho cụm ngắn hơn
    const blocked = new Array(toks.length).fill(false);
    for (const k of trig.compounds) { for (const i of findAt(k)) for (let j = i; j < i + k.length; j++) blocked[j] = true; }
    const { mat, things } = trig;
    const cand = [...new Set(toks)].flatMap((w) => trig.topics.get(w) || []);
    cand.sort((a, b) => b[0] - a[0]);
    const topics = new Map();
    let level = Infinity, pending = [];
    const settle = () => { pending.forEach(([i, n]) => claim(i, n)); pending = []; };
    for (const [n, k, t, g] of cand) {
      if (n !== level) { settle(); level = n; }
      // không dấu: chữ đơn quá mơ hồ ("gian" = giận/gian/giàn) nên chỉ nhận khi câu hỏi rất ngắn
      if (plain && n === 1 && toks.length > 3) continue;
      for (const i of findAt(k, true)) {
        if (n === 1 && blocked[i]) continue;
        if (k[n - 1] === mat && n > 1 && things.has(toks[i + n])) continue;      // mất ngủ, mất việc…
        pending.push([i, n]);
        if (!topics.has(t)) topics.set(t, { at: i, said: [] });
        topics.get(t).said.push(g);
      }
    }
    settle();
    // Đã rõ là chuyện chia tay / xa cách / chọn bạn đời thì bỏ chủ đề tình yêu chung chung
    const named = (n) => [...topics.keys()].find((t) => t.n === n);
    const love = named('Tình yêu, luyến ái');
    if (love && ['Chia tay, thất tình', 'Xa cách người thương yêu', 'Giữ tình nghĩa bền lâu, chọn bạn đời', 'Sầu khổ, mất người thân', 'Mất con, mất cháu'].some(named)) topics.delete(love);

    // Chữ còn lại: tìm đúng như người hỏi viết
    const stop = plain ? STOP_PLAIN : STOP;
    for (const [it, keys] of trig.intents) if (intents.includes(it)) for (const k of keys) { findAt(k, true).forEach((i) => claim(i, k.length)); }
    const runs = [];
    let run = [];
    toks.forEach((w, i) => {
      if (used[i] || stop.has(w)) { if (run.length) runs.push(run); run = []; } else run.push(i);
    });
    if (run.length) runs.push(run);

    return {
      q, plain, crisis, abuse, intents,
      topics: [...topics].map(([t, m]) => ({ t, ...m })).sort((a, b) => a.at - b.at),
      runs: runs.map((r) => r.map((i) => list[i])),
      words: list,
    };
  }

  /** Viết không dấu mà vốn đúng chính tả ("tu", "tham lam"): kinh có đúng chữ ấy thì không coi là gõ thiếu dấu */
  properlyPlain(q) {
    const list = words(q.toLowerCase());
    if (!list.length || list.length > 4 || !list.every((w) => SYLLABLE.test(w))) return false;
    const ids = this.compile(q, false);
    if (!ids) return false;
    let n = 0;
    for (const c of this.scan(this.tok, this.starts, [{ ids, plain: false }])[0].values()) n += c;
    return n >= 20;
  }

  // ── Câu hỏi đã có lời kinh chọn sẵn ──
  /** Đặc điểm của một câu hỏi: chủ đề, chữ mang nội dung, và (nhẹ hơn) mọi chữ */
  features(q, plain) {
    const a = this.analyze(q, plain), f = new Map(), fold = plain ? plainWord : normWord;
    const stop = plain ? STOP_PLAIN : STOP, light = plain ? LIGHT_PLAIN : LIGHT, { syn, compounds } = this.triggers(plain);
    const t = a.words.map(fold), done = new Array(t.length).fill(false);
    // các cách nói cùng nghĩa → một đặc điểm chung ('=số nhóm'); cụm dài xét trước
    const hits = [];
    t.forEach((w, i) => { for (const [k, g] of syn.get(w) || []) if (k.every((x, j) => t[i + j] === x)) hits.push([i, k.length, g]); });
    const inCompound = t.map(() => false);
    for (const k of compounds) for (let i = 0; i + k.length <= t.length; i++) if (k.every((x, j) => t[i + j] === x)) for (let j = 0; j < k.length; j++) inCompound[i + j] = true;
    hits.sort((x, y) => y[1] - x[1]);
    const taken = new Array(t.length).fill(0);
    for (const [i, n, g] of hits) {
      if (n === 1 && inCompound[i]) continue;
      let free = true;
      for (let j = i; j < i + n; j++) if (taken[j] && taken[j] !== n) free = false;
      if (!free) continue;
      for (let j = i; j < i + n; j++) { taken[j] = n; done[j] = true; }
      f.set('=' + g, g === SYNONYMS.length - 1 ? 0.3 : 1.2);
    }
    t.forEach((w, i) => { if (!done[i] && !stop.has(w)) f.set(w, light.has(w) ? LW : 1); });
    for (const i of a.intents) f.set('?' + i.id, 0.3);
    for (const x of a.topics) f.set('#' + x.t.n, 1);
    return f;
  }

  /** Câu hỏi viết gọn lại để so trùng nguyên văn (không kể hoa thường, dấu câu) */
  said(plain) { const fold = plain ? plainWord : normWord; return (q) => words(q).map(fold).join(' '); }

  answerIndex(plain) {
    this.aidx ||= {};
    if (this.aidx[plain]) return this.aidx[plain];
    const list = [], df = new Map(), all = [], said = this.said(plain);
    ANSWERS.forEach((a, i) => {
      const seen = new Set();
      for (const q of a.q) { const f = this.features(plain ? strip(q.toLowerCase().normalize('NFC')) : q, plain); list.push({ i, q, f, same: said(q) }); for (const k of f.keys()) seen.add(k); }
      all.push(seen);
      for (const k of seen) df.set(k, (df.get(k) || 0) + 1);
    });
    // chữ không mục nào nói tới: chỉ làm giảm điểm chút ít, không được làm ý chính
    const idf = (k) => (df.has(k) ? Math.log(1 + ANSWERS.length / df.get(k)) ** 0.7 : 1);
    for (const e of list) e.sum = [...e.f].reduce((n, [k, w]) => n + w * idf(k), 0);
    return (this.aidx[plain] = { list, idf, all, df });
  }

  /** Mục gần nghĩa nhất với câu hỏi: [{i, q, sim}] giảm dần, mỗi mục một lần */
  matchAnswers(asked, plain) {
    const question = bare(asked);
    if (!question) return [];          // chỉ có lời chào
    const { list, idf, all, df } = this.answerIndex(plain), f = this.features(question, plain);
    const sum = [...f].reduce((n, [k, w]) => n + w * idf(k), 0);
    // ý chính của câu hỏi: đặc điểm nặng nhất (không tính chủ đề và ý định)
    const core = [...f].filter(([k]) => !/^[#?]/.test(k) && df.has(k)).sort((a, b) => b[1] * idf(b[0]) - a[1] * idf(a[0]))[0]?.[0];
    // mỗi mục nói tới được bao nhiêu phần của câu hỏi, tính chung mọi cách hỏi của mục
    const cover = all.map((u) => { let c = 0; for (const [k, w] of f) if (u.has(k)) c += w * idf(k); return c / sum; });
    const best = new Map(), K = 1.5, same = this.said(plain)(question), mine = new Set(same.split(' '));
    const like = (e) => { const w = e.same.split(' '); return w.filter((x) => mine.has(x)).length / (w.length + mine.size); };
    for (const e of list) {
      let common = 0, shared = 0;
      for (const [k, w] of f) if (e.f.has(k)) { common += Math.min(w, e.f.get(k)) * idf(k); if (w >= 1) shared++; }
      let sim = 0.7 * common / (0.7 * e.sum + 0.3 * sum) + 0.3 * cover[e.i];
      sim *= common / (common + K);              // trùng quá ít ý thì chưa đáng tin
      if (core && !all[e.i].has(core)) sim *= 0.65;
      if (e.same === same) sim = 1;
      if (!sim) continue;
      const was = best.get(e.i), lit = like(e);
      if (!was || sim > was.sim + 1e-9 || (sim > was.sim - 0.03 && lit > was.lit)) best.set(e.i, { i: e.i, q: e.q, sim: Math.max(sim, was?.sim || 0), lit, shared });
    }
    return [...best.values()].sort((a, b) => b.sim - a.sim);
  }

  /** "dn31~chữ trong đoạn+2" → {u, a, b, ca, cb} bắt đầu từ câu có chữ ấy */
  locateRef(ref) {
    const [, u, text, plus] = ref.match(/^([^~]+)~(.+?)(?:\+(\d+))?$/), s = this.byId.get(u);
    const low = (t) => t.normalize('NFC').toLowerCase().replace(/\s/g, ' ');
    const a = s ? s.p.findIndex((t) => low(t).includes(low(text))) : -1;
    if (a < 0) return null;
    const b = Math.min(s.p.length - 1, a + (+plus || 0));
    let ca = 0;
    if (a === b && !s.p[a].startsWith('> ')) {
      const head = s.p[a].slice(0, low(s.p[a]).indexOf(low(text)));
      for (const m of head.matchAll(/[.!?;:…][”’]?\s+/g)) ca = m.index + m[0].length;
      if (ca < 120) ca = 0;
    }
    return { u, a, b, ca, cb: s.p[b].length, text };
  }

  // Cụm từ → dãy mã chữ. Trả về null nếu có chữ không xuất hiện trong kinh.
  compile(text, plain) {
    const ids = [];
    for (const w of words(text)) {
      const id = plain ? this.plainVocab.get(plainWord(w)) : this.vocab.get(normWord(w));
      if (id === undefined) return null;
      ids.push(id);
    }
    return ids.length ? ids : null;
  }

  /** Quét một dòng chữ, trả về Map(cụm → Map(đoạn → số lần)) */
  scan(stream, starts, phrases) {
    const hits = phrases.map(() => new Map());
    for (const mode of [false, true]) {
      const set = phrases.map((p, i) => [p, i]).filter(([p]) => p.plain === mode);
      if (!set.length) continue;
      const first = new Map();
      for (const [p, i] of set) { if (!first.has(p.ids[0])) first.set(p.ids[0], []); first.get(p.ids[0]).push([p.ids, i]); }
      const flag = new Uint8Array((mode ? this.plainVocab : this.vocab).size);
      for (const id of first.keys()) flag[id] = 1;
      const map = this.plain;
      let seg = 0;
      for (let i = 0; i < stream.length; i++) {
        while (i >= starts[seg + 1]) seg++;
        const id = mode ? map[stream[i]] : stream[i];
        if (!flag[id]) continue;
        const end = starts[seg + 1];
        for (const [ids, pi] of first.get(id)) {
          if (i + ids.length > end) continue;
          let ok = true;
          for (let j = 1; j < ids.length; j++) if ((mode ? map[stream[i + j]] : stream[i + j]) !== ids[j]) { ok = false; break; }
          if (ok) { const m = hits[pi]; m.set(seg, (m.get(seg) || 0) + 1); }
        }
      }
    }
    return hits;
  }

  // ── Tìm ──
  /** opts: {book, extra: [cụm từ do AI gợi ý]} */
  search(question, opts = {}) {
    const a = this.analyze(question);
    const ref = this.byRef(question);
    if (ref) return { ref: ref.s || ref, para: ref.s ? ref.p : undefined, analysis: a, results: [], titles: [ref.s || ref], groups: [], missing: [], terms: [], weak: false, exact: null, suttaCount: 1, crisis: false };
    const phrases = [];
    const add = (group, text, w, plain = false) => {
      const ids = this.compile(text, plain);
      if (!ids || phrases.some((p) => p.group === group && p.plain === plain && p.ids.join() === ids.join())) return;
      phrases.push({ group, text, w, plain, ids });
    };
    const groups = [];
    const curated = [];

    if (a.crisis) {
      groups.push({ n: 'Nâng đỡ khi khổ đau', w: 1 });
      CRISIS.k.forEach((k) => add(0, k, 1));
      curated.push(...CRISIS.s.map((s, i) => [0, s, i]));
    } else {
      for (const { t, said } of a.topics) {
        const g = groups.push({ n: t.n, w: 1, topic: t }) - 1;
        t.k.forEach((k, i) => add(g, k, i < 4 ? 1 : 0.8));
        said.forEach((x) => add(g, x, words(x).length > 1 ? 0.7 : 0.3));
        t.s.forEach((s, i) => curated.push([g, s, i]));
      }
      const pl = a.plain;
      for (const r of a.runs) {
        const g = groups.push({ n: r.join(' '), w: groups.some((x) => x.topic) ? 0.5 : 1, literal: true }) - 1;
        if (r.length > 1 && r.length <= 5) add(g, r.join(' '), 1.3, pl);
        for (let i = 0; i + 1 < r.length; i++) add(g, r[i] + ' ' + r[i + 1], 1, pl);
        for (const w of r) add(g, w, r.length === 1 ? 1 : 0.25, pl);
      }
      if (opts.extra?.length) {
        const g = groups.push({ n: 'AI gợi ý', w: 1, ai: true }) - 1;
        opts.extra.forEach((x) => add(g, x, 1));
      }
      // Hỏi toàn chữ thông thường ("người là gì"): vẫn tìm nguyên câu
      if (!groups.length && a.words.length) {
        const g = groups.push({ n: a.words.join(' '), w: 1, literal: true }) - 1;
        if (a.words.length <= 8) add(g, a.words.join(' '), 1.3, pl);
        for (let i = 0; i + 1 < a.words.length; i++) add(g, a.words[i] + ' ' + a.words[i + 1], 0.6, pl);
        if (a.words.length === 1) add(g, a.words[0], 1, pl);
      }
    }

    // Hỏi "là gì": ưu tiên đoạn định nghĩa
    if (!a.crisis && a.intents.some((i) => i.id === 'what')) {
      groups.forEach((g, gi) => {
        const names = g.topic ? a.topics.find((x) => x.t === g.topic).said.concat(g.topic.k.slice(0, 2)) : [g.n];
        for (const n of names) for (const f of ['thế nào là ', 'và thế nào là ', 'như thế nào là ', 'đây gọi là ', 'được gọi là ']) add(gi, f + n, 1.5, false);
      });
    }

    const P = this.passages.length;
    const score = new Float32Array(P), cover = new Float32Array(P);
    const hits = this.scan(this.tok, this.starts, phrases);
    const thits = this.scan(this.ttok, this.tstarts, phrases);
    const gw = groups.map((g, gi) => (phrases.some((p, i) => p.group === gi && hits[i].size) ? g.w : 0));
    const sumW = gw.reduce((x, y) => x + y, 0) || 1;
    const idf = phrases.map((_, i) => Math.log(1 + (P - hits[i].size + 0.5) / (hits[i].size + 0.5)));
    groups.forEach((g, gi) => {
      if (!gw[gi]) return;
      const part = new Map();
      phrases.forEach((p, i) => {
        if (p.group !== gi) return;
        // tiêu đề bài có từ cần tìm
        if (p.ids.length > 1 || p.w >= 0.7) for (const si of thits[i].keys()) {
          const r = this.rangeOf(si);
          for (let x = r[0]; x < r[1]; x++) if (hits[i].has(x)) part.set(x, (part.get(x) || 0) + p.w * idf[i] * 0.6);
        }
        for (const [x, tf] of hits[i]) {
          const len = this.starts[x + 1] - this.starts[x];
          const norm = 0.5 + 0.5 * len / this.avg;
          part.set(x, (part.get(x) || 0) + p.w * idf[i] * (tf * 2) / (tf + 1.2 * norm));
        }
      });
      for (const [x, v] of part) { score[x] += v * g.w; cover[x] += gw[gi]; }
    });

    // Ý định: cộng nhẹ cho đoạn nói về nguyên nhân / cách làm / kết quả
    const ik = a.intents.flatMap((i) => i.k.split('|')).filter(Boolean).map((t) => ({ ids: this.compile(t, false), plain: false })).filter((p) => p.ids);
    const boost = new Uint8Array(P);
    if (ik.length) this.scan(this.tok, this.starts, ik).forEach((m) => { for (const x of m.keys()) boost[x] = 1; });

    // Thanh Tịnh Đạo là luận: không trộn vào lời kinh, chỉ hiện khi người dùng chọn xem riêng
    const isTreatise = (x) => !!BOOKS[this.suttas[this.passages[x].s].b].treatise;
    let max = 0, treatise = 0;
    for (let x = 0; x < P; x++) {
      if (!score[x]) continue;
      if (isTreatise(x) !== (opts.book === 'vt')) { treatise = Math.max(treatise, score[x] * Math.pow(cover[x] / sumW, 0.8)); score[x] = 0; continue; }
      const len = this.starts[x + 1] - this.starts[x];
      const u = this.suttas[this.passages[x].s].u;
      // Chuyện Tiền Thân và tiểu sử các vị Trưởng lão là phần kể chuyện (chú giải): xếp sau lời kinh
      if (u.startsWith('ja')) score[x] *= 0.6; else if (u.startsWith('th')) score[x] *= 0.85;
      score[x] *= Math.pow(cover[x] / sumW, 0.8) * (boost[x] ? 1.15 : 1) * (len < 25 ? 0.6 : 1);
      if (score[x] > max) max = score[x];
    }

    // Bài tiêu biểu của chủ đề: nâng đoạn khớp nhất trong bài đó
    const nTopic = groups.filter((g) => g.topic).length || 1;
    const why = new Map();
    for (const [gi, ref, rank] of curated) {
      const [u, anchor] = ref.split('~');
      const s = this.byId.get(u);
      if (!s || opts.book === 'vt') continue;
      const [r0, r1] = this.rangeOf(s.i);
      const own = new Set();
      phrases.forEach((p, i) => { if (p.group === gi && p.w >= 0.7) for (const x of hits[i].keys()) own.add(x); });
      let best = -1, bv = -1;
      const local = (text) => {
        const ids = text && this.compile(text, false);
        return ids ? this.scan(this.tok.subarray(this.starts[r0], this.starts[r1]), this.starts.slice(r0, r1 + 1).map((v) => v - this.starts[r0]), [{ ids, plain: false }])[0] : null;
      };
      let inA = local(anchor);
      // bài không chứa từ khoá của chủ đề (hoặc chỉ khớp ở mảnh quá ngắn): lấy đoạn cốt lõi
      if (!inA) {
        let strong = false;
        for (let x = r0; x < r1; x++) if (own.has(x) && this.starts[x + 1] - this.starts[x] >= 20) strong = true;
        if (!strong || (a.crisis && POINT[u])) inA = local(POINT[u]);
      }
      for (let x = r0; x < r1; x++) {
        const v = score[x] + (inA?.has(x - r0) ? 1000 + inA.get(x - r0) : 0);
        if (v > bv) { bv = v; best = x; }
      }
      if (best < 0) continue;
      score[best] += (max || 1) * (rank ? 0.95 - rank * 0.08 : 1.2) / Math.pow(nTopic, 0.35);
      why.set(best, groups[gi].n);
    }

    let order = [];
    for (let x = 0; x < P; x++) if (score[x] > 0 && (!opts.book || this.suttas[this.passages[x].s].b === opts.book)) order.push(x);
    const suttaCount = new Set(order.map((x) => this.passages[x].s)).size;
    if (a.crisis) order = order.filter((x) => why.has(x));
    order.sort((x, y) => score[y] - score[x]);

    // Mỗi bài lấy một đoạn; đoạn gần như trùng lời thì gộp vào "bài tương tự"
    const out = [], seen = new Map(), limit = opts.limit || 30;
    for (const x of order) {
      if (out.length >= limit) break;
      const si = this.passages[x].s;
      if (seen.has(si)) { const r = seen.get(si); if (r.pi !== undefined && r.more.length < 4) r.more.push(x); continue; }
      const bag = this.bag(x);
      const twin = out.find((r) => similar(r.bag, bag) > 0.62);
      if (twin) { twin.like.push(this.suttas[si].u); seen.set(si, {}); continue; }
      const r = { pi: x, sutta: this.suttas[si], score: score[x], cover: cover[x] / sumW, bag, like: [], more: [], key: why.get(x) || '' };
      seen.set(si, r); out.push(r);
    }
    for (const r of out) delete r.bag;

    for (const r of out) { const p = this.passages[r.pi]; r.x = { u: r.sutta.u, a: p.a, b: p.b, ca: p.ca, cb: p.cb }; }
    // Câu hỏi khớp một mục đã chọn sẵn → đưa đúng các đoạn ấy lên đầu
    let answer = null, near = [];
    if (!a.crisis && !opts.book && a.words.length) {
      const m = this.matchAnswers(a.q, a.plain);
      const safe = a.abuse ? ANSWERS.findIndex((x) => x.q[0] === ABUSE.answer) : -1;
      if (safe >= 0) m.splice(0, m.length, { i: safe, q: ANSWERS[safe].q[0], sim: 1 });      // an toàn trước, không xét mục nào khác
      else if (ANSWERS[opts.pick]) m.unshift({ i: opts.pick, q: ANSWERS[opts.pick].q[0], sim: 1 });      // AI đã chọn mục
      if (m[0]?.sim >= 0.5 && (m[0].sim > 0.85 || m[0].sim - (m[1]?.sim || 0) >= 0.05)) {      // hai mục ngang nhau thì để người hỏi chọn
        const e = ANSWERS[m[0].i];
        answer = { gist: e.y, q: m[0].q, sim: m[0].sim };
        const picked = e.r.map((ref) => this.locateRef(ref)).filter(Boolean).map(({ text, ...x }) => ({
          x, sutta: this.byId.get(x.u), answer: true, like: [], more: [], key: '', hi: [{ ids: this.compile(text, false), w: 1, plain: false }],
        }));
        const have = new Set(picked.map((p) => p.x.u));
        out.splice(0, out.length, ...picked, ...(a.abuse ? [] : out.filter((r) => !have.has(r.sutta.u)).slice(0, limit)));
      }
      near = m.filter((x, k) => (answer ? x.i !== m[0].i && x.sim >= 0.45 : x.sim >= 0.22 || (x.sim >= 0.17 && x.shared > 1))).slice(0, 3).map((x) => ANSWERS[x.i].q.includes(x.q) ? x.q : ANSWERS[x.i].q[0]);
    }

    const literal = a.runs.length === 1 && !a.intents.length && a.words.length <= 5 || (a.words.length <= 4 && !a.intents.length);
    let exact = null;
    if (literal && !a.crisis) {
      const ids = this.compile(a.q, a.plain);
      if (ids) {
        const m = this.scan(this.tok, this.starts, [{ ids, plain: a.plain }])[0];
        const ss = new Set(); let n = 0;
        for (const [x, c] of m) { const b = this.suttas[this.passages[x].s].b; if (opts.book ? b !== opts.book : BOOKS[b].treatise) continue; ss.add(this.passages[x].s); n += c; }
        if (n) exact = { suttas: ss.size, times: n };
      }
    }
    const weak = !answer && !a.crisis && !(opts.book && !out.length) && (!out.length || (!groups.some((g) => g.topic || g.ai) && !exact && (out[0].cover < 0.6 || max < 6 || a.words.length >= 4)));
    return {
      analysis: a, results: out, answer, near, weak, exact, suttaCount,
      groups: groups.filter((g, i) => gw[i]), missing: groups.filter((g, i) => !gw[i]).map((g) => g.n),
      terms: phrases.filter((p, i) => hits[i].size), titles: a.crisis ? [] : this.byTitle(a),
      crisis: a.crisis, abuse: a.abuse,
      treatise: !a.crisis && !a.abuse && !opts.book && !weak && treatise > max * 0.3,      // Thanh Tịnh Đạo cũng bàn về điều này
    };
  }

  rangeOf(si) {
    if (!this.range) {
      this.range = this.suttas.map(() => [Infinity, 0]);
      this.passages.forEach((p, x) => { const r = this.range[p.s]; if (x < r[0]) r[0] = x; r[1] = x + 1; });
      this.range.forEach((r) => { if (r[0] === Infinity) r[0] = r[1] = 0; });
    }
    return this.range[si];
  }

  bag(x) { return new Set(this.tok.subarray(this.starts[x], this.starts[x + 1])); }

  /** Bài kinh có tên khớp, hoặc số hiệu: "mn 10", "trung bộ 10", "tương ưng 56.11" */
  byTitle(a) {
    const q = a.words.map(a.plain ? plainWord : normWord);
    while (q.length && ['bai', 'bai1', 'kinh'].includes(q[0])) q.shift();
    if (!q.length || q.length > 8 || (q.length === 1 && q[0].length < 4)) return [];
    const out = [];
    for (const s of this.suttas) {
      if (BOOKS[s.b].treatise) continue;
      const t = words(s.t).map(a.plain ? plainWord : normWord);
      for (let i = 0; i + q.length <= t.length; i++) {
        if (q.every((w, j) => w === t[i + j])) { out.push([t.length, s]); break; }
      }
    }
    return out.sort((x, y) => x[0] - y[0]).slice(0, 4).map((x) => x[1]);
  }

  byRef(q) {
    const s = plainWord(q).replace(/[^a-z0-9.\- ]/g, ' ').replace(/\s+/g, ' ').trim();
    const v = s.match(/^(?:thanh tinh dao|ttd)(?: chuong)?(?: (\d+) ?([a-d])?)?$/);
    if (v) return this.byId.get(`vt${v[1] || 1}${v[2] || ''}`) || this.byId.get(`vt${v[1] || 1}a`) || null;
    // Tiểu Bộ: "pháp cú 212" (số kệ), "phật tự thuyết 8.8", "ud 8.8", "trưởng lão ni kệ 33", "tiền thân 1"
    const k = s.match(/^(?:kinh )?(phap cu|dhp|phat tu thuyet|ud|phat thuyet nhu vay|it|truong lao tang ke|thag|truong lao ni ke|thig|chuyen tien than|tien than|ja|kinh tap|tieu tung)(?: ke| so| cau)* ?(\d+)(?:[. ](\d+))?$/);
    if (k) {
      const c = { 'phap cu': 'dhp', 'phat tu thuyet': 'ud', 'phat thuyet nhu vay': 'it', 'truong lao tang ke': 'thag', 'truong lao ni ke': 'thig', 'chuyen tien than': 'ja', 'tien than': 'ja', 'kinh tap': 'snp', 'tieu tung': 'kp' }[k[1]] || k[1];
      if (c === 'dhp') {
        for (const x of this.suttas) if (x.u.startsWith('dhp')) { const p = x.p.findIndex((t) => verseNo(t) === +k[2]); if (p >= 0) return { s: x, p }; }
        return null;
      }
      return this.byId.get(c + k[2] + (k[3] ? '.' + k[3] : '')) || null;
    }
    const m = s.match(/^(?:kinh )?(dn|mn|sn|an|kp|snp|truong|trung|tuong ung|tang chi)(?: bo)?(?: kinh)?(?: so)? ?(\d+)(?:[. ](\d+))?$/);
    if (!m) return null;
    const b = { truong: 'dn', trung: 'mn', 'tuong ung': 'sn', 'tang chi': 'an' }[m[1]] || m[1];
    if (!m[3]) return this.byId.get(b + m[2]) || null;
    const head = `${b}${m[2]}.`, n = +m[3];
    return this.byId.get(head + n) || this.suttas.find((x) => {
      if (!x.u.startsWith(head)) return false;
      const [lo, hi] = x.u.slice(head.length).split('-').map(Number);
      return hi && n >= lo && n <= hi;
    }) || null;
  }

  // ── Giải nghĩa từ khó ──
  glossIndex() {
    if (this.gidx) return this.gidx;
    this.gidx = new Map();
    GLOSSARY.forEach(([names], g) => names.replace('*', '').split('|').forEach((n) => {
      const ids = this.compile(n, false);
      if (!ids) return;
      if (!this.gidx.has(ids[0])) this.gidx.set(ids[0], []);
      this.gidx.get(ids[0]).push({ ids, g });
    }));
    for (const l of this.gidx.values()) l.sort((a, b) => b.ids.length - a.ids.length);
    return this.gidx;
  }

  /** Từ khó trong một chuỗi, cụm dài được ưu tiên: [[đầu, cuối, số mục], …] */
  gloss(text) {
    const idx = this.glossIndex(), { ids, pos } = this.locate(text), out = [];
    for (let i = 0; i < ids.length; i++) {
      const hit = idx.get(ids[i])?.find((t) => t.ids.every((id, j) => ids[i + j] === id));
      if (!hit) continue;
      out.push([pos[i][0], pos[i + hit.ids.length - 1][1], hit.g]);
      i += hit.ids.length - 1;
    }
    return out;
  }

  /** Từ khó có trong câu hỏi (gõ không dấu cũng nhận nếu đúng trọn câu) */
  glossFor(question) {
    const found = [...new Set(this.gloss(question).map((x) => x[2]))];
    if (found.length || hasMarks(question)) return found;
    const q = words(question).map(plainWord).join(' ').replace(/ (la gi|nghia la gi)$/, '');
    const g = GLOSSARY.findIndex(([n]) => n.replace('*', '').split('|').some((x) => words(x).map(plainWord).join(' ') === q));
    return g < 0 ? [] : [g];
  }

  locate(text) {
    const ids = [], pos = [];
    for (const m of text.matchAll(WORD)) {
      const w = m[0].normalize('NFC').toLowerCase();
      ids.push(this.raw.get(w) ?? this.vocab.get(normWord(w)) ?? -1);
      pos.push([m.index, m.index + m[0].length]);
    }
    return { ids, pos };
  }

  /** Vị trí chữ cần tô trong một chuỗi: [[đầu, cuối], …] */
  marks(text, terms) {
    const { ids, pos } = this.locate(text), out = [];
    for (const t of terms) {
      if (t.ids.length === 1 && t.w < 0.3) continue;
      for (let i = 0; i + t.ids.length <= ids.length; i++) {
        if (t.ids.every((id, j) => (t.plain ? this.plain[ids[i + j]] : ids[i + j]) === id)) out.push([pos[i][0], pos[i + t.ids.length - 1][1]]);
      }
    }
    out.sort((x, y) => x[0] - y[0] || y[1] - x[1]);
    const merged = [];
    for (const r of out) {
      const l = merged[merged.length - 1];
      if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push([...r]);
    }
    return merged;
  }
}

function similar(a, b) {
  const [s, l] = a.size < b.size ? [a, b] : [b, a];
  let n = 0;
  for (const x of s) if (l.has(x)) n++;
  return n / (a.size + b.size - n);
}

/** Gộp đoạn ngắn, cắt đoạn quá dài ở cuối câu. ca/cb: vị trí chữ khi đoạn bị cắt. */
function cutPassages(s) {
  const out = [];
  let cur = null;
  const push = () => { if (cur) { out.push(cur); cur = null; } };
  const count = (t) => t.split(/\s+/).length;
  s.p.forEach((t, i) => {
    const n = count(t);
    if (t.startsWith('# ')) { push(); cur = { a: i, b: i, ca: 0, cb: t.length, text: t, n }; return; }
    if (n > 170) {
      // tiêu đề nhỏ đứng ngay trước thì để riêng, không dính vào mảnh bị cắt
      push();
      let from = 0;
      const cuts = [];
      for (const m of t.matchAll(/[.!?;:…][”’)]*\s+|\n/g)) {
        const at = m.index + m[0].length;
        if (count(t.slice(from, at)) >= 110 && count(t.slice(at)) >= 40) { cuts.push(at); from = at; }
      }
      let p = 0;
      for (const c of [...cuts, t.length]) { out.push({ a: i, b: i, ca: p, cb: c, text: t.slice(p, c) }); p = c; }
      return;
    }
    if (cur && cur.n + n > 130) push();
    if (!cur) cur = { a: i, b: i, ca: 0, cb: t.length, text: t, n };
    else { cur.b = i; cur.text += '\n' + t; cur.n += n; }
  });
  push();
  return out;
}

const verseNo = (t) => +(t.match(/^(?:> )?[“"]?(\d+)\b/) || [])[1] || 0;
/** Số kệ trong một đoạn: "kệ 209–212" */
function verses(s, paras) {
  if (!paras || !/^(dhp|thag|thig|vt)/.test(s.u)) return '';
  const n = paras.map(verseNo).filter(Boolean);
  return n.length ? `, ${s.b === 'vt' ? 'đoạn' : 'kệ'} ${n[0]}${n.length > 1 ? '–' + n[n.length - 1] : ''}` : '';
}
/** Dẫn nguồn đầy đủ. paras: đoạn được trích (để ghi số kệ) */
export function cite(s, paras) { return `${title(s)} – ${place(s, paras)}`; }
export function place(s, paras) {
  const b = BOOKS[s.b], no = s.u.replace(/^[a-z]+/, '');
  if (s.b === 'dn' || s.b === 'mn') return `${b.name} Kinh, bài số ${no}`;
  const v = s.v ? ', ' + s.v.replace(/^([IVXLC]+)[.:]\s*/, '$1. ') : '';
  if (s.b === 'vt') return `${b.name}, ${s.v}${verses(s, paras)}`;
  if (s.b === 'kn') return `${b.name} Kinh, ${s.c}${v}${s.u.startsWith('dhp') ? '' : ', ' + (/^(ja)/.test(s.u) ? 'chuyện số ' : /^th/.test(s.u) ? 'vị thứ ' : 'kinh ') + no}${verses(s, paras)}`;
  return `${b.name} Kinh, ${s.c}${v}, kinh ${no}`;
}
export const title = (s) => (/^[\d.–-]+$/.test(s.t) ? `Kinh số ${s.t}` : s.t.replace(/\.$/, ''));
/** Người dịch, ghi kèm mỗi trích dẫn */
export const translator = (s) => (s.b === 'vt' ? 'Luận của ngài Buddhaghosa, Ni sư Thích Nữ Trí Hải dịch' : 'HT. Thích Minh Châu dịch');
const CODE = { vt: 'TTĐ', kp: 'Kp', dhp: 'Dhp', ud: 'Ud', it: 'It', snp: 'Snp', thag: 'Thag', thig: 'Thig', ja: 'Ja' };
export const code = (s) => s.u.replace(/^([a-z]+)(.*)$/, (_, p, n) => `${CODE[p] || p.toUpperCase()} ${n}`);
