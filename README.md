# GMHS — Vẽ Bản Đồ Sinh Hiệu & Tự Động Upload Hồ Sơ HIS

Tiện ích mở rộng (Chrome / Edge Extension) hỗ trợ **Bác sĩ / Điều dưỡng Gây Mê Hồi Sức** tại **Bệnh viện Mắt Sài Gòn Ngô Gia Tự** tự động đọc dữ liệu từ phần mềm HIS (`https://ngt.his.medicalsaigon.com`), vẽ bản đồ sinh hiệu (Huyết áp xanh `v`/`^`, Mạch đỏ `●`, mốc gây mê `x` và mốc phẫu thuật `⊙`) theo đúng mẫu **Phiếu Gây Mê Hồi Sức (MS: 05/BV2)**, xuất file **PDF chuẩn A4 (1 trang)** và **tự động upload bổ sung vào hồ sơ bệnh án trên HIS**.

![Xem trước mẫu Phiếu Gây Mê Hồi Sức](docs/demo.png)

---

## Tính năng chính (v0.5.0)

1. **Tự động lấy dữ liệu bệnh nhân từ HIS:**
   - Tự động đọc thông tin hành chính (Mã BN, Mã phiếu, Số vào viện, QR, Họ tên, Tuổi, Giới tính, Khoa/Buồng/Giường, Chẩn đoán, Phương pháp phẫu thuật, Tư thế, Tiền mê...), Đánh giá trước mổ, Sinh hiệu (Mx, Mn, Mạch), Nhiệt độ, SpO2, Thuốc, Dịch truyền, Nhận xét và Tên bác sĩ ký.
2. **Vẽ biểu đồ sinh hiệu chuẩn vector trên mẫu `05/BV2`:**
   - Huyết áp tối đa (`v`) & tối thiểu (`^`) màu xanh dương nối thanh dọc, Mạch màu đỏ nối liền nét, mốc gây mê (`x`) và mốc phẫu thuật (`⊙`).
   - Cho phép chỉnh sửa trực tiếp mọi ô trên phiếu trước khi xuất/in.
3. **Xuất PDF A4 & Tự động Upload vào hồ sơ HIS (1 chạm):**
   - Tự động xuất file `.pdf` khổ A4 dọc gọn trên **1 trang duy nhất** (chạy 100% offline, không cần internet).
   - Tự động chuyển sang màn hình **Chi tiết bệnh án** trên HIS, mở **Phiếu lâm sàng → Upload file**, điền `Tên file` = *Phiếu gây mê hồi sức*, chọn `Phân loại phiếu lâm sàng` = *Phiếu khám*, đính kèm file `.pdf` và bấm **Tạo**.
4. **Hỗ trợ In A4 & Đẩy số liệu ngược về HIS:**
   - In thẳng ra máy in A4 với bố cục khớp 1:1 màn hình xem trước.
   - Hỗ trợ đẩy ngược số liệu đã chỉnh sửa về lại bảng nhập của phiếu HIS đang mở.

---

## Phần 1: Hướng dẫn cài đặt trên Google Chrome / Edge (Làm 1 lần)

### Cách 1: Cài từ file `.zip` đóng gói sẵn *(Khuyến nghị cho máy phòng mổ)*
1. Tải file [gmhs-chart-extension-v0.5.0.zip](dist/gmhs-chart-extension-v0.5.0.zip) về máy tính.
2. **Giải nén** file `.zip` vào một thư mục cố định (ví dụ `C:\GMHS-Extension`).
   > **Lưu ý:** Không xóa thư mục đã giải nén này sau khi cài.
3. Mở **Google Chrome** (hoặc **Microsoft Edge**), gõ lên thanh địa chỉ:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   rồi bấm **Enter**.
4. Ở góc trên bên phải, bật công tắc **Developer mode** (*Chế độ dành cho nhà phát triển*).
5. Bấm nút **Load unpacked** (*Tải tiện ích đã giải nén*) ở góc trên bên trái → chọn thư mục vừa giải nén (`C:\GMHS-Extension`) → bấm **Select Folder**.
6. Tải lại (**F5**) trang HIS là có thể sử dụng ngay.

### Cách 2: Cài trực tiếp từ mã nguồn (nếu clone repo)
- Thực hiện giống bước 3–5 ở trên và chọn trực tiếp thư mục `extension/`.

### Cách cập nhật khi có phiên bản mới
- Nếu giải nén đè vào thư mục cũ (hoặc `git pull`): vào `chrome://extensions` → bấm biểu tượng **Reload (↻)** trên thẻ **GMHS** → quay lại tab HIS bấm **F5**.
- Nếu tải bản `.zip` mới sang thư mục khác: bấm **Remove (Xóa)** bản cũ rồi bấm **Load unpacked** chọn thư mục bản mới.

---

## Phần 2: Hướng dẫn thao tác chi tiết cho Bác sĩ

### Bước 1: Mở phiếu trên phần mềm HIS
1. Đăng nhập HIS tại `https://ngt.his.medicalsaigon.com/SearchMedicalRecord`.
2. Mở màn hình **Chi tiết bệnh án** của người bệnh.
3. Mở **Phiếu Gây Mê Hồi Sức** của người bệnh đó (nhập các thông số cơ bản trên HIS như bình thường nếu cần).
4. Quan sát ở **góc trên bên phải** của phiếu sẽ xuất hiện nút màu xanh lá: **`Vẽ biểu đồ & In GMHS`**.

### Bước 2: Nạp dữ liệu & vẽ biểu đồ tự động
- Bấm nút **`Vẽ biểu đồ & In GMHS`**.
- Một tab mới sẽ mở ra và **tự động điền sẵn**:
  - Thông tin bệnh viện, Mã BN, Mã phiếu, Số vào viện, thông tin hành chính bệnh nhân.
  - Bảng **Số liệu sinh hiệu (12 mốc)** ở cột bên trái và vẽ sẵn **Biểu đồ Mạch / Huyết áp** trên lưới.
  - Các chỉ số SpO2, nhiệt độ, thuốc (`alcaine 0.5%`, `Fentanyl`...), dịch truyền (`Ringerlactate`, `Natriclorua 0,9%`...), nhận xét và tên bác sĩ ký.
- Dòng thông báo xanh ở thanh công cụ sẽ xác nhận: *`Đã tự động nạp dữ liệu từ HIS: [Tên BN] — [X] mốc sinh hiệu`*.

### Bước 3: Kiểm tra & chỉnh sửa nhanh trước khi xuất
- **Sửa Huyết áp / Mạch:** nhập trực tiếp vào bảng **Số liệu sinh hiệu (12 mốc)** bên trái (cột `Mx`, `Mn`, `Mạch`) — biểu đồ tự vẽ lại ngay lập tức.
- **Chỉnh mốc thời gian:** chọn **Giờ bắt đầu** (mặc định `08:00`) và **Bước (phút)** (mặc định `10` phút).
- **Đánh dấu mốc gây mê (`x`) và phẫu thuật (`⊙`):** chọn ở 4 ô **Bắt đầu mê (x)**, **Bắt đầu mổ (⊙)**, **Kết thúc mổ (⊙)**, **Kết thúc mê (x)**.
  - Mặc định dấu `x` và `⊙` hiển thị ở hàng ngay dưới mục *Mất máu*. Nếu muốn hiện thêm trên đầu biểu đồ, tích ô **`Hiện x/⊙ trên đầu biểu đồ`**.
- **Sửa nội dung trên phiếu:** bấm trực tiếp vào bất kỳ ô chữ/số nào trên phiếu (chẩn đoán, đánh giá trước mổ, nhận xét, SpO2, thuốc, dịch truyền, quan sát, tên bác sĩ...) để gõ sửa ngay.
- **Thêm / xóa dòng thuốc hoặc dịch truyền:** bấm nút **`+ Thuốc`** / **`+ Dịch truyền`** ở thanh trên cùng, hoặc bấm dấu `×` nhỏ ở cuối tên dòng để xóa.

### Bước 4: Xuất file PDF & Upload bổ sung vào hồ sơ HIS (hoặc In giấy)

Trên thanh công cụ phía trên có 3 nút chính tùy nhu cầu:

#### 1. Bổ sung phiếu mới vẽ vào hồ sơ bệnh án HIS *(Thao tác chính — 1 chạm)*
- Đảm bảo tab **Chi tiết bệnh án** của bệnh nhân vẫn đang mở trên HIS.
- Bấm nút màu xanh cổ vịt **`Xuất PDF & Upload vào HIS`**:
  - Công cụ sẽ tự xuất file PDF A4 (`Phieu_GMHS_<Ten_BN>_<Ma_Phieu>.pdf`), tự chuyển sang tab **Chi tiết bệnh án**, bấm **`Phiếu lâm sàng → Upload file`**, điền **`Tên file`** = *Phiếu gây mê hồi sức*, chọn **`Phân loại phiếu lâm sàng`** = *Phiếu khám*, đính kèm file PDF và tự bấm **`Tạo`**.
- **Mẹo kiểm tra trước khi tạo:** Nếu bác sĩ muốn tự kiểm tra lại hộp thoại *Upload File* trên HIS trước khi lưu, hãy **bỏ tích ô `Tự bấm "Tạo"`** bên cạnh nút — công cụ sẽ điền và đính kèm sẵn rồi dừng lại để bác sĩ tự bấm nút **Tạo**.

#### 2. Lưu file PDF về máy hoặc In giấy
- **`Xuất file PDF`** *(nút màu cam)*: tải trực tiếp file `.pdf` khổ A4 (1 trang) về thư mục `Downloads` trên máy tính.
- **`In phiếu (A4)`** *(nút màu xanh lá)*: mở hộp thoại in của trình duyệt để in thẳng ra giấy khổ A4 dọc (mẫu in khớp 100% với màn hình xem trước).

#### 3. Đẩy số liệu đã chỉnh sửa ngược về bảng nhập trên HIS *(tùy chọn)*
- Nếu phiếu gốc trên HIS đang mở ở chế độ **Sửa**, bấm nút xanh dương **`Đẩy dữ liệu về HIS`** để điền ngược các số liệu sinh hiệu/thuốc/nhận xét về lại bảng nhập của HIS, sau đó bấm **Lưu** trên HIS (hoặc tích thêm `Tự bấm Lưu`).

---

## Phần 3: Xử lý nhanh một số tình huống thường gặp

| Tình huống | Cách xử lý |
| :--- | :--- |
| Không thấy nút **`Vẽ biểu đồ & In GMHS`** trên HIS | Bấm **F5** tải lại trang HIS. Nếu vẫn chưa thấy, vào `chrome://extensions` kiểm tra extension **GMHS** đang ở trạng thái **Bật** và bấm nút **Reload (↻)**. |
| Bấm **`Xuất PDF & Upload vào HIS`** báo không tìm thấy mục *Phiếu lâm sàng → Upload file* | Mở đúng màn hình **Chi tiết bệnh án** của bệnh nhân trên HIS rồi bấm lại. File `.pdf` vẫn được tự động tải về máy (trong `Downloads`) để bác sĩ có thể upload thủ công ngay, không bị mất dữ liệu. |
| Muốn kiểm tra dữ liệu gốc đọc từ HIS | Bấm nút **`Kiểm tra dữ liệu HIS`** trên thanh công cụ để xem toàn bộ văn bản thô extension đọc được từ trang HIS. |
| Vừa sửa thêm thông tin bên tab HIS muốn lấy lại | Bấm nút **`Tải lại từ HIS`** trên thanh công cụ để đồng bộ lại dữ liệu mới nhất. |
| Muốn xem thử mẫu khi không mở HIS | Mở trực tiếp file `extension/viewer.html?demo=1` trên Chrome, hoặc bấm nút **`Nạp dữ liệu mẫu`**. |

---

## Cấu trúc thư mục dự án

```text
tooldraw/
├── extension/                            # Mã nguồn Chrome/Edge Extension (Load unpacked)
│   ├── manifest.json                     # Cấu hình Manifest V3 (v0.5.0)
│   ├── background.js                     # Định tuyến 2 chiều giữa HIS và trang vẽ/upload
│   ├── content.js                        # Đọc/ghi DOM HIS & tự động thao tác Upload File
│   ├── viewer.html                       # Giao diện mẫu Phiếu GMHS (MS: 05/BV2) & CSS in A4
│   └── viewer.js                         # Vẽ biểu đồ SVG, xuất PDF offline & đồng bộ HIS
├── dist/
│   └── gmhs-chart-extension-v0.5.0.zip   # Bản đóng gói sẵn để cài cho máy phòng mổ
├── docs/
│   └── demo.png                          # Ảnh xem trước giao diện mẫu 05/BV2
└── README.md                             # Tài liệu & hướng dẫn thao tác cho bác sĩ
```
