# GMHS - Vẽ Bản Đồ Sinh Hiệu (Phiếu Gây Mê Hồi Sức)

Công cụ hỗ trợ vẽ bản đồ sinh hiệu (Mạch, Huyết áp tối đa/tối thiểu, mốc Gây mê `x` và Phẫu thuật `⊙`) chuẩn theo **Phụ lục XXIX – Thông tư 32/2023/TT-BYT** từ hệ thống HIS Web (`ngt.his.medicalsaigon.com`) hoặc từ file PDF xuất ra của HIS.

![Demo bản đồ sinh hiệu](docs/demo.png)

## Tính năng hiện tại (v0.1.0)

1. **Chrome/Edge Extension (Chế độ chỉ đọc trên HIS):**
   - Gắn nút **"Ve bieu do & In GMHS"** trực tiếp trên màn hình phiếu GMHS (`HTMLTicket`).
   - Tự động đọc thông tin hành chính, chỉ số sinh hiệu và bảng thuốc/dịch truyền phía dưới mà không can thiệp hay ghi dữ liệu lên hệ thống HIS.
2. **Trang vẽ & In độc lập (`extension/viewer.html`):**
   - Vẽ biểu đồ vector (SVG) chuẩn A4: Huyết áp xanh dương (`v` Mx, `^` Mn, thanh dọc nối), Mạch đỏ (`●` nối đường liền nét).
   - Cho phép chọn giờ bắt đầu, bước thời gian (mặc định 10 phút), đánh dấu mốc `x` (bắt đầu/kết thúc mê) và `⊙` (bắt đầu/kết thúc mổ).
   - Cho phép chỉnh sửa trực tiếp số liệu trước khi bấm **In phiếu**.
   - Hỗ trợ **Nhập PDF từ HIS** (phương án dự phòng khi không dùng Extension).
   - Hỗ trợ chế độ xem nhanh dữ liệu mẫu qua tham số `?demo=1`.

## Cấu trúc thư mục

```text
gmhs-chart/
├── extension/              # Mã nguồn Chrome/Edge Extension (Load unpacked)
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   ├── viewer.html
│   └── viewer.js
├── dist/                   # File .zip đóng gói sẵn để cài đặt/chia sẻ
│   └── gmhs-chart-extension-v0.1.0.zip
├── docs/
│   └── demo.png
└── README.md
```

## Hướng dẫn cài đặt & sử dụng

### Cách 1: Cài đặt Extension trên Chrome / Edge
1. Mở trình duyệt và truy cập `chrome://extensions` (hoặc `edge://extensions`).
2. Bật **Developer mode** (Chế độ dành cho nhà phát triển).
3. Chọn **Load unpacked** (Tải tiện ích đã giải nén) và trỏ vào thư mục `extension/` (hoặc giải nén file trong `dist/`).
4. Mở **Phiếu Gây Mê Hồi Sức** trên HIS, bấm nút **Ve bieu do & In GMHS** ở góc trên bên phải.

### Cách 2: Chạy chế độ Demo / Nhập PDF độc lập
- Mở trực tiếp file `extension/viewer.html?demo=1` trên trình duyệt để xem bản demo với dữ liệu mẫu.
- Hoặc mở `extension/viewer.html`, chọn **Nhập PDF từ HIS** và tải file PDF xuất từ HIS lên *(cần có internet để tải `pdf.js` từ CDN)*.

## Ghi chú phát triển tiếp theo

- [ ] Đối chiếu và tinh chỉnh parser `content.js` với phiếu HIS có số liệu thật.
- [ ] Tinh chỉnh lại tỷ lệ lưới và kích thước ký hiệu theo góp ý của bác sĩ/trưởng khoa.
- [ ] Đóng gói `pdf.js` offline vào `extension/` nếu máy phòng mổ không có internet.
