# Biên bản nghiệm thu dự án

**Đồ án I (MI3380) – Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

- **Ngày nghiệm thu:** 18/12/2026.
- **Phiên bản mã nguồn được kiểm tra:** `main` – `7225a13`.
- **Môi trường:** Windows, Python 3.13.9, pandas 3.1.2, H3 4.5.1, NumPy 2.5.5, Matplotlib 3.10.6, Node.js 24.15.0, Chrome, XeLaTeX/BibTeX (TeX Live 2026).
- **Phạm vi:** Tái tạo dữ liệu và kết quả phân tích, kiểm thử tự động, kiểm tra notebook, kiểm tra trực tiếp hệ thống bản đồ tương tác và báo cáo.

## 1. Dữ liệu và kết quả phân tích

Các mô-đun xử lý và xuất dữ liệu theo README được chạy với môi trường ảo từ thư mục gốc trên phiên bản mã nguồn nghiệm thu. Từng dòng CSV và toàn bộ cấu trúc JSON/GeoJSON tái tạo được so sánh với dữ liệu bàn giao; riêng hành trình được đối chiếu theo nhóm người giao, ngày giao và thứ tự điểm giao.

| Đầu ra | Quy mô | Kết quả |
| --- | ---: | --- |
| `regional_daily_demand.csv` | 680 dòng | Khớp |
| `regional_summary.csv` | 8 dòng | Khớp |
| `regional_weekday_summary.csv` | 56 dòng | Khớp |
| `regional_daily_deviations.csv` | 1.072 dòng | Khớp |
| `regional_weekday_correlations.csv` | 12 cặp-kỳ | Khớp |
| `spatial_coverage.csv` | 5 dòng | Khớp |
| `h3_resolution_comparison.csv` | 2 dòng | Khớp |
| `daily_cell_demand.json` | 31.415 đơn; 170 ngày lịch | Khớp |
| `h3_cells.geojson` | 293 ô H3 mức 8 | Khớp |
| `regional_correlations.json` | 12 cặp-kỳ | Khớp |
| `regional_profiles.json` | 56 nhóm và 1.072 dòng vùng-ngày | Khớp |
| `delivery_routes.json` | 31.415 lượt giao | Khớp điểm giao, nhóm ngày/người giao và thứ tự giao (không so mã thay thế) |

Đối chiếu độc lập dữ liệu nguồn và đầu ra xác nhận 31.415 mã đơn duy nhất, 4 vùng (31, 53, 129, 165), 163/170 ngày quan sát, 293 ô H3 mức 8 (978 ô mức 9), 16 ô dùng chung, 28 dòng vùng-ngày thiếu quan sát và 38 dòng vùng-ngày gán 0. Số đếm theo khóa ngày-vùng-AOI khớp với dữ liệu bản đồ. Mã người giao thay thế được sinh ngẫu nhiên khi xuất lại hành trình; kiểm tra hành trình dựa trên độ phủ dữ liệu và thứ tự giao, không yêu cầu mã thay thế giống nhau.

## 2. Kiểm thử tự động và notebook

| Hạng mục | Kết quả |
| --- | --- |
| `python -m unittest discover -s tests -v` | **25/25 đạt** – thống kê, dữ liệu thực, H3, xuất hồ sơ vùng và Pearson. |
| `node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js tests/test_atlas_routes.js` | **15/15 đạt** – tương quan, biểu đồ, hồ sơ vùng, dữ liệu hành trình và điều khiển phát. |
| `01_regional_time_series.ipynb` | **7/7 cell code chạy thành công**, các assert về số dòng, ngày ghép và Pearson đều đạt. |
| `02_spatial_coverage.ipynb` | **2/2 cell code chạy thành công**, tổng số đơn gán H3 được bảo toàn. |

**Tổng cộng: 40/40 kiểm thử tự động đạt; 2/2 notebook chạy thành công.** Kết quả tái tạo và log kiểm tra được lưu cục bộ, không ghi đè các đầu ra đã đồng bộ.

Lưu ý môi trường: pandas cảnh báo về thuộc tính `dt.dayofweek` sẽ bị loại bỏ trong tương lai và phiên bản các thư viện tăng tốc tùy chọn `bottleneck`, `numexpr` (numexpr bị pandas vô hiệu hóa). Các cảnh báo không làm kiểm thử thất bại hay thay đổi đầu ra đối chiếu; giữ nguyên giới hạn pandas `<4`.

## 3. Kiểm tra hệ thống bản đồ tương tác

Mở demo qua HTTP tại `http://127.0.0.1:8000/` và thao tác trực tiếp trên Chrome. Các trường hợp đại diện được đối chiếu với dữ liệu chính thức; không ghi nhận lỗi console trong phiên kiểm tra.

| Trường hợp | Kết quả quan sát | Đánh giá |
| --- | --- | --- |
| Toàn kỳ, mọi vùng/AOI | 31.415 đơn, 293 ô, 163/170 ngày | Đạt |
| Cửa sổ đối chiếu 27/06–02/10 | 23.871 đơn, 245 ô, 98/98 ngày | Đạt |
| Toàn kỳ, vùng 53, AOI 1 | 6.794 đơn, 46 ô | Đạt |
| Vùng 53 ngày 20/06 | Số đơn và số ô để trống; 0/1 ngày có dữ liệu; thông báo thiếu quan sát | Đạt |
| Vùng 31 ngày 12/05 | 0 đơn, 0 ô, 1/1 ngày có dữ liệu; thông báo không có đơn theo bộ lọc | Đạt |
| Hồ sơ vùng 53 ngày 08/08 | Toàn kỳ: 94 / 74 / +20; cửa sổ: 94 / 78,5 / +15,5 (số đơn / trung vị / độ lệch); bảng đủ 7 thứ | Đạt |
| Hồ sơ ngày thiếu và ngày gán 0 | Vùng 53 ngày 20/06: — / 74 / —; vùng 31 ngày 12/05: 0 / 47 / −47, đúng cờ trạng thái | Đạt |
| Pearson cặp 31–165, toàn kỳ | Gốc 0,5317; điều chỉnh 0,5393; Δr +0,0076; 163 ngày ghép | Đạt |
| Pearson cặp 31–165, cửa sổ đối chiếu | Gốc 0,2518; điều chỉnh 0,2401; Δr −0,0117; 98 ngày ghép | Đạt |
| Đổi vùng mốc, kỳ và cách tính Pearson | Hệ số, số ngày ghép, biểu đồ đồng bộ; trở về chế độ số đơn đúng phạm vi lọc | Đạt |
| Ranh giới và ô dùng chung | Chọn ô `8831700129fffff` bằng bàn phím: 621 đơn = 618 vùng 53 + 3 vùng 129; hiển thị chuỗi ngày và cờ thiếu | Đạt |
| Lớp mật độ và nền bản đồ | Chú giải đơn/km²/ngày quan sát; nền bản đồ tải được và ghi công OpenStreetMap | Đạt |
| Hành trình giao hàng | Đổi người giao, lọc giờ, bật/tắt điểm/cạnh/số thứ tự, phát và đặt lại hành trình; số chặng bằng số điểm trừ một đối với chuỗi không rỗng | Đạt |

Hành trình chỉ nối các điểm giao theo thứ tự đã ghi nhận, không biểu diễn đường đi GPS thực tế và không thực hiện tối ưu lộ trình.

## 4. Báo cáo

- Cấu trúc gồm sáu chương, ba phụ lục, trang nhận xét giảng viên, lời mở đầu, mục lục, danh mục bảng/hình và tài liệu tham khảo.
- Các bảng và hình thống kê được đối chiếu từ CSV nguồn, CSV phân tích và dữ liệu hồ sơ vùng/Pearson. Phụ lục có đầy đủ 22 ngày thứ Hai của vùng 53 và 98 ngày ghép của cặp 31–165 để minh họa tính toán.
- Hình 4.2–4.6 sử dụng ảnh giao diện thực tế; chú thích và số liệu minh họa phù hợp với dữ liệu. Không còn khung giữ chỗ.
- Tái biên dịch độc lập nguồn LaTeX, bao gồm BibTeX, thành công: **40 trang A4, 23 bảng, 10 hình**; không lỗi biên dịch, không cảnh báo LaTeX, không tham chiếu chưa giải quyết.
- [Nguồn LaTeX](../reports/main.tex), [PDF](../reports/main.pdf), tài liệu tham khảo, hình và bảng sinh tự động được cung cấp cùng repository trong `reports/`. Tệp trung gian biên dịch được loại khỏi Git.
- Mục kiểm tra hiển thị trong báo cáo đã được đối chiếu với phiên bản mã nguồn nghiệm thu, bao gồm kết quả kiểm thử và cách phân biệt ngày thiếu quan sát với ngày có 0 đơn.
- Báo cáo thống nhất phạm vi đề cương: thống kê mô tả, trung vị cùng thứ, Pearson và độ nhạy theo kỳ. Số đơn được hiểu là số đơn tiếp nhận có bản ghi trong mẫu; lịch 2022 là quy ước. Không suy diễn nhân quả, công suất, dự báo hoặc tối ưu hóa tuyến đường.

## 5. Kết luận nghiệm thu

| Tiêu chí | Đánh giá |
| --- | --- |
| Dữ liệu và kết quả phân tích tái tạo được | Đạt |
| Kiểm thử tự động và notebook | Đạt |
| Chức năng tương tác và đối chiếu số liệu giao diện | Đạt |
| Báo cáo và tính nhất quán với mã nguồn, dữ liệu | Đạt |
| Hướng dẫn vận hành và tái tạo kết quả | Đạt |

**Kết luận: Dự án đáp ứng các tiêu chí nghiệm thu kỹ thuật theo đề cương và sẵn sàng chuẩn bị bản nộp.** Kết quả này không thay cho đánh giá chính thức của giảng viên.
