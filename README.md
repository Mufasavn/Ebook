# 📖 Đọc Sách – app đọc sách cá nhân cho iPhone

Web app cài lên màn hình chính iPhone (PWA): **cài một lần, dùng mãi**, không cần máy Mac, không hết hạn, tự cập nhật, dùng được khi không có mạng.

**Địa chỉ app:** https://mufasavn.github.io/Ebook/

## Cài lên iPhone
1. Mở địa chỉ trên bằng **Safari**.
2. Bấm nút **Chia sẻ** (ô vuông có mũi tên lên) → **Thêm vào MH chính** → **Thêm**.
3. Mở app từ biểu tượng **Đọc Sách** trên màn hình chính.

## Tính năng
- **Thêm sách:** nút *Tải file lên* (PDF; cũng nhận EPUB, TXT) từ app Tệp / iCloud Drive. Sách tải trong Safari, Zalo, Google Drive: Chia sẻ → Lưu vào Tệp → Tải file lên.
- **Chuyển PDF sang dạng dễ đọc:** ghép dòng thành đoạn, bỏ số trang và tiêu đề lặp lại, nhận diện tên chương → hiển thị chữ to, giãn dòng, cách đoạn như sách điện tử. PDF scan (ảnh) được hiển thị nguyên trang.
- **Đọc:** vuốt trái/phải để lật trang (có thể đảo chiều), chạm mép trái/phải để lật, chạm giữa để ẩn/hiện thanh công cụ, mục lục, toàn màn hình.
- **Lưu trang:** tự nhớ chỗ đang đọc từng cuốn; lưu nhiều trang 🔖, xoá từng trang hoặc xoá tất cả.
- **Thói quen đọc:** mục tiêu 20 phút/ngày, chuỗi ngày (streak) và kỷ lục, biểu đồ 7 ngày, thống kê theo năm (giờ đọc, sách đọc xong, theo tháng, lịch đọc).
- **Chống mỏi mắt:** 6 màu nền, tự đổi ngày/đêm theo giờ, lọc ánh sáng xanh, giảm sáng, nhắc nghỉ mắt 20-20-20, giữ màn hình sáng.
- **Tìm sách:** Wikisource tiếng Việt, Project Gutenberg, tìm trên Google.
- **Sao lưu / khôi phục** dữ liệu ra file.

## Mã nguồn
```
web/            Web app (HTML/CSS/JS thuần, không cần build)
  js/pdfreflow.js   Chuyển PDF thành văn bản chảy tự do
  js/importer.js    Nhập PDF/EPUB/TXT, tải từ link
  js/reader.js      Trình đọc chia trang, vuốt lật trang
  js/library.js, search.js, habit.js, settings.js
  vendor/           pdf.js (Mozilla, Apache-2.0), JSZip (MIT)
ios/            Bản app iOS gốc (SwiftUI) – cần ký bằng Apple ID, không bắt buộc
```
Mỗi lần đẩy code lên nhánh, GitHub Actions tự đăng bản mới lên GitHub Pages; app trên điện thoại tự cập nhật ở lần mở sau.

## Phiên bản
- **1.6** (đang dùng): phát triển tiếp từ 1.4, chỉ thêm sách bằng *Tải file lên* (đã bỏ tải bằng link).
- **1.5** (cất riêng, không dùng tiếp): tải link Google Drive qua Drive API, cần khoá API.
  Mã và hướng dẫn nằm ở `archive/ban-1.5-drive-api/`.
