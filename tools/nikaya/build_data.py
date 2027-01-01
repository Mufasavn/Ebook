#!/usr/bin/env python3
"""Tạo dữ liệu kinh cho app Kinh Nikaya từ kho mở của SuttaCentral.

  git clone --depth 1 https://github.com/suttacentral/sc-data
  python3 tools/nikaya/build_data.py <thư mục sc-data> web/nikaya/data

Chỉ lấy những bài ghi rõ tác giả là Thích Minh Châu. Lời kinh giữ nguyên văn; chỉ
  - đổi chữ Ð (Eth, U+00D0) của phông cũ thành Đ đúng chuẩn tiếng Việt,
  - bỏ số đoạn ở lề, chân trang và khoảng trắng thừa.
Mỗi đoạn là một chuỗi; tiền tố '# ' là tiêu đề nhỏ, '> ' là kệ (xuống dòng bằng \\n).
"""
import glob, html, json, os, re, sys
from html.parser import HTMLParser

AUTHOR = 'Thích Minh Châu'
BOOKS = [
    ('dn', 'Trường Bộ', ['dn']),
    ('mn', 'Trung Bộ', ['mn']),
    ('sn', 'Tương Ưng Bộ', ['sn']),
    ('an', 'Tăng Chi Bộ', ['an']),
    ('kn', 'Tiểu Bộ', ['kn/kp', 'kn/snp']),
]
AN_NAMES = ['Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một']
BLOCK = {'p', 'h1', 'h2', 'h3', 'li', 'hr'}


def clean(s):
    s = s.replace('\u00d0', '\u0110').replace('\u00f0', '\u0111').replace('\u00ad', '')
    s = re.sub(r'(?<=\w)\x01(?=\w)', ' ', s).replace('\x01', '')
    lines = [re.sub(r'[ \t\r\f\v\u00a0]+', ' ', x).strip() for x in s.split('\n')]
    s = '\n'.join(x for x in lines if x)
    return re.sub(r' +([,;:!?”’])', r'\1', s)


class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.header = []      # (tag, chữ)
        self.paras = []
        self.buf = None
        self.tag = None
        self.in_header = self.in_footer = self.in_body = False
        self.verse = 0
        self.skip = 0

    def flush(self):
        if self.buf is None:
            return
        t = clean(''.join(self.buf))
        tag, self.buf, self.tag = self.tag, None, None
        if not t:
            return
        if self.in_header:
            self.header.append((tag, t.replace('\n', ' ')))
        elif tag in ('h1', 'h2', 'h3', 'sub'):
            self.paras.append('# ' + t.replace('\n', ' '))
        else:
            self.paras.append(('> ' if self.verse else '') + t)

    def glue(self):
        # Nguồn đôi chỗ dính chữ quanh thẻ in nghiêng: 'là<i>khổ</i>thay' → thêm khoảng trắng
        if self.buf and self.buf[-1][-1:].isalpha(): self.buf.append('\x01')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'body': self.in_body = True
        if not self.in_body: return
        if tag == 'header': self.flush(); self.in_header = True
        elif tag == 'footer': self.flush(); self.in_footer = True
        elif tag == 'blockquote': self.flush(); self.verse += 1
        elif tag in BLOCK:
            self.flush()
            self.buf = []
            self.tag = 'sub' if 'subheading' in (a.get('class') or '') else tag
        elif tag == 'br' and self.buf is not None: self.buf.append('\n')
        elif tag in ('i', 'span', 'b', 'strong', 'em') and a.get('lang') != 'pli': self.glue()
        elif tag == 'a' and ('ref' in (a.get('class') or '').split()): self.skip = 1

    def handle_endtag(self, tag):
        if tag == 'header': self.flush(); self.in_header = False
        elif tag == 'footer': self.buf = None; self.in_footer = False
        elif tag == 'blockquote': self.flush(); self.verse -= 1
        elif tag in BLOCK: self.flush()
        elif tag == 'a': self.skip = 0
        elif tag in ('i', 'span', 'b', 'strong', 'em'): self.glue()

    def handle_data(self, d):
        if not self.in_body or self.in_footer or self.skip: return
        if self.buf is None:
            if not d.strip(): return
            self.buf, self.tag = [], 'p'      # chữ nằm ngoài thẻ <p> – không được bỏ sót
        self.buf.append(d.replace('\n', ' '))


def natural(uid):
    return [int(x) if x.isdigit() else x for x in re.findall(r'\d+|[a-z]+', uid)]


def main(src, out):
    os.makedirs(out, exist_ok=True)
    root = os.path.join(src, 'html_text/vi/pli/sutta')
    index = []
    for bid, bname, dirs in BOOKS:
        suttas = []
        for d in dirs:
            for f in glob.glob(f'{root}/{d}/**/*.html', recursive=True):
                raw = open(f, encoding='utf8').read()
                if f"content='{AUTHOR}'" not in raw: continue
                uid = os.path.basename(f)[:-5]
                p = Parser(); p.feed(raw); p.close(); p.flush()
                title = [t for g, t in p.header if g == 'h1'][-1]
                title = re.sub(r'^[\d.]+(?:\s*[–-]\s*[\d.]+)?\.?\s*', '', title) or title
                lis = [t for g, t in p.header if g == 'li']
                if bid == 'sn':
                    chap, sub = lis[0], ' – '.join(lis[1:])
                elif bid == 'an':
                    n = int(re.match(r'an(\d+)', uid)[1])
                    chap, sub = f'Chương {n}: {AN_NAMES[n-1]} Pháp', ' – '.join(lis[1:])
                elif bid == 'kn':
                    chap, sub = ('Tiểu Tụng' if uid.startswith('kp') else 'Kinh Tập'), ''
                else:
                    chap, sub = '', ''
                if not p.paras: print('  nguồn để trống:', uid)   # app sẽ ghi chú, không tự điền
                suttas.append({'u': uid, 't': title, 'c': chap, 'v': sub, 'p': p.paras})
        suttas.sort(key=lambda s: natural(s['u']))
        names = {}                    # tên chương viết thống nhất theo bài đầu tiên
        for s in suttas:
            k = re.match(r'[a-z]+\d+', s['u'])[0] if bid in ('sn', 'an') else s['c']
            s['c'] = names.setdefault(k, s['c'])
        path = f'{out}/{bid}.json'
        json.dump({'id': bid, 'name': bname, 'suttas': suttas}, open(path, 'w', encoding='utf8'),
                  ensure_ascii=False, separators=(',', ':'))
        words = sum(len(x.split()) for s in suttas for x in s['p'])
        index.append({'id': bid, 'name': bname, 'count': len(suttas), 'bytes': os.path.getsize(path)})
        print(bid, len(suttas), 'bài', words, 'chữ', os.path.getsize(path) // 1024, 'KB')
    json.dump(index, open(f'{out}/index.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:3])
