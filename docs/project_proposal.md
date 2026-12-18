# Đề cương chi tiết Đồ án I (MI3380)

**Tên đề tài**

Trực quan hóa và phân tích biến động số đơn giao hàng tại Jilin

## Chương 1. Giới thiệu đề tài

### 1.1. Bối cảnh

Giới thiệu giao hàng chặng cuối và tập con Jilin của LaDe-D. Tổng hợp dữ liệu cấp đơn theo vùng và ngày để quan sát mức điển hình, độ dao động và sự đồng biến giữa các vùng. Dùng bản đồ tương tác để tra cứu kết quả theo vị trí.

### 1.2. Phát biểu bài toán

Chỉ tiêu nghiên cứu là **số đơn được người giao tiếp nhận có bản ghi trong mẫu**, tính theo ngày của trường accept_time. Từ dữ liệu cấp đơn, xây dựng bảng vùng–ngày để phân tích thống kê và bảng số đơn theo ô H3 để hiển thị trên nền OpenStreetMap.

### 1.3. Câu hỏi nghiên cứu

1. Số đơn ghi nhận biến động như thế nào giữa bốn vùng và giữa các thứ trong tuần, xét cả mức điển hình và độ phân tán?
2. Sau khi xét mức điển hình cùng thứ của từng vùng, những cặp vùng nào vẫn có xu hướng cùng cao hoặc cùng thấp? Mức đồng biến thay đổi thế nào khi đổi kỳ phân tích?

### 1.4. Phạm vi

Phân tích bốn vùng 31, 53, 129 và 165. Phân tích chính dùng toàn kỳ **12/05–28/10**. Kiểm tra độ nhạy dùng cửa sổ **27/06–02/10**. Thứ trong tuần được gán theo **lịch quy ước 2022** vì trường ngày dùng trong dữ liệu nguồn chỉ cho biết tháng và ngày.

### 1.5. Ý nghĩa và đóng góp của đề tài

Đề tài cung cấp quy trình xử lý có thể tái tạo, notebook thống kê, bảng kết quả theo thứ và theo cặp vùng, cùng hệ thống bản đồ tương tác trên nền OpenStreetMap. Các sản phẩm giúp đối chiếu số liệu, nhận biết đặc trưng biến động số đơn và tra cứu kết quả theo không gian; không suy ra quan hệ nhân quả hoặc công suất giao hàng từ số đơn.

## Chương 2. Dữ liệu và tiền xử lý

### 2.1. Nguồn và từ điển dữ liệu

Mô tả các trường order_id, region_id, accept_time, ds, tọa độ điểm giao và loại điểm giao (AOI). Một đơn là đơn vị dữ liệu gốc. Một vùng–ngày là đơn vị thống kê. Một ngày ghép tạo thành một cặp quan sát khi tính Pearson. Số đơn là biến định lượng rời rạc. Mã vùng và thứ là nhãn phân nhóm.

### 2.2. Kiểm tra khóa, thời gian và tọa độ

Kiểm tra tính duy nhất và đầy đủ của order_id, mã vùng, ngày tiếp nhận và tọa độ. Kết quả đối chiếu ghi nhận **31.415 khóa đơn duy nhất**, ngày theo ds khớp ngày của accept_time trên cả 31.415 dòng, và toàn bộ đơn có tọa độ đủ điều kiện xuất bản đồ.

### 2.3. Dựng bảng vùng–ngày

Dùng khóa ghép (region_id, ngày), tạo **680 dòng** từ bốn vùng và 170 ngày lịch. Có 163 ngày ghi nhận ít nhất một đơn trong mẫu Jilin. Giữ giá trị khuyết ở **28 dòng** thuộc bảy ngày cả mẫu thiếu quan sát. Gán **0 đơn ghi nhận** ở **38 vùng–ngày** có dữ liệu tại vùng khác trong cùng ngày và lưu cờ zero_assumed để truy vết. Dùng bảng vùng–ngày cho các phân tích thống kê.

### 2.4. Tổng hợp không gian và đối chiếu số đếm

Đối chiếu số đơn từng vùng giữa CSV nguồn, bảng vùng–ngày và dữ liệu bản đồ. Mốc kiểm tra là **31.415 đơn và 293 ô H3 mức 8**. Với ô có đơn thuộc nhiều vùng, tổng hợp theo region_id của từng đơn. Kiểm tra tổng theo ô trên cùng tập đơn đủ điều kiện và cùng bộ lọc.

## Chương 3. Phương pháp phân tích

### 3.1. Thống kê mô tả theo vùng và theo thứ

Với một nhóm vùng–thứ, gọi $x_1,\ldots,x_n$ là số đơn của $n$ ngày hợp lệ. Trung bình mẫu được tính theo công thức:

$$
\bar{x}=\frac{1}{n}\sum_{i=1}^{n}x_i.
$$

Ký hiệu $x_{(1)},\ldots,x_{(n)}$ là các quan sát đã sắp xếp tăng dần. Trung vị mẫu $q_2$ được tính như sau:

```math
q_2=
\begin{cases}
x_{((n+1)/2)}, & n \text{ lẻ},\\
\dfrac{x_{(n/2)}+x_{(n/2+1)}}{2}, & n \text{ chẵn}.
\end{cases}
```

Báo cáo $q_1$, $q_3$, khoảng $[q_1,q_3]$ và độ rộng $q_3-q_1$. Tính tứ phân vị dưới và trên tại vị trí $(n+1)/4$ và $3(n+1)/4$ trong mẫu đã sắp xếp; nếu vị trí không nguyên, lấy trung bình hai quan sát kề. Với mẫu rất nhỏ, giới hạn vị trí trong $[1,n]$. Lập một bảng **4 vùng × 7 thứ** cho mỗi kỳ. Mỗi nhóm có số ngày, trung bình, trung vị và thông tin tứ phân vị.

### 3.2. Độ lệch so với mức điển hình cùng thứ

Gọi $y_{v,t}$ là số đơn ghi nhận của vùng $v$ vào ngày $t$, $w(t)$ là thứ của ngày $t$ và $m_{v,w}$ là trung vị mẫu $q_2$ của vùng $v$ vào thứ $w$ trong kỳ đang xét. Áp dụng trung vị vào dữ liệu Jilin bằng phép tính:

$$
e_{v,t}=y_{v,t}-m_{v,w(t)}.
$$

Độ lệch tính bằng đơn. Giá trị dương biểu thị số đơn cao hơn mức điển hình cùng thứ. Giữ độ lệch khuyết khi ngày thiếu quan sát.

### 3.3. Hệ số tương quan mẫu Pearson giữa các vùng

Với từng cặp vùng, ghép quan sát theo ngày lịch. Gọi $(x_i,y_i)$ là hai giá trị của cùng ngày ghép thứ $i$. Hệ số tương quan mẫu Pearson được tính theo công thức:

$$
r=\frac{S_{xy}}{\sqrt{S_{xx}\,SST}},
\qquad S_{xy}=\sum_{i=1}^{n}(x_i-\bar{x})(y_i-\bar{y}).
$$

$$
S_{xx}=\sum_{i=1}^{n}(x_i-\bar{x})^2,
\qquad SST=\sum_{i=1}^{n}(y_i-\bar{y})^2.
$$

Trên **cùng tập ngày hợp lệ**, dùng số đơn gốc để tính $r_{\mathrm{gốc}}$ và độ lệch cùng thứ để tính $r_{\mathrm{điều\ chỉnh}}$. Báo cáo số ngày ghép $n$ và chênh lệch $\Delta r=r_{\mathrm{điều\ chỉnh}}-r_{\mathrm{gốc}}$. Nếu thiếu cặp quan sát hoặc một chuỗi có phương sai bằng 0, để trống hệ số và ghi lý do.

### 3.4. Kiểm tra độ nhạy theo kỳ phân tích

Trong cửa sổ 27/06–02/10, tính lại trung vị theo thứ, độ lệch và cả hai hệ số Pearson. So sánh tác động của điều chỉnh theo thứ trong mỗi kỳ, sau đó so sánh các hệ số giữa hai kỳ. Diễn giải ở mức tương quan mẫu.

## Chương 4. Thiết kế và kiểm tra bản đồ tương tác

### 4.1. Công cụ trực quan hóa và luồng dữ liệu

Hệ thống sử dụng H3 để tổng hợp không gian, Leaflet và OpenStreetMap để hiển thị bản đồ, HTML/CSS/JavaScript và SVG cho các thành phần giao diện, biểu đồ. Bảng H3 cấp hình học và số đếm cho lớp bản đồ. Bảng vùng–ngày cấp dữ liệu cho chuỗi thời gian và thống kê theo thứ. Bảng cặp vùng lưu loại hệ số, kỳ phân tích và số ngày ghép để tra cứu kết quả.

### 4.2. Bản đồ và chức năng tra cứu

Trình bày khung nhìn tập trung vào khu vực có dữ liệu Jilin, lớp H3 với chú giải **đơn/ô**, bộ lọc khoảng ngày, vùng và AOI, cùng ghi công OpenStreetMap. Mô tả phạm vi vùng quan sát và cách biểu diễn ô có đơn thuộc nhiều vùng. Khi chọn vùng, trình bày hồ sơ theo thứ và chuỗi số đơn thực tế cùng mức điển hình. Khi tra cứu tương quan, hiển thị loại hệ số, kỳ phân tích và số ngày ghép.

### 4.3. Tiêu chí kiểm tra hiển thị

Đối chiếu tổng số đơn trên bản đồ với dữ liệu nguồn khi áp cùng bộ lọc. Kiểm tra trạng thái ngày thiếu và ngày có 0 đơn ghi nhận. Đối chiếu số liệu hiển thị với notebook và bảng CSV.

## Chương 5. Kết quả

Các số liệu minh họa dưới đây được tái tạo từ dữ liệu nguồn bằng mã phân tích thống kê và đã đối chiếu với notebook, các bảng CSV, hệ thống bản đồ tương tác và báo cáo. Kết quả kiểm tra được trình bày trong [biên bản nghiệm thu](acceptance_report.md).

### 5.1. Biến động theo vùng và theo thứ

Trình bày hai bảng vùng × thứ và biểu đồ hồ sơ theo thứ. Mỗi nhận xét nêu số đơn chênh lệch, số ngày quan sát và mức phân tán. Ví dụ kiểm tra tay, vùng 53 có **22 thứ Hai** trong toàn kỳ. Trung bình là $1413/22\approx64{,}23$ đơn/ngày, trung vị là **74 đơn**, khoảng tứ phân vị là **[24; 91] đơn** và độ rộng là **67 đơn**. Ngày 08/08 có **94 đơn**, cao hơn mức điển hình **20 đơn**.

### 5.2. Tương quan gốc và tương quan điều chỉnh

Trình bày bảng sáu cặp vùng cho mỗi kỳ. Đặt hai ma trận Pearson gốc và điều chỉnh cạnh nhau trong từng kỳ. Kết quả đã tính cho thấy $|\Delta r|<0{,}012$ ở cả sáu cặp trong cả hai kỳ. Đọc mức thay đổi này theo phép điều chỉnh đã chọn và phạm vi quan sát của mẫu.

### 5.3. Độ nhạy khi đổi kỳ

Đối chiếu **163 ngày ghép** ở toàn kỳ với **98 ngày ghép** trong cửa sổ. Minh họa bằng cặp **31–165**, có Pearson điều chỉnh giảm từ **0,5393 xuống 0,2401** khi chuyển sang cửa sổ đối chiếu. Đọc cùng biểu đồ số đơn theo ngày và số người giao có bản ghi để thảo luận khả năng độ phủ quan sát thay đổi.

### 5.4. Thảo luận và giới hạn

Tổng hợp mức thay đổi khi điều chỉnh theo thứ và khi chuyển kỳ phân tích. Thảo luận ảnh hưởng của lịch quy ước, quy tắc gán 0 và độ phủ của mẫu. Giới hạn kết luận ở mức đồng biến tuyến tính quan sát được giữa các vùng trong mẫu Jilin.

### 5.5. Liên hệ với khối lượng công việc và bố trí nguồn lực

Dùng mức điển hình và độ phân tán để minh họa cách theo dõi khu vực và ngày có khối lượng đơn cao hoặc biến động mạnh. Số đơn ghi nhận cung cấp thông tin về khối lượng công việc. Đánh giá công suất giao hàng cần thêm dữ liệu về nhân lực, giờ làm và khả năng xử lý đơn trong điều kiện cụ thể.

## Chương 6. Kết luận

Trả lời lần lượt hai câu hỏi nghiên cứu bằng các kết quả định lượng tiêu biểu. Tổng kết ba đầu ra: bảng vùng–ngày có thể đối chiếu, phân tích thống kê có thể tái lập và Atlas để tra cứu kết quả theo vùng. Nêu giới hạn theo mẫu và kỳ quan sát.

## Phụ lục

- Từ điển dữ liệu và bảng đối chiếu 31.415 đơn theo vùng qua các bước.
- Ví dụ tính tay cho một nhóm vùng–thứ gồm trung bình, trung vị, tứ phân vị và độ lệch của một ngày cụ thể.
- Ví dụ tính Pearson cho một cặp vùng trên cùng tập ngày ghép, trình bày $S_{xy}$, $S_{xx}$, $SST$ và hai hệ số trước và sau điều chỉnh theo công thức Pearson.
- Bảng Pearson đầy đủ và hướng dẫn chạy lại notebook, sinh bảng dữ liệu và mở Atlas.

## Tài liệu nền

- Wu và cộng sự, *LaDe: The First Comprehensive Last-mile Delivery Dataset from Industry*. [Bài báo và mô tả dữ liệu](https://arxiv.org/html/2306.10675v3).
- [H3 — Bảng thống kê theo độ phân giải](https://h3geo.org/docs/core-library/restable/).
- [Leaflet — Hiển thị GeoJSON](https://leafletjs.com/examples/geojson/).
- [OpenStreetMap Foundation — Điều kiện sử dụng ô bản đồ và ghi công](https://operations.osmfoundation.org/policies/tiles/).
