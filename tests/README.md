# Kiểm thử và thực nghiệm

Chạy các lệnh dưới đây từ thư mục gốc của dự án. Phần Python dùng [môi trường phân tích](../src/README.md#chuẩn-bị-môi-trường). Phần JavaScript dùng bộ kiểm thử có sẵn của Node.js.

## Kiểm tra dữ liệu và thống kê

```bash
python -m unittest discover -s tests -v
```

Các bài kiểm thử đối chiếu số đơn theo ngày, cách xử lý ngày thiếu dữ liệu, kết quả theo vùng, độ phủ H3 và dữ liệu xuất cho bản đồ.

## Kiểm tra Atlas

```bash
node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js tests/test_atlas_routes.js tests/test_atlas_kde.js
```

Bốn nhóm kiểm thử lần lượt kiểm tra tương quan, hồ sơ vùng, hành trình và mật độ. Khi sửa giao diện, mở thêm [Atlas trên máy](../README.md#chạy-trên-máy) để kiểm tra thao tác kéo bản đồ, phóng to và thay đổi bộ lọc.

## So sánh KDE và IDW

```bash
node tests/density_experiment.js
```

[density_experiment.js](density_experiment.js) dùng các tệp sẵn có trong [demo/data](../demo/data/) và in kết quả ra cửa sổ lệnh. Dùng các giá trị mật độ cực đại và tỷ lệ vượt từng ngưỡng để đối chiếu với Chương 5 của [báo cáo](../reports/main.pdf).
