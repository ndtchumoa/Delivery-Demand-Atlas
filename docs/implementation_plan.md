# Kế hoạch triển khai Delivery-Demand-Atlas

**Đồ án I (MI3380) · Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

Căn cứ phạm vi trong `docs/project_proposal.md`. Kế hoạch gồm **6 buổi làm việc**, chưa gắn ngày vì chưa có hạn nộp xác nhận. Mã phân tích, notebook thống kê theo vùng–thứ và năm bảng CSV đã được tái tạo và đồng bộ. 11 kiểm thử thống kê đạt ở buổi 1; notebook chạy thành công cả 7 cell code. Pearson trước và sau điều chỉnh cùng hồ sơ vùng đã được tích hợp vào Atlas. Buổi 3 đã hoàn thành triển khai, kiểm tra theo tiêu chí và được duyệt giao diện; kiểm thử toàn hệ thống vẫn thuộc buổi 6.

## Tiến độ hiện tại

| Hạng mục | Trạng thái | Bằng chứng và việc còn lại |
| --- | --- | --- |
| Dữ liệu và H3 | Có kết quả | 31.415 đơn, 293 ô H3 mức 8, 680 dòng vùng–ngày. Có 28 dòng thiếu quan sát và 38 dòng gán 0 được lưu cờ. Dùng bảng đã kiểm tra làm mốc nghiệm thu. |
| Thống kê theo vùng và thứ | Đã hoàn thành | Notebook 01 có hai bảng 4 × 7, hồ sơ theo thứ, chuỗi thực tế và mức điển hình. CSV có 56 dòng thống kê và 1.072 dòng vùng–ngày theo hai kỳ. |
| Pearson và độ nhạy | Đã hoàn thành | CSV có sáu cặp mỗi kỳ, với 163 và 98 ngày ghép. Notebook có các ma trận Pearson và biểu đồ kiểm tra số người giao có bản ghi. Ví dụ tính tay được dành cho báo cáo và phụ lục. |
| Atlas tương tác | Buổi 2–3 hoàn thành | Hai chế độ Pearson dùng kết quả Python theo hai kỳ; đã đối chiếu 48 tổ hợp tra cứu ở buổi 2. Hồ sơ vùng dùng 56 nhóm vùng–thứ và 1.072 dòng vùng–ngày chính thức. Bảng, chuỗi thực tế/trung vị, tra cứu ngày, cờ thiếu/gán 0 đã được đối chiếu với CSV và thử trên trình duyệt. |
| Báo cáo và bàn giao | Buổi 4–5 hoàn thành; Buổi 6 đang nghiệm thu | Bản báo cáo sáu chương, ba phụ lục (40 trang, 23 bảng và 10 hình) nằm tại `reports/main.tex` và `reports/main.pdf` cục bộ. Đã thay đủ Hình 4.2–4.6, rà chú thích và tái biên dịch. Tái tạo pipeline và dữ liệu khớp, hai notebook và trình duyệt đã kiểm tra trên `3a50c04`; hồi quy tự động sau khi chốt UI/UX đạt 40/40. Chi tiết tại [biên bản nghiệm thu](acceptance_report.md). |

## Kế hoạch theo buổi

| Buổi | Việc cần làm | Đầu ra và tiêu chí hoàn thành |
| --- | --- | --- |
| **1 · Chốt số liệu thống kê (hoàn thành)** | Đã tái tạo, kiểm thử và đồng bộ mã nguồn, CSV và notebook. Các ví dụ tính tay được chuyển sang báo cáo/phụ lục ở buổi 5. | Bảng kết quả khớp Pearson **0,2518** trước điều chỉnh, **0,2401** sau điều chỉnh cho cặp 31–165 trong cửa sổ 98 ngày. Trung vị được tính riêng trong từng kỳ. |
| **2 · Tích hợp Pearson vào Atlas (hoàn thành)** | Xuất dữ liệu tra cứu từ bảng Python theo kỳ và cặp vùng. Gắn hai cách xem **Số đơn gốc** và **Sau điều chỉnh theo thứ** vào giao diện. Hiện hệ số, kỳ, số ngày ghép và lý do khi thiếu hệ số. Chốt cách ghi phạm vi AOI và bộ lọc của chế độ nghiên cứu. | Đổi kỳ và vùng mốc cho kết quả khớp cả 12 dòng CSV. Thang màu Pearson dùng chung từ −1 đến +1. Tooltip và bảng chi tiết ghi rõ kỳ và cách đo. Kiểm tra Python/JavaScript (10/10) và trình duyệt: cặp 31–165 có r = 0,2518 và 0,2401, Δr = −0,0117 trên 98 ngày ghép; bộ lọc số đơn được khôi phục khi thoát chế độ tương quan. |
| **3 · Hoàn thiện hồ sơ vùng trên Atlas (hoàn thành)** | Hồ sơ 7 thứ có trung bình, trung vị, khoảng tứ phân vị, IQR và số ngày. Biểu đồ thực tế và trung vị cùng thứ, tra cứu ngày theo từng kỳ độc lập với bộ lọc ngày/AOI. Giữ cờ thiếu quan sát và gán 0. | Đối chiếu toàn bộ 56 nhóm và 1.072 dòng với CSV; 18/18 kiểm thử xuất dữ liệu và JavaScript cho hồ sơ vùng và Pearson đạt. Trình duyệt xác nhận vùng 53 ngày 08/08: **94 / 74 / +20** toàn kỳ, **94 / 78,5 / +15,5** cửa sổ; ngày 20/06 còn thiếu, vùng 31 ngày 12/05 hiển thị **0 / 47 / −47** và cờ gán 0. Chuyển chế độ và bộ lọc vẫn hoạt động. Chưa chạy lại toàn bộ pipeline/notebook ở buổi 3. |
| **4 · Viết Chương 1–4 (hoàn thành)** | Đã đối chiếu bản thảo báo cáo với đề cương và mã nguồn. Chương 1 chốt hai câu hỏi nghiên cứu và phạm vi. Chương 2 trình bày từ điển dữ liệu, khóa ghép và đối chiếu số đếm. Chương 3 trình bày trung bình, trung vị, tứ phân vị, độ lệch, Pearson và kiểm tra độ nhạy. Chương 4 mô tả luồng dữ liệu, giao diện và kiểm tra Atlas. | Bản Chương 1–4 gồm 24 trang đã được duyệt; nội dung được giữ trong bản duy nhất `reports/main.tex`. Có công thức, sơ đồ luồng dữ liệu, danh mục bảng/hình ảnh, 5 khung giữ chỗ và bảng đối chiếu. Chốt Buổi 4 tại `06054fa`; ảnh Atlas sẽ cập nhật sau khi hoàn thiện UI/UX. |
| **5 · Viết Chương 5–6 và phụ lục (hoàn thành)** | Đã trả lời hai câu hỏi nghiên cứu bằng bảng vùng–thứ, biểu đồ trung vị, ma trận Pearson, bảng độ nhạy và biểu đồ độ phủ số người giao có bản ghi. Thảo luận khối lượng giao hàng, giới hạn về nhân lực, giờ làm và công suất; bổ sung kết luận và phụ lục dữ liệu, ví dụ tính toán cùng lệnh tái tạo. | Đã đối chiếu độc lập CSV nguồn, 680 dòng vùng–ngày, 56 nhóm vùng–thứ, 1.072 dòng độ lệch, 12 tổ hợp Pearson với CSV/JSON Atlas. Báo cáo ghi đúng **163/98 ngày ghép**, **\|Δr\| < 0,012**, **0,5393 → 0,2401** và có đủ 22 ngày tính thống kê vùng 53, 98 ngày tính `Sxy`, `Sxx`, `SST` cho cặp 31–165. Bản cục bộ `reports/main.pdf` 36 trang đã được duyệt; giữ năm khung ảnh giao diện đến khi UI/UX hoàn thiện. |
| **6 · Nghiệm thu và chuẩn bị bản nộp (đang thực hiện)** | Đã chạy lại pipeline, hai notebook, kiểm tra bản đồ trên phiên bản `3a50c04`. Sau khi chốt UI/UX, đã chạy lại 25 kiểm thử Python và 15 kiểm thử JavaScript, bổ sung đủ ảnh giao diện và tái xuất PDF. | [Biên bản nghiệm thu](acceptance_report.md): 7 CSV và 4 JSON/GeoJSON khớp, hồi quy tự động 40/40 đạt, notebook 7/7 và 2/2 cell đạt, PDF 40 trang xuất thành công. Còn xác nhận toàn bộ thao tác trình duyệt trên giao diện cuối và phiên bản bàn giao. Slide hoặc kịch bản demo bổ sung nếu học phần yêu cầu. |

## Checklist trước khi nộp

- [x] Pipeline tái tạo được 31.415 đơn, 293 ô H3 và 680 dòng vùng–ngày. Ngày thiếu giữ trống, ngày gán 0 có cờ riêng.
- [x] Atlas phiên bản `3a50c04` giữ ghi công OpenStreetMap. Tổng số đơn đối chiếu đúng khi lọc theo ngày, vùng và AOI. Ô dùng chung hiển thị đúng phân vùng của từng đơn.
- [x] Hai kỳ cho đủ 28 nhóm vùng–thứ và sáu cặp Pearson mỗi kỳ. Giao diện, notebook, CSV và báo cáo khớp số liệu.
- [x] Phụ lục có ví dụ tính toán thống kê vùng 53 và ví dụ Pearson với các đại lượng theo công thức Pearson.
- [x] Báo cáo làm rõ số đơn là bản ghi tiếp nhận trong mẫu, lịch gán thứ 2022 là quy ước, và chỉ dùng số đơn để thảo luận khối lượng công việc. Fisher và LDA đã loại khỏi phạm vi.
- [x] Cập nhật 5 ảnh giao diện trong báo cáo; đối chiếu chú thích, danh mục hình ảnh, số liệu và mô tả chức năng.
- [x] README phản ánh các chức năng mới, quy tắc bộ lọc và lệnh chạy thực tế.
- [x] Kiểm thử hồi quy tự động sau khi chốt UI/UX (40/40), tái xuất PDF 40 trang.
- [ ] Xác nhận toàn bộ thao tác trình duyệt trên giao diện cuối và nhánh/phiên bản bàn giao.

**Đường găng** — Tích hợp Atlas → kiểm tra trình duyệt và đối chiếu CSV → chụp hình Chương 4 → nghiệm thu báo cáo. Ví dụ tính tay trong phụ lục và Chương 1–3 có thể làm song song.

