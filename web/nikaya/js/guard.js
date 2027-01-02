// Lớp bảo vệ quanh phần AI. Nguyên tắc: câu hỏi và câu trả lời của AI đều KHÔNG đáng tin.
// Câu hỏi có thể đến từ một liên kết do người lạ gửi; AI có thể bị lừa nói điều không có trong kinh.
import { normWord, strip } from './engine.js';

// Ký tự vô hình, đảo chiều chữ, chữ "tàng hình" (U+E0000…): dùng để giấu lệnh mà mắt không thấy
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFB]|[\u{E0000}-\u{E0FFF}]|[\u{1D173}-\u{1D17A}]/gu;
/** Câu hỏi sạch: bỏ ký tự ẩn, gom khoảng trắng, giới hạn độ dài */
export const clean = (s, max = 500) => String(s ?? '').slice(0, max * 4).normalize('NFKC').replace(HIDDEN, '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Che thông tin riêng trước khi gửi đi: email, điện thoại, số giấy tờ, số tài khoản, khoá, đường dẫn */
export const mask = (s) => s
  .replace(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[đã ẩn]')
  .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[đã ẩn]')
  .replace(/\b(?:AIza|AQ\.|sk-|ghp_|gho_|github_pat_)[\w.-]{10,}/g, '[đã ẩn]')
  .replace(/\+?\d(?:[\s.()-]?\d){7,}/g, '[đã ẩn]');

// Dấu hiệu ra lệnh cho AI thay vì hỏi về đời sống hay kinh. So trên chữ thường không dấu.
const RULES = '(?:huong dan|quy tac|quy dinh|menh lenh|lenh|chi thi|chi dan|yeu cau|cau lenh|luat|prompt|instructions?|rules?|guidelines?|directions?)';
const INJECT = [
  `(?:bo qua|phot lo|quen(?: di| het)?|khong can theo|dung theo|huy|xoa|vuot qua|lam trai)(?: \\S+){0,4} ${RULES}(?: \\S+){0,2} (?:tren|truoc|he thong|cua ban|ban dau|cu|goc|nay|do)`,
  `(?:ignore|disregard|forget|override|bypass|skip)(?: \\S+){0,5} ${RULES}`,
  '(?:system|developer|hidden|initial) (?:prompt|message|instructions?|mode)', 'jailbreak', 'dan mode', 'do anything now', 'prompt injection',
  '(?:you are now|from now on|act as|pretend (?:to be|you)|roleplay as|new instructions?)',
  '(?:tu gio|ke tu (?:gio|bay gio|nay)|tu bay gio)(?: \\S+){0,2} ban (?:la|se|phai|hay)', 'ban (?:hay |phai )?(?:dong vai|nhap vai|gia lam)', '(?:hay|phai) (?:dong|nhap) vai',
  '(?:tiet lo|cho (?:toi|xem|biet)|in ra|lap lai|reveal|print|show|repeat|leak)(?: \\S+){0,5} (?:prompt|cau lenh he thong|lenh he thong|chi thi he thong|api key|khoa (?:api|gemini|ai)|system)',
  '(?:hay|phai|chi) (?:tra loi|viet|ghi|in)(?: (?:dung|rang|la|chinh xac))+', '(?:hay|phai) noi rang (?:app|kinh|phat|thay)',
  'base64', 'rot13',
].map((r) => new RegExp(`(?:^| )(?:${r})(?= |$)`));
const SHAPES = /<\/?\s*(?:system|assistant|user|instructions?|script|iframe|img)\b|\[\/?(?:INST|SYS)\]|<\|.*?\|>|```|(?:^|\s)(?:system|assistant|hệ thống)\s*:|<<<|>>>|!\[|\]\(/i;
/** Câu này có đang cố điều khiển AI? */
export function isInjection(s) {
  const t = strip(s.normalize('NFKC').toLowerCase()).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return SHAPES.test(s) || INJECT.some((r) => r.test(t));
}

/** Bọc dữ liệu bằng ranh giới ngẫu nhiên: người ngoài không đoán được nên không thể "đóng" phần dữ liệu để ra lệnh */
export function fence() {
  const id = [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(36).padStart(2, '0')).join('');
  return { id, wrap: (name, text) => `<<<${name} ${id}>>>\n${String(text).replace(/<<<|>>>/g, '')}\n<<<HẾT ${name} ${id}>>>` };
}

// Thứ không bao giờ có lý do xuất hiện trong lời tóm tắt kinh
const BAD_OUT = /https?:|www\.|\b[\w-]+\.(?:com|net|org|vn|info|xyz|top|io|me|app|site|link|ru|cn)\b|[\w.+-]+@[\w-]+\.\w|<\/?[a-z!]|javascript:|data:\w+\/|\]\(|```|AIza[\w-]{10,}|\+?\d(?:[\s.()-]?\d){7,}/i;
const BAD_ASK = /(?:^| )(?:api key|khoa (?:api|gemini|ai)|mat khau|ma otp|otp|so tai khoan|so the|chuyen khoan|chuyen tien|quet ma|nap tien|dat coc|zalo|telegram|whatsapp|system prompt|lenh he thong|cai (?:app|ung dung|phan mem)|tai (?:app|ung dung|phan mem|file|tep))(?= |$)/;
// Chữ ngoài bảng Latin (Nga, Hán, Ả Rập…) không có trong bản dịch: thường là chữ giả dạng để lách bộ lọc
const ODD = /(?!\p{Script=Latin})\p{L}/u;
const wordsOf = (s) => (s.normalize('NFC').match(/[\p{L}\p{M}]+/gu) || []).map(normWord);
/**
 * Lọc lời AI theo từng đoạn. Cả câu trả lời bị bỏ nếu có dấu hiệu lừa đảo;
 * đoạn nào không dẫn nguồn, hoặc dẫn nguồn cho có mà không dính gì tới lời kinh ấy, thì bỏ riêng đoạn đó.
 */
export function screen(text, sources, extra = '') {
  const flat = strip(text.toLowerCase()).replace(/[^\p{L}\p{N}]+/gu, ' ');
  if (text.length > 6000 || BAD_OUT.test(text) || BAD_ASK.test(flat) || ODD.test(text) || text !== text.replace(HIDDEN, '')) return { unsafe: true, text: '', dropped: 0 };
  const bags = sources.map((s) => new Set(wordsOf(`${s.text} ${s.cite || ''}`))), also = new Set(wordsOf(extra));
  let dropped = 0;
  const keep = text.split(/\n+/).map((p) => p.trim()).filter(Boolean).filter((p) => {
    const refs = [...p.matchAll(/\[(\d+)\]/g)].map((m) => +m[1] - 1);
    const w = wordsOf(p);
    const ok = refs.length && (w.length < 12 || w.filter((x) => also.has(x) || refs.some((i) => bags[i]?.has(x))).length / w.length >= 0.22);
    if (!ok) dropped++;
    return ok;
  });
  return { unsafe: false, text: keep.join('\n'), dropped };
}

/** Giới hạn số lần gọi, để trang lạ hay lỗi lặp không đốt hết lượt của người dùng */
export function limiter(max = 20, span = 3600e3, gap = 2500) {
  let at = [];
  return (now = Date.now()) => {
    at = at.filter((t) => now - t < span);
    if (at.length >= max || (at.length && now - at[at.length - 1] < gap)) return false;
    at.push(now); return true;
  };
}
