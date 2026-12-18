# Biên bản nghiệm thu Buổi 6

**Đồ án I (MI3380) · Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

- **Ngày kiểm tra:** 18/12/2026.
- **Phiên bản kiểm tra:** `main` tại `3a50c049ea2c164d2d6f7419eb210f36719f2c24` (Buổi 5 đã duyệt và đồng bộ).
- **Trạng thái:** Đạt kiểm tra dữ liệu, phân tích, bản đồ tương tác trên phiên bản `3a50c04`. Sau khi chốt UI/UX và cập nhật ảnh, kiểm thử hồi quy tự động và biên dịch báo cáo đạt trên working tree của `f05078b`; còn xác nhận toàn bộ thao tác trình duyệt trên bản cuối và phiên bản bàn giao.
- **Môi trường:** Windows, Python 3.13.9, pandas 3.1.2, H3 4.5.1, NumPy 2.5.5, Matplotlib 3.10.6, Node.js 24.15.0, XeLaTeX/BibTeX (TeX Live 2026).

## 1. Tái tạo dữ liệu và kết quả phân tích

Đã chạy cả năm mô-đun theo README từ thư mục gốc repository với dependencies đáp ứng `requirements.txt`. Các đầu ra kiểm tra được tạo riêng trong `.venv/session6-qa/analysis` và `.venv/session6-qa/data` để không ghi đè dữ liệu đã đồng bộ. So sánh từng dòng CSV (bao gồm khóa, số liệu và trạng thái) và toàn bộ nội dung JSON/GeoJSON sau khi đọc cấu trúc.

| Đầu ra | Quy mô | Kết quả |
| --- | ---: | --- |
| `regional_daily_demand.csv` | 680 dòng | Khớp |
| `regional_summary.csv` | 8 dòng | Khớp |
| `regional_weekday_summary.csv` | 56 dòng | Khớp |
| `regional_daily_deviations.csv` | 1.072 dòng | Khớp |
| `regional_weekday_correlations.csv` | 12 dòng | Khớp |
| `spatial_coverage.csv` | 5 dòng | Khớp |
| `h3_resolution_comparison.csv` | 2 dòng | Khớp |
| `daily_cell_demand.json` | 31.415 đơn; 170 ngày lịch | Khớp |
| `h3_cells.geojson` | 293 ô H3 mức 8 | Khớp |
| `regional_correlations.json` | 12 cặp–kỳ | Khớp |
| `regional_profiles.json` | 56 nhóm và 1.072 dòng vùng–ngày | Khớp |

Đối chiếu độc lập từ CSV nguồn và dữ liệu bản đồ: 31.415 mã đơn duy nhất; tất cả đơn được ánh xạ H3; số đếm theo khóa ngày–vùng–AOI khớp toàn bộ JSON. H3 mức 8 có 293 ô, mức 9 có 978 ô. Có 163/170 ngày quan sát, 28 dòng vùng–ngày khuyết và 38 dòng vùng–ngày gán 0. Có 16 ô H3 chứa đơn của nhiều vùng. Không loại thêm dữ liệu, thêm phương pháp thống kê hoặc thay đổi quy tắc gán 0 trong đợt kiểm tra.

## 2. Kiểm thử tự động và notebook

| Hạng mục | Kết quả |
| --- | --- |
| `python -m unittest discover -s tests -v` | **25/25 đạt**, gồm thống kê, đối chiếu dữ liệu thực, H3, dữ liệu bản đồ và hai bộ xuất JSON. |
| `node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js` | **9/9 đạt**, gồm 12 cặp–kỳ theo cả hai chiều và hai cách đo, 56 hồ sơ vùng–thứ và 1.072 bản ghi ngày. |
| `01_regional_time_series.ipynb` | **7/7 cell code chạy từ đầu**, không có lỗi; các assert về số dòng, số ngày ghép và độ thay đổi Pearson đều đạt. |
| `02_spatial_coverage.ipynb` | **2/2 cell code chạy từ đầu**, không có lỗi; tổng số đơn gán H3 được bảo toàn. |

Hai notebook được chạy bằng kernel dùng `.venv` từ thư mục gốc, không thay đổi nguồn hoặc kết quả notebook đang theo dõi trên Git. Bản thực thi kiểm tra và log được lưu cục bộ trong `.venv/session6-qa/`.

Lưu ý môi trường: pandas 3.1.2 cảnh báo tên thuộc tính `dt.dayofweek` sẽ không còn ở phiên bản tương lai; pandas cũng cảnh báo phiên bản các thư viện tăng tốc tùy chọn `bottleneck` và `numexpr` kế thừa từ Anaconda (numexpr bị pandas tắt). Không gây lỗi thực thi hay sai khác đầu ra trong lần kiểm tra này. Giữ nguyên giới hạn pandas `<4` và phương pháp đã duyệt.

## 3. Kiểm tra trình duyệt

Chạy `python -m http.server 8000 --bind 127.0.0.1 --directory demo` từ repository chính và thao tác trực tiếp tại `http://127.0.0.1:8000/`. Kiểm tra trên phiên bản `3a50c04`, trước khi chốt UI/UX cuối. Những thay đổi giao diện phát sinh sau mốc kiểm tra không thuộc phạm vi kết quả dưới đây.

| Trường hợp | Kết quả quan sát | Đánh giá |
| --- | --- | --- |
| Toàn kỳ, tất cả vùng/AOI | 31.415 đơn, 293 ô, 163/170 ngày | Đạt |
| 27/06–02/10, mọi vùng/AOI | 23.871 đơn, 245 ô, 98/98 ngày | Đạt |
| Toàn kỳ, vùng 53, AOI 1 | 6.794 đơn, 46 ô | Đạt |
| Bộ lọc vùng 53, 20/06 | Số đơn và số ô để trống, 0/1 ngày có dữ liệu; thông báo thiếu quan sát | Đạt |
| Bộ lọc vùng 31, 12/05 | 0 đơn, 0 ô, 1/1 ngày có dữ liệu; thông báo không có đơn theo bộ lọc | Đạt |
| Hồ sơ vùng 53, 08/08 | Toàn kỳ: 94 / 74 / +20; cửa sổ: 94 / 78,5 / +15,5 (số đơn / trung vị / độ lệch) | Đạt |
| Hồ sơ ngày thiếu và ngày gán 0 | Vùng 53 ngày 20/06: — / 74 / —; vùng 31 ngày 12/05: 0 / 47 / −47, đúng cờ | Đạt |
| Pearson 31–165, toàn kỳ | Gốc 0,5317; điều chỉnh 0,5393; Δr +0,0076; 163 ngày ghép | Đạt |
| Pearson 31–165, cửa sổ | Gốc 0,2518; điều chỉnh 0,2401; Δr −0,0117; 98 ngày ghép | Đạt |
| Chuyển chế độ Pearson | Bộ lọc số đơn bị vô hiệu hóa trong chế độ tương quan; khôi phục vùng 53, AOI 1 và 6.794 đơn khi trở về lớp số đơn | Đạt |
| Ranh giới và ô dùng chung | 16 ô gạch sọc; ô `8831700129fffff` hiển thị 621 đơn = 618 vùng 53 + 3 vùng 129; chọn ô xem được chuỗi ngày | Đạt |
| Heatmap và nền bản đồ | Chú giải đơn/km²/ngày quan sát, ghi công OpenStreetMap; tile nền được tải | Đạt |

## 4. Báo cáo và phạm vi nghiên cứu

- Đã tái tạo các bảng và hình thống kê bằng `reports/generate_report_evidence.py`, đối chiếu số liệu với CSV nguồn, CSV phân tích và JSON hồ sơ vùng/Pearson. Phụ lục trình bày đầy đủ 22 ngày thứ Hai vùng 53 và 98 ngày ghép cặp 31–165, gồm `Sxy`, `Sxx`, `SST`.
- Bản PDF 36 trang tại lần nghiệm thu đầu đã được bổ sung trang nhận xét giảng viên, lời mở đầu, bối cảnh có trích dẫn, công cụ trực quan hóa, nguồn lý thuyết và năm ảnh giao diện. Bản cuối đã tái biên dịch thành công, 40 trang A4, 23 bảng, 10 hình, không lỗi, không cảnh báo, không tham chiếu chưa giải quyết. Bản PDF được lưu tại `reports/main.pdf`, không đưa báo cáo cục bộ lên Git.
- Báo cáo giữ đúng đề cương: thống kê mô tả, điều chỉnh theo trung vị cùng thứ, Pearson và độ nhạy theo kỳ. Lịch 2022 là quy ước; dữ liệu mô tả số đơn có bản ghi trong mẫu, không suy ra nguyên nhân hoặc công suất. Không đưa Fisher/LDA, dự báo ML, tối ưu tuyến hay Moran's I/LISA vào phạm vi.
- Hình 4.2–4.6 đã được thay bằng ảnh demo. Hình 4.3 chụp bổ sung từ giao diện đang chạy; bốn ảnh có sẵn được giữ lại. Chú thích và ví dụ đã đối chiếu với JSON: vùng 31 ngày 08/08 có 71 đơn, trung vị 61,5, độ lệch +9,5; cặp 31–53 toàn kỳ có 163 ngày ghép, Pearson gốc 0,7407, điều chỉnh 0,7308, Δr −0,0099.

### Kiểm thử hồi quy sau khi chốt UI/UX

Ngày 18/12/2026, trên working tree của `f05078b`:

| Hạng mục | Kết quả |
| --- | --- |
| `.venv\Scripts\python.exe -m unittest discover -s tests -v` | **25/25 đạt** |
| `node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js tests/test_atlas_routes.js` | **15/15 đạt**, bao gồm kiểm tra hồ sơ vùng, Pearson, hành trình giao hàng và điều khiển phát hành trình |
| PDF và ảnh giao diện | **Đạt** kiểm tra biên dịch, bố cục, chú thích và số liệu; 40 trang, không còn khung giữ chỗ |

Các kết quả trình duyệt tại mục 3 là bằng chứng lịch sử trên `3a50c04`, không thay thế toàn bộ kiểm tra thao tác trên giao diện cuối. Chức năng hành trình chỉ minh họa thứ tự điểm giao, không mở rộng phương pháp thống kê hoặc tối ưu lộ trình.

## 5. Điều kiện chốt bản nộp

- [x] Pipeline, các bảng kết quả và dữ liệu bản đồ tái tạo khớp.
- [x] Tổng cộng 34 kiểm thử tự động đạt; hai notebook chạy từ đầu.
- [x] Kiểm tra trình duyệt và đối chiếu các trường hợp chốt theo kế hoạch.
- [x] Báo cáo Buổi 5 đã duyệt; tái biên dịch và đối chiếu số liệu thành công.
- [x] Chốt UI/UX, thay năm ảnh giữ chỗ bằng ảnh tương ứng Hình 4.2–4.6 và rà chú thích, danh mục, dàn trang.
- [x] Kiểm thử hồi quy tự động 40/40 và xuất PDF lại trên working tree sau cập nhật UI/UX.
- [ ] Xác nhận toàn bộ thao tác trình duyệt trên giao diện cuối và phiên bản bàn giao trước khi chốt Buổi 6.

Không tuyên bố hoàn thành bản nộp khi còn các điều kiện chưa đạt trên.
