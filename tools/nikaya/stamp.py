#!/usr/bin/env python3
"""Ghi dấu vân tay của mã app và dữ liệu vào web/nikaya/sw.js. Chạy sau mỗi lần sửa web/nikaya:
   python3 tools/nikaya/stamp.py          (thêm --check để chỉ kiểm tra)"""
import glob, hashlib, os, re, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/nikaya')
def mark(files):
    h = hashlib.sha256()
    for f in sorted(files): h.update(os.path.relpath(f, W).encode()); h.update(open(f, 'rb').read())
    return h.hexdigest()[:10]
data = glob.glob(W + '/data/*')
app = [f for f in glob.glob(W + '/**/*', recursive=True) if os.path.isfile(f) and f not in data and not f.endswith('sw.js')]
old = open(W + '/sw.js', encoding='utf8').read()
new = re.sub(r"nikaya-app-\w+", 'nikaya-app-' + mark(app), old)
new = re.sub(r"nikaya-data-\w+", 'nikaya-data-' + mark(data), new)
if '--check' in sys.argv: sys.exit(0 if new == old else 'sw.js chưa cập nhật: chạy python3 tools/nikaya/stamp.py')
open(W + '/sw.js', 'w', encoding='utf8').write(new)
