# Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin

Đồ án MI3380 phân tích số đơn tiếp nhận theo ngày của bốn vùng trong LaDe-D Jilin. Repo có quy trình tái tạo thống kê mô tả theo vùng và theo thứ, Pearson trước và sau điều chỉnh theo trung vị cùng thứ, cùng so sánh độ phân giải H3. Bản demo hiển thị số đơn và mật độ giao hàng theo ô H3 trên nền OpenStreetMap.

## Mở bản đồ

Từ thư mục gốc, chạy `python -m http.server 8000 --directory demo` rồi mở [http://localhost:8000](http://localhost:8000). Trình duyệt cần kết nối Internet để tải Leaflet 1.9.4 và nền OpenStreetMap.

Bộ lọc ngày, vùng và loại AOI cập nhật tổng đơn và lớp ô. Chọn một ô để xem số đơn từng ngày theo cùng bộ lọc. Chú giải dùng các khoảng số đơn cố định để đối chiếu màu giữa các lần lọc. Bộ đếm ngày cho biết số ngày có dữ liệu trong khoảng chọn. Cuộn chuột hoặc dùng hai ngón trên bàn di chuột để thu phóng. Nút **Về toàn vùng** đưa bản đồ về phạm vi quan sát ban đầu. Nền bản đồ ghi công OpenStreetMap trực tiếp trên bản đồ.

Trong **Số đơn theo ô**, bật **Ranh giới vùng quan sát** để xem đường bao hợp các ô có đơn của từng mã vùng trên toàn kỳ. Ô có đơn từ nhiều vùng được gạch chéo và có số đếm theo vùng khi chọn ô. Đường bao được suy ra từ dữ liệu đơn trên lưới H3. Biểu đồ cấp vùng dùng khoảng ngày và loại AOI đang lọc, đánh dấu những ngày đạt đỉnh trong khoảng chọn và để ngắt nét tại ngày thiếu quan sát. Biểu đồ theo thứ dùng cùng vùng, khoảng ngày và loại AOI, hiển thị trung bình từ thứ Hai đến Chủ nhật và số ngày đóng góp vào mỗi giá trị. Ngày có quan sát và 0 đơn theo bộ lọc được tính vào trung bình.

Trong **Heatmap mật độ**, màu biểu diễn số đơn trên km² mỗi ngày quan sát theo bộ lọc ngày, vùng và AOI. Giá trị mỗi ô là tổng số đơn có trọng số chia cho tổng diện tích ô có cùng trọng số và số ngày quan sát. Trọng số Gaussian có độ lệch chuẩn 0,75 km, lấy các ô cách tâm không quá 2,25 km. Diện tích được ước tính từ đa giác H3. Phạm vi tính gồm các ô H3 có đơn trên toàn kỳ và giữ cố định cùng thang màu khi đổi bộ lọc. Rê chuột vào ô để xem mật độ làm mượt và số đơn thực tế theo bộ lọc.

Trong **Tương quan giữa các vùng**, chọn vùng mốc, toàn kỳ hoặc 27/06–02/10, và mức số đơn hoặc thay đổi so với ngày lịch trước. Màu biểu diễn Pearson theo thang −1 đến 1, còn nút cặp vùng cho biết số ngày ghép và mở biểu đồ so sánh. Chế độ này sử dụng tất cả loại AOI và các đơn có tọa độ, độc lập với bộ lọc số đơn. **Lưu ý:** chế độ tương quan trên Atlas hiện vẫn sử dụng phương pháp cũ (số đơn và sai phân ngày liên tiếp). Kết quả phân tích chính thức theo đề cương mới nằm trong notebook 01 và các CSV thống kê; việc tích hợp lên Atlas là bước tiếp theo.

## Tái tạo phân tích

Từ thư mục gốc, dùng Python 3.12 trở lên.

```bash
python -m pip install -r requirements.txt
python -m src.regional_time_series
python -m src.spatial_aggregation
python -m src.map_data
python -m unittest discover -s tests -v
```

Dữ liệu nguồn nằm tại [delivery_jl.csv](data/raw/delivery_jl.csv). Các lệnh phân tích xuất bảng vào [outputs/analysis](outputs/analysis).

| Tệp | Nội dung |
| --- | --- |
| `regional_daily_demand.csv` | 680 dòng vùng–ngày, số đơn và cờ quan sát/gán 0. |
| `regional_summary.csv` | 8 dòng thống kê mô tả theo vùng và kỳ. |
| `regional_weekday_summary.csv` | 56 nhóm vùng–thứ theo hai kỳ; thứ được mã hóa 0–6 (thứ Hai–Chủ nhật). |
| `regional_daily_deviations.csv` | 1.072 dòng vùng–ngày theo hai kỳ, trung vị cùng thứ và độ lệch. |
| `regional_weekday_correlations.csv` | 12 dòng cặp vùng–kỳ, số ngày ghép chung, Pearson gốc, Pearson điều chỉnh, Δr và trạng thái hệ số. |
| `spatial_coverage.csv` | Số đơn đủ điều kiện hiển thị theo vùng và toàn thành phố. |
| `h3_resolution_comparison.csv` | Số ô có dữ liệu, tỷ lệ ô ít đơn và tỷ lệ đơn nằm trong các ô ít đơn ở mức 8 và 9. |

Phân tích sử dụng toàn kỳ 12/05–28/10 và cửa sổ 27/06–02/10; ngày thiếu quan sát được giữ khuyết. Trung vị cùng thứ được tính riêng cho từng kỳ. Tứ phân vị dùng vị trí (n+1)/4 và 3(n+1)/4, lấy trung bình hai quan sát kề khi vị trí không nguyên. Pearson trước và sau điều chỉnh dùng cùng tập ngày ghép hợp lệ.

Để xem biểu đồ, cài thêm `matplotlib` và `jupyter` rồi chạy hai notebook dưới đây.

- [01 — Thống kê theo vùng và theo thứ, tương quan Pearson](notebooks/01_regional_time_series.ipynb)
- [02 — Độ phủ tọa độ và so sánh H3](notebooks/02_spatial_coverage.ipynb)

## Dữ liệu bản đồ

Lệnh `python -m src.map_data` xuất H3 mức 8 vào [demo/data](demo/data).

| Tệp | Nội dung |
| --- | --- |
| [h3_cells.geojson](demo/data/h3_cells.geojson) | Một đa giác cho mỗi ô có đơn. Trường `id` là mã H3 dùng để nối với dữ liệu đếm. |
| [daily_cell_demand.json](demo/data/daily_cell_demand.json) | Lịch quan sát và số đơn tổng hợp theo ngày tiếp nhận, ô H3, vùng và loại AOI. |

Trong phần `orders_by_date`, mỗi dòng có thứ tự `[h3_cell, region_id, aoi_type, orders]` và chỉ xuất khi số đơn dương. Với ngày có cờ `calendar` là `true`, tổ hợp bộ lọc không có dòng tương ứng có 0 đơn được vẽ. Ngày có cờ `false` thiếu quan sát cấp thành phố. Năm 2022 là quy ước kỹ thuật của dữ liệu.

## Tài liệu

- [Đề cương](docs/project_proposal.md) trình bày dữ liệu, phương pháp và tiêu chí nghiệm thu.
- [Kế hoạch triển khai](docs/implementation_plan.md) ghi các bước còn lại cho bản đồ và báo cáo.
