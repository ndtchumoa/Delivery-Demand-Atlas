# Notebook phân tích

Bạn có thể đọc trực tiếp kết quả và biểu đồ trên GitHub hoặc chạy lại từng bước trong Jupyter.

| Notebook | Nội dung |
| --- | --- |
| [01 · Số đơn theo vùng và thời gian](01_regional_time_series.ipynb) | Lập bảng theo ngày, so sánh các thứ trong tuần và tính tương quan giữa sáu cặp vùng trước và sau điều chỉnh. |
| [02 · Độ phủ không gian](02_spatial_coverage.ipynb) | Kiểm tra tọa độ, đếm số ô có đơn và so sánh lưới H3 ở độ phân giải 8 và 9. |
| [03 · Mật độ KDE](03_kernel_density_estimation.ipynb) | So sánh bản đồ KDE ở 250 m, 750 m và 1.500 m cùng bảng số liệu cho năm độ rộng trong báo cáo. |
| [04 · Nội suy IDW](04_inverse_distance_weighting.ipynb) | So sánh mật độ theo ô H3 với bản đồ IDW dùng bán kính 2,25 km và số mũ 2. |
| [05 · So sánh KDE và IDW](05_spatial_comparison.ipynb) | So sánh bản đồ cùng thang màu và tính MAE, RMSE trên 33 ngày quan sát cuối. |

## Chạy lại trong Jupyter

Sau khi [tạo và kích hoạt môi trường Python](../src/README.md#chuẩn-bị-môi-trường), chạy từ thư mục gốc của dự án.

```bash
python -m pip install -r requirements-notebooks.txt
python -m jupyter lab
```

Mở notebook trong thư mục `notebooks/` và chọn **Run → Run All Cells**. Nếu Jupyter hỏi chọn kernel, dùng môi trường vừa cài các thư viện.

Mỗi notebook chạy độc lập từ [CSV gốc](../data/README.md) và mã trong [src](../src/README.md). Sau khi cài thư viện, bạn có thể chạy các bản đồ tĩnh ngoại tuyến. Không cần máy chủ web, thư mục demo hoặc kết quả từ notebook khác.

## Phạm vi thực nghiệm

Notebook 03–05 dùng H3 mức 8 và [lưới 80 m](../src/spatial_surfaces.py) như [báo cáo](../reports/main.tex). Bản đồ phóng vào cụm đơn chính. Các bảng tính trên toàn miền 293 ô, gồm 24.727 điểm ảnh. Notebook 05 dùng 130 ngày quan sát đầu để ước lượng và 33 ngày cuối để đối chiếu.

Để dùng CSV khác, truyền đường dẫn và ánh xạ cột cho `load_orders`, ví dụ `load_orders(path, {"latitude": "lat", "longitude": "lng", "timestamp": "accept_dt"})`. Mỗi dòng là một đơn có thời gian tiếp nhận và tọa độ giao. Notebook 05 cần ít nhất 34 ngày quan sát. Các nhận xét trong notebook áp dụng cho mẫu Jilin.
