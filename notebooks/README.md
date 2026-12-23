# Notebook phân tích

Bạn có thể đọc trực tiếp kết quả và biểu đồ trên GitHub hoặc chạy lại từng bước trong Jupyter.

| Notebook | Nội dung |
| --- | --- |
| [01 · Số đơn theo vùng và thời gian](01_regional_time_series.ipynb) | Lập bảng theo ngày, so sánh các thứ trong tuần và tính tương quan giữa sáu cặp vùng trước và sau điều chỉnh. |
| [02 · Độ phủ không gian](02_spatial_coverage.ipynb) | Kiểm tra tọa độ, đếm số ô có đơn và so sánh lưới H3 ở độ phân giải 8 và 9. |

## Chạy lại trong Jupyter

Sau khi [tạo và kích hoạt môi trường Python](../src/README.md#chuẩn-bị-môi-trường), chạy từ thư mục gốc của dự án.

```bash
python -m pip install jupyter matplotlib
python -m jupyter lab
```

Mở notebook trong thư mục `notebooks/` và chọn **Run → Run All Cells**. Nếu Jupyter hỏi chọn kernel, dùng môi trường vừa cài các thư viện.

Hai notebook dùng chung mã trong [src](../src/README.md). Để đối chiếu kết quả, mở [các bảng CSV](../outputs/README.md).
