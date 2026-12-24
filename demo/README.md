# Bản đồ giao hàng tại Jilin

**v1.3.0** · Lớp KDE và IDW dùng lưới 80 m. Biên màu bám theo đa giác H3 khi phóng to. Xem [notebook 03–05](../notebooks/README.md) để tái lập kết quả từ CSV gốc.

[Mở Atlas trực tuyến](https://ndtchumoa.github.io/Delivery-Demand-Atlas/) · [Chạy trên máy](../README.md#chạy-trên-máy)

## So sánh mật độ giao hàng

Trong **Lớp bản đồ**, chọn **Mật độ giao hàng** rồi chọn **So sánh KDE và IDW**. Nhấn **Phóng tới cụm đơn** và kéo thanh phân cách để xem cùng một khu vực ở hai phía.

[![So sánh KDE bên trái và IDW bên phải](../reports/figures/atlas_density_compare.png)](https://ndtchumoa.github.io/Delivery-Demand-Atlas/)

- **KDE** ước tính mật độ từ vị trí từng điểm giao. Tăng độ rộng KDE để xem các cụm đơn trên phạm vi rộng hơn.
- **IDW** nội suy từ mật độ tại tâm ô H3. Các tâm ô gần vị trí đang xét có trọng số lớn hơn.
- **H3 Gaussian** làm mượt mật độ giữa các ô lân cận với độ lệch chuẩn 0,75 km và bán kính 2,25 km.

Mật độ được tính bằng số đơn trên mỗi km² trong một ngày có quan sát. Đường đồng mức nối những vị trí có cùng mật độ ước tính.

Chọn **thang cố định** khi so sánh các ngày hoặc vùng khác nhau. Với thang thích ứng, mốc màu cao nhất là phân vị thứ 98 của các giá trị mật độ dương trên các lớp đang hiển thị. Đổi bộ lọc có thể làm thay đổi ý nghĩa của cùng một màu.

## Đọc biểu đồ theo vùng

Mở **Hồ sơ vùng**, chọn vùng **53**, khoảng **12/05–28/10** rồi chọn ngày **08/08** trên biểu đồ. Hôm đó là thứ Hai, vùng 53 ghi nhận **94 đơn**. Trung vị của các ngày thứ Hai trong cùng khoảng thời gian là **74 đơn**, nên biểu đồ hiển thị mức chênh lệch **+20 đơn**.

Bản đồ số đơn thay đổi theo khoảng ngày, vùng và loại địa điểm (AOI). Đường bao vùng thể hiện phạm vi quan sát trong mẫu. Một ô H3 có thể chứa đơn của nhiều vùng.

Hồ sơ vùng và bảng tương quan dùng tất cả loại địa điểm trong hai khoảng nghiên cứu cố định. Khi xem một cặp vùng, hãy kiểm tra số ngày ghép trước khi so sánh hai hệ số Pearson.

## Dữ liệu bản đồ

| Tệp | Nội dung |
| --- | --- |
| [h3_cells.geojson](data/h3_cells.geojson) | Đường bao của 293 ô H3 |
| [daily_cell_demand.json](data/daily_cell_demand.json) | Lịch quan sát và số đơn theo ngày, ô, vùng và loại địa điểm |
| [regional_profiles.json](data/regional_profiles.json) | Thống kê theo thứ và chênh lệch so với trung vị |
| [regional_correlations.json](data/regional_correlations.json) | Hai chuỗi số đơn, độ lệch và hệ số Pearson của từng cặp vùng |
| [order_points.json](data/order_points.json) | Điểm giao theo ngày tiếp nhận dùng cho KDE |
| [delivery_routes.json](data/delivery_routes.json) | Các điểm theo thứ tự giao, nhóm theo ngày giao và mã người giao thay thế |

Các đường nối trên bản đồ hành trình chỉ thể hiện thứ tự giao. Dữ liệu không cho biết người giao đã đi qua những tuyến phố nào.

## Cập nhật bản trực tuyến

Sau mỗi lần đẩy thay đổi lên `main`, [GitHub Actions](../.github/workflows/pages.yml) đóng gói giao diện, giấy phép và sáu tệp dữ liệu trên để triển khai lên GitHub Pages. Xem [hướng dẫn xuất dữ liệu](../src/README.md#xuất-dữ-liệu-cho-atlas) khi cần cập nhật số liệu.
