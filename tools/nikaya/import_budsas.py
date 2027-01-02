#!/usr/bin/env python3
"""Bổ sung Tiểu Bộ (và SN 35.82) từ budsas.net – chỉ các tập ghi 'Hòa thượng Thích Minh Châu dịch Việt'.

  python3 tools/nikaya/import_budsas.py <thư mục lưu trang đã tải> web/nikaya/data
Chạy sau build_data.py. Trang chưa có thì tự tải về (u-kinh-tieubo1, 3, 4; không lấy tập II, V–X vì có người dịch khác).
Lời kinh giữ nguyên văn; chỉ đổi Ð → Đ, ngoặc kép thẳng → cong, gạch đầu lời thoại → —.
"""
import glob, html, json, os, re, subprocess, sys
from html.parser import HTMLParser

BASE = 'https://budsas.net/uni/'
T1, T3, T4 = 'u-kinh-tieubo1/', 'u-kinh-tieubo3/', 'u-kinh-tieubo4/'
PAGES = {
    'dhp': [T1 + f'tb12-pc{i}' for i in (1, 2, 3)], 'ud': [T1 + f'tb13-ptt{i}' for i in (1, 2, 3)],
    'it': [T1 + f'tb14-ptnv{i}' for i in (1, 2, 3)], 'snp': [T1 + f'tb15-kt{i}' for i in range(1, 6)],
    'thag': [T3 + 'tb3-ta01-1', T3 + 'tb3-ta01-2'] + [T3 + f'tb3-ta{i:02}' for i in range(2, 11)],
    'thig': [T3 + f'tb3-ni{i:02}' for i in range(1, 5)], 'ja': [T4 + f'tb4-{i:02}' for i in range(1, 13)],
}
BLOCK = {'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'td', 'tr', 'div', 'table', 'blockquote', 'li', 'ul', 'ol', 'hr', 'center', 'dd', 'dt', 'dl'}
GROUP = {'kp': 'Tiểu Tụng', 'dhp': 'Pháp Cú', 'ud': 'Phật Tự Thuyết', 'it': 'Phật Thuyết Như Vậy', 'snp': 'Kinh Tập',
         'thag': 'Trưởng Lão Tăng Kệ', 'thig': 'Trưởng Lão Ni Kệ', 'ja': 'Chuyện Tiền Thân'}


# tb4-07 ghi: truyện 62–67 do cư sĩ Trần Phương Lan dịch → không lấy
OTHER, NOT_HIS = 'từ số 62 đến số 67', {f'ja{i}' for i in range(62, 68)}


class Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.out = []; self.buf = []; self.skip = 0
    def flush(self):
        t = '\n'.join(x for x in (re.sub(r'[ \t\r\xa0]+', ' ', x).strip() for x in ''.join(self.buf).split('\n')) if x)
        if t: self.out.append(t)
        self.buf = []
    def handle_starttag(self, t, a):
        if t in ('script', 'style', 'title'): self.skip += 1
        if t == 'br': self.buf.append('\n')
        elif t in BLOCK: self.flush()
    def handle_endtag(self, t):
        if t in ('script', 'style', 'title'): self.skip -= 1
        elif t in BLOCK: self.flush()
    def handle_data(self, d):
        if not self.skip: self.buf.append(re.sub(r'\s+', ' ', d))


def page(cache, name):
    path = f"{cache}/{name.replace('/', '__')}.htm"
    if not os.path.exists(path):
        os.makedirs(cache, exist_ok=True)
        subprocess.run(['curl', '-sf', '-m', '40', '--retry', '2', '-o', path + '.part', BASE + name + '.htm'], check=True)
        os.replace(path + '.part', path)      # chỉ nhận trang đã tải trọn vẹn
    raw = open(path, 'rb').read().decode('utf8', 'replace')
    p = Text(); p.feed(raw); p.flush()
    if not any('Thích Minh Châu' in x for x in p.out[:6]) and not name.startswith(T4): raise SystemExit(f'{name}: không ghi HT. Thích Minh Châu dịch')
    for x in p.out:
        if len(x) < 200 and re.search(r'(?i)\bdo .{2,60} dịch', x) and OTHER not in x.replace('\n', ' '): raise SystemExit(f'{name}: có ghi chú người dịch khác, cần xem lại: {x}')
    return p.out


NAV = re.compile(r'^(\[|Revised|last updated|[—-]*ooOoo-|Đầu trang|Ðầu trang|Chương trước|Mục Lục các|BuddhaSasana|Tiểu Bộ( Kinh)? -|Hòa thượng Thích Minh Châu|\(Hết Tiểu Bộ|01 \|)', re.I)


def clean(t):
    t = t.replace('\u00d0', '\u0110').replace('\u00f0', '\u0111').replace('\u00ad', '').replace('\ufffd', '')
    t = re.sub(r'(^|[\s(\[—-])"(?=[ \t]*[\w(-])', r'\1“', t)
    t = t.replace('"', '”')
    t = re.sub(r'“[ \t]+', '“', t); t = re.sub(r'[ \t]+”', '”', t)
    t = re.sub(r'^-{1,2}\s*(?=\S)', '—', t)
    return re.sub(r' +([,;:!?.])(?!\.)', r'\1', t)


def para(t):
    t = clean(t)
    lines = t.split('\n')
    if len(lines) >= 3 and sum(map(len, lines)) / len(lines) < 46: return '> ' + t
    return t.replace('\n', ' ')


def roman(s):
    s = {'VL': 'XL', 'XLLII': 'XLII'}.get(s, s)      # lỗi gõ trong nguồn
    v = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}; n = 0
    for a, b in zip(s, s[1:] + ' '): n += -v[a] if v.get(b, 0) > v[a] else v[a]
    return n


def nice(t):   # CHUYỆN PHÁP TỐI THƯỢNG → Chuyện pháp tối thượng
    return t[:1].upper() + t[1:].lower() if t.isupper() else t


def collect(cache, kind):
    out, cur, sect, n, chap, warn = [], None, '', 0, 0, []
    for name in PAGES[kind]:
        ps = page(cache, name)
        fresh = True
        if kind == 'snp': chap += 1; n = 0
        for raw in ps:
            t = clean(raw)
            one = t.replace('\n', ' ')
            one = one.replace('(CCK)', '(CCX)')      # lỗi gõ trong nguồn
            if NAV.match(one) or re.match(r'^(Kinh Pháp Cú|Phẩm \d+-\d+|Tập I+ - |Chương \d+$|Kinh Phật|Kinh Tập$|\^|This document)', one): cur = None if fresh else cur; continue
            head = None
            if kind == 'dhp':
                m = re.match(r'^([IVX]+)\s*[.-]?\s*-?\s*(Phẩm .+)$', one)
                if m: n += 1; head = (f'dhp{n}', m[2].strip(), ''); warn += [one] if roman(m[1]) != n else []
            elif kind == 'ja':
                m = re.match(r'^(\d+)\.\s*(CHUYỆN .+?)\s*(\(Tiền thân.*)?$', one)
                if m: n += 1; head = (f'ja{n}', nice(m[2].strip()) + (' ' + m[3] if m[3] else ''), sect); warn += [one] if int(m[1]) != n else []
                elif re.match(r'^(CHƯƠNG|PHẨM) ', one) and len(one) < 60:
                    if one.startswith('PHẨM'): sect = 'Phẩm ' + one[5:].strip().title()
                    cur = None; continue
            else:
                m = re.match(r'^\(([IVXLC]+) ?\)\s*(.*)$', one)
                if not m and kind == 'thag': m = re.match(r'^\(?([IVXLC]+)(?:-[IVXLC]+\)|\.)\s*(.*Thera.*)$', one)
                got = roman(m[1]) if m else 0
                near = n < got <= n + 8 and kind in ('it', 'thag', 'thig') and got in (n + 1, n + 2)
                if m and len(one) < 150 and (near or got == n + 1 or re.search(r'\d\)*\.?$|^\([IVXLC]+\) (Kết luận|Kinh |Câu hỏi|Các câu|Những)', one)):
                    if got != n + 1: warn.append(f'{one} sau số {n}')
                    n = got if kind in ('it', 'thag', 'thig') and n < got <= n + 8 else n + 1
                    title = re.sub(r'\s*\((?:\d\s*)?(Ud|It|Sn|SN|Ek|Duk|Tik|Cat|Thera|Therì|Theri)[^)]*\)*\.?\s*|\s*It\. \d+\)', ' ', m[2]).strip(' .')
                    num = f'{chap}.{n}' if kind in ('ud', 'snp') else str(n)
                    head = (kind + num, title or f'{GROUP[kind]} {num}', sect)
                elif re.match(r'^(Chương|Phẩm|Tập) ', one) and len(one) < 75 and '.' not in one[:-1]:
                    if kind == 'ud' and one.startswith('Chương'):
                        w = one.split()[1]; names = ['Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám']
                        if w in names and names.index(w) + 1 != chap: chap = names.index(w) + 1; n = 0
                    elif kind == 'it' and one.startswith('Phẩm') and ' – ' not in sect: sect = re.sub(r' · .*', '', sect) + ' · ' + one
                    elif not (kind in ('thag', 'thig') and re.match(r'^Phẩm [IVX]+$', one)): sect = one
                    cur = None; continue
            if head:
                cur = {'u': head[0], 't': head[1], 'c': GROUP[kind], 'v': head[2], 'p': [], 'f': 'b'}
                out.append(cur); fresh = False; continue
            if cur is not None: cur['p'].append(para(raw))
    return out, warn


def main(cache, out):
    kn = json.load(open(f'{out}/kn.json', encoding='utf8'))
    keep = {s['u']: s for s in kn['suttas'] if s.get('f') != 'b'}
    suttas = [s for u, s in keep.items() if u.startswith('kp')]
    for kind in PAGES:
        got, warn = collect(cache, kind)
        got = [s for s in got if s['u'] not in NOT_HIS]
        for s in got: s['p'] = [x for x in s['p'] if OTHER not in x]
        empty = [s['u'] for s in got if not s['p']]
        print(f"{GROUP[kind]}: {len(got)} mục, {sum(len(x.split()) for s in got for x in s['p'])} chữ", 'TRỐNG ' + ' '.join(empty) if empty else '')
        for w in warn: print('   số thứ tự trong nguồn lệch:', w)
        suttas += [keep.get(s['u'], s) for s in got]      # đã có bản SuttaCentral thì giữ bản đó
    kn['suttas'] = suttas
    sn = json.load(open(f'{out}/sn.json', encoding='utf8'))
    sn['suttas'] = [s for s in sn['suttas'] if s['u'] != 'sn35.82']
    if not any(s['u'] == 'sn35.82' for s in sn['suttas']):
        ps = page(cache, 'u-kinh-tuongungbo/tu4-35b')
        i = next(i for i, x in enumerate(ps) if x.startswith('82.IX.'))
        j = next(j for j, x in enumerate(ps) if j > i and x.startswith('IV. Phẩm'))
        at = next(k for k, s in enumerate(sn['suttas']) if s['u'] == 'sn35.81')
        sn['suttas'].insert(at + 1, {**sn['suttas'][at], 'u': 'sn35.82', 't': 'Thế Giới', 'p': [para(re.sub(r'^[\d-]+\)\s*', '', x)) for x in ps[i + 1:j]], 'f': 'b'})
    # Liên kết tới bài tương ứng ở chuaphucminh.com (cùng bản dịch, để người đọc đối chiếu)
    links = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'phucminh.json')))
    dn, mn = (json.load(open(f'{out}/{b}.json', encoding='utf8')) for b in ('dn', 'mn'))
    for b in (dn, mn):
        for s in b['suttas']:
            if s['u'] in links: s['l'] = links[s['u']]
    for b in (kn, sn, dn, mn): json.dump(b, open(f"{out}/{b['id']}.json", 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    idx = json.load(open(f'{out}/index.json', encoding='utf8'))
    for x in idx:
        b = {'kn': kn, 'sn': sn, 'dn': dn, 'mn': mn}.get(x['id'])
        if b: x['count'] = len(b['suttas']); x['bytes'] = os.path.getsize(f"{out}/{x['id']}.json")
    json.dump(idx, open(f'{out}/index.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:3])
