# Dữ liệu giao hàng tại Jilin

[Tải CSV gốc](raw/delivery_jl.csv) · [LaDe-D trên Hugging Face](https://huggingface.co/datasets/Cainiao-AI/LaDe-D) · [Giấy phép dữ liệu](../README.md#nguồn-dữ-liệu-và-giấy-phép)

Tệp `delivery_jl.csv` có 31.415 dòng. Mỗi dòng ghi lại một đơn, từ lúc người giao tiếp nhận đến lúc giao hàng.

## Chọn đúng ngày để đếm đơn

| Trường | Cách dùng trong đồ án |
| --- | --- |
| `ds` | Ngày dùng để lập bảng số đơn theo vùng. Giá trị `0925` tương ứng ngày 25/09. |
| `accept_time` | Thời điểm tiếp nhận đơn. Phần ngày khớp với `ds` trên cả 31.415 dòng. |
| `delivery_time` | Thời điểm giao hàng, dùng để sắp xếp các điểm trên hành trình. |
| `region_id`, `aoi_type` | Mã vùng và loại địa điểm dùng trong bộ lọc. |
| `lat`, `lng` | Tọa độ điểm giao dùng để xác định ô H3 và ước tính mật độ KDE. |

Dữ liệu gốc chỉ ghi tháng và ngày. Đồ án dùng lịch năm 2022 để xác định thứ trong tuần. Năm hiển thị trên biểu đồ là năm quy ước.

## Ngày thiếu dữ liệu và ngày có 0 đơn

Bốn vùng trong 170 ngày tạo thành 680 dòng trong [bảng số đơn theo ngày](../outputs/analysis/regional_daily_demand.csv).

- Có 7 ngày cả bốn vùng đều thiếu bản ghi. Cả 28 dòng tương ứng đều để trống số đơn (`city_observed=False`).
- Nếu có bản ghi ở vùng khác trong cùng ngày, vùng thiếu bản ghi được gán 0 và đánh dấu `zero_assumed=True`. Có 38 dòng như vậy.
- 614 dòng còn lại có ít nhất một đơn.

Khi tính trung vị và tương quan, đồ án giữ các giá trị 0 đã gán và bỏ qua ngày thiếu dữ liệu ở cả bốn vùng.
