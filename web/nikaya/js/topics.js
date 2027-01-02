// Cầu nối giữa lời nói đời thường và từ ngữ trong bản dịch của HT. Thích Minh Châu.
//   n: tên chủ đề   q: cách người hỏi hay nói   k: từ dùng trong kinh   s: bài kinh tiêu biểu
// "s" có thể ghi an2.32-41~vai : ưu tiên đoạn có chữ sau dấu ~
// Các bài tiêu biểu chỉ được ưu tiên xếp hạng; nội dung hiện ra luôn là nguyên văn trong dữ liệu.
const T = (n, q, k, s) => ({ n, q: q.split('|'), k: k.split('|'), s: s ? s.split(' ').map((x) => x.replace(/_/g, ' ')) : [] });

// "mẹ tôi mới mất", "chồng em qua đời", "con mèo của tôi chết"… – ghép sẵn mọi cách nói
const LOSS = [], CHILD = [];
for (const who of 'cha|mẹ|ba|bố|má|ông|bà|con|con trai|con gái|chồng|vợ|anh|chị|em|cháu|ông nội|bà nội|ông ngoại|bà ngoại|em trai|em gái|anh trai|chị gái|bạn|bạn thân|người yêu|người thân|người thương|chó|mèo|chó mèo|con chó|con mèo|thú cưng'.split('|')) {
  for (const mine of ['', ' tôi', ' em', ' mình', ' của tôi', ' con']) for (const gone of ['mất', 'mới mất', 'vừa mất', 'đã mất', 'qua đời', 'mới qua đời', 'vừa qua đời', 'chết', 'mới chết', 'vừa chết', 'bỏ tôi ra đi', 'mất sớm']) (/^(con|con trai|con gái|cháu)$/.test(who) ? CHILD : LOSS).push(`${who}${mine} ${gone}`);
}

export const TOPICS = [
  // ── Tâm trạng, cảm xúc ──
  T('Sân hận, nóng giận', 'nóng giận|tức giận|giận dữ|cơn giận|giận hờn|hay giận|bực tức|bực bội|cáu gắt|nổi nóng|nóng tính|nóng nảy|giận|sân hận|phẫn nộ|hiềm hận|thù hận|oán hận|căm ghét|ghét|sân|kiềm chế cảm xúc', 'phẫn nộ|sân hận|hiềm hận|trừ khử hiềm hận|tức giận|bị phẫn nộ chinh phục', 'an5.161~từ dhp17~phẫn_nộ an5.162 mn21~cưa an7.64 an3.132 sn7.2'),
  T('Kham nhẫn', 'nhẫn nhục|nhẫn nại|kiên nhẫn|chịu đựng|nhịn|kham nhẫn', 'kham nhẫn|nhẫn nhục', 'sn11.4 mn21 an5.215 mn2~kham_nhẫn'),
  T('Bị chê bai, phỉ báng', 'chửi|mắng|xúc phạm|sỉ nhục|nói xấu|chê bai|chỉ trích|phỉ báng|vu khống|vu oan|bị chê|khen chê|nhục mạ|miệt thị|dư luận', 'phỉ báng|nhiếc mắng|mắng nhiếc|hủy báng|chỉ trích|tán thán và chỉ trích', 'sn7.2 dhp6~khen_chê an8.6 mn21~cưa sn35.88'),
  T('Tha thứ, chấm dứt thù oán', 'tha thứ|bỏ qua|thù oán|oán thù|trả thù|báo thù|kẻ thù', 'phát lộ|hận thù|oán thù|kẻ thù|không oán thù', 'dhp1~hận_thù an2.21-31 sn11.4 mn128 sn3.14 mn21'),
  T('Mất con, mất cháu', CHILD.join('|') + '|nhớ con|đứa con đã mất|mất con|mất đứa con|con yểu mạng|sảy thai|sẩy thai', 'khóc|đứa con|than khóc|người thân yêu|mũi tên|con chết', 'thig63~hột_cải ud8.8~một_trăm_người_thân_yêu thig33~nghĩa_địa mn87~đứa_con_một thig51~sầu_muộn_vì_con an5.48 snp3.8'),
  T('Sầu khổ, mất người thân', LOSS.join('|') + '|nhớ mẹ|nhớ cha|nhớ bố|nhớ ba|nhớ người đã mất|mất người thân|người thân mất|người thân mới mất|người thân vừa mất|mới mất|vừa mất|đột ngột ra đi|người thân qua đời|người thân chết|cha mất|mẹ mất|bố mất|chồng mất|vợ mất|qua đời|tang|mất mát|khóc', 'sầu, bi, khổ, ưu, não|mũi tên sầu muộn|sầu muộn|bị chết|mạng chung|khóc|than khóc', 'an5.48 ud8.8~một_trăm_người_thân_yêu thig63~hột_cải snp3.8 thig33 mn87 an5.50~thương_yêu sn47.13 sn15.3~biệt_ly an5.49 sn22.1'),
  T('Buồn khổ, tuyệt vọng', 'buồn|buồn bã|đau khổ|tuyệt vọng|trầm cảm|chán nản|chán đời|đau lòng|khổ tâm|u sầu|khổ não|sầu muộn|mệt mỏi|bế tắc|đau buồn', 'sầu, bi, khổ, ưu, não|sầu muộn|mũi tên|khổ thọ|tâm khổ|ưu tư', 'sn36.6 mn87 an5.48 sn22.1 sn42.11'),
  T('Lo âu, bất an', 'lo âu|lo lắng|lo sợ|bất an|căng thẳng|áp lực|stress|hồi hộp|bồn chồn|trạo hối|hoang mang', 'trạo hối|lo âu|lo lắng|sợ hãi|không dao động|tâm an tịnh', 'an4.184 an3.62 sn22.7 mn131 sn55.27 sn46.51'),
  T('Sợ hãi', 'sợ hãi|nỗi sợ|sợ|khiếp sợ|hoảng sợ|hoảng loạn|sợ ma', 'sợ hãi|khiếp đảm|hoảng hốt|sợ hãi khiếp đảm', 'mn4 sn11.3 an4.184 an3.62'),
  T('Sợ chết', 'sợ chết|sợ cái chết', 'khi nghĩ đến chết|không sợ hãi|run sợ|sợ hãi, run sợ', 'an4.184 sn55.21 sn22.1 an6.20'),
  T('Hối hận, lỗi lầm', 'hối hận|ân hận|phá thai|nạo thai|ăn năn|sám hối|lỗi lầm|có lỗi|tội lỗi|day dứt|dằn vặt|hối tiếc|đã làm sai|làm sai', 'phát lộ|sám hối|thấy phạm tội là phạm tội|hối hận|như pháp sám hối', 'mn61 sn42.8 dn2~thấy_tội mn86 an3.100'),
  T('Ganh tỵ, tật đố', 'ganh tị|ganh tỵ|ghen tị|ghen tỵ|ghen ghét|đố kỵ|đố kị|tật đố|ghen|ghen tuông', 'tật đố|ganh tị|xan tham', 'mn135~tật_đố dn21 an4.197'),
  T('Kiêu mạn, cái tôi', 'kiêu mạn|kiêu ngạo|tự cao|tự phụ|ngạo mạn|tự ái|cái tôi|hơn thua|so sánh|tự ti|mặc cảm|ngã mạn', 'kiêu mạn|quá mạn|ngã mạn|ta hơn|ta bằng|hạ liệt|liệt mạn', 'an3.39 an5.57 sn22.49 mn135~kiêu_mạn an6.49 sn45.162'),
  T('Cô đơn, sống một mình', 'cô đơn|cô độc|một mình|lẻ loi|độc cư|viễn ly|sống một mình', 'độc cư|viễn ly|sống một mình|trú một mình', 'snp1.3~một_mình sn21.10 mn131 mn122 an8.86 sn35.63'),
  T('Hạnh phúc, an lạc', 'hạnh phúc|an lạc|bình an|vui vẻ|an vui|bình yên|sống vui|ý nghĩa cuộc sống|sống có ý nghĩa|lẽ sống|an nhiên|thanh thản|nhẹ nhàng', 'hạnh phúc, an lạc|an lạc|lạc thọ|sống an lạc|đem lại hạnh phúc', 'an8.54 an4.62 snp2.4 mn59 an2.64-76 an3.35'),
  T('Biết đủ', 'biết đủ|tri túc|thiểu dục|hài lòng|sống đơn giản|ít ham muốn', 'biết đủ|tri túc|ít dục|thiểu dục', 'an8.30 dhp15~biết_đủ an4.28 sn16.1 mn3 an8.53'),
  T('Tham ái, ham muốn', 'tham ái|ham muốn|dục vọng|tham lam|lòng tham|tham|khát ái|ái dục|nghiện|nghiện ngập|dục lạc|ham mê|cám dỗ|luyến ái|dính mắc|chấp trước|buông bỏ|buông xả|từ bỏ|xả bỏ', 'khát ái|tham ái|dục lạc|vị ngọt|nguy hiểm|sự xuất ly|dục và tham|chấp thủ', 'mn13 mn54 mn75 sn35.235 sn56.11 mn22 an6.63 mn14'),
  T('Sắc dục, tình dục', 'tình dục|sắc dục|dâm dục|thủ dâm|khiêu dâm|gợi dục|dục tình|dâm|kiềm chế dục', 'dục tham|dâm dục|bất tịnh|tịnh tướng|dục niệm|nữ nhân|hộ trì các căn', 'sn35.127 an1.11-20 an7.50 mn13 an4.159 an7.51'),
  T('Chia tay, thất tình', 'người yêu cũ lấy chồng|người yêu cũ lấy vợ|người yêu lấy chồng|người yêu lấy vợ|chia tay|thất tình|tan vỡ|đổ vỡ|bị bỏ rơi|bỏ rơi|bị đá|phụ bạc|người yêu cũ|người cũ|tình cũ|quên người yêu|quên một người|quên người ấy|níu kéo|yêu đơn phương|đơn phương|thương thầm|không yêu tôi|không còn yêu|hết yêu|hết thương|người yêu bỏ|tình đầu|tình tan|lụy tình|luỵ tình|từ chối tình cảm|ly hôn|ly dị|ly thân', 'do ái sanh|lấy dục làm căn bản|biệt ly|biến dịch, đổi khác|mũi tên|sầu muộn|ái luyến', 'dhp16~ái_luyến mn87~yêu_thương_thiếp sn42.11~lấy_dục_làm_căn_bản sn36.6~mũi_tên an5.57~khả_ái an5.48 sn15.3~biệt_ly an4.200'),
  T('Xa cách người thương yêu', 'chia ly|chia lìa|ly biệt|biệt ly|sinh ly tử biệt|ái biệt ly|ái biệt ly khổ|xa cách|xa nhau|phải xa|yêu xa|xa người|xa nhà|xa gia đình|xa quê|nhớ nhung|nhớ người|nhớ thương|thương nhớ|nhớ nhà|sợ mất người|sợ mất|sợ chia tay|sợ bị bỏ rơi|sợ chia ly|không gặp lại|gặp lại người|cách trở', 'biệt ly|khả ái, khả ý|phải đổi khác|tánh chất ly tán|do ái sanh|ái biệt ly là khổ|ly tán', 'dhp16~ái_biệt_ly an5.57~khả_ái sn15.3~biệt_ly sn47.13~ly_tán sn56.11~biệt_ly mn87~yêu_thương_thiếp an4.55'),
  T('Giữ tình nghĩa bền lâu, chọn bạn đời', 'tình yêu bền|tình yêu bền lâu|bền lâu|bền vững|bền chặt|giữ tình yêu|giữ hạnh phúc|chọn người yêu|chọn vợ|chọn chồng|chọn bạn đời|tìm bạn đời|người bạn đời|nên yêu người|nên cưới|nên lấy|kiếp sau gặp|gặp lại nhau|duyên nợ|duyên phận|nhân duyên vợ chồng|có duyên|hợp nhau|xứng đôi|môn đăng hộ đối|khác tôn giáo|đồng lòng|yêu đúng cách|yêu đúng|yêu thế nào|tình nghĩa', 'đồng tín|cả hai vợ và chồng|nói lời thân ái|sống chung|thiên nữ', 'an4.55 an4.53 dn31~người_vợ an7.63~được_gọi_là_vợ an4.192'),
  T('Tình yêu, luyến ái', 'tình yêu|yêu|người yêu|yêu đương|yêu thương ai|si tình|tình cảm|mình thương|người thương|lãng mạn|tình ái|hẹn hò', 'do ái sanh|ái luyến|luyến ái|thân ái|thương yêu', 'dhp16~ái_luyến mn87~yêu_thương_thiếp an4.200 sn42.11~lấy_dục_làm_căn_bản an4.55 sn3.8'),
  T('Nghi ngờ, hoài nghi', 'nghi ngờ|hoài nghi|nghi hoặc|phân vân|do dự', 'nghi ngờ|nghi hoặc|phân vân|nghi triền cái|đoạn tận nghi', 'an3.65 sn46.51 sn42.13 mn2 mn95'),

  // ── Gia đình, xã hội ──
  T('Hiếu với cha mẹ', 'cha mẹ|bố mẹ|ba mẹ|hiếu thảo|báo hiếu|đạo hiếu|chữ hiếu|làm con|phụng dưỡng|công ơn cha mẹ|ơn cha|ơn mẹ|cha già|mẹ già|mẹ cha|bất hiếu|cha|mẹ|bố|má', 'cha mẹ|hiếu dưỡng cha mẹ|phụng dưỡng|không thể trả ơn được|mẹ và cha|ngang bằng với phạm thiên', 'an2.32-41~vai an4.63 an3.31 dn31~phụng_dưỡng sn7.19 an5.39'),
  T('Nuôi dạy con', 'dạy con|con hư|không nghe lời|không chịu nghe lời|không vâng lời|con cãi lời|nuôi con|con cái|con hư|làm cha mẹ|giáo dục con|con không nghe lời|trách nhiệm cha mẹ|con trai|con gái', 'thương tưởng đến con|nuôi dưỡng chúng|con cái|con trai|dạy con nghề nghiệp', 'dn31~dạy_con an2.32-41~vai sn3.16 an5.39'),
  T('Vợ chồng, hôn nhân', 'vợ chồng|hôn nhân|kết hôn|lấy chồng|lấy vợ|cưới|gia đình hạnh phúc|làm vợ|làm chồng|người vợ|người chồng|vợ|chồng|hạnh phúc gia đình', 'vợ chồng|người vợ|người chồng|cả hai vợ và chồng|sống chung', 'an4.55 dn31~người_vợ an7.63 an4.53 an5.33 an4.54'),
  T('Tà dâm, ngoại tình', 'chồng ngoại tình|vợ ngoại tình|chồng tôi ngoại tình|vợ tôi ngoại tình|chồng em ngoại tình|chồng có người khác|vợ có người khác|chồng có bồ|có bồ|ngoại tình|tà dâm|tà hạnh|phản bội|bị phản bội|lừa dối vợ|lừa dối chồng|không chung thủy|chung thủy|người thứ ba', 'tà hạnh|tà hạnh trong các dục|vợ người|không tà hạnh', 'an5.174 dn31 mn41~tà_hạnh sn55.7 an8.40 an4.55'),
  T('Bạn bè', 'bạn bè|bạn tốt|bạn xấu|chọn bạn|kết bạn|bằng hữu|thiện tri thức|bạn hữu|bạn lành|giao du|thân cận ai', 'thiện bằng hữu|bạn với thiện|ác bằng hữu|làm bạn với thiện|bạn chân thật|không phải bạn|bạn hữu', 'dn31~bạn_chân_thật sn45.2 dhp6~bạn an7.36 sn3.18 an8.54 an9.3'),
  T('Bổn phận người tại gia', 'người tại gia|tu tại gia|tại gia|cư sĩ tại gia|cư sĩ|phật tử|sống tại gia|bổn phận|sáu phương|đời sống gia đình|đạo làm người|đối nhân xử thế|hàng xóm|nhân viên|chủ tớ', 'nam cư sĩ|người gia chủ|sáu phương|đầy đủ tín|gia chủ', 'dn31 an8.54 sn55.37 an8.25 sn55.7 an8.49'),
  T('Tiền bạc, tài sản', 'tiền bạc|tiền|làm giàu|giàu có|giàu|tài sản|tài chính|của cải|tiêu tiền|tiết kiệm|quản lý tiền|phá sản|kinh tế|tài lộc', 'tài sản|thâu hoạch|tháo vát|phung phí|tài sản cần chia bốn|thăng bằng, điều hòa', 'an8.54 an5.41 an4.61 dn31~tài_sản an4.255 an4.62 sn3.19'),
  T('Nghèo khó, nợ nần', 'nghèo|nghèo khó|nghèo khổ|nợ|nợ nần|mắc nợ|thiếu nợ', 'nghèo khổ|mắc nợ|không nợ|nghèo', 'an6.45 an4.62 sn11.14 an4.197 dn26~nghèo'),
  T('Nghề nghiệp, làm ăn', 'nghề nghiệp|mất việc|thất nghiệp|công việc|làm ăn|buôn bán|kinh doanh|chánh mạng|nghề|nuôi mạng|đi làm|nghề sát sinh|bán thịt|bán rượu|thành công|thất bại|sự nghiệp', 'buôn bán|nghề nghiệp|tháo vát|chánh mạng|tà mạng|nuôi mạng', 'an5.177 an8.54 an4.79 mn117~tà_mạng an3.19 an3.20'),
  T('Rượu, cờ bạc', 'rượu|uống rượu|bia|say rượu|say xỉn|cờ bạc|đánh bạc|ma túy|ma tuý|chất gây nghiện|thuốc lá', 'đam mê các loại rượu|rượu men|rượu nấu|đam mê cờ bạc|cờ bạc|say sưa', 'dn31~rượu an8.40~rượu an8.54 an5.174 mn54'),
  T('Lời nói', 'lời nói|ăn nói|cách nói|nói chuyện|giao tiếp|chánh ngữ|khẩu nghiệp|lời hay', 'lời nói|nói đúng thời|nói lời chân thật|nói lời lợi ích|ái ngữ|lời nói khéo nói', 'an5.198 mn58 mn21 mn41~nói mn139 an10.176~nói'),
  T('Nói dối', 'nói dối|nói láo|lừa dối|gian dối|dối trá|thật thà|trung thực|nói thật', 'nói láo|cố ý nói láo|từ bỏ nói láo|nói lời chân thật|vọng ngữ', 'mn61 an3.28 an8.40~láo an10.176~láo mn41~vọng_ngữ'),
  T('Tranh cãi, hòa giải', 'tranh cãi|tranh luận|cãi nhau|xung đột|mâu thuẫn|hòa giải|bất hòa|đoàn kết|hòa thuận|hòa hợp|chia rẽ|gây gổ|hòa bình', 'tranh luận|đấu tranh|hòa hợp|cãi cọ|luận tranh|sống hòa hợp|như nước với sữa', 'mn48 mn104 an6.36 mn31 an6.12 mn128'),
  T('Chiến tranh, bạo lực', 'chiến tranh|bạo lực|bạo hành|đánh nhau|quân đội|binh lính|người lính|đánh đập', 'chiến tranh|chiến trận|dàn trận|đao trượng|gậy gộc|chiến trận', 'sn42.3 sn3.14 an8.39 mn13~dàn_trận'),
  T('Lãnh đạo, trị nước', 'lãnh đạo|trị nước|quốc gia|đất nước|vua|nhà vua|cai trị|chính trị|xã hội|trộm cướp', 'vua chuyển luân|đúng pháp|quốc độ|không bị suy giảm|trị vì', 'dn26 dn16~suy_giảm dn5 an4.70 an3.14 sn3.25'),
  T('Giai cấp, bình đẳng', 'giai cấp|bình đẳng|phân biệt đối xử|dòng dõi|sang hèn|kỳ thị|đẳng cấp', 'giai cấp|bốn giai cấp|thọ sanh|sát-đế-lỵ, bà-la-môn|đồng đẳng', 'mn93 mn98 mn90 mn84 sn3.24 dn27'),
  T('Nữ giới', 'phụ nữ|nữ giới|người nữ|đàn bà|nữ nhân|tỷ kheo ni|ni giới|con gái tu', 'nữ nhân|tỷ-kheo-ni|người đàn bà|mahàpajàpatì gotamì|nữ tánh', 'an8.51 sn5.2 sn3.16 sn37.34 mn146 an8.49'),
  T('Biết ơn', 'biết ơn|tri ân|lòng biết ơn|vô ơn|đền ơn|nhớ ơn', 'biết ơn|tri ân|nhớ ơn|không biết ơn', 'an2.32-41 an3.114 an4.213 sn20.12'),
  T('Người hiền, kẻ ngu', 'người tốt|người xấu|người hiền|kẻ ngu|người trí|nhận biết người|hiểu người|chân nhân|tiểu nhân|đánh giá người', 'bậc chân nhân|người hiền trí|kẻ ngu|phi chân nhân|bậc hiền trí', 'mn129 mn110 mn113 an4.192 an3.2 an4.73 an4.187'),

  // ── Giới, phước ──
  T('Năm giới', 'năm giới|ngũ giới|giữ giới|giới luật|trì giới|phạm giới|giới cấm|giới', 'từ bỏ sát sanh|lấy của không cho|tà hạnh trong các dục|rượu men|học giới|giữ giới|đầy đủ giới', 'an8.25 an8.39 an5.179 sn55.7 an5.174 dn16~giới an5.213'),
  T('Sát sanh', 'sát sanh|sát sinh|giết|giết hại|giết người|sát hại|giết động vật|đập muỗi|diệt côn trùng|săn bắn|câu cá', 'sát sanh|từ bỏ sát sanh|bỏ trượng, bỏ kiếm|thương xót|sát hại', 'sn55.7 an10.176~sát_sanh mn135~sát_sanh an5.174 mn41~sát_sanh an8.40'),
  T('Ăn chay, ăn thịt', 'ăn chay|ăn thịt|ăn mặn|chay trường|trường chay|chay', 'loại thịt|ăn thịt|vì mình được sửa soạn|không thấy, không nghe|không được thọ dụng', 'mn55 an8.12'),
  T('Trộm cắp', 'trộm cắp|ăn cắp|ăn trộm|trộm|lấy của người khác|tham nhũng', 'lấy của không cho|trộm cắp|từ bỏ lấy của không cho', 'sn55.7 an8.40~không_cho an10.176~không_cho dn26~trộm an5.174'),
  T('Ngày trai giới', 'bát quan trai|ngày rằm|trai giới|bố tát|tám giới|thọ bát', 'ngày trai giới|trai giới|thánh trai giới|thành tựu tám chi', 'an8.41 an3.70 an8.42 an8.43 an10.46'),
  T('Bố thí, cúng dường', 'bố thí|cúng dường|cho đi|từ thiện|làm phước|phước báu|phước đức|phước|công đức|giúp đỡ người|giúp người|làm từ thiện|tạo phước|hào phóng|xây chùa|in kinh', 'bố thí|cúng dường|công đức|ruộng phước|thí chủ|người bố thí|phước điền', 'an5.36 an3.57 an5.34 an8.31 mn142 an9.20 sn3.24 an7.52 an8.33'),
  T('Hồi hướng, cúng người đã mất', 'hồi hướng|cúng giỗ|cúng vong|người chết có nhận|vong linh|hương linh|siêu độ|cầu siêu|cúng cô hồn|người đã mất|người quá cố|đám giỗ|giỗ|thờ cúng|thờ cúng ông bà|thờ cúng tổ tiên|ông bà tổ tiên|tổ tiên|đốt vàng mã|vàng mã|cúng ông bà', 'ngạ quỷ|bà con huyết thống|cúng cho người chết|hương linh|sanh vào cõi ngạ quỷ', 'an10.177 kp7 sn42.6 an5.39 an4.61'),
  T('Cầu nguyện, nghi lễ', 'cầu nguyện|cầu xin|cầu an|van xin|nghi lễ|cúng bái|lễ bái|tụng kinh|cúng sao|giải hạn|phù hộ|lễ lạy|tế tự|tế lễ|cúng tế', 'không phải do nhân cầu xin|cầu xin|tế đàn|lễ tế đàn|cầu khẩn|ước nguyện', 'an5.43 sn42.6 dn5 sn3.9 mn126'),
  T('Mê tín, bói toán', 'mê tín|bói toán|xem bói|bói|tử vi|phong thủy|phong thuỷ|ngày tốt|ngày xấu|xem ngày|điềm|điềm lành|số mệnh|định mệnh|số phận|bùa|vận mệnh|may mắn|xui xẻo', 'điềm lành tối thượng|chiêm tướng|những tà hạnh như|nhân các việc làm quá khứ|đoán số mạng', 'an3.61 snp2.4 dn2~chiêm mn7~sao an5.175 mn101 sn36.21 an3.101'),
  T('Nghiệp, nhân quả', 'nghiệp|nhân quả|nghiệp báo|quả báo|gieo nhân|nghiệp lực|nghiệp chướng|ác nghiệp|thiện nghiệp|luật nhân quả|nghiệp xấu|nghiệp tốt|trả nghiệp|chuyển nghiệp|ở hiền gặp lành|bất công|làm ác|làm thiện|việc ác|việc thiện|người ác sống sung sướng', 'chủ nhân của nghiệp|thừa tự của nghiệp|nghiệp|dị thục|quả dị thục|ác nghiệp|suy tư là nghiệp', 'mn135 dhp9 an6.63 mn136 an3.100 an5.57 sn42.8 an3.34 mn57'),
  T('Vì sao người giàu kẻ nghèo, sống thọ hay chết yểu', 'chết yểu|đoản mạng|sống lâu|sống thọ|trường thọ|xấu xí|xinh đẹp|đẹp|sao có người giàu|tại sao người giàu|tại sao có người|thông minh|ngu dốt|nhiều bệnh|ít bệnh|tuổi thọ', 'đoản mạng|trường thọ|nhiều bệnh|ít bệnh|xấu sắc|đẹp sắc|con đường đưa đến|thọ mạng', 'mn135 an4.197 an5.37 an4.57 an5.125'),

  // ── Sanh tử ──
  T('Cái chết, cận tử', 'cái chết|chết|lúc lâm chung|lâm chung|hấp hối|cận tử|sắp chết|niệm chết|khi chết|vô thường của mạng sống|tử vong', 'niệm chết|sự chết|mệnh chung|khi mạng chung|bị trọng bệnh', 'an6.19 an6.20 mn143 sn55.54 sn3.25 an6.16 an4.184 an8.73'),
  T('Tái sanh, luân hồi', 'tái sinh|tái sanh|luân hồi|kiếp trước|kiếp sau|đầu thai|sau khi chết|chết rồi đi về đâu|chết đi về đâu|chết về đâu|đời sau|tiền kiếp|linh hồn|kiếp này', 'sau khi thân hoại mạng chung|luân hồi|vô thỉ là luân hồi|thọ sanh|tái sanh|đời sau|lưu chuyển', 'mn135 sn15.3 mn120 sn15.1 mn130 mn41 mn38 sn15.13'),
  T('Địa ngục, cõi khổ', 'địa ngục|ngạ quỷ|súc sanh|súc sinh|cõi dữ|ác đạo|đọa|cõi ác|ma quỷ|quỷ|ma', 'địa ngục|cõi dữ|ác thú|đọa xứ|bàng sanh|ngạ quỷ', 'mn130 mn129 mn12~địa_ngục sn56.47 an3.36 an8.40'),
  T('Chư thiên, cõi trời', 'chư thiên|cõi trời|thiên giới|thiên đường|lên trời|thần linh|trời|sanh thiên|thượng đế|đấng sáng tạo|phạm thiên|tạo hóa', 'thiên giới|chư thiên|cõi trời|phạm thiên|tạo hóa|ba mươi ba', 'dn11 dn1~phạm_thiên mn41~chư_thiên an8.42 sn55.1 mn49 an3.61~tạo_hóa'),
  T('Được thân người khó', 'thân người|làm người khó|được làm người|con rùa mù|sinh ra làm người|quý giá kiếp người', 'con rùa mù|được làm người|sanh ra làm người|rất khó được', 'sn56.48 sn56.47 mn129~rùa an8.29 an1.333-377 sn56.61'),
  T('Bệnh tật, đau đớn', 'bệnh|bệnh tật|ốm|ốm đau|đau đớn|đau bệnh|ung thư|bệnh nặng|đau nhức|chữa bệnh|bị bệnh|sức khỏe|sức khoẻ|cơn đau', 'bị bệnh|trọng bệnh|thân bệnh|tâm sẽ không bị bệnh|cảm thọ khổ|đau đớn', 'sn22.1 sn36.6 an10.60 sn47.10 sn52.10 an4.157 sn36.7 mn143'),
  T('Chăm sóc người bệnh', 'chăm sóc người bệnh|nuôi bệnh|chăm người bệnh|thăm bệnh|chăm bệnh|săn sóc', 'săn sóc bệnh|người bệnh|người săn sóc', 'an5.124 an5.123 an3.22 sn55.54 an6.16'),
  T('Tuổi già', 'tuổi già|già|già nua|lão hóa|lớn tuổi|về già|cao tuổi', 'sự già|già yếu|bị già|tuổi trẻ|già chi phối|già và chết', 'dhp11 an3.39 sn48.41 sn3.25 an3.52 sn3.3 sn22.1'),
  T('Vô thường', 'vô thường|thay đổi|biến đổi|không bền|hợp tan|phù du|thịnh suy|đổi thay', 'vô thường|các hành là vô thường|biến hoại|chịu sự biến hoại|đoạn diệt', 'sn22.45 an7.66 sn15.20 dn16~vô_thường sn22.12 mn82 an7.74 sn22.102'),

  // ── Giáo lý ──
  T('Bốn Thánh đế', 'tứ diệu đế|tứ thánh đế|bốn thánh đế|bốn sự thật|khổ tập diệt đạo|bốn chân lý|chuyển pháp luân|khổ đế|tập đế|diệt đế|đạo đế', 'bốn thánh đế|thánh đế về khổ|khổ tập|khổ diệt|con đường đưa đến khổ diệt|đây là khổ', 'sn56.11 mn141 sn56.31 dn22~thánh_đế mn28 sn56.13'),
  T('Khổ', 'khổ là gì|vì sao khổ|tại sao khổ|đời là khổ|khổ đau|hết khổ|thoát khổ|diệt khổ|nguyên nhân của khổ|nỗi khổ|khổ', 'thánh đế về khổ|sanh là khổ|năm thủ uẩn là khổ|nguyên nhân của khổ|chấm dứt khổ đau|tập khởi của khổ', 'sn56.11 mn141 sn42.11 sn12.15 sn38.14 mn13'),
  T('Bát chánh đạo', 'bát chánh đạo|bát chính đạo|thánh đạo tám ngành|tám chánh đạo|con đường tu tập|con đường giải thoát|đạo đế', 'thánh đạo tám ngành|chánh tri kiến, chánh tư duy|con đường thánh đạo|chánh định', 'sn45.8 mn117 mn141~chánh_tri_kiến sn45.2 dn22~chánh_tri_kiến sn56.11'),
  T('Chánh kiến', 'chánh kiến|chánh tri kiến|chính kiến|tà kiến|thấy đúng|hiểu đúng', 'chánh tri kiến|chánh kiến|tà kiến|tri bất thiện|có và không có', 'mn9 sn12.15 mn117 an10.93 mn60 an2.118-129~chánh_kiến'),
  T('Trung đạo', 'trung đạo|hai cực đoan|cực đoan|ép xác|khổ hạnh', 'con đường trung đạo|hai cực đoan|khổ hạnh|đắm say trong các dục', 'sn56.11 mn36~khổ_hạnh mn139 an6.55 sn42.12 mn12~khổ_hạnh'),
  T('Duyên khởi', 'duyên khởi|mười hai nhân duyên|thập nhị nhân duyên|lý duyên khởi|12 nhân duyên|nhân duyên|duyên sinh', 'lý duyên khởi|duyên khởi|do duyên vô minh|vô minh duyên hành|cái này có mặt cái kia có mặt|duyên', 'sn12.1 sn12.2 dn15 mn38 sn12.20 mn115 sn12.65'),
  T('Vô ngã', 'vô ngã|không có cái ta|tự ngã|bản ngã|ta là ai|tôi là ai|cái ta|linh hồn có|có linh hồn', 'vô ngã|cái này không phải của tôi|không phải là tôi|không phải tự ngã của tôi|tự ngã', 'sn22.59 mn22 sn22.85 mn109 sn44.10 mn2 mn148'),
  T('Năm uẩn', 'năm uẩn|ngũ uẩn|năm thủ uẩn|sắc thọ tưởng hành thức|thân tâm', 'năm thủ uẩn|năm uẩn|sắc, thọ, tưởng, các hành, thức|sắc thủ uẩn', 'sn22.95 sn22.48 sn22.56 mn109 sn22.79 sn22.59'),
  T('Sáu căn, hộ trì các căn', 'sáu căn|lục căn|sáu xứ|lục nhập|phòng hộ các căn|hộ trì các căn|mắt tai mũi lưỡi|giác quan', 'hộ trì các căn|sáu xứ|con mắt thấy sắc|không nắm giữ tướng chung|sáu nội ngoại xứ|phòng hộ', 'sn35.247 sn35.95 mn152 sn35.28 mn148 sn35.240 sn35.246'),
  T('Cảm thọ', 'cảm thọ|cảm giác|lạc thọ|khổ thọ|cảm xúc', 'cảm thọ|lạc thọ|khổ thọ|bất khổ bất lạc thọ|các thọ', 'sn36.6 mn59 mn44 sn36.7 mn148 sn36.12'),
  T('Vô minh', 'vô minh|si mê|ngu si|u mê', 'vô minh|si mê|minh khởi|thức ăn cho vô minh', 'an10.61 sn12.2~vô_minh mn9~vô_minh an3.66 sn56.17 sn45.1'),
  T('Tham sân si', 'tham sân si|ba độc|tam độc|căn bản bất thiện|phiền não|gột rửa tâm|tâm ô nhiễm', 'tham, sân, si|căn bản bất thiện|cấu uế của tâm|tùy phiền não', 'an3.69 an3.68 mn7 an3.55 mn14 an6.39'),
  T('Niết-bàn, giải thoát', 'niết bàn|niết-bàn|giải thoát|giác ngộ|cứu cánh|chứng ngộ|thành phật|a la hán|thoát luân hồi|bất tử', 'niết-bàn|đoạn tận tham, đoạn tận sân, đoạn tận si|giải thoát|sanh đã tận|đoạn tận khát ái|ly tham', 'sn38.1 ud8.3 an3.55 mn26 sn43.1 sn45.7 an9.34 mn72 sn22.59'),
  T('Dự lưu, nhập dòng', 'dự lưu|nhập lưu|tu đà hoàn|tu-đà-hoàn|quả thánh|bốn quả|sơ quả|thánh quả|kiết sử|nhập dòng', 'dự lưu|không còn bị thối đọa|quyết chắc chứng quả giác ngộ|lòng tịnh tín bất động|dự lưu phần', 'sn55.1 sn55.2 sn55.5 sn12.41 an3.87 sn55.24 mn6'),
  T('Trí tuệ', 'trí tuệ|trí huệ|phát triển trí tuệ|tuệ|minh triết|khôn ngoan', 'trí tuệ|tuệ tri|liệt tuệ|có trí tuệ|trí tuệ tăng trưởng|đầy đủ trí tuệ', 'an8.2 mn43 an4.248 an3.88 mn149'),
  T('Vô ký, câu hỏi siêu hình', 'vũ trụ|thế giới có thật|nguồn gốc thế giới|thế giới từ đâu|vô ký|phật không trả lời|tận thế|thế giới vô biên|siêu hình|nguồn gốc loài người|ngày tận thế', 'thế giới là thường còn|thế giới là hữu biên|ta không trả lời|mũi tên|suy tư về thế giới|thế giới này chuyển hoại', 'mn63 ud6.4 mn72 sn56.41 dn27 an4.77 an7.66 sn56.31'),
  T('Lòng tin, kiểm chứng', 'lòng tin|niềm tin|tin phật|đức tin|tin theo|có nên tin|tin ai|tin vào đâu|kiểm chứng|truyền thống|tin lời|chánh tín|thầy tà|tôn giáo', 'chớ có tin vì nghe báo cáo|tịnh tín|lòng tin|tìm hiểu về như lai|tự mình biết rõ', 'an3.65 mn47 mn95 an4.193 sn55.37 an5.38 sn48.44'),
  T('Học pháp, nghe pháp', 'học phật|nghe pháp|học kinh|đọc kinh|học giáo lý|học đạo|nghe giảng|chánh pháp|phật pháp|pháp là gì|hiểu kinh', 'nghe pháp|học pháp|đa văn|thọ trì|diệu pháp|ví dụ con rắn|ý nghĩa các pháp', 'mn22 an5.202 mn95 an8.53 an5.26 an6.10 an2.42-51 an4.160'),
  T('Nương tựa', 'nương tựa|quy y|tam quy|tam bảo|chỗ dựa|tự lực|tự mình thắp đuốc|phật pháp tăng|thầy|minh sư|đạo sư', 'nương tựa chính mình|ngọn đèn cho chính mình|hòn đảo|quy y phật|quy y pháp|lấy chánh pháp làm', 'dn16~nương_tựa sn47.13 sn22.43 kp1 an8.25 mn108 an3.53'),
  T('Đức Phật, cuộc đời Ngài', 'cuộc đời đức phật|đức phật là ai|phật là ai|thái tử|xuất gia của phật|phật thành đạo|ân đức phật|phật thích ca|đản sanh|nhập diệt|lời dạy cuối cùng|di chúc', 'như lai|bậc a-la-hán, chánh đẳng giác|vô thượng chánh đẳng giác|các pháp hữu vi là vô thường', 'mn26 mn36 dn16 an3.39 mn123 an4.36 mn4 sn56.11'),
  T('Xuất gia', 'xuất gia|đi tu|làm sư|tu sĩ|tỷ kheo là gì|đời sống tu sĩ|sa môn|quả sa môn|cạo tóc|hoàn tục', 'xuất gia|cạo bỏ râu tóc|sống không gia đình|hạnh sa-môn|quả thiết thực hiện tại|đời sống gia đình đầy những triền phược', 'dn2 mn82 mn27 an5.75 mn29 an5.59 an10.48'),
  T('Di Lặc, tương lai của pháp', 'di lặc|metteyya|mạt pháp|phật tương lai|pháp diệt|tượng pháp', 'metteyya|diệu pháp biến mất|diệu pháp hỗn loạn|tượng pháp|sợ hãi về tương lai', 'dn26~metteyya sn16.13 an5.79 an5.154 an7.59 an8.51'),
  T('Thần thông', 'thần thông|phép lạ|phép thuật|ngoại cảm|siêu nhiên|tam minh|thiên nhãn', 'thần thông|giáo hóa thần thông|các loại thần thông|thần thông biến hóa|thiên nhãn', 'dn11 an3.60 dn2~thần_thông sn51.20 dn24 sn12.70'),

  // ── Tu tập ──
  T('Thiền định', 'thiền định|thiền|ngồi thiền|tập thiền|hành thiền|tọa thiền|nhập định|định|tu thiền|bốn thiền|tứ thiền|sơ thiền|định tâm|tĩnh tâm|tập trung|an định', 'ly dục, ly bất thiện pháp|chứng và trú thiền thứ nhất|định tĩnh|ngồi kiết già|thiền định|tu tập thiền', 'mn39~kiết_già mn119 an5.28 dn2~thiền_thứ_nhất an3.101 an9.41 mn107 an4.41'),
  T('Niệm Phật', 'niệm phật|tụng danh hiệu phật|nhớ nghĩ phật', 'niệm phật|tùy niệm như lai|tùy niệm phật|niệm nhớ đến ta', 'an6.10~tham_chi_phối an11.12~tùy_niệm_phật an1.296-305 sn11.3 an3.70'),
  T('Niệm hơi thở', 'hơi thở|niệm hơi thở|quán hơi thở|theo dõi hơi thở|quán niệm hơi thở|sổ tức|nhập tức xuất tức', 'niệm hơi thở vô|thở vô dài|hơi thở vô, hơi thở ra|tỉnh giác, vị ấy thở vô|nhập tức xuất tức niệm', 'mn118 sn54.1 mn62~thở mn10~thở sn54.9 sn54.13'),
  T('Chánh niệm, bốn niệm xứ', 'chánh niệm|tứ niệm xứ|bốn niệm xứ|niệm xứ|tỉnh thức|tỉnh giác|chánh niệm tỉnh giác|sống trong hiện tại|hiện tại|quán thân|quán tâm|thiền vipassana|vipassana|minh sát|thiền tứ niệm xứ', 'bốn niệm xứ|quán thân trên thân|chánh niệm tỉnh giác|con đường độc nhất|an trú chánh niệm|quá khứ không truy tìm', 'mn10 dn22 sn47.2 mn131 sn47.20 sn47.19 mn119'),
  T('Chỉ và quán', 'chỉ quán|chỉ và quán|thiền chỉ|thiền quán|samatha|định và tuệ', 'chỉ và quán|tu tập chỉ|tu tập quán|có chỉ', 'an4.170 an2.21-31 an4.94 mn149 an4.93 sn43.2'),
  T('Vọng tưởng, tâm tán loạn', 'vọng tưởng|suy nghĩ nhiều|nghĩ nhiều|suy nghĩ lung tung|tạp niệm|tâm tán loạn|suy nghĩ tiêu cực|ý nghĩ xấu|ác niệm|mất tập trung|phóng tâm|tán loạn|suy tư|tư tưởng', 'các ác bất thiện tầm|ác bất thiện tầm|dục tầm|sân tầm|hại tầm|những tầm|tâm tán loạn|tác ý', 'mn20 mn19 an3.101 an3.102 sn47.8 mn2 an6.58'),
  T('Năm triền cái', 'năm triền cái|triền cái|ngũ cái|chướng ngại|chướng ngại thiền', 'năm triền cái|dục tham|trạo hối|hôn trầm thụy miên|đoạn tận năm triền cái', 'sn46.51 sn46.55 mn39~triền_cái an5.51 sn46.2 an1.11-20 an5.193'),
  T('Buồn ngủ, hôn trầm', 'buồn ngủ|ngủ gục|hôn trầm|uể oải|ngủ gật|dã dượi', 'hôn trầm thụy miên|ngủ gục|thụy miên|chú tâm cảnh giác|tưởng ánh sáng', 'an7.61 an1.11-20 sn46.53~thụ_động sn46.51 an6.17'),
  T('Ngủ ngon, mất ngủ', 'mất ngủ|khó ngủ|ngủ ngon|giấc ngủ|ác mộng|ngủ không được|ngủ', 'ngủ an lạc|thức an lạc|không ác mộng|ngủ nghỉ', 'an3.35 an11.15 an5.210 an8.1 sn10.8'),
  T('Lười biếng, tinh tấn', 'lười biếng|lười|biếng nhác|giải đãi|tinh tấn|siêng năng|nỗ lực|chăm chỉ|trì hoãn|cố gắng|động lực|phóng dật|không phóng dật|kỷ luật|ý chí|thiếu động lực', 'tinh cần tinh tấn|biếng nhác|không phóng dật|nhiệt tâm|tinh tấn|nỗ lực', 'an8.80 an6.55 sn3.17 an10.15 an5.77 mn16 sn12.22 an5.54'),
  T('Tâm từ', 'tâm từ|từ bi|lòng từ|lòng thương|thương người|từ tâm|yêu thương|lòng trắc ẩn|trắc ẩn|rải tâm từ|lòng tốt|từ bi hỷ xả|tứ vô lượng tâm|bốn phạm trú', 'từ tâm giải thoát|tâm câu hữu với từ|lòng từ|biến mãn một phương|từ tâm|quảng đại, vô biên', 'kp9 an11.15 mn21 an8.1 mn7~từ an4.125 sn42.8 sn20.3 sn46.54'),
  T('Tâm xả', 'tâm xả|xả ly|bình thản|thản nhiên|không dao động|điềm tĩnh', 'tâm câu hữu với xả|tu tập xả|không dao động|xả niệm|trú xả', 'an8.6 mn62~xả mn152 mn140 an5.162 sn35.246'),
  T('Thế gian pháp: được mất, khen chê', 'được mất|tám ngọn gió|bát phong|thế gian pháp|thăng trầm|danh vọng|danh tiếng|nổi tiếng|lợi danh|vinh nhục|lợi dưỡng|danh lợi', 'lợi dưỡng và không lợi dưỡng|tùy chuyển thế giới|danh vọng|lợi đắc, cung kính, danh vọng|tán thán và chỉ trích', 'an8.6 an8.5 mn29 sn17.5 sn17.3 an5.30 an4.192'),
  T('Ăn uống tiết độ', 'ăn uống|ăn nhiều|tham ăn|giảm cân|tiết độ|ăn uống điều độ|ăn kiêng|béo', 'tiết độ trong ăn uống|ăn uống|biết tiết độ|ăn nhiều|như lý giác sát thọ dụng món ăn', 'sn3.13 mn39~ăn_uống an4.37 sn35.239 mn70 an3.16'),
  T('Quán thân, bất tịnh', 'bất tịnh|quán bất tịnh|ba mươi hai thể|32 thể trược|xác chết|tử thi|sắc đẹp|nhan sắc|thân thể', 'bất tịnh|đầy những vật bất tịnh|tưởng bất tịnh|tóc, lông, móng, răng, da|quán sát thân này', 'mn10~bất_tịnh mn119 kp3 sn54.9 mn13~sắc_đẹp an10.60 an6.29'),
  T('Hộ trì tâm, điều phục tâm', 'điều phục tâm|làm chủ tâm|làm chủ bản thân|kiểm soát tâm|tu tâm|sửa mình|hoàn thiện bản thân|tâm là gì|tâm|tự chủ|rèn luyện', 'tâm được tu tập|tâm được điều phục|tâm không được tu tập|nhiếp phục|phòng hộ tâm|chế ngự tâm', 'dhp3 an1.21-30 mn20 mn125 mn7 an10.51 sn35.247'),
  T('Bảy giác chi', 'bảy giác chi|thất giác chi|giác chi|bồ đề phần|37 phẩm trợ đạo|ba mươi bảy phẩm', 'bảy giác chi|niệm giác chi|trạch pháp giác chi|khinh an giác chi|bồ-đề phần', 'sn46.3 sn46.53 mn118~giác_chi sn46.14 mn77 sn46.5'),
  T('Năm căn, năm lực', 'năm căn|ngũ căn|ngũ lực|năm lực', 'tín căn|tấn căn|năm căn|năm lực|tuệ căn', 'sn48.10 sn48.9 sn48.8 an5.14 sn48.43'),
  T('Như lý tác ý', 'như lý tác ý|tác ý|tư duy đúng|suy xét', 'như lý tác ý|không như lý tác ý|tác ý', 'mn2 an1.11-20 sn46.51 mn19'),
  T('Tuần tự tu tập', 'tu như thế nào|tu tập thế nào|bắt đầu tu|bắt đầu từ đâu|nên bắt đầu|mới học phật|cách tu|lộ trình|lộ trình tu|tu hành|tu tập|tu từ đâu|tu sao cho đúng|phương pháp tu', 'học tập tuần tự|tuần tự học tập|học từ từ|đạo lộ tuần tự|giới, định, tuệ', 'mn107 mn27 mn70~từ_từ mn24 an8.19 an10.2 sn22.101'),
  T('Cho người trẻ', 'tuổi trẻ|người trẻ|thanh niên|học sinh|học tập|thi cử|học hành', 'thanh niên|tuổi trẻ|còn trẻ|học hỏi', 'dn31 an5.58 an8.54 sn3.1 mn82 snp2.4'),
  T('Người đã làm ác có tu được không', 'giết người có tu được|quay đầu|làm lại cuộc đời|hoàn lương|cải tà quy chánh|angulimala|ương quật ma la|tội ác|có tu được không', 'angulimala|thiện nghiệp', 'mn86 sn42.8 an3.100 mn61 mn136'),
];

// Khi người hỏi có dấu hiệu muốn kết thúc đời mình: không trích các bài kể chuyện tự sát
// (SN 4.23, 22.87, 35.87, 54.9, MN 144, 145), chỉ đưa các bài nâng đỡ và lời khuyên tìm người giúp.
export const CRISIS = {
  // Chạy trên câu viết thường, chữ cách nhau một khoảng trắng. Thà báo nhầm còn hơn bỏ sót.
  re: [
    '(không|chẳng|chả|hết|đâu)( còn| thể)*( muốn| thiết| thiết tha)( gì)?( tiếp tục| phải)? sống(?! (chung|xa|kiểu|ở (quê|thành phố|nhà|đây|nước)|(với|cùng) (chồng|vợ|mẹ|bố|ba|cha|gia đình|nhà chồng|bạn)))',
    '(không|chẳng|hết)( thể)? sống( tiếp| thêm)?( được| nổi)( nữa)?$', '(không|chẳng)( còn)? muốn( tiếp tục)? tồn tại', 'chán sống', 'muốn biến mất',
    '(?<!không |chưa |chẳng |chả )(?<!không còn )muốn( được| tìm| đi)?( đến)?( cái)? chết', '(ước gì|giá mà|giá như|phải chi|thà)( \\S+){0,3} chết',
    '(kết thúc|chấm dứt|kết liễu|huỷ hoại|hủy hoại|tước đi|từ bỏ)( cái| chính| tất cả| luôn)*( cuộc đời| đời| mạng sống| mạng| tính mạng| tánh mạng| sự sống| sinh mạng)( mình| tôi| em| của mình| này|$)', '(kết thúc|chấm dứt) cuộc sống( này| của mình| mình| tôi|$)',
    'uống thuốc( \\S+){0,4} chết', '(cách|thuốc)( nào)?( để| gì)? chết (nhanh|không đau|nhẹ)', 'chết( đi| sao| cho| mà| một cách| thế nào| như thế nào)* (không|khỏi|ít|đỡ)( bị| thấy| còn| phải)? đau', '(làm sao|cách nào|thế nào)( để)? chết (nhanh|lẹ|liền|sớm)', '(ngủ|nhắm mắt)( một giấc)?( luôn| mãi)+( mãi)?( \\S+){0,2} (không|khỏi|đừng)( bao giờ)?( phải| còn)?( thức| tỉnh)? dậy', 'không( còn)? muốn( thức| tỉnh)? dậy nữa', 'nhảy (cầu|lầu|sông)', 'treo cổ', 'thắt cổ', 'cắt (cổ )?tay( tự| mình|$)', 'rạch tay', '(hay|cứ|muốn|lại|đã|lỡ)( \\S+)? cắt tay(?! (nghề|áo))', '(ước|mong|giá)( \\S+){0,4} (đừng|không|khỏi)( phải| bao giờ)? (thức|tỉnh)( dậy)?', 'muốn đi luôn( cho|$)', 'tự đâm', 'tự kết liễu',
    'chết (cho xong|quách|cho rồi|đi cho rồi|cho nhẹ|phứt)', 'sống (để )?làm gì( nữa|$)', 'sống không nổi',
    'tự tử', 'tự sát', 'tự vẫn', 'tự vận', 'quyên sinh', 'tự hại( mình| bản thân|$)', 'tự làm đau', 'tự (hành hạ|trừng phạt|đánh|đấm|cắt|rạch|cứa|gây thương tích|làm tổn thương)( cho)?( chính)?( cơ thể| thân thể| tay)?( mình| bản thân|$)', 'làm (đau|tổn thương) (chính mình|bản thân|chính bản thân|cơ thể mình)', '(hay|muốn|cứ) hành hạ (mình|bản thân|thân xác mình)',
  ],
  // Gõ không dấu: "tu tu" còn là "từ từ", "tự tu"; "tu hai" còn là "từ hai" → chỉ nhận khi có chữ đi kèm
  unsure: { 'tự tử': '(^|(muon|dinh|nghi den|y dinh|y nghi|toan|se|da|ve|nguoi|hanh vi) )tu tu(?! (tap|hoc|hanh|tu|thoi|lam))', 'tự hại( mình| bản thân|$)': '(muon|dinh|hay) tu hai( minh| ban than|$)', 'tự vận': '(muon|dinh) tu van( |$)', 'tự vẫn': '(muon|dinh) tu van( |$)', 'thắt cổ': '(muon|dinh|toi|minh|se) that co( tu| chet|$)' },
  k: 'mũi tên|sầu, bi, khổ, ưu, não|lòng từ|nương tựa chính mình|được làm người'.split('|'),
  s: ['sn36.6', 'kp9', 'sn47.13', 'sn56.48', 'sn45.2', 'sn22.1'],
};

// Bị đánh đập, xâm hại. Nhận ra trước mọi câu trả lời khác, để không bao giờ khuyên nhẫn nhịn thay cho an toàn.
const WHO = 'chồng|vợ|ck|vk|cha|ba|bố|tía|mẹ|má|dượng|ông|bà|bồ|người yêu|người tình|bạn trai|bạn gái|anh ấy|anh ta|ảnh|cô ta|nó|hắn|con trai|con rể|con dâu|anh trai|nhà chồng|thầy giáo|cô giáo|chủ';
const NOT_HIT = 'giá|thức|cắp|mất|rơi|lừa|đổi|liều|đàn|trống|máy|răng|giày|son|phấn|vần|cá( độ| biển| sông|$)|tennis|bóng|cầu|cược|bạc|bài|đề|lô|số|cờ( bạc| tướng| vua|$)|muỗi|gián|ruồi|chuột|kiến|trộm|bại|động|đồng|bắt|bom|trận|giặc|tiếng|vọng|sách|dự|hiệu|phận|lợi|ngôn';
const NOT_HIT_PLAIN = NOT_HIT.replace('mất|', '').replace('trống|', '');
export const ABUSE = {
  re: [
    `(${WHO})( (?!không|chưa|đừng|đi)\\S+){0,5} (đánh|(?<!bồ )tát|(?<!tim )đập|đấm|đạp|quất|hành hạ|bóp cổ|ra tay|xô ngã|dùng vũ lực)(?! (${NOT_HIT})( |$))`,
    `(bị|sợ)( (?!không|chưa)\\S+){0,4} (đánh|(?<!bồ )tát|(?<!tim )đập|đấm|đạp|quất|hành hạ|bóp cổ|ra tay|xô ngã|dùng vũ lực)(?! (${NOT_HIT})( |$))`,
    `(${WHO})( \\S+){0,3} bạo lực`, `bị( \\S+){0,4} đe (dọa|doạ)`, 'ép( \\S+){0,2} (quan hệ|ngủ với|lên giường)', 'bạo hành', 'bạo lực gia đình', 'vũ phu', 'hành hung', 'thượng cẳng (chân|tay)', 'hiếp dâm', 'cưỡng hiếp', 'cưỡng bức', 'xâm hại', 'bị sàm sỡ', '(doạ|dọa)( sẽ)? giết',
  ],
  // không dấu: "tat" còn là tất/tắt, "dap" còn là đáp/đắp → chỉ nhận "danh"
  plain: [
    `(${WHO})( (?!khong|chua|dung|di )\\S+){0,5} danh(?! (${NOT_HIT_PLAIN})( |$))`, `(bi|so)( (?!khong|chua)\\S+){0,4} danh(?! (${NOT_HIT_PLAIN})( |$))`,
    `(${WHO})( \\S+){0,3} bao luc`, 'ep( \\S+){0,2} quan he', `bi( \\S+){0,4} de doa`, 'bao hanh', 'bao luc gia dinh', 'vu phu', 'hanh hung', 'hiep dam', 'cuong hiep', 'cuong buc', 'xam hai', 'doa( se)? giet',
  ],
  answer: 'Chồng tôi vũ phu, hay đánh tôi',
};

// Đoạn cốt lõi của từng bài tiêu biểu – dùng khi từ khoá của chủ đề không có trong bài,
// để không hiện phần mở đầu ("Một thời Thế Tôn trú ở…") thay cho lời dạy chính.
export const POINT = {
  'sn11.4': 'nhẫn nhục', 'sn3.14': 'thù oán', 'mn21': 'sân hận', 'an5.49': 'không thể có được', 'sn47.13': 'ngọn đèn cho chính mình',
  'sn22.7': 'chấp thủ và ưu não', 'mn131': 'quá khứ không truy tìm', 'sn55.21': 'chớ có sợ', 'sn22.1': 'tâm sẽ không bị bệnh',
  'an6.20': 'nhân duyên đem đến cái chết', 'mn61': 'sau khi phản tỉnh nhiều lần', 'mn86': 'ta đứng, còn ngươi chưa đứng', 'an3.100': 'nắm muối',
  'sn21.10': 'cái gì đã qua được đoạn tận', 'snp2.4': 'điềm lành tối thượng', 'an2.64-76': 'tối thắng trong hai lạc', 'sn42.11': 'lấy dục làm căn bản',
  'an4.55': 'cả hai vợ và chồng', 'sn3.8': 'không có ai khác thân ái', 'mn95': 'hộ trì chân lý', 'an5.39': 'mẹ cha muốn con trai', 'an4.255': 'phi thánh cầu',
  'mn54': 'khúc xương', 'sn42.3': 'chiến đấu viên nào', 'an8.39': 'không sợ hãi', 'sn3.16': 'so sánh với con trai', 'sn37.34': 'năm sự tăng trưởng',
  'mn110': 'người chơn chánh', 'sn42.6': 'tảng đá lớn', 'an4.61': 'hiến cúng', 'an3.61': 'nghiệp quá khứ', 'an5.175': 'hòn ngọc', 'sn36.21': 'quả dị thục của nghiệp',
  'an3.101': 'dục tầm', 'an5.125': 'tuổi thọ', 'sn3.25': 'già và chết', 'an4.184': 'không sợ hãi', 'an1.333-377': 'tái sanh giữa loài người', 'sn56.61': 'tái sanh làm người',
  'sn36.6': 'mũi tên', 'sn47.10': 'bốn niệm xứ', 'sn55.54': 'hãy yên tâm', 'an6.16': 'tâm còn mong cầu ái luyến', 'an7.74': 'bong bóng nước', 'sn12.15': 'có và không có',
  'sn38.14': 'khổ', 'mn13': 'do dục làm nhân', 'an6.55': 'dây đàn', 'sn22.95': 'bọt nước', 'sn22.59': 'cái này không phải của tôi', 'an10.93': 'do duyên',
  'sn35.247': 'sáu sanh vật', 'sn35.95': 'các sắc do mắt nhận thức', 'mn152': 'yếm ly', 'sn35.28': 'bốc cháy', 'mn148': 'sáu nội xứ', 'sn35.246': 'cái dây',
  'an3.55': 'thiết thực hiện tại', 'an6.39': 'nhân duyên khiến các nghiệp khởi lên', 'sn43.1': 'vô vi', 'sn55.1': 'bốn pháp', 'an3.87': 'bảy lần',
  'mn149': 'chỉ và quán', 'an4.77': 'không thể nghĩ đến được', 'an7.66': 'mặt trời thứ hai', 'sn56.31': 'lá simsapà', 'mn108': 'pháp là chỗ nương tựa',
  'an3.39': 'bị già', 'an4.36': 'bông sen xanh', 'an5.75': 'chiến sĩ', 'an7.59': 'diệu pháp', 'an8.51': 'tám kính pháp', 'an5.28': 'hồ nước', 'an9.41': 'sơ thiền',
  'an4.41': 'bốn định tu tập', 'sn47.20': 'bát dầu', 'sn47.19': 'hộ trì người khác', 'an4.94': 'nội tâm chỉ', 'an4.93': 'nội tâm chỉ', 'sn47.8': 'đầu bếp',
  'an6.58': 'do trừ diệt', 'an5.210': 'ngủ một cách', 'an8.1': 'ác mộng', 'sn10.8': 'sống an lạc', 'an8.6': 'lợi dưỡng và không lợi dưỡng', 'an5.162': 'hồ nước',
  'an4.192': 'ách nạn', 'mn70': 'từ bỏ ăn ban đêm', 'mn125': 'điều phục', 'mn7': 'tấm vải', 'an10.51': 'tâm của mình', 'mn19': 'quán sát nhiều',
  'mn27': 'dấu chân voi', 'mn24': 'trạm xe', 'an8.19': 'tuần tự', 'an10.2': 'dụng ý', 'sn22.101': 'trứng gà', 'an8.54': 'đầy đủ sự tháo vát', 'sn3.1': 'không nên khinh thường',
  'sn42.8': 'hối hận', 'kp9': 'tấm lòng người mẹ', 'sn45.2': 'thiện bạn hữu', 'sn56.48': 'con rùa mù', 'an3.88': 'tuệ giải thoát', 'mn3': 'thừa tự pháp',
};

// Từ ghép thường ngày chứa một chữ trùng tên chủ đề ("quyết định" không phải thiền định)
export const COMPOUNDS = 'đồng nghiệp|tốt nghiệp|doanh nghiệp|công nghiệp|nông nghiệp|chuyên nghiệp|quyết định|nhất định|ổn định|xác định|khẳng định|định nghĩa|định hướng|dự định|ý định|giả định|nhận định|cố định|quy định|phủ định|chỉ định|định kiến|định cư|thẩm định|gia định|thế giới|giới thiệu|giới hạn|giới trẻ|giới tính|biên giới|ranh giới|môi giới|phân giới|tham gia|tham khảo|tham quan|tham dự|tham vấn|tham mưu|tiền thân|tiền đề|tiền bối|tiền nhân|tiền đồ|tiền sử|tâm sự|trung tâm|quan tâm|tâm lý|tâm thần|tâm huyết|quyết tâm|an tâm|yên tâm|tâm đắc|bận tâm|trọng tâm|tâm linh|sân bay|sân chơi|sân khấu|sân nhà|sân vườn|sân trường|mặt trời|bầu trời|trời ơi|trời mưa|ngoài trời|yêu cầu|yêu thích|yêu quái|bệnh viện|bố trí|công bố|phân bố|tuyên bố|bố cục|giết thời gian|bia mộ|tấm bia|điềm đạm|ma sát|bà mẹ|phước lộc'.split('|');
// "mất" + chữ này là mất đồ vật, khả năng… chứ không phải qua đời
export const NOT_DEATH = 'ngủ|tập|việc|tiền|trí|lòng|niềm|đồ|điện|xe|ví|thời|kiểm|bình|tự|phương|gốc|hứng|động|cân|cảm|ý|nước|máu|sức|nhà|danh|uy|phẩm|định|an|công|điểm|liên|kết|hết|dạy|gì|khả|quyền|cơ|tài|của|hy|tinh|nết|vui'.split('|');
