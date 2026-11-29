# Bản 1.5 – Tải sách từ link Google Drive (cất riêng)

Bản này **không dùng tiếp**. App chính phát triển từ bản 1.4 → 1.6, 1.7…
Thư mục `web/` ở đây là toàn bộ mã của bản 1.5 (commit `9e22326`).

## Vì sao cần khoá API
- Google Drive chặn trang web tải file trực tiếp (lỗi 403, không có CORS).
- Các máy chủ trung gian miễn phí (allorigins, corsproxy.io, codetabs) đều hỏng.
- Drive API chính thức của Google cho phép trang web tải file, nhưng cần **khoá API** (miễn phí).

## Tạo khoá API (khoảng 5 phút, không cần thẻ)
1. Mở **console.cloud.google.com**, đăng nhập Google, đồng ý điều khoản.
2. **Select a project → New Project**, đặt tên "DocSach" → **Create**.
3. Tìm **Google Drive API** → **Enable**.
4. **APIs & Services → Credentials → + Create credentials → API key** → sao chép khoá (bắt đầu bằng `AIza…`).
5. (Không bắt buộc, nên làm) Bấm vào khoá:
   - **Application restrictions: Websites** → thêm `https://mufasavn.github.io/*`
   - **API restrictions: Restrict key → Google Drive API** → **Save**
6. Trong app bản 1.5: **Cài đặt → Tải sách từ Google Drive** → dán khoá → **Lưu**.

File trên Drive phải chia sẻ **"Bất kỳ ai có đường liên kết"**.

## Mã liên quan
- `web/js/importer.js`: `driveFileId()`, `fetchDrive()` – gọi
  `https://www.googleapis.com/drive/v3/files/{id}?alt=media&key=…`
- `web/js/settings.js`: `driveKeyCard()` – ô nhập khoá và hướng dẫn.
- `web/js/util.js`: cài đặt `driveKey`.
