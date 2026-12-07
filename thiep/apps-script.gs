/**
 * Nơi nhận xác nhận tham dự (RSVP) của trang thiệp cưới → ghi thẳng vào Google Sheet.
 * Cách cài (5 phút, miễn phí, không cần server):
 *  1. Tạo 1 Google Sheet mới, đặt tên "Xác nhận tham dự".
 *  2. Trong Sheet: Tiện ích mở rộng (Extensions) → Apps Script → dán toàn bộ file này.
 *  3. Deploy → New deployment → chọn type "Web app"
 *       - Execute as: Me
 *       - Who has access: Anyone      ← bắt buộc, vì khách không đăng nhập
 *  4. Copy URL dạng https://script.google.com/macros/s/..../exec
 *  5. Dán URL đó vào CONFIG.rsvpEndpoint trong index.html. Xong.
 */
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Thời điểm gửi', 'Tên khách', 'Mã khách', 'Trả lời',
                     'Số khách', 'Dự lễ', 'Lời nhắn', 'Link khách mở']);
  }
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (err) { d = e.parameter || {}; }
  sheet.appendRow([
    new Date(),
    d.ten || '',
    d.maKhach || '',
    d.traLoi === 'se_den' ? 'Sẽ đến' : 'Không đến',
    d.soKhach || 0,
    (d.le || []).join(', '),
    d.loiNhan || '',
    d.nguon || ''
  ]);
  return ContentService.createTextOutput('ok');
}
