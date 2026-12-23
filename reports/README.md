# Báo cáo Đồ án I (MI3380)

[Đọc báo cáo PDF](main.pdf) · [Mã nguồn LaTeX](main.tex) · [Tài liệu tham khảo](references.bib)

## Biên dịch báo cáo

Cài TeX Live với XeLaTeX, BibTeX, `latexmk` và phông Latin Modern. Các bảng và hình đã có sẵn trong kho mã. Chạy trong PowerShell từ thư mục gốc của dự án.

```powershell
Push-Location reports
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
Pop-Location
```

Lệnh trên cập nhật [main.pdf](main.pdf). Sau khi biên dịch, kiểm tra mục lục, danh mục bảng, hình và các liên kết tham chiếu.

## Cập nhật bảng và hình

Nếu [kết quả phân tích](../outputs/README.md) thay đổi, chạy lệnh sau từ thư mục gốc với Python 3.12 trở lên, sau đó biên dịch lại báo cáo.

```bash
python reports/generate_report_evidence.py
```

[generate_report_evidence.py](generate_report_evidence.py) kiểm tra số liệu và tạo các tệp LaTeX trong [generated](generated/). Sửa cách tạo bảng trong script để giữ thay đổi cho lần chạy sau.

Ảnh chụp Atlas nằm trong [figures](figures/). Khi giao diện thay đổi, cần chụp lại các hình liên quan. Xem [hướng dẫn thực nghiệm](../tests/README.md) để đối chiếu phần so sánh KDE và IDW.
