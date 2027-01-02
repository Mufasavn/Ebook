// Dẫn lối: hỏi lại khi câu hỏi còn chung, lời kinh mỗi ngày, nối kinh với Thanh Tịnh Đạo.

// ── Hỏi lại ── khi câu hỏi ngắn và chỉ chạm một chủ đề rộng. Mỗi lựa chọn là một câu hỏi cụ thể hơn.
export const CLARIFY = {
  'Buồn khổ, tuyệt vọng': ['Bạn buồn vì điều gì?', [['Mất người thân', 'Người thân mới mất, tôi đau buồn quá'], ['Chia tay, tình cảm', 'Chia tay người yêu, tôi đau buồn'], ['Công việc, tiền bạc', 'Thất nghiệp, nợ nần thì nên làm gì?'], ['Bệnh tật', 'Bị bệnh nặng, đau đớn thì nên nghĩ thế nào?'], ['Bị người khác chê, nói xấu', 'Bị chê bai, nói xấu thì nên làm gì?'], ['Cô đơn', 'Sống cô độc một mình thế nào cho an vui?'], ['Không rõ vì sao', 'Làm sao để tâm hết sầu muộn, đau khổ?']]],
  'Lo âu, bất an': ['Bạn lo về điều gì?', [['Tương lai', 'Lo lắng về tương lai, làm sao sống trong hiện tại?'], ['Cái chết', 'Tôi sợ chết'], ['Tiền bạc, công việc', 'Dùng tiền và làm ăn thế nào cho yên ổn?'], ['Lỗi lầm đã qua', 'Tôi hối hận vì lỗi lầm đã làm'], ['Suy nghĩ không dừng được', 'Làm sao để bớt vọng tưởng, suy nghĩ nhiều?'], ['Mất ngủ', 'Làm sao để ngủ ngon?']]],
  'Sân hận, nóng giận': ['Bạn đang gặp chuyện nào?', [['Tôi hay nổi nóng', 'Làm sao để trừ khử hiềm hận trong tâm?'], ['Bị người khác xúc phạm', 'Bị xúc phạm, mắng chửi thì nên làm gì?'], ['Giận người trong nhà', 'Vợ chồng hay giận nhau thì nên làm gì?'], ['Không tha thứ được', 'Làm sao để tha thứ, hết thù oán?'], ['Tác hại của cơn giận', 'Nóng giận có hậu quả gì?']]],
  'Sợ hãi': ['Bạn sợ điều gì?', [['Sợ chết', 'Tôi sợ chết'], ['Sợ mất người mình thương', 'Sợ mất người mình yêu thương'], ['Sợ ma, sợ nơi vắng', 'Làm sao hết sợ hãi khi ở rừng vắng?'], ['Sợ bệnh, sợ già', 'Nên nghĩ thế nào về tuổi già và bệnh tật?'], ['Sợ quả báo', 'Lỡ làm ác, hối hận thì phải làm sao?']]],
  'Khổ': ['Bạn muốn hỏi về khổ nào?', [['Vì sao đời là khổ', 'Nguyên nhân của khổ là gì?'], ['Cách hết khổ', 'Con đường tu tập để thoát khổ'], ['Khổ vì tình cảm', 'Vì sao yêu lại khổ?'], ['Khổ vì mất người thân', 'Người thân mới mất, tôi đau buồn quá'], ['Khổ vì bệnh', 'Bị bệnh nặng, đau đớn thì nên nghĩ thế nào?']]],
  'Tình yêu, luyến ái': ['Bạn muốn hỏi về chuyện nào?', [['Chia tay', 'Chia tay người yêu, tôi đau buồn'], ['Chọn người yêu, bạn đời', 'Chọn người yêu, bạn đời thế nào?'], ['Giữ tình cảm bền lâu', 'Làm sao để tình yêu bền lâu?'], ['Ghen tuông', 'Ghen tuông trong tình yêu thì nên làm gì?'], ['Phải xa nhau', 'Phải xa người mình thương'], ['Vì sao yêu lại khổ', 'Vì sao yêu lại khổ?']]],
  'Vợ chồng, hôn nhân': ['Bạn muốn hỏi về chuyện nào?', [['Cách đối xử với nhau', 'Bổn phận của vợ chồng với nhau là gì?'], ['Hay giận, cãi nhau', 'Vợ chồng hay giận nhau thì nên làm gì?'], ['Ngoại tình', 'Chồng tôi ngoại tình'], ['Ly hôn', 'Vợ chồng ly hôn, tôi rất đau lòng'], ['Muốn gặp lại đời sau', 'Vợ chồng có gặp lại nhau kiếp sau không?']]],
  'Hiếu với cha mẹ': ['Bạn muốn hỏi về điều gì?', [['Báo hiếu thế nào', 'Con cái nên phụng dưỡng cha mẹ thế nào?'], ['Cha mẹ đã mất', 'Cúng cho người đã mất có nhận được không?'], ['Cha mẹ đau bệnh', 'Chăm sóc người bệnh thế nào cho đúng?'], ['Dạy con', 'Cha mẹ nên dạy con thế nào?'], ['Công ơn cha mẹ', 'Vì sao không thể trả hết ơn cha mẹ?']]],
  'Tiền bạc, tài sản': ['Bạn muốn hỏi về điều gì?', [['Cách dùng tiền', 'Chia và dùng tài sản thế nào cho đúng?'], ['Làm giàu chân chánh', 'Làm giàu bằng nghề nghiệp lương thiện thế nào?'], ['Đang nợ nần', 'Mắc nợ và không mắc nợ khác nhau thế nào?'], ['Bố thí, từ thiện', 'Bố thí thế nào thì được phước lớn?'], ['Vì sao người giàu, người nghèo', 'Vì sao có người giàu, người nghèo?']]],
  'Cái chết, cận tử': ['Bạn muốn hỏi về điều gì?', [['Chết rồi đi về đâu', 'Chết rồi đi về đâu?'], ['Tôi sợ chết', 'Tôi sợ chết'], ['Người thân vừa mất', 'Người thân mới mất, tôi đau buồn quá'], ['Giúp người sắp mất', 'Nên nói gì với người bệnh nặng sắp chết?'], ['Tập niệm chết', 'Niệm chết có lợi ích gì?'], ['Cúng cho người đã mất', 'Cúng cho người đã mất có nhận được không?']]],
  'Nghiệp, nhân quả': ['Bạn muốn hỏi về điều gì?', [['Nghiệp là gì', 'Thế nào là nghiệp?'], ['Vì sao mỗi người một số phận', 'Vì sao có người giàu, người nghèo?'], ['Đã lỡ làm ác', 'Lỡ làm ác, hối hận thì phải làm sao?'], ['Có phải mọi chuyện do nghiệp cũ', 'Mọi việc có phải đều do nghiệp quá khứ, số phận không?'], ['Người ác mà vẫn sung sướng', 'Vì sao người ác sống sung sướng?']]],
  'Thiền định': ['Bạn đang ở bước nào?', [['Mới bắt đầu', 'Tập thiền niệm hơi thở thế nào?'], ['Tâm hay nghĩ lung tung', 'Làm sao để bớt vọng tưởng khi ngồi thiền?'], ['Hay buồn ngủ', 'Ngồi thiền hay buồn ngủ thì làm sao?'], ['Chướng ngại của thiền', 'Năm triền cái là gì?'], ['Các tầng thiền', 'Bốn thiền, sơ thiền là gì?'], ['Thiền tâm từ', 'Rải tâm từ thế nào, có lợi ích gì?']]],
  'Bố thí, cúng dường': ['Bạn muốn hỏi về điều gì?', [['Cho thế nào là đúng', 'Bố thí thế nào thì được phước lớn?'], ['Lợi ích của bố thí', 'Bố thí có lợi ích gì?'], ['Cúng cho người đã mất', 'Cúng cho người đã mất có nhận được không?'], ['Nghèo thì bố thí sao', 'Nghèo thì bố thí thế nào?']]],
  'Bạn bè': ['Bạn muốn hỏi về điều gì?', [['Chọn bạn', 'Chọn bạn tốt, bạn chân thật thế nào?'], ['Tránh bạn xấu', 'Thế nào là bạn xấu, bạn ác?'], ['Mâu thuẫn với bạn', 'Mâu thuẫn, tranh cãi thì hòa giải thế nào?'], ['Không có bạn', 'Sống cô độc một mình thế nào cho an vui?']]],
  'Bệnh tật, đau đớn': ['Bạn muốn hỏi về điều gì?', [['Tôi đang bệnh', 'Thân bị bệnh, làm sao để tâm không bệnh?'], ['Chịu đựng cơn đau', 'Cảm thọ khổ đau thì nên quán thế nào?'], ['Chăm người bệnh', 'Chăm sóc người bệnh thế nào cho đúng?'], ['Người bệnh sắp mất', 'Nên nói gì với người bệnh nặng sắp chết?'], ['Vì sao hay bệnh', 'Vì sao có người nhiều bệnh, có người ít bệnh?']]],
};

// ── Lời kinh mỗi ngày ── số kệ Pháp Cú, chọn những kệ tự đứng được, dễ hiểu
export const DAILY = [1, 2, 5, 13, 14, 21, 25, 27, 33, 35, 50, 51, 54, 62, 78, 80, 81, 82, 96, 100, 103, 111, 112, 116, 118, 119, 120, 121, 122, 130, 133, 145, 158, 160, 165, 166, 168, 170, 172, 173, 183, 185, 194, 197, 199, 200, 201, 202, 204, 205, 206, 207, 208, 212, 221, 222, 223, 224, 227, 228, 231, 232, 233, 234, 239, 251, 252, 277, 278, 279, 290, 327, 328, 333, 335, 338, 348, 354, 360, 361, 368, 372, 376, 379, 380, 387];
/** Mỗi ngày một kệ theo lịch trên máy; đi hết danh sách mới lặp lại */
export function dailyVerse(d, skip = 0) {
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  return DAILY[((day * 37 + skip) % DAILY.length + DAILY.length) % DAILY.length];
}

// ── Kinh ↔ Thanh Tịnh Đạo ── [phần luận, tiêu đề mục trong phần ấy ('' = từ đầu), tên hiện ra, các bài kinh]
export const LINKS = [
  ['vt1a', 'II. Giới', 'Giới', 'mn53 dn2 mn39'],
  ['vt1b', '', 'Giới về bốn vật dụng', 'mn2 an6.58'],
  ['vt2', '', 'Mười ba hạnh đầu đà', 'an5.181 mn77'],
  ['vt3b', '', 'Chọn thầy bạn, chọn đề mục thiền', 'an7.36 an9.3'],
  ['vt4a', 'Mười Thiện Xảo Trong Định An Chỉ', 'Khéo léo để tâm an định', 'sn46.53 an6.55'],
  ['vt4a', 'Sơ Thiền', 'Sơ thiền', 'mn39 dn2 an5.28 mn111 an9.35'],
  ['vt4b', 'Nhị Thiền', 'Nhị thiền đến tứ thiền', 'mn39 dn2 an5.28 mn111 an9.35'],
  ['vt6', '', 'Quán bất tịnh', 'mn10 dn22 snp1.11 sn46.57'],
  ['vt7a', 'Niệm Phật', 'Niệm Phật', 'an3.70 sn11.3 an6.10 an6.25 an11.12 mn7'],
  ['vt7b', 'Niệm Pháp', 'Niệm Pháp, Tăng, giới, thí, thiên', 'an3.70 sn11.3 an6.10 an6.25 an11.12 mn7'],
  ['vt8a', 'Niệm Chết', 'Niệm chết', 'an6.19 an6.20 an8.73 an8.74 sn3.25'],
  ['vt8a', 'Thân Hành Niệm', 'Quán ba mươi hai phần thân', 'mn119 mn10 dn22 kp3 an10.60'],
  ['vt8c', 'Niệm Hơi Thở', 'Niệm hơi thở', 'mn118 mn10 dn22 mn62 sn54.1 sn54.9 sn54.13 an10.60'],
  ['vt9a', '(1) Từ', 'Tâm từ', 'kp9 snp1.8 an11.15 an8.1 mn21 mn7 an4.125 sn42.8 an5.161 an5.162'],
  ['vt9b', '(2) Bi', 'Tâm bi, hỷ, xả', 'mn7 mn62 an4.125 sn42.8 sn46.54'],
  ['vt10', '', 'Bốn thiền vô sắc', 'mn106 mn121 an9.36 mn111'],
  ['vt11', '', 'Quán vật thực', 'sn12.63 an7.49 sn3.13'],
  ['vt11', 'Định Nghĩa Danh Từ', 'Quán bốn yếu tố đất, nước, lửa, gió', 'mn28 mn62 mn140 mn10 dn22'],
  ['vt12a', '', 'Thần thông', 'sn51.20 dn2 dn11 an3.60'],
  ['vt14a', 'A. TUỆ', 'Tuệ là gì', 'mn43 an8.2'],
  ['vt14a', 'B. Mô Tả Về Năm Uẩn', 'Năm uẩn', 'sn22.48 sn22.56 sn22.95 mn109 sn22.79'],
  ['vt15', '', 'Mười hai xứ, mười tám giới', 'mn148 mn115 mn149'],
  ['vt16', 'B. Mô Tả Về Đế', 'Bốn Thánh đế', 'sn56.11 mn141 dn22 sn56.31'],
  ['vt16', 'Luận Về Niết Bàn', 'Niết-bàn', 'sn38.1 ud8.3 sn43.1 an3.55'],
  ['vt17a', 'A. Định Nghĩa Duyên Sanh', 'Duyên khởi', 'sn12.1 sn12.2 dn15 mn38 sn12.20 sn12.65'],
  ['vt18', '', 'Bảy thanh tịnh: thấy rõ danh và sắc', 'mn24 sn22.85'],
  ['vt19', 'Nghiệp Và Nghiệp Dị Thục', 'Nghiệp và quả của nghiệp', 'mn135 mn136 an6.63'],
  ['vt20a', 'Tuệ - Sự Hiểu Theo Nhóm', 'Quán vô thường, khổ, vô ngã', 'sn22.59 sn22.45 sn22.12 mn22'],
  ['vt22', '', 'Bốn đạo quả', 'sn55.5 sn12.41 mn6 an3.87'],
].map(([vt, head, name, suttas]) => ({ vt, head, name, suttas: suttas.split(' ') }));
