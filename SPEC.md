# Sổ Cưới — Bản mô tả thiết kế (v0.3, 2026-12-05)

> **Phạm vi đã CẮT (anh chốt 05/12, sau khi xem mockup v2):** bỏ tab Kịch
> bản, tab Ghi chú (ghi chú nằm trên từng sự kiện/việc/khoản chi), phần Thu,
> sổ mừng cưới, cột tuỳ chỉnh tự do ở khách, việc lặp lại, ngân sách riêng
> từng sự kiện, đổi màu/đổi tên/sắp xếp tab, chọn thẻ Tổng quan, Thùng rác
> (thay bằng Hoàn tác vài giây), nhập ngày âm tự động (chỉ ô ghi nhớ), nhân
> bản việc, xuất link xem read-only. Gộp: Timeline vào Kế hoạch; Nhà cung cấp
> thành danh mục + cột trong Chi phí; Tổng kết thành nút "Nhìn lại" trong
> Tổng quan. **Còn 4 tab: Tổng quan · Kế hoạch · Chi phí · Khách mời + Cài đặt.**
> Các mục bên dưới mô tả chi tiết hơn vẫn giữ để tra cứu, nhưng phần nào
> thuộc danh sách cắt thì KHÔNG code.
>
> **Code thật:** `index.html`, `styles.css`, `app.js` (vanilla JS, IndexedDB
> 1 blob), `sw.js`, `manifest.json`. Chạy bằng bất kỳ static server nào.

App lập kế hoạch cưới cho anh Nguyễn Thế Minh — tách hoàn toàn khỏi Sổ Vận
Hành (shop). PWA, 1 người sửa (anh), xuất được link xem (read-only) cho người
khác. Mockup giao diện: https://claude.ai/code/artifact/30cad584-0ff5-4d44-bf84-8e3c7d545cd3

**Mục đích (anh chốt 05/12):** theo dõi mọi việc để **không sót, không vội**;
xong việc rồi **nhìn lại được toàn bộ** việc đã làm, tiền đã chi, sản phẩm /
dịch vụ đã mua. Mọi thứ tuỳ chỉnh đơn giản, không khoá cứng.

**Nguyên tắc:** sự kiện, danh mục, trường tuỳ chỉnh là dữ liệu, không viết
cứng trong code.

---

## 1. Kiến trúc & lưu trữ

- 1 người sửa, không đăng nhập, không backend. Lưu **IndexedDB**.
- **Xuất bản xem (read-only)**: snapshot tĩnh tại thời điểm xuất, ghi "cập
  nhật lúc…", không sửa được từ link.
- **Sao lưu / Nhập lại** toàn bộ (gồm danh mục tuỳ chỉnh) ra 1 file JSON;
  nhắc xuất khi >1 ngày chưa backup.
- Dùng cả điện thoại + máy tính → responsive thật, không mobile-only.
- Không mật khẩu, không đính kèm file, không in ấn, không push notification.

---

## 2. Mô hình dữ liệu

Mọi thực thể: `id, createdAt, updatedAt, deletedAt` (Thùng rác 30 ngày).

### 2.1 Event (Sự kiện)
```
{ id, name, date:{type:"solar"|"lunar", value}, time, location,
  color, icon, kind:"main"|"sub", budgetLimit?, note?, order }
```
Seed: **Ăn hỏi, Lễ cưới, Cưới nhà thờ** (main) + **Dạm ngõ** (sub). Thêm /
xoá / sửa tự do.

### 2.2 Task (Công việc) — nằm dưới sự kiện, hoặc "Việc chung"
```
{ id, title, eventId?: string,           // null = Việc chung
  assigneeId?,
  startDate?: string,                    // bỏ trống → app lấy hạn − 7 ngày
  deadline: {mode:"relative", daysBefore} | {mode:"fixed", date},
  progress: 0|25|50|75|100,              // chọn tay 5 mức (chốt 05/12)
  recurrence?: {freq:"weekly", dayOfWeek},
  order, subtasks:[{id,title,done,order}], note? }
```
- `progress=100` = xong (tick checkbox cũng = 100).
- Có việc con thì app **gợi ý** % theo số việc con đã tick, vẫn sửa tay.
- **Trạng thái tính ra** (không lưu): *Quá hạn* (qua hạn, <100), *Sắp bị
  vội* (qua startDate, progress=0), *Tuần này* (hạn trong 7 ngày).
- Hạn relative tự chạy khi đổi ngày sự kiện.

### 2.3 Categories (danh mục tuỳ chỉnh, 1 bảng chung)
```
{ id, group, label, color?, order, parentId?, meta? }
group ∈ assignee | guestOwner | guestGroup | guestChannel | guestTier
      | guestStatus | expenseCategory | expenseGroup | vendorType | incomeType
```
- `guestGroup.meta.expectedCount` = số khách dự kiến của nhóm (để rà sót).
- `guestGroup.parentId` → guestOwner (nhóm thuộc "khách của ai").

### 2.4 Transaction (Thu/Chi) — **2 con số: Dự kiến / Đã trả** (chốt 05/12)
```
{ id, type:"income"|"expense", eventId?, categoryId?, vendorId?,
  title,                                  // sản phẩm / dịch vụ cụ thể (để nhìn lại)
  planned: number,                        // dự kiến
  installments:[{id,label,amount,dueDate?,paid,paidDate?}],  // Σ paid = đã trả
  note? }
```
Ngân sách tổng = Settings.totalBudget (350tr). "Sắp phải trả" = installment
chưa trả có dueDate ≤ 14 ngày.

### 2.5 Guest (Khách mời) — chốt 05/12
```
{ id, name, phone?,
  ownerId,                                // Khách của ai: Minh / Người ấy / Bố mẹ chú rể / Bố mẹ cô dâu
  groupId,                                // Nhóm: Họ nội, Bạn cấp 2, Bạn cấp 3, Đồng nghiệp…
  headcount: number,                      // số người đi (mặc định 1) → tổng suất → số mâm
  invitedEvents:[eventId],
  channelId?,                             // Kênh mời: Gọi điện / FB-Zalo / Gặp trực tiếp / Thiệp giấy
  invited: boolean, invitedAt?,           // ĐÃ MỜI (shop đã nói) — tách khỏi xác nhận
  cardSent?: boolean,
  statusByEvent:{[eventId]: statusId},    // Xác nhận: Đi / Không đi / Chưa trả lời
  tierId?,                                // Mức: VIP / Thân / Thường
  carerId?,                               // Người care (assignee)
  relationNote?,                          // "sếp cũ của bố"
  tableNumber?, customFields:{}, giftAfter?:{amount?,item?,note?} }
```
- **Thêm nhanh**: tên + khách của ai + nhóm + số người + mức + kênh + mời dự;
  chi tiết điền sau. "Lưu & thêm tiếp" để nhập liên tục.
- **Rà soát theo nhóm**: đã nhập / dự kiến từng nhóm, nhóm thiếu bôi đỏ.
- **Số mâm ước tính** = Σ headcount (theo sự kiện) ÷ người/mâm (6 hoặc 10,
  chỉnh trong Cài đặt).
- Nhập Excel/Sheet: **để sau** (v3).

### 2.6 Vendor
```
{ id, name, typeId, phone?, zaloLink?, fbLink?, contactPerson?, contractDate?, note? }
```
Lịch thanh toán = Transaction có vendorId.

### 2.7 TimelineItem (Kịch bản trong ngày) `{ id, eventId, time, title, assigneeId?, note?, order }`
### 2.8 Note `{ id, title, body, pinned, eventId?, order }`
### 2.9 Settings
```
{ themeColor, totalBudget, seatsPerTable: 10,
  overviewCards:[…], tabOrder:[…], tabVisibility:{}, tabLabels:{} }
```

---

## 3. Màn hình

1. **Tổng quan (báo cáo)** — thẻ chọn được: tiến độ chung + theo sự kiện,
   quá hạn, sắp bị vội, tuần này; ngân sách đã trả/dự kiến + theo hạng mục;
   khách đã nhập/dự kiến, đã mời, số mâm, nhóm còn sót; việc cần chú ý; ghi
   chú ghim.
2. **Kế hoạch** — gộp Sự kiện + Công việc: mỗi sự kiện 1 khối (ngày, địa
   điểm, % chung), việc bên dưới với cột *Bắt đầu → Hạn*, *Tiến độ 5 ô*,
   *Phụ trách*; khối "Việc chung"; thêm nhanh gõ Enter; kéo thả; nhân bản;
   thư viện việc gợi ý.
3. **Timeline (Gantt)** — thanh ngang mỗi việc (bắt đầu → hạn, tô theo %),
   hình thoi = sự kiện, vạch Hôm nay, màu: đang làm / xong / quá hạn / sắp
   vội. Xem theo tháng hoặc tuần.
4. **Thu Chi** — Dự kiến / Đã trả / Sắp phải trả; bảng hạng mục → khoản chi
   (ghi rõ sản phẩm/dịch vụ, nhà cung cấp, đợt trả).
5. **Khách mời** — 4 thẻ (đã nhập/dự kiến, đã mời, xác nhận, số mâm); Rà
   soát theo nhóm; form thêm nhanh; bảng lọc theo khách-của-ai / chưa mời /
   VIP; tìm kiếm.
6. **Nhà cung cấp** — thẻ theo loại, còn nợ mấy đợt.
7. **Kịch bản** — chọn sự kiện → lịch theo giờ, copy text.
8. **Ghi chú** — ghim lên Tổng quan.
9. **Tổng kết** — nhìn lại sau cưới: việc đã làm (theo thời gian), đã chi
   theo nhà cung cấp + sản phẩm/dịch vụ, xuất file.
10. **Cài đặt** — CRUD mọi danh mục (nhóm khách kèm số dự kiến, khách của
    ai, kênh mời, mức, người phụ trách, hạng mục chi, loại NCC), thẻ Tổng
    quan, ẩn/hiện/đổi tên/sắp xếp tab, người/mâm, màu, Thùng rác, Sao lưu,
    Xuất bản xem.

---

## 4. Quyết định đã chốt

| Chủ đề | Chốt | Ngày |
|---|---|---|
| Thời gian tới lễ | >3 tháng (Dạm ngõ 14/02, Ăn hỏi 20/03, Cưới 10/04, Nhà thờ 11/04/2027 — ngày ví dụ) | 05/12 |
| Dùng sau cưới | **Có — nhìn lại toàn bộ** (thay cho chốt "không" trước đó cùng ngày): giữ dữ liệu, có trang Tổng kết | 05/12 |
| Mật khẩu / đính kèm file / in / màn ngày cưới riêng / push | Không | 05/12 |
| Thiết bị | Điện thoại + máy tính | 05/12 |
| Màu | Be nền, đỏ đô nhấn; Fraunces (tiêu đề) + Be Vietnam Pro (chữ) | 05/12 |
| Số khách | 150–400 | 05/12 |
| Ngân sách | 1 nguồn, 350tr, **2 con số** Dự kiến / Đã trả | 05/12 |
| Seed danh mục | Có (hạng mục chi, loại NCC, người phụ trách, nhóm khách…) | 05/12 |
| Sự kiện chính | 3: Ăn hỏi / Lễ cưới / Cưới nhà thờ (+ Dạm ngõ phụ) | 05/12 |
| Tiến độ việc | Chọn tay 0/25/50/75/100 | 05/12 |
| Timeline | Có ngày bắt đầu + hạn; trống → hạn − 7 ngày | 05/12 |
| Khách: nhóm | 2 lớp Khách của ai → Nhóm, nhóm có số dự kiến | 05/12 |
| Khách: đánh giá | 3 mức VIP / Thân / Thường + ghi chú quan hệ + người care | 05/12 |
| Khách: số người đi | Có, → tổng suất → số mâm | 05/12 |
| Nhập Excel | Để sau | 05/12 |
| Mâm quả / thiếp / bàn / lịch âm | Task+subtask / cột trong Khách mời / cột text / nhập text | 05/12 |

### Seed data
- Sự kiện: Dạm ngõ (sub), Ăn hỏi, Lễ cưới, Cưới nhà thờ (main).
- Khách của ai: Minh, Người ấy, Bố mẹ chú rể, Bố mẹ cô dâu.
- Nhóm khách: Họ nội, Họ ngoại, Bạn cấp 2, Bạn cấp 3, Bạn đại học, Đồng
  nghiệp, Bạn bè cô dâu, Hàng xóm (số dự kiến anh điền).
- Kênh mời: Gọi điện, FB/Zalo, Gặp trực tiếp, Thiệp giấy. Mức: VIP, Thân,
  Thường. Xác nhận: Đi, Không đi, Chưa trả lời.
- Hạng mục chi: Nhà hàng/tiệc, Trang phục, Trang điểm/làm tóc, Ảnh/video,
  Nhẫn cưới, Thiệp cưới, Trang trí, Xe hoa, Hoa cưới, MC/ban nhạc, Lễ vật ăn
  hỏi, Quà cưới/lại quả, Phát sinh khác.
- Loại NCC: Nhà hàng, Studio ảnh/video, Make-up & trang phục, Trang trí, Xe
  hoa, In thiệp, Hoa tươi, Ban nhạc/MC, Lễ vật.
- Người phụ trách: Minh, Người ấy, Nhà trai, Nhà gái, Hai nhà, Planner.
- Thư viện việc gợi ý (miền Bắc): Chọn ngày lành, Đặt nhà hàng, Chốt số mâm,
  In thiệp, Đặt lịch chụp ảnh, Đăng ký kết hôn, Chuẩn bị mâm quả, Đặt đội bê
  tráp, Học giáo lý hôn nhân, Đăng ký lễ với cha xứ…

---

## 5. Lộ trình

- **v1**: Kế hoạch (sự kiện → việc, tiến độ 5 mức, bắt đầu/hạn), Timeline,
  Thu Chi (2 số + đợt trả), Cài đặt danh mục, IndexedDB, Sao lưu/Nhập lại.
- **v2**: Khách mời đầy đủ (2 lớp nhóm, rà soát, số mâm, thêm nhanh), Nhà
  cung cấp, Tổng quan báo cáo đủ thẻ, thư viện việc gợi ý.
- **v3**: Kịch bản, Ghi chú, Thùng rác/Hoàn tác, Xuất bản xem, Tổng kết +
  xuất file, nhập khách từ Excel.
