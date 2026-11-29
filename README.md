# 📖 Đọc Sách – ứng dụng đọc sách cá nhân cho iPhone

Ứng dụng SwiftUI (iOS 17.4+), miễn phí, dùng riêng, không cần tài khoản hay đồng bộ iCloud.

## Tính năng

| Nhóm | Chi tiết |
|---|---|
| **Tìm sách** | Gõ tên sách → tìm cùng lúc trên **Wikisource tiếng Việt** (văn học VN đã hết bản quyền), **Project Gutenberg** (sách nước ngoài miễn phí), **Open Library** (thông tin, ảnh bìa) và **Internet** (trình duyệt trong app: bấm tải PDF/EPUB là sách tự vào Thư viện) |
| **Nhập sách** | Nhập từ app Tệp, iCloud Drive, "Mở bằng Đọc Sách" từ Zalo/Telegram/Mail, hoặc dán link tải trực tiếp |
| **Đọc PDF & EPUB** | Lật trang ngang hoặc cuộn dọc, mục lục, tua nhanh, chạm mép trái/phải để lật trang |
| **Đọc sách nước ngoài bằng tiếng Việt** | Bôi đen để dịch đoạn; dịch cả trang PDF (kể cả trang scan, nhờ nhận dạng chữ); **tự dịch từng chương EPUB** dạng song ngữ hoặc chỉ tiếng Việt (iOS 18+, Apple Translation, chạy trên máy, có lưu bản dịch) |
| **Lưu trang** | Tự nhớ vị trí đang đọc của từng cuốn; lưu nhiều trang (🔖), xem danh sách, vuốt để xoá, xoá tất cả |
| **Thói quen đọc** | Mục tiêu mặc định 20 phút/ngày, vòng tiến độ, **chuỗi ngày (streak)** + kỷ lục, biểu đồ 7 ngày, **thống kê theo năm** (số giờ, số sách đọc xong, biểu đồ theo tháng, lịch đọc kiểu GitHub), nhắc đọc mỗi ngày |
| **Chống mỏi mắt** | 6 giao diện (Trắng, Giấy, Xanh dịu, Đêm, Đêm ấm, Đen), **tự đổi ngày/đêm theo giờ**, áp dụng cả cho PDF; lọc ánh sáng xanh; giảm sáng dưới mức tối thiểu; nhắc nghỉ mắt 20-20-20; tuỳ chỉnh phông, cỡ chữ, giãn dòng |

## Cài lên iPhone (miễn phí, không cần App Store)

### Cách 1 – Có máy Mac
1. Cài **Xcode 16** trở lên (miễn phí trên Mac App Store).
2. Mở `Ebook.xcodeproj`, đợi Xcode tải thư viện ZIPFoundation.
3. Chọn target **Ebook** → tab **Signing & Capabilities** → **Team**: thêm Apple ID của bạn (Personal Team).
4. Đổi **Bundle Identifier** thành tên riêng, ví dụ `com.tenban.docsach`.
5. Cắm iPhone, bật **Chế độ nhà phát triển** (Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển), bấm ▶︎ Run.
6. Lần đầu: trên iPhone vào Cài đặt → Cài đặt chung → **Quản lý VPN & thiết bị** → tin cậy Apple ID của bạn.

> Với Apple ID miễn phí, app hết hạn sau **7 ngày** – chỉ cần cắm máy và bấm Run lại (dữ liệu vẫn giữ nguyên).

### Cách 2 – Không có Mac (dùng Windows)
1. Mỗi lần push code, GitHub Actions tự build file **DocSach.ipa** (tab *Actions* → chọn lần build mới nhất → tải *DocSach-ipa*).
2. Cài **Sideloadly** (hoặc AltStore) trên Windows, cắm iPhone, kéo file `.ipa` vào và đăng nhập Apple ID để ký.
3. Tin cậy Apple ID trên iPhone như bước 6 ở trên.

## Cấu trúc mã nguồn

```
Ebook/
├── App/        Điểm khởi chạy, TabView
├── Models/     Book, Bookmark, ReadingSession (SwiftData), cài đặt & giao diện
├── Services/   Nhập sách, giải nén EPUB, tìm sách, đếm giờ đọc, dịch & OCR
├── Reader/     Trình đọc PDF (PDFKit) và EPUB (WKWebView), các bảng tuỳ chỉnh
├── Library/    Thư viện
├── Search/     Tìm sách + trình duyệt trong app
├── Habit/      Mục tiêu, streak, thống kê năm (Swift Charts)
└── Settings/   Cài đặt
```

## Lưu ý

App chỉ tích hợp sẵn các kho sách hợp pháp. Trình duyệt trong app là trình duyệt thông thường – bạn tự chịu trách nhiệm với nội dung mình tải về.
