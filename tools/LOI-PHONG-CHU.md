# Các lỗi phông chữ / bố cục PDF đã gặp và cách app tự sửa

App tự sửa các lỗi dưới đây cho **mọi sách** khi nhập (PDF, phần lớn cũng áp dụng cho EPUB/TXT).
Sách nhập bằng bản cũ được sửa lại khi mở, hoặc dùng “Chuyển đổi lại”.

| Lỗi | Ví dụ | Gặp ở | Cách sửa (web/js/pdfreflow.js) |
|---|---|---|---|
| Phông VNI (VNI-Times) | `PHAÙP MOÂN NIEÄM` → PHÁP MÔN NIỆM | Sách Phật giáo, kinh Nikaya | `vniDecode` + `fixLegacy`: chỉ nhận khi ra âm tiết tiếng Việt thật (`viValid`) |
| Phông TCVN3 (.VnTime/ABC) | `Ch­¬ng mét` → Chương một | Sách in trước 2010 | `tcvnDecode`; dòng đã chắc là TCVN3 thì giải mã cả chữ “trông như đúng” |
| Ký hiệu thay chữ có dấu (bảng mã PDF hỏng) | `nh{` → nhà, `{ nghĩa` → ý nghĩa | Đồi Thỏ, Lão Tử | `learnBrokenMap`: tự học từ chính cuốn sách (từ + cặp từ viết đúng ở chỗ khác), suy ra độ lệch mã chung; dự phòng bảng `{ | } ~ → à á â ã` |
| Chữ ƣ/Ƣ thay ư/Ư | `CHƢƠNG` → CHƯƠNG | Lão Tử | `cleanText` |
| Chữ Ð/ð (Iceland) thay Đ/đ | `Ðức` → Đức | Pháp môn niệm Ân-Đức-Phật | `normalizeVi` |
| Hai chữ dính nhau | `buồnngủ` → buồn ngủ | Pháp môn niệm Ân-Đức-Phật | `normalizeVi` → `splitGlued` |
| Tiêu đề chạy + số trang | `LỜI NÓI ĐẦU 3`, `2- Ân-Đức-Phật Sammāsambuddho 27` | Pháp môn niệm Ân-Đức-Phật | `removeHeadersFooters` (lặp ở trang lân cận), `tidyBlocks` |
| Chú thích cuối trang chen giữa đoạn | `1 Bộ Therāpadānapāli…` | Kinh sách có chú thích | `splitNotes`: chữ nhỏ dưới thân bài, mở đầu bằng số/`*` → hiện sau đoạn văn |
| Số chú thích nhỏ thành dòng riêng | `(1)` | Kinh Pali | bỏ dòng số nhỏ |
| Trang nhiều dòng `* …` thụt vào làm sai lề | đoạn văn dính nhau | Kinh sách liệt kê | lề trái = vị trí nhỏ nhất có nhiều dòng |
| Sách căn trái, mục lục, thơ | đoạn bị cắt / bị gộp | Lão Tử, Truyện Kiều | `firstWordFits`, nhận diện trang thơ |

| Mất hình minh hoạ | Hoàng Tử Bé không có tranh | PDF, EPUB có hình | `pageImageBoxes` + `cropImages` (PDF), `epubImage` (EPUB): chèn đúng vị trí; bỏ hình trang trí lặp ≥4 trang, ảnh nền |
| Chữ chạy quanh hình bị tách từng dòng | trang tiểu sử tác giả | Hoàng Tử Bé | `effLeft`/`effRight`: lề tính cả hình bên cạnh; hình cạnh đoạn văn đặt sau đoạn |
| Trang giãn dòng rộng hơn cả sách | mỗi dòng thành một đoạn | Hoàng Tử Bé | `gapRef`: khoảng cách dòng riêng của trang |
| Tên sách/tác giả trong thông tin PDF bằng phông VNI | `EXUPEÙRY` | Hoàng Tử Bé | `fixMeta` (importer.js) |

| Trang có ít dòng (trang cuối sách ngắn) bị tách từng dòng | lề = 0 | mẫu test images.pdf | lề dự phòng lấy theo cả sách khi không có trang cùng chẵn/lẻ |
| Khoảng hở giữa hình và chữ bị tính là thụt đầu dòng | đoạn chạy quanh hình bị tách | mẫu test images.pdf | `sideLeft`: lề = vị trí bắt đầu chung của các dòng cạnh hình |

Không sửa: lỗi chính tả có sẵn trong sách gốc (vd `Tíểu`), chữ Pali (ñāti, puñña, ṃ…), chữ viết tắt (QĐXB).

Quy trình đầy đủ: skill `.claude/skills/sua-loi-sach/SKILL.md`. Kiểm tra một cuốn: `node tools/audit-book.js sach.pdf`; chụp màn hình: `node tools/shot-book.js sach.pdf`; hồi quy: `node tools/tests/run.js`.
