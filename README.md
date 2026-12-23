# Delivery Demand Atlas

[**Live Demo · Mở bản đồ tương tác**](https://ndtchumoa.github.io/Delivery-Demand-Atlas/)

Bản trực tuyến phục vụ nghiên cứu phi thương mại. GitHub Pages tự cập nhật từ `main` và công khai cả dữ liệu điểm giao và hành trình minh họa. Tác giả LaDe đã làm nhiễu tọa độ. Đồ án lọc dữ liệu Jilin, tổng hợp theo ngày và ô H3, thay mã người giao khi dựng hành trình.

Nguồn dữ liệu của Wu và cộng sự có hai thông tin giấy phép khác nhau. [Bài báo gốc, mục C.6](https://arxiv.org/html/2306.10675v3) ghi [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), còn [LaDe-D trên Hugging Face](https://huggingface.co/datasets/Cainiao-AI/LaDe-D) ghi [Apache 2.0](demo/LaDe-LICENSE.txt).

**Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin**

[Đề cương đồ án](docs/project_proposal.md) · [Kế hoạch triển khai](docs/implementation_plan.md) · [Notebook phân tích](notebooks/01_regional_time_series.ipynb)

Đồ án I (MI3380) phân tích số đơn tiếp nhận có bản ghi trong tập dữ liệu LaDe-D Jilin theo vùng và theo thứ. Kết quả thống kê được kết hợp với bản đồ tương tác trên nền OpenStreetMap để tra cứu sự phân bố, biến động theo thời gian và tương quan giữa các vùng.

## Tổng quan

| Chỉ tiêu | Phạm vi |
| --- | --- |
| Dữ liệu | 31.415 đơn giao hàng trong LaDe-D Jilin |
| Vùng nghiên cứu | 31, 53, 129 và 165 |
| Toàn kỳ | 12/05–28/10; 163/170 ngày có quan sát |
| Cửa sổ đối chiếu | 27/06–02/10; 98 ngày có quan sát |
| Dữ liệu không gian | 293 ô H3 mức 8 |

Hai câu hỏi nghiên cứu chính:

- Số đơn ghi nhận biến động thế nào giữa các vùng và các thứ trong tuần, xét cả mức điển hình và độ phân tán?
- Các vùng đồng biến ra sao trước và sau điều chỉnh theo trung vị cùng thứ, và mức tương quan thay đổi thế nào khi đổi kỳ phân tích?

## Kiến trúc

```mermaid
flowchart LR
    D["LaDe-D Jilin · CSV nguồn"]
    P["Python · kiểm tra và chuẩn hóa"]
    S["Thống kê vùng–ngày và vùng–thứ"]
    R["Pearson gốc và điều chỉnh"]
    H["Tổng hợp không gian · H3"]
    A["CSV kết quả phân tích"]
    J["JSON / GeoJSON bản đồ"]
    N["Jupyter Notebook"]
    M["Atlas · Leaflet / OpenStreetMap"]
    D --> P
    P --> S
    S --> R
    P --> H
    S --> A
    R --> A
    H --> A
    H --> J
    S --> N
    R --> N
    H --> N
    A -->|Xuất Pearson và hồ sơ vùng| J
    J --> M
```

Python thực hiện xử lý và tính toán thống kê. Atlas đọc hồ sơ vùng và kết quả Pearson đã xuất từ CSV, không tính lại trung vị, tứ phân vị hay Pearson cho hai kỳ nghiên cứu trong trình duyệt. Notebook dùng chung mã phân tích để tái tạo và minh họa kết quả.

**Công nghệ:** Python · pandas · H3 · Jupyter Notebook · HTML/CSS/JavaScript · Leaflet 1.9.4 · OpenStreetMap.

## Chức năng

| Chức năng | Nội dung |
| --- | --- |
| **Bản đồ số đơn** | Hiển thị số đơn theo ô H3, bộ lọc ngày/vùng/AOI, đường bao vùng quan sát và chuỗi thời gian theo ô. |
| **Heatmap mật độ** | Số đơn/km²/ngày quan sát, làm mượt Gaussian (σ = 0,75 km, bán kính 2,25 km), cùng thang màu khi đổi bộ lọc. |
| **Hồ sơ vùng và thống kê theo thứ** | Chọn vùng và một trong hai kỳ nghiên cứu; tra cứu 7 thứ với trung bình, trung vị, [Q1; Q3], IQR và số ngày quan sát/gán 0. Biểu đồ thực tế và trung vị cùng thứ, tra cứu số đơn và độ lệch theo ngày; phân biệt ngày thiếu với ngày gán 0. Giữ thêm biểu đồ số đơn, đỉnh theo vùng và trung bình theo thứ theo bộ lọc bản đồ. |
| **Tương quan giữa các vùng** | Chọn vùng mốc, kỳ và Pearson trước/sau điều chỉnh; tô màu theo thang −1 đến +1, hiển thị số ngày ghép, hai hệ số, Δr và biểu đồ chuỗi ngày của cặp vùng. |
| **Hành trình giao hàng** | Tra cứu các điểm giao theo ngày giao, mã người giao thay thế và khoảng giờ; hiển thị thứ tự, cạnh nối các điểm và phát hành trình. Đây là trực quan hóa thứ tự giao đã ghi nhận, không phải tuyến đường thực tế hoặc tối ưu lộ trình. |

Trong chế độ tương quan, hai kỳ nghiên cứu được cố định và dùng tất cả đơn ghi nhận, mọi loại AOI. Bộ lọc số đơn tạm vô hiệu hóa để tránh nhầm phạm vi. Đường bao vùng quan sát giữ cố định theo toàn kỳ; ô có đơn thuộc nhiều vùng được đánh dấu riêng, không coi là ranh giới hành chính.

Hồ sơ vùng chính thức cũng dùng hai kỳ nghiên cứu và mọi loại AOI; chỉ thay đổi khi chọn vùng hoặc kỳ của hồ sơ, không đổi theo khoảng ngày/AOI đang lọc trên bản đồ. Biểu đồ theo bộ lọc được ghi nhãn riêng. Khi tra cứu một ngày thiếu quan sát, số đơn và độ lệch để trống, còn trung vị cùng thứ vẫn là mức điển hình đã tính từ những ngày quan sát của kỳ.

## Cấu trúc thư mục

```text
data/raw/             Dữ liệu LaDe-D Jilin
src/                  Xử lý dữ liệu, phân tích và xuất dữ liệu bản đồ
notebooks/            Thống kê vùng–thứ, Pearson, độ phủ và so sánh H3
outputs/analysis/     Các bảng CSV kết quả
demo/                 Giao diện Atlas bằng HTML/CSS/JavaScript
demo/data/            JSON và GeoJSON phục vụ Atlas
tests/                Kiểm thử dữ liệu, thống kê và logic bản đồ
docs/                 Đề cương, kế hoạch triển khai và biên bản nghiệm thu
reports/              Báo cáo LaTeX, PDF, tài liệu tham khảo, hình và bảng
requirements.txt      Dependencies Python
```

## Cài đặt và chạy

Yêu cầu Git, Python 3.12 trở lên và trình duyệt có kết nối Internet để tải Leaflet và nền OpenStreetMap. Node.js chỉ cần khi chạy kiểm thử JavaScript.

### 1. Clone repository

```bash
git clone https://github.com/ndtchumoa/Delivery-Demand-Atlas.git
cd Delivery-Demand-Atlas
```

### 2. Mở Atlas

Dữ liệu bản đồ đã có sẵn trong repository; có thể mở Atlas mà không cần chạy lại phân tích.

```bash
python -m http.server 8000 --directory demo
```

Mở [http://localhost:8000](http://localhost:8000), chọn **Tương quan giữa các vùng** để xem Pearson trước và sau điều chỉnh. Với bản đồ số đơn, chọn một ô để tra cứu chuỗi ngày, bật **Ranh giới vùng quan sát** để xem phạm vi từng vùng và dùng nút **Về toàn vùng** để đặt lại khung nhìn. Trong **Hồ sơ vùng**, chọn vùng, kỳ nghiên cứu và ngày tra cứu (hoặc nhấn vào biểu đồ). Ví dụ: vùng 53, toàn kỳ, ngày 08/08 có 94 đơn, trung vị 74 và độ lệch +20 đơn.

### 3. Tái tạo kết quả

Tạo môi trường Python riêng và cài dependencies:

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
```

Sau khi kích hoạt môi trường, chạy từ thư mục gốc:

```bash
python -m src.regional_time_series
python -m src.spatial_aggregation
python -m src.map_data
python -m src.atlas_correlation_data
python -m src.atlas_region_profile_data
python -m src.atlas_routes
```

Cài thêm `matplotlib` và `jupyter` nếu muốn chạy notebook.
Lệnh xuất hành trình tạo mã người giao thay thế ngẫu nhiên; mã thay đổi khi tái xuất, còn các điểm giao và thứ tự được giữ theo dữ liệu nguồn.

### 4. Kiểm thử

```bash
python -m unittest discover -s tests -v
node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js tests/test_atlas_routes.js tests/test_atlas_kde.js
node tests/density_experiment.js
```

### 5. Biên dịch báo cáo

Bản báo cáo cuối cùng có sẵn tại [reports/main.pdf](reports/main.pdf). Mã nguồn LaTeX, tài liệu tham khảo, ảnh giao diện và các bảng/biểu đồ được cung cấp cùng repository.

Để tái tạo các bảng và hình thống kê từ dữ liệu đã đồng bộ, chạy từ thư mục gốc:

```bash
python reports/generate_report_evidence.py
```

Cần Python 3.12 trở lên cho script trên và một bản phân phối TeX Live có XeLaTeX, BibTeX, latexmk, font Latin Modern và các gói LaTeX khai báo trong `main.tex`. Biên dịch từ thư mục `reports/`:

```bash
cd reports
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

Kết quả là `reports/main.pdf` (tính từ thư mục gốc). Tệp trung gian biên dịch và các bản PDF kiểm tra cục bộ được loại khỏi Git bằng `.gitignore`.

## Mật độ giao hàng

Trong **Bản đồ → Lớp bản đồ → Mật độ giao hàng**, chọn KDE, IDW, H3 Gaussian hoặc so sánh hai lớp liên tục. Dùng **Phóng tới cụm đơn** và kéo thanh phân chia. Giữ thang cố định khi so các bộ lọc. Thang thích ứng dùng phân vị 98% của mật độ dương trên các lớp đang hiển thị.

Chạy `python src/atlas_points.py` để tạo lại `demo/data/order_points.json` từ CSV gốc theo ngày tiếp nhận. Tệp chứa tọa độ đích, vùng và loại AOI. Chỉ dùng trong môi trường được phép truy cập dữ liệu điểm. Chạy `node tests/density_experiment.js` để tái lập kết quả so sánh KDE và IDW trong Chương 5 của [báo cáo](reports/main.pdf).

## Kết quả phân tích

Phân tích sử dụng bảng 680 dòng vùng–ngày. Bảy ngày toàn thành phố thiếu quan sát được giữ khuyết (28 dòng); 38 vùng–ngày không có đơn trong ngày mẫu có quan sát được gán 0 và lưu cờ riêng. Lịch 2022 là quy ước để xác định thứ trong tuần. Trung vị và độ lệch cùng thứ được tính riêng cho mỗi kỳ; Pearson gốc và điều chỉnh dùng đúng cùng tập ngày ghép chung.

| Kết quả Pearson, cặp 31–165 | Toàn kỳ | Cửa sổ đối chiếu |
| --- | ---: | ---: |
| Ngày ghép chung | 163 | 98 |
| Pearson gốc | 0,5317 | 0,2518 |
| Pearson điều chỉnh | 0,5393 | 0,2401 |

Trên cả sáu cặp vùng trong hai kỳ, mức thay đổi do điều chỉnh theo thứ có |Δr| < 0,012. Chênh lệch khi đổi kỳ cần đọc cùng độ phủ quan sát của mẫu. Kết quả mô tả liên hệ tuyến tính trong mẫu, không suy ra quan hệ nhân quả.

### Bảng CSV

| Tệp | Nội dung |
| --- | --- |
| [regional_daily_demand.csv](outputs/analysis/regional_daily_demand.csv) | 680 dòng vùng–ngày, số đơn và cờ quan sát/gán 0 |
| [regional_summary.csv](outputs/analysis/regional_summary.csv) | 8 dòng thống kê theo vùng và kỳ |
| [regional_weekday_summary.csv](outputs/analysis/regional_weekday_summary.csv) | 56 nhóm vùng–thứ theo hai kỳ |
| [regional_daily_deviations.csv](outputs/analysis/regional_daily_deviations.csv) | 1.072 dòng với trung vị cùng thứ và độ lệch |
| [regional_weekday_correlations.csv](outputs/analysis/regional_weekday_correlations.csv) | 12 cặp–kỳ, Pearson gốc, Pearson điều chỉnh, Δr, số ngày ghép và trạng thái |
| [spatial_coverage.csv](outputs/analysis/spatial_coverage.csv) | Độ phủ tọa độ và số đơn đủ điều kiện hiển thị |
| [h3_resolution_comparison.csv](outputs/analysis/h3_resolution_comparison.csv) | So sánh độ phân giải H3 mức 8 và 9 |

### Dữ liệu Atlas

| Tệp | Nội dung |
| --- | --- |
| [h3_cells.geojson](demo/data/h3_cells.geojson) | Hình học các ô H3 có đơn |
| [daily_cell_demand.json](demo/data/daily_cell_demand.json) | Lịch quan sát và số đơn theo ngày, ô H3, vùng và AOI |
| [regional_correlations.json](demo/data/regional_correlations.json) | Hai kỳ Pearson, kết quả theo cặp vùng và chuỗi số đơn/độ lệch, xuất trực tiếp từ CSV phân tích |
| [regional_profiles.json](demo/data/regional_profiles.json) | 56 nhóm vùng–thứ và 1.072 dòng vùng–ngày theo hai kỳ, gồm trung vị, độ lệch cùng thứ và cờ quan sát/gán 0, xuất trực tiếp từ CSV phân tích |
| [delivery_routes.json](demo/data/delivery_routes.json) | Điểm giao theo ngày giao, thời gian và mã người giao thay thế; phục vụ tra cứu thứ tự giao, độc lập với phân tích số đơn tiếp nhận |

## Tài liệu dự án

| Tài liệu | Nội dung |
| --- | --- |
| [Đề cương Đồ án I](docs/project_proposal.md) | Câu hỏi nghiên cứu, phương pháp, phạm vi và tiêu chí kiểm tra |
| [Kế hoạch triển khai](docs/implementation_plan.md) | Hạng mục triển khai, sản phẩm bàn giao và tiêu chí nghiệm thu |
| [Biên bản nghiệm thu](docs/acceptance_report.md) | Kết quả nghiệm thu dữ liệu, kiểm thử, notebook, bản đồ và báo cáo |
| [Báo cáo Đồ án I (PDF)](reports/main.pdf) | Báo cáo hoàn chỉnh, 40 trang A4, 23 bảng và 10 hình |
| [Mã nguồn LaTeX](reports/main.tex) | Nguồn biên dịch báo cáo; tài nguyên đi kèm trong `reports/` |
| [Notebook 01](notebooks/01_regional_time_series.ipynb) | Thống kê theo vùng và thứ, Pearson trước/sau điều chỉnh |
| [Notebook 02](notebooks/02_spatial_coverage.ipynb) | Độ phủ tọa độ, so sánh độ phân giải H3 |
| [CSV nguồn Jilin](data/raw/delivery_jl.csv) | Dữ liệu cấp đơn của tập con Jilin |

**Trạng thái dự án:** Hoàn thành triển khai và nghiệm thu kỹ thuật theo đề cương. Quy trình tái tạo khớp 7 CSV, 4 JSON/GeoJSON thống kê và dữ liệu 31.415 lượt giao; 40/40 kiểm thử tự động đạt, hai notebook thực thi thành công và các luồng chính trên bản đồ đã được kiểm tra trực tiếp. Báo cáo sáu chương, ba phụ lục (40 trang A4, 23 bảng, 10 hình) đã tái biên dịch thành công; nguồn LaTeX, tài nguyên và PDF nằm trong `reports/`. Chi tiết tại [biên bản nghiệm thu](docs/acceptance_report.md).

## Nguồn dữ liệu và bản đồ

- [LaDe: The First Comprehensive Last-mile Delivery Dataset from Industry](https://arxiv.org/html/2306.10675v3).
- [H3](https://h3geo.org/) — chỉ mục không gian dạng lưới lục giác.
- [Leaflet](https://leafletjs.com/) — thư viện bản đồ tương tác.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) — nền bản đồ, ghi công trực tiếp trên Atlas.
