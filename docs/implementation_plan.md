# Kế hoạch triển khai và kết quả thực hiện

**Đồ án I (MI3380) · Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

Căn cứ phạm vi trong [đề cương đồ án](project_proposal.md), dự án đã hoàn thành triển khai, báo cáo và nghiệm thu kỹ thuật. Các phương pháp thống kê, quy tắc dữ liệu và phạm vi nghiên cứu giữ nguyên theo đề cương.

## Hạng mục triển khai

| Hạng mục | Nội dung thực hiện | Kết quả và tiêu chí đạt |
| --- | --- | --- |
| Dữ liệu và tổng hợp không gian | Kiểm tra khóa đơn, trường ngày, vùng, tọa độ; dựng bảng vùng–ngày; tổng hợp H3 theo ngày, vùng và AOI. | 31.415 đơn, 4 vùng, 293 ô H3 mức 8, 680 dòng vùng–ngày; lưu cờ 28 dòng thiếu quan sát và 38 dòng gán 0; số đếm được bảo toàn. |
| Thống kê mô tả | Tính trung bình, trung vị, tứ phân vị, IQR, số ngày quan sát và độ lệch so với trung vị cùng thứ. | 56 nhóm vùng–thứ và 1.072 dòng vùng–ngày trong hai kỳ; kết quả khớp dữ liệu nguồn, CSV và notebook. |
| Tương quan và độ nhạy | Tính Pearson gốc, Pearson sau điều chỉnh theo trung vị cùng thứ và Δr trên cùng tập ngày ghép; tính lại riêng cho từng kỳ. | 12 cặp–kỳ, 163 và 98 ngày ghép; với cặp 31–165 trong cửa sổ đối chiếu, Pearson gốc 0,2518 và điều chỉnh 0,2401; \|Δr\| < 0,012 đối với mọi cặp trong hai kỳ. |
| Bản đồ tương tác | Bản đồ H3, mật độ, bộ lọc ngày/vùng/AOI, phạm vi vùng quan sát, tra cứu ô, hồ sơ vùng, Pearson và hành trình minh họa thứ tự giao. | Các luồng chính đã được kiểm tra trực tiếp; kết quả hiển thị thống nhất với bảng phân tích, phân biệt ngày thiếu quan sát và ngày gán 0. Hành trình không phải tuyến đường GPS hoặc bài toán tối ưu lộ trình. |
| Báo cáo | Hoàn thiện sáu chương, ba phụ lục, công thức, trích dẫn, bảng biểu, ảnh giao diện thực tế và ví dụ tính toán. | 40 trang A4, 23 bảng, 10 hình; nội dung đối chiếu được với dữ liệu, notebook và giao diện. Bản LaTeX, PDF và các tài nguyên biên dịch được cung cấp trong `reports/`. |
| Nghiệm thu ban đầu | Tái tạo dữ liệu và báo cáo, kiểm tra giao diện và notebook. | [Biên bản ngày 18/12/2026](acceptance_report.md) ghi nhận kết quả tại commit `7225a13`. |
| Cập nhật v1.3.0 · 24/12/2026 | Bổ sung notebook 03–05 và cắt lớp mật độ theo biên vector H3. | 293 ô H3 mức 8, 24.727 điểm ảnh trên lưới 80 m. Cả 30 giá trị của bảng KDE và IDW khớp báo cáo ở độ chính xác đã công bố. |

## Sản phẩm bàn giao

| Sản phẩm | Vị trí |
| --- | --- |
| Dữ liệu nguồn và kết quả phân tích | `data/raw/`, `outputs/analysis/` |
| Mã xử lý, phân tích và xuất dữ liệu | `src/` |
| Notebook phân tích | `notebooks/` |
| Bản đồ tương tác và dữ liệu hiển thị | `demo/`, `demo/data/` |
| Kiểm thử | `tests/` |
| Hướng dẫn vận hành và tái tạo | [README.md](../README.md) |
| Đề cương và biên bản nghiệm thu | [Đề cương](project_proposal.md), [Biên bản nghiệm thu](acceptance_report.md) |
| Báo cáo LaTeX và PDF | [Nguồn LaTeX](../reports/main.tex), [PDF](../reports/main.pdf), tài liệu tham khảo và tài nguyên biên dịch trong `reports/` |

## Tiêu chí nghiệm thu

- [x] Quy trình tái tạo được 31.415 đơn, 293 ô H3 và 680 dòng vùng–ngày; bảo toàn số đếm và phân biệt trạng thái quan sát/gán 0.
- [x] Hai kỳ có đủ 28 nhóm vùng–thứ và sáu cặp Pearson mỗi kỳ; kết quả giao diện, notebook, CSV và báo cáo thống nhất.
- [x] Bản đồ hoạt động với các bộ lọc ngày, vùng và AOI; có ghi công OpenStreetMap, phạm vi vùng quan sát, ô dùng chung, hồ sơ vùng, mật độ và Pearson.
- [x] Phụ lục có ví dụ tính thống kê vùng 53 và Pearson cặp 31–165 trên tập ngày thực tế.
- [x] Báo cáo giữ đúng phạm vi, giải thích lịch quy ước, quy tắc gán 0 và giới hạn diễn giải; không suy ra nhân quả hay công suất từ số đơn.
- [x] Báo cáo có ảnh giao diện, danh mục bảng/hình và tài liệu tham khảo; tái biên dịch PDF thành công.
- [x] v1.3.0 đạt 28/28 kiểm thử Python và 23/23 kiểm thử JavaScript. Cả 5 notebook chạy độc lập. Thực nghiệm `node tests/density_experiment.js` được chạy riêng để đối chiếu với notebook 05.
- [x] README phản ánh đúng chức năng hệ thống, phạm vi bộ lọc và lệnh vận hành.

**Trạng thái:** Hoàn thành toàn bộ hạng mục triển khai và nghiệm thu kỹ thuật theo đề cương. Dự án sẵn sàng chuẩn bị bản nộp; slide hoặc kịch bản demo được bổ sung nếu học phần yêu cầu.
