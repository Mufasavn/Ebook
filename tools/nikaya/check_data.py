#!/usr/bin/env python3
"""Đối chiếu từng chữ dữ liệu đã tạo với bản gốc, và báo số bài còn thiếu.
   python3 tools/nikaya/check_data.py <sc-data> web/nikaya/data [thư mục trang budsas]"""
import collections, glob, html, json, os, re, sys
src, out = sys.argv[1:3]
files = {}
for d in ('dn', 'mn', 'sn', 'an', 'kn/kp', 'kn/snp'):
    for f in glob.glob(f'{src}/html_text/vi/pli/sutta/{d}/**/*.html', recursive=True):
        files[os.path.basename(f)[:-5]] = f
n = bad = 0
for b in json.load(open(f'{out}/index.json')):
    have = collections.defaultdict(set)
    for s in json.load(open(f"{out}/{b['id']}.json"))['suttas']:
        if s.get('f') == 'b': continue          # từ budsas: kiểm ở dưới
        r = open(files[s['u']]).read()
        r = re.sub(r'(?s)<footer>.*?</footer>', '', r[r.find('</header>'):])
        r = re.sub(r"(?s)<a class='ref[^>]*>.*?</a>", ' ', r)
        r = html.unescape(re.sub(r'<[^>]+>', '', r)).replace('Ð', 'Đ').replace('ð', 'đ').replace('\xad', '')
        x = re.sub(r'\s', '', r)
        y = re.sub(r'\s', '', ''.join(re.sub(r'^(# |> )', '', p) for p in s['p']))
        n += 1
        if x != y: bad += 1; print('LỆCH', s['u'], len(x), len(y))
        m = re.match(r'([a-z]+\d+)(?:\.(\d+)(?:-(\d+))?)?$', s['u'])
        if m[2]: have[m[1]].update(range(int(m[2]), int(m[3] or m[2]) + 1))
        else: have[b['id']].add(int(re.sub(r'\D', '', m[1])))
    if b['id'] != 'kn':
        for k, v in have.items():
            g = sorted(set(range(1, max(v) + 1)) - v)
            if g: print('  nguồn không có', k, g if len(g) < 12 else f'{g[0]}…{g[-1]} ({len(g)} mục)')
if len(sys.argv) > 3:       # thư mục trang budsas đã tải: mỗi đoạn trong app phải có nguyên văn trong trang gốc
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import import_budsas as B
    key = lambda t: re.sub(r'[\W_]+', '', t.replace('\u00d0', 'Đ').replace('\u00f0', 'đ')).lower()
    text = {k: [key(x) for p in ps for x in B.page(sys.argv[3], p)] for k, ps in B.PAGES.items()}
    text['sn'] = [key(x) for x in B.page(sys.argv[3], 'u-kinh-tuongungbo/tu4-35b')]
    full = {k: ''.join(v) for k, v in text.items()}
    m2 = used = 0
    lines = {k: {tuple(filter(None, map(key, x.split('\n')))) for p in ps for x in B.page(sys.argv[3], p)} for k, ps in B.PAGES.items()}
    for i in ('kn', 'sn'):
        for s in json.load(open(f'{out}/{i}.json'))['suttas']:
            if s.get('f') != 'b': continue
            m2 += 1
            k = re.match('[a-z]+', s['u'])[0]
            for p in s['p']:
                used += len(key(p))
                if p.startswith('> ') and tuple(filter(None, map(key, p[2:].split('\n')))) not in lines.get(k, ()): bad += 1; print('SAI CHỖ XUỐNG DÒNG', s['u'], p[:60])
                if re.search(r'“(\s|$)|[^\s(\[“‘—-]“\w', p) : bad += 1; print('SAI NGOẶC KÉP', s['u'], p[:200])
                if key(p) not in full[k]: bad += 1; print('KHÔNG CÓ TRONG NGUỒN', s['u'], p[:60])
    print(f'Budsas: {m2} bài, giữ được {used / sum(map(len, full.values())):.1%} số chữ của các trang gốc (phần còn lại là tiêu đề, mục lục)')
print(f'Đối chiếu {n} bài, lệch {bad}')
sys.exit(bool(bad))
