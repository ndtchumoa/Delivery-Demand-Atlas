# Xử lý dữ liệu bằng Python

[Dữ liệu đầu vào](../data/README.md) · [Bảng kết quả](../outputs/README.md) · [Kiểm thử](../tests/README.md)

Nếu chỉ muốn [mở bản đồ](../demo/README.md), bạn có thể dùng ngay các tệp đã có sẵn. Các lệnh dưới đây dùng khi cần tính lại số liệu và sẽ ghi lại các tệp kết quả tương ứng.

## Chuẩn bị môi trường

Dùng Python 3.12 trở lên. Chạy từ thư mục gốc của dự án trong PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Trên Linux hoặc macOS, thay dòng kích hoạt môi trường bằng `source .venv/bin/activate`.

## Tính số đơn và độ phủ không gian

[config.py](config.py) quy định đường dẫn và năm dùng để lập lịch. [data_loader.py](data_loader.py) đọc CSV gốc. [preprocessing.py](preprocessing.py) chuyển đổi ngày giờ và đánh dấu các bản ghi cần kiểm tra.

```bash
python -m src.regional_time_series
python -m src.spatial_aggregation
```

[regional_time_series.py](regional_time_series.py) tạo năm bảng về số đơn, thống kê theo thứ và tương quan. [spatial_aggregation.py](spatial_aggregation.py) kiểm tra tọa độ và so sánh hai mức phân giải H3. Cả hai ghi kết quả vào [outputs/analysis](../outputs/analysis/).

## Xuất dữ liệu cho Atlas

Chạy sau khi tạo các bảng CSV để bản đồ và báo cáo cùng dùng một bộ số liệu.

```bash
python -m src.map_data
python -m src.atlas_correlation_data
python -m src.atlas_region_profile_data
python -m src.atlas_points
python -m src.atlas_routes
```

Hai lệnh cuối xuất điểm giao theo ngày tiếp nhận và hành trình theo ngày giao. Mỗi lần chạy `atlas_routes`, chương trình tạo lại mã ngẫu nhiên cho người giao. Khi đối chiếu hai lần chạy, hãy so sánh số điểm và thứ tự giao thay vì mã người giao.

[Xem các tệp JSON và GeoJSON mà Atlas sử dụng](../demo/README.md#dữ-liệu-bản-đồ)
