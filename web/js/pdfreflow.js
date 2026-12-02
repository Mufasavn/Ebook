// Chuyển PDF (trang dàn cố định, chữ dính liền) thành văn bản chảy tự do:
// ghép dòng thành đoạn, bỏ số trang / tiêu đề lặp lại, nhận diện tên chương.
import * as pdfjsLib from '../vendor/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;

export function openPdf(data) {
  return pdfjsLib.getDocument({
    data,
    cMapUrl: new URL('../vendor/cmaps/', import.meta.url).href,
    cMapPacked: true,
    isEvalSupported: false,
  }).promise;
}

const median = (arr) => {
  if (!arr.length) return 0;
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};

function cleanText(s) {
  return s.normalize('NFC')
    .replace(/\u01A3/g, 'ư').replace(/\u01A2/g, 'Ư') // ƣ Ƣ (chữ "oi" hiếm) hay bị dùng nhầm thay cho ư Ư
    .replace(/\u00AD(?!\s*$)/g, '') // gạch nối mềm: chỉ giữ ở cuối dòng để biết mà ghép chữ
    .replace(/[ﬀ-ﬆ]/g, (c) => ({ 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' }[c]))
    .replace(/[\u0000-\u0008\u000B-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}


// ===== Phông chữ cũ: VNI và TCVN3 (ABC) — rất hay gặp trong sách Phật giáo, sách Việt cũ =====
// Mỗi từ không hợp lệ được thử giải mã; chỉ nhận khi kết quả là âm tiết tiếng Việt thật.
const T = { s: '́', h: '̀', r: '̉', x: '̃', j: '̣', c: '̂', b: '̆' };
const VNI_MOD = {
  'ù': T.s, 'ø': T.h, 'û': T.r, 'õ': T.x, 'ï': T.j,
  'â': T.c, 'á': T.c + T.s, 'à': T.c + T.h, 'å': T.c + T.r, 'ã': T.c + T.x, 'ä': T.c + T.j,
  'ê': T.b, 'é': T.b + T.s, 'è': T.b + T.h, 'ú': T.b + T.r, 'ü': T.b + T.x, 'ë': T.b + T.j,
};
const VNI_CHAR = { 'ô': 'ơ', 'ö': 'ư', 'ñ': 'đ', 'æ': 'ỉ', 'ó': 'ĩ', 'ò': 'ị', 'î': 'ỵ' };
const isUp = (c) => c !== c.toLowerCase();
export function vniDecode(w) {
  let out = '';
  for (const ch of w) {
    const lo = ch.toLowerCase();
    const last = out.normalize('NFD').replace(/[̀-ͯ]/g, '').slice(-1).toLowerCase();
    if (VNI_MOD[lo] && /[aeiouyơư]/.test(last)) out += VNI_MOD[lo];
    else if (VNI_CHAR[lo]) out += isUp(ch) ? VNI_CHAR[lo].toUpperCase() : VNI_CHAR[lo];
    else out += ch;
  }
  return out.normalize('NFC');
}
const TCVN = {
  '¸': 'á', 'µ': 'à', '¶': 'ả', '·': 'ã', '¹': 'ạ', '¨': 'ă', '¾': 'ắ', '»': 'ằ', '¼': 'ẳ', '½': 'ẵ', 'Æ': 'ặ',
  '©': 'â', 'Ê': 'ấ', 'Ç': 'ầ', 'È': 'ẩ', 'É': 'ẫ', 'Ë': 'ậ', 'Ð': 'é', 'Ì': 'è', 'Î': 'ẻ', 'Ï': 'ẽ', 'Ñ': 'ẹ',
  'ª': 'ê', 'Õ': 'ế', 'Ò': 'ề', 'Ó': 'ể', 'Ô': 'ễ', 'Ö': 'ệ', 'Ý': 'í', '×': 'ì', 'Ø': 'ỉ', 'Ü': 'ĩ', 'Þ': 'ị',
  'ã': 'ó', 'ß': 'ò', 'á': 'ỏ', 'â': 'õ', 'ä': 'ọ', '«': 'ô', 'è': 'ố', 'å': 'ồ', 'æ': 'ổ', 'ç': 'ỗ', 'é': 'ộ',
  '¬': 'ơ', 'í': 'ớ', 'ê': 'ờ', 'ë': 'ở', 'ì': 'ỡ', 'î': 'ợ', 'ó': 'ú', 'ï': 'ù', 'ñ': 'ủ', 'ò': 'ũ', 'ô': 'ụ',
  '­': 'ư', 'ø': 'ứ', 'õ': 'ừ', 'ö': 'ử', '÷': 'ữ', 'ù': 'ự', 'ý': 'ý', 'ú': 'ỳ', 'û': 'ỷ', 'ü': 'ỹ', 'þ': 'ỵ',
  '®': 'đ', '¡': 'Ă', '¢': 'Â', '£': 'Ê', '¤': 'Ô', '¥': 'Ơ', '¦': 'Ư', '§': 'Đ',
};
function tcvnDecode(w) { let out = ''; for (const ch of w) out += TCVN[ch] ?? ch; return out.normalize('NFC'); }

// Kiểm tra âm tiết tiếng Việt chặt chẽ: phụ âm đầu + vần có thật + phụ âm cuối hợp lệ, tối đa 1 dấu thanh
const NUCLEI_OPEN = ['ai', 'ao', 'au', 'ay', 'âu', 'ây', 'eo', 'êu', 'ia', 'iu', 'oi', 'ôi', 'ơi', 'ui', 'ưi', 'ưu', 'ua', 'ưa', 'uơ',
  'iêu', 'yêu', 'oai', 'oay', 'oao', 'oeo', 'uây', 'uôi', 'ươi', 'ươu', 'uya', 'uyu', 'ya'];
const NUCLEI_CLOSED = ['a', 'ă', 'â', 'e', 'ê', 'i', 'o', 'ô', 'ơ', 'u', 'ư', 'y', 'iê', 'yê', 'uô', 'ươ', 'oa', 'oă', 'oe', 'uâ', 'uê', 'uy', 'uyê'];
const VI_STRICT = new RegExp(`^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnpqrstvx])?(?:(${NUCLEI_OPEN.join('|')})|(${NUCLEI_CLOSED.join('|')})(ch|ng|nh|[cmnpt])?)$`);
export function viValid(w) {
  if (!w) return false;
  const nfd = w.toLowerCase().normalize('NFD');
  const tones = (nfd.match(/[̣̀́̃̉]/g) || []).length;
  if (tones > 1) return false;
  const base = nfd.replace(/[̣̀́̃̉]/g, '').normalize('NFC');
  return VI_STRICT.test(base) || (/^gi/.test(base) && VI_STRICT.test('g' + base.slice(2)));
}
// Trả về [chữ đã sửa, cách giải mã ('vni' | 'tcvn' | '')]
function fixLegacyWord(core, force) {
  if (!/[¡-ÿ]/.test(core)) return [core, ''];
  const parts = core.split('-');
  if (force) {
    // Dòng đã chắc chắn là TCVN3: giải mã cả chữ "trông như đúng" (vd "mét" thật ra là "một")
    const out = parts.map((p) => (p && /[¡-ÿ]/.test(p) ? tcvnDecode(p) : p));
    if (out.every((p, i) => !parts[i] || !/[¡-ÿ]/.test(parts[i]) || viValid(p))) return [out.join('-'), 'tcvn'];
  }
  if (parts.every((p) => !p || viValid(p) || !/\p{L}|[¡-ÿ]/u.test(p))) return [core, '']; // đã đúng tiếng Việt
  for (const [fn, how] of [[vniDecode, 'vni'], [tcvnDecode, 'tcvn']]) {
    const out = parts.map((p) => (p && !viValid(p) ? fn(p) : p));
    if (out.every((p, i) => !parts[i] || viValid(parts[i]) || viValid(p))) return [out.join('-'), how];
  }
  return [core, ''];
}
export function fixLegacy(text) {
  if (!/[¡-ÿ]/.test(text)) return text;
  const run = (force) => {
    let tcvn = 0;
    const out = text.replace(/\S+/g, (tok) => {
      const m = tok.match(/^([("'“‘«\[*]*)(.*?)([)"'”’»\].,;:!?…*]*)$/s);
      if (!m || !m[2]) return tok;
      const [w, how] = fixLegacyWord(m[2], force);
      if (how === 'tcvn') tcvn++;
      return m[1] + w + m[3];
    });
    return [out, tcvn];
  };
  const [out, tcvn] = run(false);
  return tcvn ? run(true)[0] : out;
}

// ===== Chuẩn hoá chữ tiếng Việt (áp dụng cho mọi sách: PDF, EPUB, TXT) =====
const VI_MARK = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
// Hai âm tiết bị dính do mất dấu cách khi xuất PDF ("buồnngủ" → "buồn ngủ")
function splitGlued(w) {
  if (w.length < 4 || !VI_MARK.test(w) || viValid(w)) return w;
  for (let k = 2; k <= w.length - 2; k++) {
    const a = w.slice(0, k), b = w.slice(k);
    if (/^[bcdđghklmnpqrstvx]/i.test(b) && viValid(a) && viValid(b)) return a + ' ' + b;
  }
  return w;
}
export function normalizeVi(text) {
  return text
    // Ð/ð (chữ Iceland, trông giống hệt) bị dùng thay Đ/đ → sai khi tìm kiếm, có phông hiển thị lệch
    .replace(/Ð(?=[\p{L}\-\s]|$)/gu, 'Đ').replace(/ð(?=\p{L})/gu, 'đ')
    .replace(/[\p{L}\p{M}]+/gu, splitGlued);
}
// Sau khi ghép đoạn: chuẩn hoá chữ, bỏ tiêu đề chạy kèm số trang còn sót ("MỤC LỤC 3" khi đã có "MỤC LỤC")
export function tidyBlocks(blocks) {
  const seen = new Set();
  const out = [];
  for (const b of blocks) {
    b.x = normalizeVi(b.x);
    if (b.t === 'h') {
      const k = b.x.toLowerCase().replace(/\s+/g, ' ').trim();
      const m = k.match(/^(.*\D)\s+\d{1,3}$/);
      if (m && seen.has(m[1].trim())) continue;
      seen.add(k);
    }
    out.push(b);
  }
  return out;
}

// Gom các mảnh chữ của một trang thành các dòng
function buildLines(items, pageHeight) {
  const frags = [];
  for (const it of items) {
    if (typeof it.str !== 'string' || !it.str) continue;
    const t = it.transform;
    if (Math.abs(t[1]) > 0.5 || Math.abs(t[2]) > 0.5) continue; // chữ xoay dọc: bỏ
    const size = Math.abs(t[3]) || it.height || 10;
    frags.push({ s: it.str, x: t[4], y: pageHeight - t[5], w: it.width || 0, size });
  }
  frags.sort((a, b) => a.y - b.y || a.x - b.x);

  const groups = [];
  for (const f of frags) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(f.y - g.y) <= Math.max(f.size, g.size) * 0.45) {
      g.items.push(f);
      g.size = Math.max(g.size, f.size);
    } else {
      groups.push({ y: f.y, size: f.size, items: [f] });
    }
  }

  const lines = [];
  for (const g of groups) {
    g.items.sort((a, b) => a.x - b.x);
    let text = '';
    let end = null;
    let lastGap = 0;
    let capX = null; // vị trí chữ ngay sau drop cap (các dòng sau thụt vào đúng chỗ này)
    let inkEnd = null; // mép phải của mảnh chữ (không tính khoảng trắng) gần nhất
    const sizes = [];
    for (const f of g.items) {
      if (end != null) {
        const gap = f.x - end;
        // chữ cái đầu chương phóng to (drop cap): "C" + "húng" → "Chúng"
        const dropCap = /^\p{Lu}$/u.test(text) && f.size < g.items[0].size * 0.6;
        if (dropCap) capX = f.x;
        if (gap > f.size * 0.18 && !dropCap && !/\s$/.test(text) && !/^\s/.test(f.s)) text += ' ';
        if (f.s.trim() && inkEnd != null) lastGap = f.x - inkEnd;
      }
      if (f.s.trim()) inkEnd = f.x + f.w;
      text += f.s;
      end = Math.max(end ?? -Infinity, f.x + f.w);
      for (let k = Math.min(f.s.trim().length, 40); k > 0; k--) sizes.push(f.size); // cỡ chữ tính theo số ký tự
    }
    text = cleanText(fixLegacy(text));
    if (!text) continue;
    // Dòng mục lục: "Tên chương ....... 12" hoặc số trang đứng cách xa ở cuối dòng
    let toc = false;
    const leader = text.match(/^(.*?\S)\s*(?:[.…·_]\s?){4,}\s*([\dIVXLCivxlc]{1,5})$/);
    if (leader) { text = leader[1] + ' … ' + leader[2]; toc = true; }
    else if (/\S\s+[\dIVXLCivxlc]{1,5}$/.test(text) && lastGap > g.size * 2) toc = true;
    lines.push({ text, x: g.items[0].x, xEnd: end, y: g.y, size: median(sizes) || g.size, toc, capX });
  }
  // Drop cap nằm riêng một dòng: ghép vào dòng chữ thường ngay sau nó
  for (let i = lines.length - 2; i >= 0; i--) {
    const a = lines[i], b = lines[i + 1];
    if (/^\p{Lu}$/u.test(a.text) && a.size > b.size * 1.8 && /^\p{Ll}/u.test(b.text) && b.y - a.y < a.size * 1.5) {
      b.text = a.text + b.text;
      b.capX = b.x;
      b.x = Math.min(a.x, b.x);
      lines.splice(i, 1);
    }
  }
  return lines;
}

const HEAD_RE = /^((chương|chuong|phần|phan|hồi|hoi|quyển|quyen|tập|tap|mục|muc|chapter|part|book|lời|loi|phụ lục|vĩ thanh|mở đầu|kết|epilogue|prologue)\b.{0,70}|\d{1,3}\s?[.)]\s+\S.{0,70}|[IVXLC]{1,6}\s?[.)]?(\s+\S.{0,60})?)$/i;
const SENT_END = /[.!?…:;"”’»)\]]$/;
const DIALOG_START = /^[-–—“"«‘]/;
const LETTERS = /\p{L}/gu;
const isAllCaps = (s) => {
  const letters = s.match(LETTERS) || [];
  return letters.length >= 3 && s === s.toUpperCase() && s !== s.toLowerCase();
};

// keepHyphen: tiếng Việt không ngắt âm tiết, gạch nối cuối dòng là của tên phiên âm (Ma-rốc) → giữ lại
// Chữ đầu dòng sau có vừa chỗ trống cuối dòng trước không? Nếu vừa mà vẫn xuống dòng → hết đoạn
// (dùng được cho cả sách căn trái, lề phải lởm chởm)
function firstWordFits(prev, line) {
  const len = Math.max(prev.text.length, 1);
  const charW = (prev.xEnd - prev.x) / len;
  const word = line.text.split(' ')[0] || '';
  return (word.length + 1) * charW < (prev.right - prev.xEnd) * 0.95;
}

function joinText(a, b, keepHyphen = false) {
  if (/\u00AD$/.test(a)) return a.slice(0, -1) + b;
  if (/\p{L}[-\u2010]$/u.test(a) && /^\p{Ll}/u.test(b)) return keepHyphen ? a.slice(0, -1) + '-' + b : a.slice(0, -1) + b;
  return a + ' ' + b;
}

// Phát hiện chữ bị lỗi phông (TCVN3, VNI…): nhiều ký tự Latin-1 không có trong tiếng Việt
function looksGarbled(text) {
  const letters = (text.match(LETTERS) || []).length;
  if (!letters) return false;
  const odd = (text.match(/[\u0080-¿Ä-ÇËÎÏÐÑÖ-ØÛÜÞßä-çëîïðñö-øûüþÿ]/g) || []).length;
  return odd / letters > 0.04;
}

// Một số PDF tiếng Việt gắn sai mã chữ: à á â ã bị nhận thành { | } ~
const VIET_FIX = { '{': 'à', '|': 'á', '}': 'â', '~': 'ã' };
const VIET_CHARS = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gu;
// Âm tiết tiếng Việt hợp lệ: (phụ âm đầu)(vần)(phụ âm cuối)
const VI_VOWELS = 'aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợuùúủũụưừứửữựyỳýỷỹ';
const VI_SYLLABLE = new RegExp(`^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnpqrstvx])?[${VI_VOWELS}]{1,3}(ch|ng|nh|[cmnpt])?$`, 'iu');
const TOKEN_WITH_BRACKET = /[\p{L}{|}~]*[{|}~][\p{L}{|}~]*/gu;
const fixToken = (t) => t.replace(/[{|}~]/g, (c) => VIET_FIX[c]);
const isVietSyllable = (t) => VI_SYLLABLE.test(t);

// Sách tiếng Việt có chữ bị gắn sai mã? (có thể chỉ một phần chữ bị lỗi)
export function needsVietFix(text) {
  const letters = (text.match(LETTERS) || []).length || 1;
  const viet = (text.toLowerCase().match(VIET_CHARS) || []).length;
  if (viet / letters < 0.02) return false; // không phải tiếng Việt
  let ok = 0, bad = 0;
  for (const t of text.match(TOKEN_WITH_BRACKET) || []) {
    if (!/\p{L}/u.test(t)) continue;
    if (isVietSyllable(fixToken(t))) ok++; else bad++;
  }
  return ok >= 8 && ok > bad * 3;
}
// Chỉ sửa những từ mà sau khi sửa trở thành âm tiết tiếng Việt hợp lệ
export function fixViet(text) {
  return text.replace(TOKEN_WITH_BRACKET, (t) => {
    const f = fixToken(t);
    return isVietSyllable(f) ? f : t;
  });
}

// ===== Tự học bảng sửa lỗi phông (mỗi PDF hỏng một kiểu: '{' có thể là 'à' hoặc 'ý'…) =====
// Ký hiệu lạ nằm trong từ được thử thay bằng từng nguyên âm có dấu; chọn nguyên âm làm cho các từ
// sau khi sửa trùng nhiều nhất với những từ viết đúng ở chỗ khác trong chính cuốn sách.
const ODD_CHARS = ['{', '|', '}', '~', '^', '`', '@'];
const VI_VOWELS_ALL = [...'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ'];
const escRe = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function brokenRe(c) {
  const e = escRe(c);
  return new RegExp(`(?<=\\p{L})${e}|${e}(?=\\p{L})|(?<=^|\\s)${e}(?=$|\\s|[.,;:!?)”"])`, 'gu');
}
export function learnBrokenMap(text, debug) {
  const map = new Map();
  const letters = (text.match(LETTERS) || []).length || 1;
  if ((text.toLowerCase().match(VIET_CHARS) || []).length / letters < 0.02) return map; // không phải tiếng Việt
  const ODD_RE = /[{|}~^`@]/;
  const toks = (text.match(/[\p{L}{|}~^`@]+/gu) || []).map((w) => w.toLowerCase());
  // Từ và cặp từ viết đúng trong sách = "từ điển" của chính cuốn sách
  const freq = new Map(), bi = new Map();
  for (let i = 0; i < toks.length; i++) {
    if (ODD_RE.test(toks[i])) continue;
    freq.set(toks[i], (freq.get(toks[i]) || 0) + 1);
    if (i + 1 < toks.length && !ODD_RE.test(toks[i + 1])) { const k = toks[i] + ' ' + toks[i + 1]; bi.set(k, (bi.get(k) || 0) + 1); }
  }
  for (const c of ODD_CHARS) {
    const occ = [];
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (w.includes(c) && !ODD_RE.test(w.split(c).join(''))) occ.push([toks[i - 1] || '', w, toks[i + 1] || '']);
    }
    if (occ.length < 5) continue;
    const scores = [];
    for (const v of VI_VOWELS_ALL) {
      let score = 0;
      for (const [l, w, r] of occ) {
        const f = w.split(c).join(v);
        if (!viValid(f)) continue;
        score += 1;
        if (freq.get(f)) score += 1;
        // đi cùng từ trước / từ sau giống như ở chỗ khác trong sách → bằng chứng mạnh
        if (bi.get(l + ' ' + f)) score += 2;
        if (bi.get(f + ' ' + r)) score += 3;
      }
      scores.push([v, score]);
    }
    scores.sort((x, y) => y[1] - x[1]);
    const [[best, s1], [, s2]] = scores;
    if (debug) debug.push([c, occ.length, scores.slice(0, 4)]);
    if (s1 >= occ.length * 1.5 && s1 > s2 * 1.2) map.set(c, best);
  }
  // Phông hỏng thường lệch đều một khoảng mã (vd { | } ~ → à á â ã cùng lệch 0x65).
  // Nếu ≥2 ký hiệu học được cùng độ lệch → áp độ lệch đó cho mọi ký hiệu lạ (kể cả ký hiệu không có chỗ đúng để học)
  const offs = new Map();
  for (const [c, v] of map) { const d = v.codePointAt(0) - c.codePointAt(0); offs.set(d, (offs.get(d) || 0) + 1); }
  const [d, n] = [...offs].sort((a, b) => b[1] - a[1])[0] || [];
  if (n >= 2) {
    for (const c of ODD_CHARS) {
      const v = String.fromCodePoint(c.codePointAt(0) + d);
      if (VI_VOWELS_ALL.includes(v) && toks.some((w) => w.includes(c))) map.set(c, v);
    }
  }
  return map;
}
export function applyBrokenMap(text, map) {
  for (const [c, v] of map) text = text.replace(brokenRe(c), v);
  return text;
}


// ===== Hình minh hoạ trong PDF =====
// Tìm vị trí các ảnh trên trang (theo phép biến đổi của lệnh vẽ), đơn vị điểm, gốc trên-trái
async function pageImageBoxes(page, vp) {
  const OPS = pdfjsLib.OPS;
  const ol = await page.getOperatorList();
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  let ctm = vp.transform.slice();
  const stack = [];
  const boxes = [];
  for (let i = 0; i < ol.fnArray.length; i++) {
    const fn = ol.fnArray[i], a = ol.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() || ctm;
    else if (fn === OPS.transform) ctm = mul(ctm, a);
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(ctm); if (a && a[0]) ctm = mul(ctm, a[0]); }
    else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() || ctm;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) {
      const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]);
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const box = { x0: Math.max(0, Math.min(...xs)), y0: Math.max(0, Math.min(...ys)), x1: Math.min(vp.width, Math.max(...xs)), y1: Math.min(vp.height, Math.max(...ys)) };
      const key = a && typeof a[1] === 'number' ? `${a[1]}x${a[2]}` : `inline${i}`;
      if (box.x1 - box.x0 >= 45 && box.y1 - box.y0 >= 45) boxes.push({ ...box, key });
    }
  }
  return boxes;
}

// Vẽ trang rồi cắt từng hình ra ảnh JPEG nhỏ gọn
async function cropImages(page, boxes) {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2.2, 1700 / base.width);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const out = [];
  for (const b of boxes) {
    const sx = b.x0 * scale, sy = b.y0 * scale, sw = (b.x1 - b.x0) * scale, sh = (b.y1 - b.y0) * scale;
    const k = Math.min(1, 1000 / sw);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    c.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
    out.push({ y: b.y0, x0: b.x0, x1: b.x1, src: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height });
    c.width = c.height = 0;
  }
  canvas.width = canvas.height = 0;
  return out;
}

export async function pdfToBook(pdf, onProgress = () => {}) {
  const pages = [];
  let totalChars = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const lines = buildLines(tc.items, vp.height);
    totalChars += lines.reduce((a, l) => a + l.text.length, 0);
    let imgBoxes = [];
    try { imgBoxes = await pageImageBoxes(page, vp); } catch {}
    pages.push({ lines, height: vp.height, width: vp.width, imgBoxes, images: [] });
    page.cleanup();
    if (i % 4 === 0 || i === pdf.numPages) onProgress(i / pdf.numPages);
  }

  const allText = pages.flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  // Tự học bảng sửa chữ lỗi phông của riêng cuốn sách này; không học được thì dùng bảng mặc định
  const learned = learnBrokenMap(allText);
  if (learned.size) for (const p of pages) for (const l of p.lines) l.text = applyBrokenMap(l.text, learned);
  // Ký hiệu chưa học được: dùng bảng mặc định ({ | } ~ → à á â ã) nếu sách có dấu hiệu lỗi kiểu này
  const rest = pages.flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  if (needsVietFix(rest)) for (const p of pages) for (const l of p.lines) l.text = fixViet(l.text);
  const isViet = (allText.toLowerCase().match(VIET_CHARS) || []).length > (allText.match(LETTERS) || []).length * 0.02;
  const sample = pages.slice(0, 30).flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  if (totalChars < pdf.numPages * 40) return { mode: 'image', reason: 'scan' };
  if (looksGarbled(sample)) return { mode: 'image', reason: 'font' };

  removeHeadersFooters(pages);

  // Hình minh hoạ: bỏ hình trang trí lặp ở nhiều trang (viền, logo), cắt các hình còn lại
  const keyCount = new Map();
  for (const p of pages) for (const k of new Set(p.imgBoxes.map((b) => b.key))) keyCount.set(k, (keyCount.get(k) || 0) + 1);
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const chars = p.lines.reduce((a, l) => a + l.text.length, 0);
    const boxes = p.imgBoxes.filter((b) => (keyCount.get(b.key) || 0) < 4 &&
      // ảnh phủ gần cả trang mà trang nhiều chữ = ảnh nền → bỏ
      !((b.x1 - b.x0) * (b.y1 - b.y0) > p.width * p.height * 0.7 && chars > 300));
    if (!boxes.length) continue;
    try {
      const page = await pdf.getPage(i + 1);
      p.images = (await cropImages(page, boxes)).sort((a, b) => a.y - b.y);
      page.cleanup();
    } catch {}
  }

  // Thông số chung của thân bài
  const weighted = [];
  for (const p of pages) for (const l of p.lines) for (let k = 0; k < Math.min(l.text.length, 80); k += 8) weighted.push(l.size);
  const body = median(weighted) || 10;
  const gaps = [];
  for (const p of pages) {
    for (let i = 1; i < p.lines.length; i++) {
      const a = p.lines[i - 1], b = p.lines[i];
      const d = b.y - a.y;
      if (d > 0 && d < body * 3 && Math.abs(a.size - body) < body * 0.15 && Math.abs(b.size - body) < body * 0.15) gaps.push(d);
    }
  }
  const lineGap = median(gaps) || body * 1.3;

  // Lề trái/phải từng trang (trang chẵn/lẻ có thể khác nhau)
  const geoms = pages.map((p) => {
    const bodyLines = p.lines.filter((l) => Math.abs(l.size - body) < body * 0.2 && l.text.length > 15);
    if (bodyLines.length < 4) return null;
    const counts = new Map();
    for (const l of bodyLines) { const k = Math.round(l.x); counts.set(k, (counts.get(k) || 0) + 1); }
    // Lề trái = vị trí nhỏ nhất có nhiều dòng bắt đầu (trang nhiều dòng thụt vào như "* …" không làm sai lề)
    const maxC = Math.max(...counts.values());
    const strong = [...counts.entries()].filter(([, c]) => c >= Math.max(2, maxC * 0.25)).sort((a, b) => a[0] - b[0]);
    const left = strong.length ? strong[0][0] : [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const ends = bodyLines.map((l) => l.xEnd).sort((a, b) => a - b);
    const right = ends[Math.floor(ends.length * 0.9)];
    // Trang thơ: hầu hết các dòng bắt đầu bằng chữ hoa và ít dòng chạm lề phải → mỗi dòng một đoạn
    const upper = bodyLines.filter((l) => /^[\p{Lu}\d“"«‘(–—-]/u.test(l.text)).length;
    const full = bodyLines.filter((l) => l.xEnd > right - body * 0.5).length;
    const verse = bodyLines.length >= 6 && upper >= bodyLines.length * 0.8 && full < bodyLines.length * 0.5;
    return { left, right, verse };
  });
  const fallback = (parity) => {
    let g = geoms.filter((x, i) => x && i % 2 === parity);
    if (!g.length) g = geoms.filter(Boolean); // không có trang cùng chẵn/lẻ (sách ngắn) → dùng lề chung của cả sách
    return g.length ? { left: median(g.map((x) => x.left)), right: median(g.map((x) => x.right)) } : { left: 0, right: pages[0].width };
  };
  const fb = [fallback(0), fallback(1)];

  const blocks = [];
  let cur = null;
  let prev = null;
  let prevWasHeading = false;
  let hang = null; // các dòng bị drop cap đẩy sang phải: không phải thụt đầu dòng
  // "trọng1[1]" → "trọng[1]": số chú thích nhỏ bị lặp trước [1]
  const tidy = (x) => x.replace(/(\d{1,3}) ?\[\1\]/g, '[$1]');
  const sideImgs = [];
  let pendingNotes = []; // chú thích cuối trang chờ chèn sau đoạn văn đang dở
  const flush = () => {
    if (cur) { cur.x = tidy(cur.x); blocks.push(cur); cur = null; }
    while (sideImgs.length) blocks.push(sideImgs.shift()); // hình nằm cạnh đoạn văn: đặt sau đoạn
    if (pendingNotes.length && notesReady) { blocks.push(...pendingNotes); pendingNotes = []; }
  };
  let notesReady = false;
  // Tách các dòng chữ nhỏ nằm dưới dòng thân bài cuối cùng của trang
  const splitNotes = (p) => {
    let lastBody = -1;
    p.lines.forEach((l, i) => { if (l.size >= body * 0.92) lastBody = i; });
    if (lastBody < 3) return []; // trang bìa / trang ít chữ: không có chú thích
    const tail = p.lines.slice(lastBody + 1);
    if (!tail.length || !tail.every((l) => l.size <= body * 0.88 && l.y > p.height * 0.5)) return [];
    if (!/^(\[?\d{1,3}\]?|[*†‡])(\s|$|\p{Lu})/u.test(tail[0].text)) return []; // chú thích luôn mở đầu bằng số hoặc dấu *
    p.lines = p.lines.slice(0, lastBody + 1);
    const notes = [];
    for (const l of tail) {
      const startsNote = /^(\[?\d{1,3}\]?|[*†‡])(\s|$|\p{Lu})/u.test(l.text) || !notes.length;
      const last = notes[notes.length - 1];
      if (!startsNote && last) last.x = joinText(last.x, l.text);
      else if (last && /^\d{1,3}$/.test(last.x)) last.x += ' ' + l.text; // số chú thích đứng riêng một dòng
      else notes.push({ t: 'n', x: l.text });
    }
    return notes;
  };

  pages.forEach((p, pi) => {
    notesReady = true; // chú thích của trang trước được chèn ở lần ngắt đoạn kế tiếp
    const pageNotes = splitNotes(p);
    // Số chú thích nhỏ in cao ("(1)", "1") nằm thành dòng riêng → bỏ (chú thích vẫn hiện sau đoạn văn)
    p.lines = p.lines.filter((l) => !(l.size < body * 0.8 && /^\(?\[?\d{1,3}\]?\)?$/.test(l.text)));
    const g = geoms[pi] || fb[pi % 2];
    const width = Math.max(g.right - g.left, body * 10);
    // Khoảng cách dòng riêng của trang (có trang giãn dòng rộng hơn cả sách → đừng coi mỗi dòng là một đoạn)
    const pg = [];
    for (let k = 1; k < p.lines.length; k++) {
      const d = p.lines[k].y - p.lines[k - 1].y;
      if (d > 0 && d < body * 4 && Math.abs(p.lines[k].size - body) < body * 0.2) pg.push(d);
    }
    const gapRef = pg.length >= 5 ? Math.max(lineGap, median(pg)) : lineGap;
    // Lề thực của từng dòng khi có hình nằm cạnh (chữ chạy vòng quanh hình)
    const beside = (b, line) => b.y0 <= line.y && b.y1 >= line.y - line.size;
    // Lề của các dòng nằm cạnh mỗi hình = vị trí bắt đầu nhỏ nhất của chính các dòng đó (tính cả khoảng hở hình–chữ)
    const sideLeft = new Map();
    for (const b of p.imgBoxes) {
      const xs = p.lines.filter((l) => beside(b, l) && l.x >= b.x1 - 2).map((l) => l.x);
      if (xs.length) sideLeft.set(b, Math.min(...xs));
    }
    const effLeft = (line) => {
      let L = g.left;
      for (const b of p.imgBoxes) if (beside(b, line) && b.x1 <= line.x + 2 && sideLeft.has(b)) L = Math.max(L, sideLeft.get(b));
      return L;
    };
    const effRight = (line) => {
      let R = g.right;
      for (const b of p.imgBoxes) if (beside(b, line) && b.x0 >= line.xEnd - 2 && b.x0 < R) R = b.x0;
      return R;
    };
    const imgs = p.images.slice();
    const putImagesAbove = (y, line) => {
      while (imgs.length && imgs[0].y <= y) {
        const im = imgs.shift();
        const blk = { t: 'img', x: '', src: im.src, w: im.w, h: im.h };
        // Hình nằm bên cạnh dòng chữ (chữ chạy quanh hình) mà đoạn văn đang dở → đặt sau đoạn, không cắt ngang câu
        if (cur && line && (im.x1 <= line.x + 2 || im.x0 >= line.xEnd - 2)) { sideImgs.push(blk); continue; }
        flush();
        blocks.push(blk);
        prevWasHeading = false;
      }
    };
    p.lines.forEach((line, i) => {
      putImagesAbove(line.y - line.size, line);
      const before = i > 0 ? line.y - p.lines[i - 1].y : Infinity;
      const after = i < p.lines.length - 1 ? p.lines[i + 1].y - line.y : Infinity;
      const isolated = before > lineGap * 1.6 && after > lineGap * 1.45;
      const short = line.text.length <= 90;
      const big = line.size > body * 1.18;

      let heading = false;
      const notTitle = /[:,;]$/.test(line.text) && !isAllCaps(line.text);
      if (notTitle) heading = false;
      else if (short && big && /\p{L}/u.test(line.text)) heading = true;
      else if (short && isolated && HEAD_RE.test(line.text)) heading = true;
      else if (line.text.length <= 60 && isolated && isAllCaps(line.text) && !DIALOG_START.test(line.text)) heading = true; // câu thoại hét to không phải tiêu đề

      if (heading) {
        const last = blocks[blocks.length - 1];
        if (!cur && prevWasHeading && last && last.t === 'h' && before < lineGap * 2.4) {
          last.x += ' ' + line.text;
        } else {
          flush();
          blocks.push({ t: 'h', x: line.text });
        }
        prevWasHeading = true;
        prev = { ...line, right: effRight(line) };
        return;
      }

      let startNew = !cur;
      if (cur && prev) {
        let indent = line.x - effLeft(line); // lề tính cả hình nằm bên trái dòng (chữ chạy quanh hình)
        if (hang && hang.n-- > 0 && Math.abs(line.x - hang.x) < body * 0.5) indent = 0;
        const prevShort = prev.right - prev.xEnd > body * 2.5;
        const prevFull = prev.right - prev.xEnd < body * 1.5; // dòng trước chạy kín lề phải → đoạn còn tiếp
        if ((g.verse && (!prevFull || /^[\p{Lu}“"«–-]/u.test(line.text))) || line.toc || prev.toc) startNew = true;
        else if (i > 0 && before > gapRef * 1.45) startNew = true;
        else if (indent > body * 0.9 && indent < width * 0.5) startNew = true;
        else if (prevShort && (SENT_END.test(prev.text) || DIALOG_START.test(line.text))) startNew = true;
        else if (prev.right - prev.xEnd > width * 0.25 && firstWordFits(prev, line)) startNew = true;
        else if (/https?:\/\/|www\./i.test(prev.text) || /https?:\/\/|www\./i.test(line.text)) startNew = true; // dòng có link (quảng cáo, nguồn) đứng riêng
        else if (SENT_END.test(prev.text) && DIALOG_START.test(line.text)) startNew = true;
      }
      if (line.capX != null) hang = { x: line.capX, n: 3 };
      if (startNew) {
        flush();
        cur = { t: 'p', x: line.text };
      } else {
        cur.x = joinText(cur.x, line.text, isViet);
      }
      prevWasHeading = false;
      prev = { ...line, right: effRight(line) };
    });
    putImagesAbove(Infinity); // hình nằm dưới dòng chữ cuối trang
    if (pageNotes.length) { pendingNotes.push(...pageNotes); notesReady = false; }
  });
  notesReady = true;
  flush();
  for (const b of blocks) b.x = b.x.replace(/\u00AD/g, '');

  return { mode: 'text', blocks: tidyBlocks(blocks) };
}

function removeHeadersFooters(pages) {
  const n = pages.length;
  const key = (t) => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const inZone = (l, p) => l.y < p.height * 0.09 || l.y > p.height * 0.9;
  const counts = new Map();
  for (const p of pages) {
    const seen = new Set();
    for (const l of p.lines) {
      if (!inZone(l, p)) continue;
      const k = key(l.text);
      if (!seen.has(k)) { seen.add(k); counts.set(k, (counts.get(k) || 0) + 1); }
    }
  }
  const limit = Math.max(3, n * 0.2);
  // Tiêu đề chạy kèm số trang (vd "LỜI NÓI ĐẦU 3", "LỜI NÓI ĐẦU 5"): lặp ở các trang lân cận
  const zoneKeys = pages.map((p) => new Set(p.lines.filter((l) => inZone(l, p)).map((l) => key(l.text))));
  // Cỡ chữ phổ biến của sách (tiêu đề chạy thường nhỏ bằng hoặc nhỏ hơn chữ thân bài)
  const allSizes = pages.flatMap((p) => p.lines.map((l) => l.size)).sort((a, b) => a - b);
  const bodyGuess = allSizes[Math.floor(allSizes.length / 2)] || 10;
  const nearRepeat = (pi, k, l) => {
    if (!k.includes('#') || k.length > 90) return false;
    let c = 0;
    for (let j = Math.max(0, pi - 6); j <= Math.min(n - 1, pi + 6); j++) if (j !== pi && zoneKeys[j].has(k)) c++;
    // Lặp ở ≥2 trang gần đó; hoặc ở 1 trang nếu chữ không to hơn thân bài (tiêu đề chạy của chương ngắn)
    return c >= 2 || (c >= 1 && l.size <= bodyGuess * 1.05);
  };
  const pageNum = /^[-–—\s]*(trang|page)?\s*[\divxlc]{1,5}\s*([-–—/]|of|trên)?\s*\d*[-–—\s]*$/i;
  pages.forEach((p, pi) => {
    p.lines = p.lines.filter((l) => !(inZone(l, p) && (pageNum.test(l.text) || (n >= 5 && counts.get(key(l.text)) >= limit) || nearRepeat(pi, key(l.text), l))));
  });
}

// Chia thành các phần (chương). Chương quá dài được chia nhỏ để lật trang mượt.
export function toSections(blocks) {
  const headings = blocks.filter((b) => b.t === 'h').length;
  const useHeadings = headings > 0 && headings <= Math.max(3, blocks.length / 4);
  const chapters = [];
  let s = null;
  for (const b of blocks) {
    if (useHeadings && b.t === 'h') {
      if (!s || s.blocks.some((x) => x.t === 'p')) {
        s = { title: b.x, blocks: [b] };
        chapters.push(s);
      } else {
        s.title = s.blocks.length ? s.title + ' · ' + b.x : b.x;
        s.blocks.push(b);
      }
      continue;
    }
    if (!s) { s = { title: 'Mở đầu', blocks: [] }; chapters.push(s); }
    s.blocks.push(b);
  }
  const out = [];
  chapters.forEach((c, ci) => {
    let part = null;
    let chars = 0;
    let n = 0;
    for (const b of c.blocks) {
      if (!part || (chars > 12000 && b.t !== 'h')) {
        n++;
        part = { title: useHeadings ? c.title : `Phần ${out.length + 1}`, toc: useHeadings ? n === 1 : true, chapter: ci, blocks: [] };
        out.push(part);
        chars = 0;
      }
      part.blocks.push(b);
      chars += b.x.length;
    }
  });
  return out.length ? out : [{ title: 'Nội dung', toc: true, chapter: 0, blocks: [{ t: 'p', x: '(Không có nội dung)' }] }];
}

export async function renderPageToCanvas(pdf, pageNo, cssWidth, cssHeight, ratio = window.devicePixelRatio || 2) {
  const page = await pdf.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(cssWidth / base.width, cssHeight / base.height);
  const vp = page.getViewport({ scale: scale * ratio });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  canvas.style.width = Math.floor(vp.width / ratio) + 'px';
  canvas.style.height = Math.floor(vp.height / ratio) + 'px';
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  page.cleanup();
  return canvas;
}
