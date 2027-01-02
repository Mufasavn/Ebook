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

# 🪷 Kinh Nikaya – hỏi đáp và tra cứu kinh

App thứ hai trong kho này, chạy riêng với app Đọc Sách. Hỏi bằng lời thường ngày, app trích nguyên văn lời kinh (bản dịch của HT. Thích Minh Châu) kèm nguồn.

**Địa chỉ app:** https://mufasavn.github.io/Ebook/nikaya/ (cài lên iPhone giống app Đọc Sách ở trên)

- **Dữ liệu:** chỉ bản dịch của HT. Thích Minh Châu. Trường Bộ 34, Trung Bộ 152, Tương Ưng, Tăng Chi lấy từ [SuttaCentral](https://github.com/suttacentral/sc-data); Tiểu Bộ (Pháp Cú, Phật Tự Thuyết, Phật Thuyết Như Vậy, Kinh Tập, Trưởng Lão Tăng/Ni Kệ, Tiền Thân 1–120 trừ 62–67 của dịch giả khác) lấy từ [BuddhaSasana](https://budsas.net/uni/index.htm). Bài Trường Bộ, Trung Bộ có liên kết đối chiếu tới [Chùa Phúc Minh](https://chuaphucminh.com).
- **Thanh Tịnh Đạo** (luận của ngài Buddhaghosa, Thích Nữ Trí Hải dịch) nằm ở bộ riêng `vt`, không trộn vào kết quả lời kinh.
- **Tra cứu** chạy trên máy, không cần mạng. Bảng chủ đề ở `web/nikaya/js/topics.js` nối lời nói đời thường với từ ngữ trong kinh: muốn app hiểu thêm câu hỏi nào thì thêm vào đó.
- **AI tuỳ chọn:** dùng khoá Gemini của người dùng, chỉ tóm tắt các đoạn đã tìm được; câu trả lời không có dẫn nguồn thì không hiển thị.

```
web/nikaya/            App (HTML/CSS/JS thuần)
  js/engine.js         Phân tích câu hỏi, tìm và xếp hạng đoạn kinh
  js/topics.js         Bảng chủ đề, từ khoá, bài kinh tiêu biểu
  js/answers.js        Câu hỏi thường gặp và đoạn kinh trả lời đã đọc, chọn sẵn
  (tools/nikaya/questions.tsv: câu hỏi đời thường kèm mục đúng, để chấm điểm)
  js/guard.js          Bảo vệ phần AI: lọc câu hỏi, chặn lệnh giấu, lọc câu trả lời
  js/synonyms.js       Các cách nói đời thường cùng nghĩa
  js/glossary.js       Giải nghĩa từ khó (chú thích của app)
  js/guide.js          Hỏi lại khi câu hỏi chung, kệ mỗi ngày, nối kinh ↔ Thanh Tịnh Đạo
  js/ai.js             Gọi Gemini và kiểm tra dẫn nguồn
  data/                Lời kinh
tools/nikaya/
  build_data.py        Tạo lại data/ từ kho SuttaCentral 
  import_budsas.py     Bổ sung Tiểu Bộ từ budsas.net (chạy sau build_data.py)
  import_ttd.py        Nhập Thanh Tịnh Đạo từ budsas.net
  stamp.py             Ghi dấu phiên bản vào sw.js – chạy sau mỗi lần sửa app
  check_data.py        Đối chiếu từng chữ với bản gốc
  test.mjs             Kiểm tra tra cứu: node tools/nikaya/test.mjs
```
