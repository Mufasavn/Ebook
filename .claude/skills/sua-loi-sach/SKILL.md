---
name: sua-loi-sach
description: Chẩn đoán và sửa lỗi khi sách (PDF/EPUB/TXT) nhập vào app Đọc Sách hiển thị sai – lỗi phông chữ tiếng Việt (VNI, TCVN3, ký hiệu { | } ~ thay chữ có dấu, ƣ, Ð), mất hình minh hoạ, đoạn văn bị tách/gộp sai, tiêu đề đầu trang hay số trang lọt vào nội dung, chú thích chen giữa đoạn, mục lục rác. Dùng khi người dùng gửi file hoặc link sách và báo "lỗi font", "không có hình", "chữ bị dính", "mục lục sai"…
---

# Sửa lỗi sách trong app Đọc Sách

App (thư mục `web/`) chuyển PDF thành chữ chảy tự do để đọc dễ (chữ to, giãn dòng). Vì đọc **lớp chữ** của PDF
(không vẽ trang như ảnh), mọi lỗi trong lớp chữ đều lộ ra. Mọi bản sửa phải là **quy tắc chung cho mọi sách**,
không bao giờ viết mã riêng cho một cuốn.

Giao tiếp với người dùng bằng **tiếng Việt**, dễ hiểu, không thuật ngữ.

## Các file liên quan
- `web/js/pdfreflow.js` – bộ chuyển PDF: ghép dòng/đoạn, phông cũ (`fixLegacy`, `vniDecode`, `tcvnDecode`),
  tự học bảng sửa ký hiệu (`learnBrokenMap`), chuẩn hoá (`normalizeVi`, `tidyBlocks`), tiêu đề chạy
  (`removeHeadersFooters`), chú thích (`splitNotes`), hình (`pageImageBoxes`, `cropImages`).
- `web/js/importer.js` – nhập PDF/EPUB/TXT (EPUB: hình qua `epubImage`), tên sách (`fixMeta`).
- `web/js/reader.js` – hiển thị (khối `h` tiêu đề, `p` đoạn, `n` chú thích, `img` hình); sửa sách đã nhập khi mở.
- `tools/LOI-PHONG-CHU.md` – **danh sách lỗi đã gặp và cách sửa. Đọc trước tiên**, cập nhật sau khi sửa.
- `tools/audit-book.js` – kiểm tra toàn bộ một cuốn. `tools/shot-book.js` – chụp màn hình trong app.
- `tools/tests/` – bộ test hồi quy (`run.js`, mẫu trong `pdfs/*.pdf` + kết quả mong đợi `*.json`; `gen.js`,
  `gen-images.js` tạo mẫu).

## Quy trình

1. **Lấy file sách.** File người dùng tải lên nằm trong thư mục uploads; nếu là link thì tải bằng `curl`
   (nếu mạng chặn trang đó: dùng công cụ môi trường để thêm đúng tên miền, nói rõ lý do với người dùng).
   Đặt file trong scratchpad, không đưa sách vào repo (bản quyền, dung lượng).

2. **Chạy máy chủ thử:** `cd web && python3 -m http.server 8765` (chạy nền).

3. **Kiểm tra toàn bộ cuốn:** `node tools/audit-book.js <file.pdf>` → xem:
   - *Ký hiệu lỗi phông còn lại* > 0 → bảng mã hỏng chưa học được.
   - *Chữ sai tiếng Việt* → phông cũ (VNI/TCVN3), Ð/ƣ, chữ hỏng; bỏ qua tên nước ngoài, chữ Pali, viết tắt.
   - *Chữ dính nhau* → mất dấu cách.
   - *Hình*: PDF có ảnh mà "đã chèn" = 0 → lỗi lấy hình.
   - *Đoạn chữ có thể bị mất* → đối chiếu: tiêu đề chạy/số trang (đúng là bỏ) hay chữ thật bị mất (lỗi).
   - *Mục lục* có mục rác (tiêu đề + số trang, câu kết thúc bằng ":") → lỗi nhận diện tiêu đề.
   - `audit.json` trường `text`: toàn bộ nội dung sau chuyển đổi; tìm đoạn bị tách/gộp sai.
   Với PDF có hình, mở thêm vài trang bằng công cụ đọc PDF (Read với `pages`) để so với bản gốc.

4. **Xem tận mắt:** `node tools/shot-book.js <file.pdf> <thư-mục>` → đọc ảnh `shot-dau.png`, `shot-hinh.png`,
   `shot-chuthich.png`.

5. **Tìm nguyên nhân bằng toạ độ dòng** khi đoạn văn sai: in các dòng của trang (x, y, xEnd, cỡ chữ) từ
   `page.getTextContent()`; so với lề trái/phải, khoảng cách dòng, hình bên cạnh.

6. **Sửa bằng quy tắc chung** trong `pdfreflow.js`/`importer.js`. Nguyên tắc:
   - Chỉ đổi chữ khi chắc chắn: dùng `viValid` (âm tiết tiếng Việt thật) để kiểm tra kết quả.
   - Không đụng chữ Pali/nước ngoài, chữ viết tắt, lỗi chính tả có sẵn trong sách gốc.
   - Ưu tiên bằng chứng từ chính cuốn sách (từ, cặp từ viết đúng ở chỗ khác) hơn bảng cố định.

7. **Thêm mẫu test** cho lỗi mới vào `tools/tests/pdfs/` (tạo PDF bằng Chromium `page.pdf()` như `gen.js` /
   `gen-images.js`, kèm `*.json` kết quả mong đợi; hình ghi là `{ "t": "img", "x": "[img]" }`).

8. **Chạy hồi quy:** `node tools/tests/run.js` phải in `all pass`; chạy lại `audit-book.js` cho cuốn đang sửa và
   các cuốn khác người dùng đã gửi (nếu còn file) để chắc không hỏng chỗ khác.
   Kiểm tra cú pháp: `node --input-type=module --check < web/js/<file>.js`.

9. **Phát hành:** tăng số phiên bản ở `web/js/settings.js` ("Đọc Sách · phiên bản x.y") và tên bộ nhớ đệm
   `CACHE` trong `web/sw.js`; thêm dòng vào `tools/LOI-PHONG-CHU.md`; commit, push (GitHub Pages tự đăng).

10. **Báo người dùng** (tiếng Việt): lỗi gì, vì sao, đã sửa cho mọi sách thế nào, kết quả kiểm tra (số liệu
    trước/sau), điểm còn lại chưa sửa được; nhắc tắt hẳn app mở lại tới khi thấy phiên bản mới, rồi bấm
    **⋯ → 🔄 Chuyển đổi lại** cho sách đã nhập trước đó.

## Lưu ý
- Sách scan (chỉ có ảnh) hoặc lỗi phông không giải mã được → app hiển thị trang gốc dạng ảnh (`mode: 'image'`).
- Không thêm tải sách từ link (người dùng đã bỏ tính năng này ở bản 1.6).
- Không giúp lấy sách có bản quyền từ trang bán/đọc sách trực tuyến.
