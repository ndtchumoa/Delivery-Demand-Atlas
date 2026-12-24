# Delivery Demand Atlas

**v1.3.0 · 24/12/2026** — Đã hoàn thành triển khai và kiểm tra kỹ thuật. [Năm notebook](notebooks/README.md) tái lập phân tích từ CSV gốc. Bản đồ KDE và IDW dùng cùng lưới 80 m với báo cáo. [Xem trạng thái đề tài](docs/implementation_plan.md).

**Trực quan hóa số đơn giao hàng tại Jilin trên lưới H3 và phân tích biến động theo thời gian**

[Mở demo trực tuyến](https://ndtchumoa.github.io/Delivery-Demand-Atlas/) · [Kết quả](#kết-quả-phân-tích) · [Đọc báo cáo](reports/main.pdf) · [Xem notebook](notebooks/README.md) · [Chạy trên máy](#chạy-trên-máy)

Atlas dùng lưới H3 để lập bản đồ **31.415 đơn giao hàng** tại Jilin. Hệ số tương quan Pearson cho biết số đơn mỗi ngày ở bốn vùng biến động cùng nhau đến mức nào.

Trong 163 ngày có dữ liệu, vùng 53 có trung vị cao nhất với **75 đơn/ngày**, so với **23 đơn/ngày** ở vùng 165.

[![Bản đồ số đơn giao hàng theo ô H3 tại Jilin](reports/figures/atlas_h3.png)](https://ndtchumoa.github.io/Delivery-Demand-Atlas/)

## Chức năng

| Chức năng | Cách sử dụng |
| --- | --- |
| Số đơn theo ô | Lọc theo ngày, vùng hoặc loại địa điểm (AOI). Chọn một ô H3 để xem số đơn từng ngày. |
| Mật độ giao hàng | Chọn **So sánh KDE và IDW** rồi kéo thanh phân cách để xem hai cách ước tính mật độ trên cùng khu vực. |
| Hồ sơ vùng | So sánh trung vị và khoảng tứ phân vị giữa các thứ trong tuần. |
| Tương quan giữa các vùng | Chọn hai vùng để xem số đơn từng ngày và hệ số tương quan Pearson. |
| Hành trình giao hàng | Lọc theo một ngày, khoảng ngày hoặc toàn kỳ, chọn thứ và khung giờ. Xem nhiều shipper theo màu hoặc phát lại từng hành trình trong ngày. |

[Hướng dẫn sử dụng Atlas](demo/README.md)

## Kết quả phân tích

Các điểm giao nằm trong 293 ô H3 ở độ phân giải 8. Mỗi đơn được tính vào ngày người giao tiếp nhận đơn.

Từ 12/05 đến 28/10, có 163 ngày ghi nhận đơn ở ít nhất một vùng. Vùng 53 có trung vị cao nhất với 75 đơn/ngày. Số đơn ở vùng này cũng dao động nhiều nhất, với khoảng tứ phân vị rộng 85 đơn.

| Mã vùng | Tổng số đơn | Trung vị (đơn/ngày) | Khoảng từ Q1 đến Q3 (đơn/ngày) |
| --- | ---: | ---: | ---: |
| 31 | 8.818 | 60 | 37–71 |
| 53 | 10.365 | 75 | 8–93 |
| 129 | 8.653 | 62 | 24–76 |
| 165 | 3.579 | 23 | 16–29 |

### So sánh hai vùng

Hai vùng có thể cùng nhận nhiều đơn vào thứ Hai hằng tuần. Nếu đã tính đến đặc điểm này, số đơn ở hai vùng còn tăng giảm cùng nhau đến mức nào?

Để trả lời, đồ án tính hệ số Pearson hai lần. Lần đầu dùng số đơn mỗi ngày. Lần sau dùng mức chênh lệch so với trung vị cùng thứ của từng vùng. Bảng dưới đây minh họa kết quả của vùng 31 và vùng 165.

| Khoảng thời gian | Số ngày so sánh | Pearson trên số đơn | Pearson sau điều chỉnh |
| --- | ---: | ---: | ---: |
| 12/05–28/10 | 163 | 0,5317 | 0,5393 |
| 27/06–02/10 | 98 | 0,2518 | 0,2401 |

Ở cả sáu cặp vùng, việc điều chỉnh theo thứ làm hệ số thay đổi dưới 0,012 trong mỗi khoảng thời gian. Riêng với cặp 31 và 165, khi chỉ xét 14 tuần từ 27/06 đến 02/10, hệ số sau điều chỉnh giảm từ 0,5393 xuống 0,2401. Vì vậy, khi so sánh các hệ số, cần xem cả khoảng thời gian và số ngày có dữ liệu.

[Xem kết quả của sáu cặp vùng](outputs/analysis/regional_weekday_correlations.csv) · [Cách tính và xử lý ngày thiếu dữ liệu](data/README.md)

## Chạy trên máy

Kho mã đã có sẵn dữ liệu cho bản đồ. Bạn chỉ cần Git, Python và kết nối Internet để tải Leaflet cùng bản đồ nền OpenStreetMap.

```bash
git clone https://github.com/ndtchumoa/Delivery-Demand-Atlas.git
cd Delivery-Demand-Atlas
python -m http.server 8000 --bind 127.0.0.1 --directory demo
```

Mở [http://127.0.0.1:8000](http://127.0.0.1:8000) trong trình duyệt. Nhấn `Ctrl+C` trong cửa sổ lệnh để dừng máy chủ.

## Tài liệu và mã nguồn

| Thư mục | Nội dung |
| --- | --- |
| [data](data/README.md) | Dữ liệu gốc, ý nghĩa các trường và quy ước về ngày |
| [notebooks](notebooks/README.md) | Chuỗi số đơn, độ phủ H3, bản đồ KDE, nội suy IDW và so sánh vùng mật độ cao |
| [src](src/README.md) | Các bước xử lý dữ liệu và tạo lại kết quả bằng Python |
| [outputs](outputs/README.md) | Bảy bảng kết quả và cách đối chiếu số liệu |
| [demo](demo/README.md) | Bản đồ tương tác và các tệp dữ liệu đi kèm |
| [tests](tests/README.md) | Kiểm thử Python, JavaScript và thực nghiệm so sánh KDE với IDW |
| [reports](reports/README.md) | Báo cáo PDF, mã nguồn LaTeX và hướng dẫn biên dịch |

[Đề cương](docs/project_proposal.md) · [Kế hoạch triển khai](docs/implementation_plan.md) · [Biên bản nghiệm thu](docs/acceptance_report.md)

## Nguồn dữ liệu và giấy phép

Đồ án sử dụng phần dữ liệu Jilin trong [LaDe-D của Wu và cộng sự](https://huggingface.co/datasets/Cainiao-AI/LaDe-D) cho mục đích nghiên cứu phi thương mại. Nhóm tác giả đã làm nhiễu tọa độ. Bản đồ công khai các điểm giao và dùng mã thay thế cho người giao khi minh họa hành trình.

[Phụ lục C.6 của bài báo LaDe](https://arxiv.org/html/2306.10675v3) ghi giấy phép [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), còn trang LaDe-D trên Hugging Face ghi [Apache 2.0](demo/LaDe-LICENSE.txt).

Atlas dùng [H3](https://h3geo.org/) để chia ô và [Leaflet](https://leafletjs.com/) để hiển thị bản đồ. Bản đồ nền © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
