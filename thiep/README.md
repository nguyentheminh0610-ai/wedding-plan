# Thiệp cưới online — hướng dẫn

1 file `index.html` duy nhất, không framework, không cần đăng nhập, mở được trên
điện thoại 4G. Mọi thứ cần sửa nằm trong khối `const CONFIG = {...}` ở đầu thẻ
`<script>` cuối file.

## 1. Những chỗ phải điền trước khi gửi khách

| Trong CONFIG | Điền gì |
|---|---|
| `coDau.ten`, `coDau.chuDau` | tên cô dâu + chữ cái đầu cho monogram |
| `le[].noi`, `le[].diaChi` | tên + địa chỉ nơi tổ chức từng lễ |
| `le[].maps` | dán link Google Maps thật (để trống thì trang tự tạo link tìm theo địa chỉ) |
| `le[].ngay`, `le[].gio` | ngày giờ thật (âm lịch tự tính, không cần điền) |
| `lichTrinh` | các mốc trong ngày cưới |
| `rsvpEndpoint` | xem mục 3 |
| `nhac` | tên file nhạc đặt cùng thư mục, vd `nhac-nen.mp3`; để `""` thì ẩn nút nhạc |
| `draft` | đổi thành `false` để bỏ băng đỏ "BẢN NHÁP" ở đầu trang |

Ảnh cưới: phần ảnh toàn màn hình đang là ô placeholder — thay bằng ảnh thật
trong CSS `.anh-cuoi` (`background-image: url("anh-cuoi.jpg")`).

Hộp mừng cưới: 2 thẻ Nhà trai / Nhà gái đang để trống trong HTML (`chờ điền`) —
điền chủ TK, số TK, ngân hàng và chèn ảnh QR vào ô `.qr-cho`. **Không tự tạo số
tài khoản mẫu.** Ảnh QR lấy tại vietqr.io hoặc chụp từ app ngân hàng.

## 2. Âm lịch

Trang tự tính âm lịch bằng thuật toán **Hồ Ngọc Đức, múi giờ UTC+7**, chạy ngay
trong máy khách — không gọi API, không dùng lịch Trung Quốc UTC+8 (hay lệch 1
ngày). Đã đối chiếu 360 mốc ngày trong 2026–2028 với bản tham chiếu: khớp 100%;
11/04/2027 ra đúng *Chủ Nhật, 5/3 âm lịch năm Đinh Mùi*.

## 3. Lưu xác nhận tham dự (RSVP)

Mặc định `rsvpEndpoint: ""` = **chế độ xem thử**: xác nhận chỉ lưu trong máy
khách, không gửi đi đâu. Muốn thu thật, chọn 1 trong 2:

**Cách A — Google Sheet (khuyên dùng, miễn phí, 5 phút):** làm theo hướng dẫn
trong `apps-script.gs`, rồi dán URL `/exec` vào `rsvpEndpoint`. Mỗi lần khách
bấm gửi là Sheet có thêm 1 dòng: thời điểm, tên, mã khách, trả lời, số khách,
dự lễ nào, lời nhắn.

**Cách B — Supabase:** tạo bảng `rsvp` + policy chỉ cho `insert` với anon key,
rồi đổi `fetch` sang `POST /rest/v1/rsvp`. Dùng khi muốn RSVP chảy thẳng vào app
Sổ Cưới (xem mục 5).

Dù chọn cách nào, trang vẫn lưu 1 bản trong máy khách để khách quay lại thấy
"đã xác nhận rồi" và sửa lại được.

## 4. Link cá nhân hoá + QR thiệp giấy

Thêm tham số vào link là tự xưng hô đúng tên khách:

```
https://<tên-miền>/?ten=Nguyễn%20Văn%20A
https://<tên-miền>/?ten=Hùng&kinh=Hai%20bác&id=KH001
```

- `ten` → dòng "Trân trọng kính mời anh/chị Nguyễn Văn A" + điền sẵn ô tên ở RSVP
- `kinh` → đổi cách xưng hô (mặc định "anh/chị")
- `id` → mã khách trong danh sách, gửi kèm về Sheet để đối chiếu, khách không thấy

**QR in lên thiệp giấy:** in QR của link GỐC (không kèm `?ten=`), vì thiệp giấy
in hàng loạt. Link gốc nên ngắn gọn — deploy lên Vercel với tên dự án ngắn, ví dụ
`minh-cuoi.vercel.app`, hoặc trỏ tên miền riêng. Tạo QR bằng bất kỳ công cụ nào,
để mức sửa lỗi **H** và cỡ tối thiểu 2,5cm cho người lớn tuổi dễ quét.

## 5. Nối RSVP vào app quản lý khách mời (Sổ Cưới)

Được. Sổ Cưới hiện lưu dữ liệu trong IndexedDB ngay trên máy, nên có 2 đường:

- **Đường nhanh:** để RSVP chảy vào Google Sheet (cách A), rồi thêm nút "Nhập từ
  Sheet" trong tab Khách mời — khớp theo `maKhach` (tham số `id` trên link) hoặc
  theo tên, rồi ghi vào `statusByEvent` + `headcount` của từng khách.
- **Đường tự động:** chuyển RSVP sang Supabase (cách B), Sổ Cưới đọc bảng `rsvp`
  mỗi lần mở app và tự cập nhật trạng thái. Việc này cần thêm 1 bảng + 1 màn
  đối chiếu trong Sổ Cưới — chưa làm, khi nào anh cần thì làm sau.

## 6. Deploy

Chỉ là file tĩnh nên chỗ nào cũng chạy. Gợi ý Vercel (đã quen):

```bash
cd thiep && npx vercel --prod
```
