# Kế hoạch triển khai Delivery-Demand-Atlas

**Đồ án I (MI3380) · Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

Căn cứ phạm vi trong `docs/project_proposal.md`. Kế hoạch gồm **6 buổi làm việc**, chưa gắn ngày vì chưa có hạn nộp xác nhận. Các kết quả thống kê mới lấy từ bản phân tích cục bộ và chưa được đồng bộ vào mã nguồn, notebook và CSV trên `main`; cần tái tạo và đối chiếu trước nghiệm thu. Nền tảng H3 và bản đồ đã có trên repository.

## Tiến độ hiện tại

| Hạng mục | Trạng thái | Bằng chứng và việc còn lại |
| --- | --- | --- |
| Dữ liệu và H3 | Có kết quả | 31.415 đơn, 293 ô H3 mức 8, 680 dòng vùng–ngày. Có 28 dòng thiếu quan sát và 38 dòng gán 0 được lưu cờ. Dùng bảng đã kiểm tra làm mốc nghiệm thu. |
| Thống kê theo vùng và thứ | Có kết quả | Notebook 01 có hai bảng 4 × 7, hồ sơ theo thứ, chuỗi thực tế và mức điển hình, cùng ví dụ tính tay vùng 53 ngày 08/08. CSV có 56 dòng thống kê và 1.072 dòng vùng–ngày theo hai kỳ. |
| Pearson và độ nhạy | Có kết quả | CSV có sáu cặp mỗi kỳ, với 163 và 98 ngày ghép. Notebook có ma trận, biểu đồ theo cặp và kiểm tra số shipper có bản ghi. Còn ví dụ minh họa từng đại lượng trong công thức Pearson cho phụ lục. |
| Atlas tương tác | Có nền tảng, cần tích hợp | Mã có lớp H3, bộ lọc ngày/vùng/AOI, biểu đồ trung bình theo thứ và Pearson trên mức số đơn hoặc sai phân ngày. Theo đề cương mới, giao diện cần hiện trung vị cùng thứ và Pearson trên độ lệch khỏi trung vị. |
| Báo cáo và bàn giao | Đã có đề cương | Đề cương có 6 chương và phụ lục. Cần đối chiếu bản thảo báo cáo trước khi xác định phần nào đã viết xong. |

## Kế hoạch theo buổi

| Buổi | Việc cần làm | Đầu ra và tiêu chí hoàn thành |
| --- | --- | --- |
| **1 · Chốt số liệu và phụ lục thống kê** | Đồng bộ mã nguồn, CSV và notebook phân tích hiện tại lên repository; chạy lại và đối chiếu số liệu. Minh họa Pearson cho **cặp 31–165** trên cùng tập ngày ghép, đề xuất dùng cửa sổ 98 ngày. Ghi vài dòng dữ liệu minh họa, rồi tính `Sxy`, `Sxx`, `SST` trên đủ 98 ngày cho cả số đơn và độ lệch. | Bảng tính tái lập được và khớp Pearson **0,2518** trước điều chỉnh, **0,2401** sau điều chỉnh. Có ghi rõ số ngày hợp lệ và trung vị được tính riêng trong cửa sổ. |
| **2 · Tích hợp Pearson vào Atlas** | Xuất dữ liệu tra cứu từ bảng Python theo kỳ và cặp vùng. Gắn hai cách xem **Số đơn gốc** và **Sau điều chỉnh theo thứ** vào giao diện. Hiện hệ số, kỳ, số ngày ghép và lý do khi thiếu hệ số. Chốt cách ghi phạm vi AOI và bộ lọc của chế độ nghiên cứu. | Đổi kỳ và vùng mốc cho kết quả khớp cả 12 dòng CSV. Thang màu Pearson dùng chung từ −1 đến +1. Tooltip hoặc bảng chi tiết cho biết kết quả đang dùng kỳ và loại hệ số nào. |
| **3 · Hoàn thiện hồ sơ vùng trên Atlas** | Khi chọn vùng, trình bày hồ sơ 7 thứ với trung bình, trung vị, khoảng tứ phân vị và số ngày. Vẽ số đơn thực tế song song với mức điển hình dùng cùng kỳ. Hiển thị rõ ngày thiếu và ngày gán 0. | Vùng 53 ngày 08/08 cho **94 đơn / trung vị 74 / độ lệch +20** khi chọn toàn kỳ. Ngày 20/06 giữ trạng thái thiếu. Kiểm tra thêm một vùng–ngày có cờ gán 0 trong CSV. |
| **4 · Viết Chương 1–4** | So bản thảo báo cáo với đề cương trước khi sửa. Chương 1 chốt hai câu hỏi nghiên cứu và phạm vi. Chương 2 trình bày từ điển dữ liệu, khóa ghép và đối chiếu số đếm. Chương 3 trình bày trung bình, trung vị, tứ phân vị, độ lệch, Pearson và kiểm tra độ nhạy. Chương 4 mô tả luồng dữ liệu và minh họa Atlas. Có thể viết Chương 1–3 song song với buổi 2–3. | Mỗi phương pháp có ký hiệu, công thức và quy tắc tính rõ ràng. Chương 4 có sơ đồ luồng dữ liệu và ảnh giao diện từ bản Atlas đã tích hợp. |
| **5 · Viết Chương 5–6 và phụ lục** | Trả lời hai câu hỏi nghiên cứu bằng bảng và hình đã kiểm tra. So sánh mức thay đổi khi điều chỉnh theo thứ với khi đổi kỳ. Thảo luận khối lượng giao hàng, cùng giới hạn về nhân lực, giờ làm và công suất. Hoàn thiện kết luận, tài liệu tham khảo và ví dụ tính tay. | Báo cáo ghi đúng **163/98 ngày ghép**, **|Δr| < 0,012** cho điều chỉnh theo thứ và **0,5393 → 0,2401** ở Pearson điều chỉnh cặp 31–165 khi đổi kỳ. Kết luận diễn giải ở mức đồng biến trong mẫu Jilin. |
| **6 · Nghiệm thu và chuẩn bị bản nộp** | Chạy lại pipeline và bộ kiểm thử trên môi trường theo README. Chạy hai notebook từ đầu. Mở Atlas trên trình duyệt, đối chiếu bộ lọc, ngày thiếu, ngày gán 0, ô chung và kết quả Pearson. Rà báo cáo, hình, bảng và lệnh tái tạo. | Có biên bản kiểm tra cuối, hướng dẫn chạy, bảng CSV và notebook đầy đủ, Atlas mở được và PDF báo cáo xuất được từ bản nguồn cuối. Slide hoặc kịch bản demo bổ sung nếu học phần yêu cầu. |

## Checklist trước khi nộp

- [ ] Pipeline tái tạo được 31.415 đơn, 293 ô H3 và 680 dòng vùng–ngày. Ngày thiếu giữ trống, ngày gán 0 có cờ riêng.
- [ ] Atlas giữ ghi công OpenStreetMap. Tổng số đơn đối chiếu đúng khi lọc theo ngày, vùng và AOI. Ô dùng chung hiển thị đúng phân vùng của từng đơn.
- [ ] Hai kỳ cho đủ 28 nhóm vùng–thứ và sáu cặp Pearson mỗi kỳ. Giao diện, notebook, CSV và báo cáo khớp số liệu.
- [ ] Phụ lục có ví dụ tính tay thống kê vùng 53 và ví dụ Pearson với các đại lượng theo công thức Pearson.
- [ ] Báo cáo làm rõ số đơn là bản ghi tiếp nhận trong mẫu, lịch gán thứ 2022 là quy ước, và chỉ dùng số đơn để thảo luận khối lượng công việc. Fisher và LDA đã loại khỏi phạm vi.
- [ ] README phản ánh các chức năng mới, quy tắc bộ lọc và lệnh chạy thực tế. Nếu có yêu cầu nộp qua Git, chốt nhánh và phiên bản bàn giao sau nghiệm thu.

**Đường găng** — Tích hợp Atlas → kiểm tra trình duyệt và đối chiếu CSV → chụp hình Chương 4 → nghiệm thu báo cáo. Ví dụ Pearson và Chương 1–3 có thể làm song song.
