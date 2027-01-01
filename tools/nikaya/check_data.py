#!/usr/bin/env python3
"""Đối chiếu từng chữ dữ liệu đã tạo với bản gốc, và báo số bài còn thiếu.
   python3 tools/nikaya/check_data.py <sc-data> web/nikaya/data"""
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
print(f'Đối chiếu {n} bài, lệch {bad}')
sys.exit(bool(bad))
