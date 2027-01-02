#!/usr/bin/env python3
"""Thanh Tịnh Đạo (Visuddhimagga) – luận của ngài Buddhaghosa, Thích Nữ Trí Hải dịch Việt từ bản Anh của Nanamoli.

  python3 tools/nikaya/import_ttd.py <thư mục lưu trang đã tải> web/nikaya/data
Là LUẬN, không phải kinh: để thành bộ riêng 'vt', app không trộn vào kết quả lời kinh.
Bỏ bảng 89 tâm ở cuối chương XVII (dạng bảng lớn, không đọc được trên điện thoại).
"""
import json, os, re, subprocess, sys
import import_budsas as B

BASE = 'https://budsas.net/uni/u-thanhtinh-dao/'
GIOI, DINH, TUE = 'Phần Thứ Nhất: Giới', 'Phần Thứ Hai: Định', 'Phần Thứ Ba: Tuệ'
CH = [(1, 'ab', GIOI, 'Giảng Nghĩa Về Giới'), (2, '', GIOI, 'Hạnh Đầu Đà (Khổ Hạnh)'), (3, 'ab', DINH, 'Mô Tả Định – Nhận Một Đề Mục Quán'),
      (4, 'ab', DINH, 'Định – Kasina Đất'), (5, '', DINH, 'Định – Những Kasina Khác'), (6, '', DINH, 'Định – Bất Tịnh Quán'),
      (7, 'ab', DINH, 'Định – Sáu Tùy Niệm'), (8, 'abc', DINH, 'Định – Những Đề Mục Quán Khác Bằng Tùy Niệm'), (9, 'ab', DINH, 'Mô Tả Định – Các Phạm Trú'),
      (10, '', DINH, 'Định – Các Vô Sắc Xứ'), (11, '', DINH, 'Mô Tả Định – Kết Luận'), (12, 'ab', DINH, 'Thắng Trí – Các Năng Lực Thần Thông'),
      (13, 'ab', DINH, 'Thắng Trí – Kết Luận'), (14, 'ab', TUE, 'Mô Tả Về Các Uẩn'), (15, '', TUE, 'Mô Tả Về Xứ Và Giới'),
      (16, '', TUE, 'Mảnh Đất Cho Tuệ Tăng Trưởng – Căn Đế'), (17, 'abcd', TUE, 'Đất Cho Tuệ Sanh – Kết Luận'), (18, '', TUE, 'Kiến Thanh Tịnh'),
      (19, '', TUE, 'Đoạn Nghi Thanh Tịnh'), (20, 'ab', TUE, 'Đạo Phi Đạo Tri Kiến Thanh Tịnh'), (21, 'ab', TUE, 'Đạo Tri Kiến Thanh Tịnh'),
      (22, '', TUE, 'Tri Kiến Thanh Tịnh'), (23, '', TUE, 'Các Lợi Ích Trong Sự Tu Tuệ')]
ROMAN = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII'.split()


def page(cache, f):
    path = f'{cache}/u-thanhtinh-dao__{f}.htm'
    if not os.path.exists(path):
        os.makedirs(cache, exist_ok=True)
        subprocess.run(['curl', '-sf', '-m', '40', '--retry', '2', '-o', path + '.part', f'{BASE}{f}.htm'], check=True)
        os.replace(path + '.part', path)
    p = B.Text(); p.feed(open(path, 'rb').read().decode('utf8', 'replace')); p.flush()
    if 'Trí Hải dịch' not in ' '.join(p.out[:5]): raise SystemExit(f'{f}: không thấy tên dịch giả Trí Hải')
    return p.out


SKIP = re.compile(r'^([—-]+ooOoo-+|HẾT|Phần [Tt]h.*|Tuệ Mô Tả Về.*|Chương [IVXL]+( ?\(.*\))?(\s.*)?|\([A-ZĐa-zà-ỹ]+[\w\s.-]*-? ?[Nn]iddesa ?\)|\(Samàdhi-hiddesa\))$', re.S)


def body(cache, f):
    """Các đoạn thuộc nội dung của một trang, chưa đổi chữ"""
    ps = page(cache, f)[3:]
    end = next(i for i, x in enumerate(ps) if x.startswith('01a |'))
    if f == 'ttd-17d': end = next(i for i, x in enumerate(ps) if x.startswith('Bảng I'))       # sau đó là bảng 89 tâm
    return ps[:end]


def main(cache, out):
    suttas = []
    for n, parts, sect, name in CH:
        key = lambda t: re.sub(r'\W+', '', t).lower()
        for k, part in enumerate(parts or ' '):
            part = part.strip(); paras = []
            for i, raw in enumerate(body(cache, f'ttd-{n:02}{part}')):
                one = B.clean(raw).replace('\n', ' ').strip()
                if i < 6 and (SKIP.match(one) or key(one) == key(name) or key(name).startswith(key(one)) and len(one) > 12 or key(one).startswith(key(name)) and 'iddesa' in one or re.match(r'^\(.*niddesa\)$', one)) or re.match(r'^([—-]+ooOoo-+|HẾT)$', one): continue
                if len(one) < 90 and '\n' not in raw and re.match(r'^[\w(]', one) and not re.match(r'^\d+\.?(\s|$)', one) and not re.search(r'[.:;,!”)\]…]$', one): paras.append('# ' + one)
                else: paras.append(B.para(raw))
            suttas.append({'u': f'vt{n}{part}', 't': name + (f' (phần {k + 1})' if parts else ''), 'c': sect, 'v': f'Chương {ROMAN[n - 1]}', 'p': paras, 'f': 'b'})
    path = f'{out}/vt.json'
    json.dump({'id': 'vt', 'name': 'Thanh Tịnh Đạo', 'suttas': suttas}, open(path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    idx = [x for x in json.load(open(f'{out}/index.json', encoding='utf8')) if x['id'] != 'vt']
    idx.append({'id': 'vt', 'name': 'Thanh Tịnh Đạo', 'count': len(suttas), 'bytes': os.path.getsize(path)})
    json.dump(idx, open(f'{out}/index.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(len(suttas), 'phần,', sum(len(p.split()) for s in suttas for p in s['p']), 'chữ')
    # đối chiếu: mọi đoạn phải có trong trang gốc, và chỉ được bỏ dòng tiêu đề chương
    key = lambda t: re.sub(r'[\W_]+', '', t.replace('\u00d0', 'Đ').replace('\u00f0', 'đ')).lower()
    bad = 0
    for s in suttas:
        src = [key(x) for x in body(cache, 'ttd-' + re.sub(r'(\d+)', lambda m: m[1].zfill(2), s['u'][2:]))]
        got = [key(p) for p in s['p']]
        left = [x for x in src if x and x not in got and not re.match('^o+$', x)]
        if any(g not in src for g in got) or any(len(x) > 90 for x in left) or len(left) > 5: bad += 1; print('LỆCH', s['u'], left[:6])
    print('Đối chiếu:', 'khớp' if not bad else f'{bad} phần lệch')
    sys.exit(bool(bad))


if __name__ == '__main__':
    main(*sys.argv[1:3])
