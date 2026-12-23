# Kết quả phân tích

Bảy bảng trong [analysis](analysis/) được tạo từ [dữ liệu Jilin](../data/README.md). Để cập nhật các bảng, chạy [hai mô-đun phân tích](../src/README.md#tính-số-đơn-và-độ-phủ-không-gian).

## Số đơn và tương quan

Cột `period` có hai giá trị. `full` ứng với khoảng 12/05–28/10 và `stable` ứng với khoảng 27/06–02/10. Mỗi khoảng có bộ trung vị riêng cho từng vùng và từng thứ.

| Bảng | Mỗi dòng cho biết |
| --- | --- |
| [regional_daily_demand.csv](analysis/regional_daily_demand.csv) | Số đơn của một vùng trong một ngày và trạng thái quan sát |
| [regional_summary.csv](analysis/regional_summary.csv) | Tổng số đơn, trung vị và mức phân tán của một vùng trong khoảng đã chọn |
| [regional_weekday_summary.csv](analysis/regional_weekday_summary.csv) | Thống kê các ngày cùng thứ của một vùng |
| [regional_daily_deviations.csv](analysis/regional_daily_deviations.csv) | Số đơn trong ngày, trung vị cùng thứ và chênh lệch giữa hai giá trị |
| [regional_weekday_correlations.csv](analysis/regional_weekday_correlations.csv) | Số ngày ghép và hệ số Pearson của một cặp vùng trước và sau điều chỉnh |

Để đối chiếu [ví dụ ngày 08/08 trong Hồ sơ vùng](../demo/README.md#đọc-biểu-đồ-theo-vùng), mở `regional_daily_deviations.csv` và lọc `region_id=53`, `ds_date=2022-08-08`, `period=full`. Lấy `demand` trừ `weekday_median` sẽ được `deviation` bằng 94 − 74 = 20 đơn.

## Độ phủ không gian

[spatial_coverage.csv](analysis/spatial_coverage.csv) cho biết số đơn có tọa độ dùng được. [h3_resolution_comparison.csv](analysis/h3_resolution_comparison.csv) cho thấy khi tăng độ phân giải từ 8 lên 9, số ô có đơn tăng từ 293 lên 978. Tỷ lệ ô có tối đa 5 đơn cũng tăng từ 38,23% lên 42,43%. Atlas dùng mức 8.
