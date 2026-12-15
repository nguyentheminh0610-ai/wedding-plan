/* Wedding Plan (tên cũ: Sổ Cưới, đổi 15/12/2026) — app chính. Dữ liệu lưu IndexedDB (1 blob), mọi danh mục là dữ liệu.
   DB_NAME giữ nguyên 'so-cuoi' để không mất dữ liệu đã nhập. */
(() => {
'use strict';

// ---------- Storage ----------
const DB_NAME = 'so-cuoi', STORE = 'kv', KEY = 'state';
function idbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, 'readonly').objectStore(STORE).get(k);
    t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error);
  });
}
async function idbSet(k, v) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(v, k);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}

// ---------- Helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayISO = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return toISO(d); };
function toISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function parseISO(s) { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(iso, n) { const d = parseISO(iso); if (!d) return null; d.setDate(d.getDate() + n); return toISO(d); }
function daysDiff(a, b) { const da = parseISO(a), db = parseISO(b); if (!da || !db) return null; return Math.round((db - da) / 86400000); }
function fmtD(iso, withYear) { if (!iso) return '—'; const [y, m, d] = iso.split('-'); const sol = withYear ? `${d}/${m}/${y}` : `${d}/${m}`; const lu = lunarShort(iso); return lu ? `${sol} (${lu})` : sol; }
// ---------- Âm lịch (thuật toán Hồ Ngọc Đức, GMT+7) ----------
function _lunarINT(d) { return Math.floor(d); }
function _jdFromDate(dd, mm, yy) { const a = _lunarINT((14 - mm) / 12); const y = yy + 4800 - a; const m = mm + 12 * a - 3; let jd = dd + _lunarINT((153 * m + 2) / 5) + 365 * y + _lunarINT(y / 4) - _lunarINT(y / 100) + _lunarINT(y / 400) - 32045; if (jd < 2299161) jd = dd + _lunarINT((153 * m + 2) / 5) + 365 * y + _lunarINT(y / 4) - 32083; return jd; }
function _getNewMoonDay(k, tz) { const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = Math.PI / 180; let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3; Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr); const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3; const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3; const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3; let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M); C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr); C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr); C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr)); C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M)); C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr)); C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M)); let deltat; if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3; else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2; return _lunarINT(Jd1 + C1 - deltat + 0.5 + tz / 24); }
function _getSunLongitude(jdn, tz) { const T = (jdn - 2451545.5 - tz / 24) / 36525, T2 = T * T, dr = Math.PI / 180; const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2; const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2; let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M); DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M); let L = L0 + DL; L = L * dr; L = L - Math.PI * 2 * _lunarINT(L / (Math.PI * 2)); return _lunarINT(L / Math.PI * 6); }
function _getLunarMonth11(yy, tz) { const off = _jdFromDate(31, 12, yy) - 2415021; const k = _lunarINT(off / 29.530588853); let nm = _getNewMoonDay(k, tz); if (_getSunLongitude(nm, tz) >= 9) nm = _getNewMoonDay(k - 1, tz); return nm; }
function _getLeapMonthOffset(a11, tz) { const k = _lunarINT((a11 - 2415021.076998695) / 29.530588853 + 0.5); let last = 0, i = 1, arc = _getSunLongitude(_getNewMoonDay(k + i, tz), tz); do { last = arc; i++; arc = _getSunLongitude(_getNewMoonDay(k + i, tz), tz); } while (arc !== last && i < 14); return i - 1; }
function convertSolar2Lunar(dd, mm, yy, tz) { const dayNumber = _jdFromDate(dd, mm, yy); const k = _lunarINT((dayNumber - 2415021.076998695) / 29.530588853); let monthStart = _getNewMoonDay(k + 1, tz); if (monthStart > dayNumber) monthStart = _getNewMoonDay(k, tz); let a11 = _getLunarMonth11(yy, tz), b11 = a11, lunarYear; if (a11 >= monthStart) { lunarYear = yy; a11 = _getLunarMonth11(yy - 1, tz); } else { lunarYear = yy + 1; b11 = _getLunarMonth11(yy + 1, tz); } const lunarDay = dayNumber - monthStart + 1; const diff = _lunarINT((monthStart - a11) / 29); let lunarLeap = 0, lunarMonth = diff + 11; if (b11 - a11 > 365) { const leapMonthDiff = _getLeapMonthOffset(a11, tz); if (diff >= leapMonthDiff) { lunarMonth = diff + 10; if (diff === leapMonthDiff) lunarLeap = 1; } } if (lunarMonth > 12) lunarMonth = lunarMonth - 12; if (lunarMonth >= 11 && diff < 4) lunarYear -= 1; return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap }; }
function solar2lunar(iso) { if (!iso) return null; const p = iso.split('-').map(Number); if (p.length < 3 || !p[0]) return null; return convertSolar2Lunar(p[2], p[1], p[0], 7); }
function lunarShort(iso) { const l = solar2lunar(iso); return l ? `ÂL ${l.day}/${l.month}${l.leap ? 'N' : ''}` : ''; }
function lunarFull(iso) { const l = solar2lunar(iso); return l ? `ÂL ${l.day}/${l.month}${l.leap ? ' nhuận' : ''}/${l.year}` : ''; }
function fmtDs(iso, withYear) { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return withYear ? `${d}/${m}/${y}` : `${d}/${m}`; }
function dateField(html, iso) { return `<span class="date-wrap">${html}<span class="luna">${lunarShort(iso)}</span></span>`; }

const fmtMoney = n => (Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
const fmtTr = n => { const v = (Number(n) || 0) / 1e6; return (Number.isInteger(v) ? v : v.toFixed(1).replace('.0', '')) + 'tr'; };
const sum = (arr, f) => arr.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

// ---------- State ----------
let state = null;
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try { await idbSet(KEY, JSON.parse(JSON.stringify(state))); setSaveStatus('Đã lưu ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })); }
    catch (e) { setSaveStatus('Lỗi lưu: ' + e.message); }
  }, 250);
}
function setSaveStatus(t) { const el = document.getElementById('saveStatus'); if (el) el.textContent = t; }

function seedState() {
  const cat = (group, label, extra = {}) => ({ id: uid(), group, label, order: 0, ...extra });
  const groups = {
    assignee: ['Minh', 'Người ấy', 'Nhà trai', 'Nhà gái', 'Hai nhà', 'Planner'],
    guestOwner: ['Minh', 'Người ấy', 'Bố mẹ chú rể', 'Bố mẹ cô dâu'],
    guestChannel: ['Gọi điện', 'FB / Zalo', 'Gặp trực tiếp', 'Thiệp giấy'],
    guestTier: ['VIP', 'Thân', 'Thường'],
    guestStatus: ['Chưa trả lời', 'Đi', 'Không đi'],
    expenseCategory: ['Nhà hàng / tiệc', 'Trang phục', 'Trang điểm / làm tóc', 'Ảnh / video', 'Nhẫn cưới', 'Thiệp cưới', 'Trang trí', 'Xe hoa / đưa đón', 'Hoa cưới', 'MC / ban nhạc / âm thanh', 'Lễ vật ăn hỏi', 'Quà cưới / lại quả', 'Phát sinh khác'],
  };
  const categories = [];
  for (const g in groups) groups[g].forEach((l, i) => categories.push(cat(g, l, { order: i })));
  const owner = n => categories.find(c => c.group === 'guestOwner' && c.label === n).id;
  [['Họ nội', 'Bố mẹ chú rể', 60], ['Họ ngoại', 'Bố mẹ chú rể', 40], ['Bạn cấp 2', 'Minh', 15], ['Bạn cấp 3', 'Minh', 25], ['Bạn đại học', 'Minh', 30], ['Đồng nghiệp', 'Minh', 40], ['Bạn bè cô dâu', 'Người ấy', 50], ['Họ hàng cô dâu', 'Bố mẹ cô dâu', 60]]
    .forEach(([l, o, n], i) => categories.push(cat('guestGroup', l, { order: i, parentId: owner(o), expected: n })));
  const events = [
    { id: uid(), name: 'Dạm ngõ', kind: 'sub', date: '', time: '', location: '', note: '', order: 0 },
    { id: uid(), name: 'Ăn hỏi', kind: 'main', date: '', time: '', location: '', note: '', order: 1 },
    { id: uid(), name: 'Lễ cưới', kind: 'main', date: '', time: '', location: '', note: '', order: 2 },
    { id: uid(), name: 'Cưới nhà thờ', kind: 'main', date: '', time: '', location: '', note: '', order: 3 },
  ];
  return { version: 1, settings: { totalBudget: 350000000, seatsPerTable: 10, coupleName: 'Minh & Người ấy', sheetId: DEFAULT_SHEET_ID }, categories, events, tasks: [], expenses: [], guests: [], notes: [], envelopes: [] };
}

// Google Sheet "Wedding Plan – dữ liệu" (tạo 15/12/2026) — nơi app đẩy toàn bộ dữ liệu lên để không mất
const DEFAULT_SHEET_ID = '1rVsXbZdbVUNS20UTUtqpiPHYslDXU-gP0pS2GBr3jyo';
const ENV_METHODS = [['phong_bi', 'Phong bì tiền mặt'], ['banking', 'Chuyển khoản'], ['vang', 'Trao vàng'], ['khac', 'Khác']];
const ENV_SIDES = [['chong', 'Chồng'], ['vo', 'Vợ']];
const envMethodLabel = k => (ENV_METHODS.find(m => m[0] === k) || ['', '—'])[1];
const envSideLabel = k => (ENV_SIDES.find(m => m[0] === k) || ['', '—'])[1];

// ---------- Data accessors ----------
const cats = g => state.categories.filter(c => c.group === g).sort(byOrder);
const catById = id => state.categories.find(c => c.id === id);
const catLabel = id => catById(id)?.label || '—';
const evById = id => state.events.find(e => e.id === id);
// Sự kiện xếp theo ngày (chưa có ngày thì xuống cuối), cùng ngày thì theo thứ tự thêm
const sortedEvents = () => [...state.events].sort((a, b) => ((a.date || '9999') + (a.time || '')).localeCompare((b.date || '9999') + (b.time || '')) || byOrder(a, b));
// Sự kiện khách mời được chọn dự — bỏ các sự kiện riêng của cô dâu chú rể (coupleOnly)
const guestEvents = () => sortedEvents().filter(e => !e.coupleOnly);

// Ngày việc: để trống → tự động lấy đúng ngày của sự kiện (đổi ngày lễ thì việc đổi theo).
// Chọn ngày riêng → khoá cố định ngày đó, không đổi theo sự kiện nữa.
function taskAutoDate(t) { return !t.deadlineDate && !!evById(t.eventId)?.date; }
function taskDeadline(t) { return t.deadlineDate || evById(t.eventId)?.date || null; }
function taskMoney(t) { return state.expenses.find(e => e.taskId === t.id); }
function ensureTaskMoney(t) {
  let e = taskMoney(t);
  if (!e) { e = { id: uid(), taskId: t.id, title: t.title, categoryId: null, vendorId: null, eventId: t.eventId || null, planned: 0, actualPaid: 0, installments: [], note: '' }; state.expenses.push(e); }
  return e;
}
// Chốt 07/12/2026: bỏ hẳn phân bổ ngân sách theo sự kiện (budgetLimit) — dự kiến của sự kiện LUÔN = cộng dồn các khoản chi đã điền trong sự kiện đó; chỉ còn 1 ngân sách tổng ở Cài đặt.
function eventMoney(evId) {
  const es = state.expenses.filter(e => (e.eventId || null) === evId);
  return { planned: sum(es, e => e.planned), paid: sum(es, expPaid) };
}
function taskStatus(t) {
  const today = todayISO(), dl = taskDeadline(t);
  if ((t.progress || 0) >= 100) return 'done';
  if (dl && dl < today) return 'late';
  if (dl && daysDiff(today, dl) <= 7) return 'soon';
  return 'normal';
}
const STATUS_PILL = { late: ['danger', 'Quá hạn'], soon: ['warn', 'Tuần này'], done: ['ok', 'Xong'] };
function statusPill(t) {
  const s = taskStatus(t); if (s === 'normal') return '';
  let txt = STATUS_PILL[s][1];
  if (s === 'late') txt += ' ' + Math.abs(daysDiff(todayISO(), taskDeadline(t))) + ' ngày';
  return `<span class="pill ${STATUS_PILL[s][0]}">${txt}</span>`;
}
const eventProgress = evId => { const ts = state.tasks.filter(t => (t.eventId || null) === evId); return ts.length ? Math.round(sum(ts, t => t.progress || 0) / ts.length) : 0; };
function countdownInfo(ev) {
  if (!ev.date) return { text: 'chưa đặt ngày', cls: 'neutral' };
  const d = daysDiff(todayISO(), ev.date);
  if (d < 0) return { text: `qua ${-d} ngày`, cls: 'neutral' };
  if (d === 0) return { text: 'Hôm nay', cls: 'danger' };
  return { text: `còn ${d} ngày`, cls: d <= 14 ? 'warn' : 'accent' };
}
// Bullet chart: track hẹp = Thực tế (đã chi), vạch đứng = Dự kiến (mục tiêu)
function bulletChart(planned, actual, { compact } = {}) {
  planned = Number(planned) || 0; actual = Number(actual) || 0;
  if (!planned && !actual) return '';
  const basis = Math.max(planned, actual, 1) * 1.05;
  const actualPct = Math.min(100, actual / basis * 100);
  const plannedPct = planned ? Math.min(100, planned / basis * 100) : null;
  const over = planned > 0 && actual > planned * 1.001;
  const cls = over ? 'over' : (planned && actual >= planned ? 'ok' : '');
  return `<div class="bullet-track ${compact ? 'compact' : ''}"><div class="bullet-fill ${cls}" style="width:${actualPct}%"></div>${plannedPct !== null ? `<div class="bullet-tick" style="left:${plannedPct}%" title="Dự kiến ${fmtMoney(planned)}"></div>` : ''}</div>`;
}
function bulletRow(label, sub, planned, actual) {
  const chart = bulletChart(planned, actual); if (!chart) return '';
  return `<div class="bullet-row"><div class="bullet-label">${esc(label)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div>${chart}<div class="bullet-figures num">${fmtTr(actual)}<span class="faint">/${fmtTr(planned)}</span></div></div>`;
}
// Màu cố định theo thứ tự sự kiện, dùng chung cho cả 2 thẻ Dự kiến / Thực tế để nhận ra cùng 1 sự kiện.
const PIE_SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)'];
// Chốt 07/12/2026: bỏ biểu đồ quạt + bỏ gộp theo hạng mục (mọi việc đều chưa gắn hạng mục nên luôn ra "Khác").
// Thay bằng thanh tỷ trọng ngang, xổ ra chi tiết TỪNG VIỆC trong sự kiện — đúng thứ chủ shop đang điền tiền vào.
function budgetRows() {
  const rows = sortedEvents().map((e, i) => ({ id: e.id, label: e.name, color: PIE_SERIES[i % PIE_SERIES.length], ...eventMoney(e.id) }));
  const gen = eventMoney(null);
  if (gen.planned || gen.paid) rows.push({ id: null, label: 'Việc chung & chi phí khác', color: 'var(--ink-faint)', ...gen });
  return rows;
}
// Từng khoản chi trong 1 sự kiện, tên lấy từ việc gắn với nó (việc đổi tên thì theo tên mới).
function eventItems(evId) {
  return state.expenses.filter(e => (e.eventId || null) === evId).map(e => ({
    label: (e.taskId && state.tasks.find(t => t.id === e.taskId)?.title) || e.title || 'Khoản chi',
    planned: Number(e.planned) || 0, paid: expPaid(e),
  }));
}
// 1 thẻ ngân sách (dự kiến HOẶC thực tế): thanh đo tổng so với ngân sách + danh sách sự kiện xếp giảm dần, bấm để xổ chi tiết việc.
function budgetCard({ key, title, subLabel, rows, budget, note }) {
  const total = sum(rows, r => r[key]);
  const pctBudget = budget ? Math.round(total / budget * 100) : 0;
  const shown = rows.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key]);
  const max = shown.length ? shown[0][key] : 0;
  const body = shown.map(r => {
    const pct = total ? Math.round(r[key] / total * 100) : 0;
    const items = eventItems(r.id).filter(x => x[key] > 0).sort((a, b) => b[key] - a[key]);
    const itemRows = items.map(x => `<li><span class="bi-name">${esc(x.label)}</span><span class="bi-amt num">${fmtTr(x[key])}</span><span class="bi-pct num">${r[key] ? Math.round(x[key] / r[key] * 100) : 0}%</span></li>`).join('');
    const over = key === 'paid' && r.paid > r.planned && r.planned > 0;
    return `<details class="bud-ev"><summary>
        <span class="bud-caret">▸</span>
        <span class="bud-name">${esc(r.label)}${over ? ' <b class="over">⚠</b>' : ''}</span>
        <span class="bud-amt num">${fmtTr(r[key])}</span>
        <span class="bud-pct num">${pct}%</span>
        <span class="bud-bar"><i style="width:${max ? Math.round(r[key] / max * 100) : 0}%;background:${r.color}"></i></span>
      </summary>
      <ul class="bud-items">${itemRows || '<li class="empty-item">Chưa có khoản nào</li>'}</ul>
    </details>`;
  }).join('');
  return `<div class="card bud-card">
    <div class="card-head"><h3>${esc(title)}</h3><a class="btn ghost sm" href="#/settings">Sửa ngân sách</a></div>
    <div class="card-body pad">
      <div class="bud-top"><span class="small muted">${esc(subLabel)}</span><b class="num ${total > budget ? 'over' : ''}">${fmtTr(total)}</b><span class="faint small"> / ${fmtTr(budget)} ngân sách</span><span class="bud-toppct num">${pctBudget}%</span></div>
      <div class="bar-track"><div class="bar-fill ${total > budget ? 'warn' : ''}" style="width:${Math.min(100, pctBudget)}%"></div></div>
      <div class="small faint" style="margin-top:6px">${note}</div>
    </div>
    <div class="card-body bud-list">${body || '<div class="empty">Chưa có số liệu.</div>'}</div>
  </div>`;
}
const expPaid = e => (e.installments && e.installments.length) ? sum(e.installments.filter(i => i.paid), i => i.amount) : (e.actualPaid || 0);
const guestSeats = (evId) => sum(state.guests.filter(g => !evId || (g.eventIds || []).includes(evId)), g => g.headcount || 1);

// ---------- Undo / toast ----------
let toastTimer = null;
function toast(msg, undoFn) {
  const root = document.getElementById('toastRoot');
  root.innerHTML = `<div class="toast"><span>${esc(msg)}</span>${undoFn ? '<button id="undoBtn">Hoàn tác</button>' : ''}</div>`;
  if (undoFn) document.getElementById('undoBtn').onclick = () => { undoFn(); root.innerHTML = ''; save(); render(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => root.innerHTML = '', 6000);
}
function removeWithUndo(arr, id, label) {
  const idx = arr.findIndex(x => x.id === id); if (idx < 0) return;
  const [item] = arr.splice(idx, 1);
  save(); render();
  toast(`Đã xoá "${label}"`, () => arr.splice(Math.min(idx, arr.length), 0, item));
}

// ---------- Confirm / Prompt tự làm ----------
// window.confirm/prompt bị sandbox của Artifact chặn (im lặng trả về false/null) → phải tự dựng modal.
function askConfirm(message, onYes, { danger = true, okLabel = 'Xoá' } = {}) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `<div class="modal-back" id="confirmBack"><div class="modal" style="max-width:420px">
    <div class="modal-body" style="padding-top:22px"><p style="margin:0;font-size:.9rem;line-height:1.55">${esc(message)}</p></div>
    <div class="modal-foot"><div class="right"><button class="btn ghost" id="confirmNo">Huỷ</button><button class="btn ${danger ? 'ghost danger' : 'primary'}" id="confirmYes">${esc(okLabel)}</button></div></div>
  </div></div>`;
  const close = () => root.innerHTML = '';
  document.getElementById('confirmNo').onclick = close;
  document.getElementById('confirmBack').addEventListener('mousedown', e => { if (e.target.id === 'confirmBack') close(); });
  document.getElementById('confirmYes').onclick = () => { close(); onYes(); };
}
function askPrompt(label, defVal, onOk, { placeholder = '', type = 'text' } = {}) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `<div class="modal-back" id="promptBack"><form class="modal" id="promptForm" style="max-width:420px">
    <div class="modal-body" style="padding-top:20px"><div class="field"><label>${esc(label)}</label><input type="${type}" id="promptInput" value="${esc(defVal ?? '')}" placeholder="${esc(placeholder)}"></div></div>
    <div class="modal-foot"><div class="right"><button type="button" class="btn ghost" id="promptCancel">Huỷ</button><button type="submit" class="btn primary">OK</button></div></div>
  </form></div>`;
  const close = () => root.innerHTML = '';
  document.getElementById('promptCancel').onclick = close;
  document.getElementById('promptBack').addEventListener('mousedown', e => { if (e.target.id === 'promptBack') close(); });
  const form = document.getElementById('promptForm');
  form.onsubmit = e => { e.preventDefault(); const v = document.getElementById('promptInput').value; close(); onOk(v); };
  const inp = document.getElementById('promptInput'); inp.focus(); inp.select();
}

// ---------- Modal ----------
function openModal(title, bodyHTML, { onSubmit, onDelete, submitLabel = 'Lưu', wide } = {}) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `<div class="modal-back" id="modalBack"><form class="modal" id="modalForm" ${wide ? 'style="max-width:760px"' : ''}>
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="btn icon-btn" id="modalClose">✕</button></div>
    <div class="modal-body">${bodyHTML}</div>
    <div class="modal-foot">${onDelete ? '<button type="button" class="btn ghost danger" id="modalDelete">Xoá</button>' : ''}<div class="right"><button type="button" class="btn ghost" id="modalCancel">Huỷ</button><button type="submit" class="btn primary">${esc(submitLabel)}</button></div></div>
  </form></div>`;
  const close = () => root.innerHTML = '';
  document.getElementById('modalClose').onclick = close;
  document.getElementById('modalCancel').onclick = close;
  document.getElementById('modalBack').addEventListener('mousedown', e => { if (e.target.id === 'modalBack') close(); });
  if (onDelete) document.getElementById('modalDelete').onclick = () => { close(); onDelete(); };
  const form = document.getElementById('modalForm');
  form.onsubmit = e => { e.preventDefault(); const fd = new FormData(form); if (onSubmit(fd, form) !== false) { close(); save(); render(); } };
  const first = form.querySelector('input[type="text"],input:not([type]),select'); if (first) first.focus();
  return form;
}
const F = {
  text: (name, label, val = '', ph = '', cls = '') => `<div class="field ${cls}"><label>${label}</label><input type="text" name="${name}" value="${esc(val)}" placeholder="${esc(ph)}"></div>`,
  num: (name, label, val = '', cls = '') => `<div class="field ${cls}"><label>${label}</label><input type="number" name="${name}" value="${esc(val)}" min="0" step="1"></div>`,
  date: (name, label, val = '', cls = '') => `<div class="field ${cls}"><label>${label}</label>${dateField(`<input type="date" name="${name}" value="${esc(val)}">`, val)}</div>`,
  time: (name, label, val = '', cls = '') => `<div class="field ${cls}"><label>${label}</label><input type="time" name="${name}" value="${esc(val)}"></div>`,
  area: (name, label, val = '', cls = 'full') => `<div class="field ${cls}"><label>${label}</label><textarea name="${name}">${esc(val)}</textarea></div>`,
  select: (name, label, opts, val, cls = '') => `<div class="field ${cls}"><label>${label}</label><select name="${name}">${opts.map(o => `<option value="${esc(o[0])}" ${o[0] === val ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`,
};
const catOpts = (g, none) => (none ? [['', none]] : []).concat(cats(g).map(c => [c.id, c.label]));
const evOpts = none => (none ? [['', none]] : []).concat(sortedEvents().map(e => [e.id, e.name]));

// ---------- Forms ----------
function expenseForm(x, defaults = {}) {
  const isNew = !x; x = x || { installments: [], ...defaults };
  const ins = (x.installments || []).map(i => instRow(i)).join('');
  openModal(isNew ? 'Thêm khoản chi' : 'Sửa khoản chi', `<div class="form-grid">
    ${F.text('title', 'Sản phẩm / dịch vụ', x.title, 'vd Tiệc 32 mâm menu A', 'full')}
    ${F.select('categoryId', 'Hạng mục', catOpts('expenseCategory', '—'), x.categoryId || '')}
    ${F.select('vendorId', 'Nhà cung cấp', catOpts('vendor', '—'), x.vendorId || '')}
    ${F.select('eventId', 'Sự kiện', evOpts('Chung'), x.eventId || '')}
    ${F.num('planned', 'Dự kiến (₫)', x.planned ?? '')}
    <div class="field full"><label>Các đợt trả (cọc, đợt 2, tất toán…)</label>
      <div class="inst-list" id="instList"><div class="il small faint"><span>Tên đợt</span><span>Số tiền</span><span>Hẹn trả</span><span style="text-align:center">Đã trả</span><span></span></div>${ins}</div>
      <button type="button" class="btn sm" id="addInst" style="margin-top:6px">+ Đợt trả</button></div>
    ${F.area('note', 'Ghi chú', x.note)}
  </div>`, {
    wide: true,
    onSubmit: (fd, form) => {
      const title = fd.get('title').trim(); if (!title) return false;
      const installments = [...form.querySelectorAll('#instList .il[data-id]')].map(r => { const q = s => r.querySelector(s); return { id: r.dataset.id, label: q('[data-f=label]').value.trim() || 'Đợt', amount: Number(q('[data-f=amount]').value) || 0, dueDate: q('[data-f=due]').value || '', paid: q('[data-f=paid]').checked }; });
      const data = { title, categoryId: fd.get('categoryId') || null, vendorId: fd.get('vendorId') || null, eventId: fd.get('eventId') || null, planned: Number(fd.get('planned')) || 0, installments, note: fd.get('note').trim() };
      if (isNew) state.expenses.push({ id: uid(), ...data }); else Object.assign(x, data);
    },
    onDelete: isNew ? null : () => removeWithUndo(state.expenses, x.id, x.title),
  });
  const form = document.getElementById('modalForm');
  form.querySelector('#addInst').onclick = () => form.querySelector('#instList').insertAdjacentHTML('beforeend', instRow({ id: uid(), label: '', amount: '', dueDate: '', paid: false }));
  form.querySelector('#instList').addEventListener('click', e => { if (e.target.dataset.rm) e.target.closest('.il').remove(); });
}
const instRow = i => `<div class="il" data-id="${i.id}"><input type="text" data-f="label" value="${esc(i.label)}" placeholder="Cọc"><input type="number" data-f="amount" value="${esc(i.amount)}" min="0">${dateField(`<input type="date" data-f="due" value="${esc(i.dueDate || '')}">`, i.dueDate || '')}<input type="checkbox" data-f="paid" ${i.paid ? 'checked' : ''}><button type="button" class="btn icon-btn" data-rm="1">✕</button></div>`;

function guestForm(g) {
  const isNew = !g; g = g || { headcount: 1, eventIds: [], invited: false };
  const evChecks = guestEvents().map(e => `<label><input type="checkbox" name="ev_${e.id}" ${(g.eventIds || []).includes(e.id) ? 'checked' : ''}> ${esc(e.name)}</label>`).join('');
  openModal(isNew ? 'Thêm khách' : 'Sửa khách', `<div class="form-grid">
    ${F.text('name', 'Tên khách', g.name, '', 'full')}
    ${F.select('groupId', 'Nhóm (tự biết khách của ai)', catOpts('guestGroup', '—'), g.groupId || '')}
    ${F.num('headcount', 'Số người đi', g.headcount ?? 1)}
    ${F.text('phone', 'SĐT', g.phone)}
    <div class="field full"><label>Mời dự</label><div class="check-row">${evChecks || '<span class="faint small">Chưa có sự kiện</span>'}</div></div>
    ${F.select('channelId', 'Kênh mời', catOpts('guestChannel', '—'), g.channelId || '')}
    <div class="field"><label>Đã mời</label><div class="check-row"><label><input type="checkbox" name="invited" ${g.invited ? 'checked' : ''}> Đã mời rồi</label></div></div>
    ${F.select('statusId', 'Xác nhận', catOpts('guestStatus', '—'), g.statusId || '')}
    ${F.select('tierId', 'Mức', catOpts('guestTier', '—'), g.tierId || '')}
    ${F.select('carerId', 'Người care', catOpts('assignee', '—'), g.carerId || '')}
    ${F.text('table', 'Bàn', g.table)}
    ${F.text('relationNote', 'Quan hệ / ghi chú', g.relationNote, 'vd sếp cũ của bố', 'full')}
  </div>`, {
    onSubmit: fd => {
      const name = fd.get('name').trim(); if (!name) return false;
      const data = { name, groupId: fd.get('groupId') || null, headcount: Math.max(1, Number(fd.get('headcount')) || 1), phone: fd.get('phone').trim(), eventIds: guestEvents().filter(e => fd.get('ev_' + e.id)).map(e => e.id), channelId: fd.get('channelId') || null, invited: !!fd.get('invited'), statusId: fd.get('statusId') || null, tierId: fd.get('tierId') || null, carerId: fd.get('carerId') || null, table: fd.get('table').trim(), relationNote: fd.get('relationNote').trim() };
      if (data.invited && !g.invitedAt) data.invitedAt = todayISO();
      if (isNew) state.guests.push({ id: uid(), ...data }); else Object.assign(g, data);
    },
    onDelete: isNew ? null : () => removeWithUndo(state.guests, g.id, g.name),
  });
}

// ---------- Views ----------
const view = () => document.getElementById('view');
function renderTopbar() {
  const today = todayISO();
  const upcoming = sortedEvents().filter(e => e.date && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const main = upcoming.find(e => e.kind === 'main');
  let html = `<div class="cd-today">Hôm nay <b>${fmtDs(today, true)}</b> · ${lunarFull(today)}</div>`;
  if (upcoming.length) {
    html += `<div class="cd-events">${upcoming.map((e, i) => `<div class="cd-ev ${i === 0 ? 'next' : ''} ${e.kind === 'main' ? 'main' : ''}"><div class="cd-ev-top"><span class="sc">${esc(e.name)}</span> · ${fmtDs(e.date, true)}</div><div class="cd-ev-days">còn ${daysDiff(today, e.date)} ngày</div></div>`).join('')}</div>`;
  } else html += `<div class="cd-events"><span class="label">Chưa đặt ngày sự kiện — vào Kế hoạch bấm tên sự kiện để đặt ngày.</span></div>`;
  document.getElementById('countdown').innerHTML = html;
  document.getElementById('brandSub').textContent = state.settings.coupleName || '';
}

function renderOverview(mode) {
  const tasks = state.tasks, today = todayISO();
  const stats = { late: 0, soon: 0, done: 0 };
  tasks.forEach(t => { const s = taskStatus(t); if (stats[s] !== undefined) stats[s]++; });
  const st3 = { todo: 0, doing: 0, done: 0 };
  tasks.forEach(t => { const pr = t.progress || 0; st3[pr >= 100 ? 'done' : pr > 0 ? 'doing' : 'todo']++; });
  const overall = tasks.length ? Math.round(sum(tasks, t => t.progress || 0) / tasks.length) : 0;
  const paid = sum(state.expenses, expPaid);
  const budget = state.settings.totalBudget || 0;
  const filledPlanned = sum(state.expenses, e => e.planned);
  const budRows = budgetRows();
  const budOver = budRows.filter(r => r.paid > r.planned && r.planned > 0);
  const leftBudget = budget - filledPlanned;
  const dueSoon = state.expenses.flatMap(e => (e.installments || []).filter(i => !i.paid && i.dueDate && daysDiff(today, i.dueDate) <= 14).map(i => ({ e, i })));
  const guests = state.guests, expectedTotal = sum(cats('guestGroup'), c => c.expected), invited = guests.filter(g => g.invited).length;
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const confirmed = guests.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(), tables = Math.ceil(seats / (state.settings.seatsPerTable || 10));
  const attention = tasks.filter(t => ['late', 'soon'].includes(taskStatus(t))).sort((a, b) => ({ late: 0, soon: 1 }[taskStatus(a)] - { late: 0, soon: 1 }[taskStatus(b)]) || (taskDeadline(a) || '').localeCompare(taskDeadline(b) || ''));
  const shortGroups = cats('guestGroup').map(c => ({ c, n: guests.filter(g => g.groupId === c.id).length })).filter(x => x.c.expected && x.n < x.c.expected).sort((a, b) => (a.n / a.c.expected) - (b.n / b.c.expected));

  const seg = `<div class="seg"><button data-mode="now" class="${mode !== 'timeline' ? 'on' : ''}">Đang làm</button><button data-mode="timeline" class="${mode === 'timeline' ? 'on' : ''}">Timeline</button></div>`;

  if (mode === 'timeline') {
    view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Timeline</h1><p>Việc nào sắp tới hạn xếp trước — thanh chạy từ ngày bắt đầu tới hạn chót.</p></div><div class="actions">${seg}<button class="btn sm" id="exportSummary">Xuất file</button></div></div>
      ${timelineHTML()}</section>`;
    view().querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderOverview(b.dataset.mode));
    document.getElementById('exportSummary').onclick = exportSummary;
    view().querySelectorAll('[data-task]').forEach(el => el.onclick = () => { location.hash = '#/plan'; });
    return;
  }

  // Thẻ "Sự kiện" gộp: đếm ngược + tiến độ việc + ngân sách của từng sự kiện, 1 chỗ duy nhất
  const nextEvId = sortedEvents().filter(e => e.date && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]?.id;
  const evRows = sortedEvents().map(e => {
    const n = tasks.filter(t => t.eventId === e.id).length, p = eventProgress(e.id);
    const cd = countdownInfo(e); const m = eventMoney(e.id);
    return `<div class="event-ov-row ${e.id === nextEvId ? 'hero' : ''}"><div class="eo-head"><span class="eo-name">${esc(e.name)}</span><span class="pill ${cd.cls}">${cd.text}</span><span class="eo-sub">${e.date ? fmtD(e.date, true) : ''}${e.date ? ' · ' : ''}${n} việc · tiến độ ${p}%</span></div>
      <div class="bar-track"><div class="bar-fill ${e.kind === 'sub' ? 'gold' : ''} ${p >= 100 ? 'ok' : ''}" style="width:${p}%"></div></div>
      ${(m.planned || m.paid) ? `<div class="eo-money"><span class="eo-money-labels"><span>Dự kiến <b class="num">${fmtTr(m.planned)}</b></span><span>Đã chi <b class="num ${m.paid > m.planned && m.planned ? 'over' : ''}">${fmtTr(m.paid)}</b></span></span>${bulletChart(m.planned, m.paid, { compact: true })}</div>` : ''}
    </div>`;
  });
  const gen = tasks.filter(t => !t.eventId);
  if (gen.length) { const p = eventProgress(null); evRows.push(`<div class="event-ov-row"><div class="eo-head"><span class="eo-name">Việc chung</span><span class="eo-sub">${gen.length} việc · tiến độ ${p}%</span></div><div class="bar-track"><div class="bar-fill ok" style="width:${p}%"></div></div></div>`); }

  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Tổng quan</h1><p>Tiến độ việc, ngân sách và khách mời — gộp từ mọi sự kiện.</p></div><div class="actions">${seg}</div></div>
    <form class="ov-quickadd" id="ovAdd"><span class="plus">+</span><input name="ovtitle" autocomplete="off" placeholder="Thêm việc nhanh vào Việc chung… (Enter). Gắn người: @Minh · Vào Kế hoạch để gắn sự kiện"></form>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">Tiến độ chung</div><div class="v accent">${overall}%</div><div class="d">${tasks.length} việc</div></div>
      <div class="stat-card"><div class="k"><span class="statedot todo"></span>Chưa làm</div><div class="v">${st3.todo}</div><div class="d">chưa bắt đầu</div></div>
      <div class="stat-card"><div class="k"><span class="statedot doing"></span>Đang làm</div><div class="v ${st3.doing ? 'warn' : ''}">${st3.doing}</div><div class="d">đang thực hiện</div></div>
      <div class="stat-card"><div class="k"><span class="statedot done"></span>Đã xong</div><div class="v ok">${st3.done}</div><div class="d">trên ${tasks.length} việc</div></div>
      <div class="stat-card"><div class="k">Quá hạn</div><div class="v ${stats.late ? 'accent' : ''}">${stats.late}</div><div class="d">qua hạn chưa xong</div></div>
    </div>
    <div class="card"><div class="card-head"><h3>Sự kiện &amp; đếm ngược</h3><a class="btn ghost sm" href="#/plan">Mở Kế hoạch</a></div><div class="card-body ev-grid">${evRows.join('') || '<div class="empty">Chưa có sự kiện.</div>'}</div></div>
    <div class="cols-2 bud-cols">
      ${budgetCard({
        key: 'planned', title: 'Ngân sách dự kiến', subLabel: 'Dự kiến đã ghi', rows: budRows, budget,
        note: leftBudget < 0 ? `<b class="over">⚠ Vượt ngân sách ${fmtTr(-leftBudget)}</b>` : `Còn dư <b class="ok">${fmtTr(leftBudget)}</b> chưa lên kế hoạch · bấm 1 sự kiện để xem chi tiết từng việc`,
      })}
      ${budgetCard({
        key: 'paid', title: 'Chi thực tế', subLabel: 'Đã chi', rows: budRows, budget,
        note: `${filledPlanned ? `Bằng <b>${Math.round(paid / filledPlanned * 100)}%</b> so với dự kiến đã ghi (${fmtTr(filledPlanned)}).` : ''}${budOver.length ? ` <b class="over">⚠ Chi vượt dự kiến: ${budOver.map(r => esc(r.label)).join(', ')}.</b>` : ''}${dueSoon.length ? ` Sắp phải trả ${fmtTr(sum(dueSoon, x => x.i.amount))} trong 14 ngày.` : ''}`,
      })}
    </div>
    <div class="cols-2">
      <div class="card"><div class="card-head"><h3>Việc cần chú ý</h3></div><div class="card-body">${attention.length ? attention.slice(0, 8).map(t => `<div class="list-row clickable" data-task="${t.id}"><div class="t"><div class="title">${esc(t.title)}</div><div class="meta">${esc(t.eventId ? evById(t.eventId)?.name || '' : 'Việc chung')}${t.assigneeId ? ' · ' + esc(catLabel(t.assigneeId)) : ''} · hạn ${fmtD(taskDeadline(t))} · ${t.progress || 0}%</div></div>${statusPill(t)}</div>`).join('') : '<div class="empty">Không có việc nào cần chú ý. Tốt!</div>'}</div></div>
      <div class="card"><div class="card-head"><h3>Khách mời</h3><a class="btn ghost sm" href="#/guests">Mở Khách mời</a></div>
        <div class="card-body pad" style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center">
          <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600">${guests.length}<span class="faint" style="font-size:.9rem">/${expectedTotal}</span></div><div class="small muted">đã nhập / dự kiến</div></div>
          <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600">${invited}</div><div class="small muted">đã mời</div></div>
          <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600;color:var(--accent)">${tables}</div><div class="small muted">mâm (${seats} suất ÷ ${state.settings.seatsPerTable})</div></div>
        </div>
        ${shortGroups.length ? `<div class="card-body" style="border-top:1px solid var(--border)"><div class="list-row"><div class="t"><div class="title">Nhóm còn sót</div><div class="meta">${shortGroups.slice(0, 3).map(x => `${esc(x.c.label)}: ${x.n}/${x.c.expected}`).join(' · ')}</div></div><span class="pill warn">${shortGroups.length} nhóm</span></div></div>` : ''}
      </div>
    </div>
    ${notesCardHTML()}</section>`;
  bindNotesCard(view());
  view().querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderOverview(b.dataset.mode));
  view().querySelectorAll('[data-task]').forEach(el => el.onclick = () => { location.hash = '#/plan'; });
  const ovAdd = document.getElementById('ovAdd');
  if (ovAdd) ovAdd.onsubmit = e => { e.preventDefault(); const v = ovAdd.ovtitle.value.trim(); if (!v) return; if (addTask(null, v)) { save(); renderOverview(); toast('Đã thêm việc'); const f = document.getElementById('ovAdd'); if (f) f.ovtitle.focus(); } };
}

let addingEvent = false;
function renderPlan() {
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Kế hoạch</h1><p>Gõ tên + Enter để thêm. Sửa ngày bắt đầu, hạn, ghi chú, tiền ngay trên dòng — tự lưu, không cần mở riêng.</p></div>
    <div class="actions"><a class="btn ghost sm" href="#/overview/timeline">Xem Timeline</a><button class="btn sm" id="addEvent">+ Sự kiện</button></div></div><div id="planBody"></div></section>`;
  document.getElementById('addEvent').onclick = () => { addingEvent = true; location.hash = '#/plan'; renderPlanList(); document.getElementById('newEvName')?.focus(); };
  renderPlanList();
}

function renderPlanList() {
  const _today = todayISO();
  const nextEvId = sortedEvents().filter(e => e.date && e.date >= _today).sort((a, b) => a.date.localeCompare(b.date))[0]?.id;
  const blocks = [...sortedEvents().map(e => ({ ev: e, tasks: state.tasks.filter(t => t.eventId === e.id) })), { ev: null, tasks: state.tasks.filter(t => !t.eventId) }];
  const html = blocks.map(({ ev, tasks }) => {
    const p = ev ? eventProgress(ev.id) : eventProgress(null);
    const m = eventMoney(ev ? ev.id : null);
    const rows = tasks.sort((x, y) => ((y.important ? 1 : 0) - (x.important ? 1 : 0)) || (taskDeadline(x) || '9999').localeCompare(taskDeadline(y) || '9999') || byOrder(x, y)).map(t => taskRowHTML(t)).join('');
    const head = ev ? `<h2 data-ev-name="${ev.id}" title="Bấm để đổi tên">${esc(ev.name)}</h2>
        ${dateField(`<input type="date" class="inline" data-ev-date="${ev.id}" value="${esc(ev.date || '')}" title="Ngày">`, ev.date || '')}
        <input type="time" class="inline" data-ev-time="${ev.id}" value="${esc(ev.time || '')}" title="Giờ" style="width:92px">
        <input type="text" class="inline" data-ev-loc="${ev.id}" value="${esc(ev.location || '')}" placeholder="Địa điểm" style="min-width:150px">
        <span class="pill ${ev.kind === 'main' ? 'accent' : 'gold'} clickable-pill" data-ev-kind="${ev.id}" title="Bấm để đổi">${ev.kind === 'main' ? 'Lễ chính' : 'Sự kiện phụ'}</span>
        <span class="pill ${ev.coupleOnly ? 'neutral' : 'ok'} clickable-pill" data-ev-couple="${ev.id}" title="Bấm để đổi: khách mời có được chọn dự sự kiện này không">${ev.coupleOnly ? 'Riêng của mình' : 'Có mời khách'}</span>`
      : `<h2>Việc chung</h2><span class="date">Không thuộc sự kiện nào</span>`;
    const money = (m.planned || m.paid) ? `<span class="head-money" title="Tổng dự kiến chi: ${fmtMoney(m.planned)} · Đã chi thực tế: ${fmtMoney(m.paid)}"><span class="hm">Dự kiến <b class="num">${fmtTr(m.planned)}</b></span><span class="hm">Thực tế <b class="num ${m.paid > m.planned && m.planned ? 'over' : 'accent'}">${fmtTr(m.paid)}</b></span></span>` : '';
    return `<div class="event-block ${ev ? ev.kind : 'general'}${ev && ev.id === nextEvId ? ' next' : ''}">
      <div class="event-head">${head}<span class="spacer"></span>${money}<div class="mini-prog"><span>${p}%</span><div class="bar-track"><div class="bar-fill ${ev?.kind === 'sub' ? 'gold' : ''} ${p >= 100 ? 'ok' : ''}" style="width:${p}%"></div></div></div>${ev ? `<button class="btn icon-btn" data-ev-del="${ev.id}" title="Xoá sự kiện">✕</button>` : ''}</div>
      ${rows}
      <div class="add-task"><span>+</span><input data-add-for="${ev ? ev.id : ''}" placeholder="Thêm việc${ev ? ' cho ' + esc(ev.name) : ' chung'}… (Enter). Mẹo: @Nhà trai 15/3 để gắn người & hạn"></div>
    </div>`;
  }).join('');
  const newEv = addingEvent ? `<div class="event-block main"><div class="add-task"><span>+</span><input id="newEvName" placeholder="Tên sự kiện mới… (Enter)"></div></div>` : '';
  document.getElementById('planBody').innerHTML = html + newEv + otherExpensesCardHTML();
  bindPlanList(document.getElementById('planBody'));
  bindOtherExpenses(document.getElementById('planBody'));
}
// Chi phí không gắn việc nào (mua lặt vặt, chi phí chung...) — mục nhỏ, ít dùng, để cuối trang Kế hoạch
function otherExpensesCardHTML() {
  const today = todayISO();
  const others = state.expenses.filter(e => !e.taskId);
  const planned = sum(others, e => e.planned), paid = sum(others, expPaid);
  const due = others.flatMap(e => (e.installments || []).filter(i => !i.paid && i.dueDate).map(i => ({ e, i, d: daysDiff(today, i.dueDate) }))).sort((a, b) => a.d - b.d);
  const rows = others.map(e => {
    const pd = expPaid(e), ins = (e.installments || []);
    const pills = ins.length ? ins.map(i => `<span class="pill ${i.paid ? 'ok' : (i.dueDate && daysDiff(today, i.dueDate) <= 14 ? 'warn' : 'neutral')}">${esc(i.label)}${i.paid ? ' ✓' : i.dueDate ? ' · ' + fmtD(i.dueDate) : ''}</span>`).join(' ') : '<span class="pill neutral">Chưa có đợt</span>';
    return `<div class="list-row clickable" data-exp="${e.id}"><div class="t"><div class="title">${esc(e.title)}</div><div class="meta">${esc(catLabel(e.categoryId))}${e.vendorId ? ' · ' + esc(catLabel(e.vendorId)) : ''}${e.eventId ? ' · ' + esc(evById(e.eventId)?.name || '') : ''} · ${pills}</div></div><div class="amt num">${fmtTr(pd)}<span class="faint">/${fmtTr(e.planned)}</span></div></div>`;
  }).join('');
  return `<div class="card" id="otherExpCard"><div class="card-head"><h3>Chi phí khác</h3><span class="small faint">không gắn việc nào — mua lặt vặt, chi phí chung</span><button class="btn sm" id="addOtherExp">+ Thêm</button></div>
    <div class="card-body">${rows || '<div class="empty">Chưa có khoản nào. Dùng khi chi tiêu không thuộc việc cụ thể nào.</div>'}</div>
    ${others.length ? `<div class="card-body pad" style="border-top:1px solid var(--border);display:flex;gap:18px;flex-wrap:wrap"><span class="small muted">Dự kiến <b class="num">${fmtMoney(planned)}</b></span><span class="small muted">Đã trả <b class="num">${fmtMoney(paid)}</b></span>${due.length ? `<span class="small ${due[0].d <= 14 ? 'warn' : 'muted'}">Sắp phải trả gần nhất: ${fmtMoney(due[0].i.amount)} (${due[0].d <= 0 ? 'quá hẹn' : due[0].d + ' ngày nữa'})</span>` : ''}</div>` : ''}
  </div>`;
}
function bindOtherExpenses(root) {
  const btn = root.querySelector('#addOtherExp'); if (btn) btn.onclick = () => expenseForm();
  root.querySelectorAll('#otherExpCard [data-exp]').forEach(el => el.onclick = () => expenseForm(state.expenses.find(x => x.id === el.dataset.exp)));
}
function taskRowHTML(t) {
  const p = t.progress || 0, st = taskStatus(t);
  const cur3 = p >= 100 ? 100 : (p > 0 ? 50 : 0);
  const steps = [[0, 'Chưa', 'Chưa làm', 'todo'], [50, 'Đang', 'Đang làm', 'doing'], [100, 'Xong', 'Đã xong', 'done']].map(([v, sh, full, c]) => `<button data-setp="${v}" class="pstate ${c} ${cur3 === v ? 'on' : ''}" title="${full}">${sh}</button>`).join('');
  const ev = evById(t.eventId);
  const auto = taskAutoDate(t);
  const dl = taskDeadline(t);
  const PREP = [10, 15, 20, 30, 45, 60, 90];
  const prepVal = t.prepDays == null ? '' : String(t.prepDays);
  const prepOpts = `<option value="">Chuẩn bị…</option>` + PREP.map(d => `<option value="${d}" ${prepVal === String(d) ? 'selected' : ''}>${d} ngày</option>`).join('') + ((prepVal !== '' && !PREP.includes(Number(prepVal))) ? `<option value="${esc(prepVal)}" selected>${esc(prepVal)} ngày</option>` : '');
  const prepSel = `<select class="inline t-prep" data-tf="prepDays" title="Số ngày chuẩn bị trước ngày sự kiện — ngày bắt đầu = hạn trừ số ngày này">${prepOpts}</select>`;
  const s0 = taskStart(t);
  let datesHTML;
  if (ev) {
    // Ngày kết thúc (hạn = ngày sự kiện) hiện rõ ở cuối; ngày bắt đầu ngắn. Âm lịch để trong tooltip.
    const startLbl = (t.prepDays != null && dl) ? `<span class="t-start-lbl" title="Bắt đầu chuẩn bị ${fmtD(s0, true)}">${fmtDs(s0)}</span><span class="darr" aria-hidden="true">→</span>` : '';
    const dlLbl = dl ? `<span class="t-dl-lbl" title="Hạn chót = ngày ${esc(ev.name)} (${fmtD(dl, true)})">${fmtDs(dl, true)}</span>` : `<span class="t-dl-lbl faint" title="Đặt ngày cho sự kiện ở đầu nhóm">chưa đặt ngày</span>`;
    datesHTML = `<span class="t-dates">${prepSel}${startLbl}${dlLbl}</span>`;
  } else {
    const startLbl = (t.prepDays != null && dl) ? `<span class="t-start-lbl" title="Bắt đầu ${fmtD(s0, true)}">${fmtDs(s0)}</span><span class="darr" aria-hidden="true">→</span>` : '';
    datesHTML = `<span class="t-dates">${prepSel}${startLbl}<input type="date" class="inline t-date" value="${esc(t.deadlineDate || '')}" data-tf="deadline" title="Hạn chót của việc chung"></span>`;
  }
  const m = taskMoney(t) || { planned: '', actualPaid: '' };
  return `<div class="task-row ${p >= 100 ? 'done' : p > 0 ? 'doing' : 'todo'}${t.important ? ' important' : ''}" data-task="${t.id}">
    <input type="checkbox" data-important ${t.important ? 'checked' : ''} title="Đánh dấu việc quan trọng — đẩy lên đầu nhóm">
    <div class="t-main">
      <input type="text" class="inline t-title" value="${esc(t.title)}" data-tf="title">
      ${t.important ? '<span class="imp-tag" title="Việc quan trọng">★ Quan trọng</span>' : ''}
      ${statusPill(t)}
      ${datesHTML}
    </div>
    <div class="steps-wrap"><div class="pstates">${steps}</div></div>
    <select class="inline t-who" data-tf="assigneeId" title="Phụ trách">${catOpts('assignee', '— phụ trách —').map(o => `<option value="${esc(o[0])}" ${o[0] === (t.assigneeId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}<option value="__new__">+ Thêm người khác…</option></select>
    <button class="btn icon-btn" data-task-del title="Xoá việc">✕</button>
    <div class="t-sub">
      <input type="text" class="inline t-note" placeholder="Ghi chú…" value="${esc(t.note || '')}" data-tf="note">
      <div class="t-money-box">
        <label>Dự kiến</label>
        <div class="money-input-wrap"><input type="text" inputmode="numeric" class="money-input" placeholder="0" value="${m.planned ? Number(m.planned).toLocaleString('vi-VN') : ''}" data-mf="planned"><span class="unit">₫</span></div>
      </div>
      <div class="t-money-box actual">
        <label>Thực tế</label>
        <div class="money-input-wrap"><input type="text" inputmode="numeric" class="money-input" placeholder="0" value="${m.actualPaid ? Number(m.actualPaid).toLocaleString('vi-VN') : ''}" data-mf="actualPaid"><span class="unit">₫</span></div>
      </div>
    </div>
  </div>`;
}
function parseQuickAdd(raw) {
  let title = raw.trim(), assigneeId = null, deadline = null;
  const dm = title.match(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*$/);
  if (dm) { let y = dm[3] ? Number(dm[3]) : null; if (y && y < 100) y += 2000; const now = new Date(); if (!y) { y = now.getFullYear(); const cand = new Date(y, Number(dm[2]) - 1, Number(dm[1])); if (cand < now) y++; } deadline = `${y}-${String(dm[2]).padStart(2, '0')}-${String(dm[1]).padStart(2, '0')}`; title = title.slice(0, dm.index).trim(); }
  const am = title.match(/@([^@]+?)\s*$/);
  if (am) { const q = am[1].trim().toLowerCase(); const c = cats('assignee').find(c => c.label.toLowerCase().startsWith(q)); if (c) { assigneeId = c.id; title = title.slice(0, am.index).trim(); } }
  return { title, assigneeId, deadline };
}
function addTask(evId, raw) {
  const { title, assigneeId, deadline } = parseQuickAdd(raw); if (!title) return null;
  // Việc thuộc sự kiện: hạn = ngày sự kiện (bỏ qua ngày gõ tay). Việc chung: giữ ngày gõ tay làm hạn.
  const t = { id: uid(), title, eventId: evId || null, assigneeId, deadlineDate: evId ? '' : (deadline || ''), prepDays: null, progress: 0, note: '', order: state.tasks.length };
  state.tasks.push(t); return t;
}
function bindPlanList(root) {
  const rerender = () => { save(); render(); };
  // sự kiện: sửa tại chỗ
  root.querySelectorAll('[data-ev-name]').forEach(h => h.onclick = () => { const ev = evById(h.dataset.evName); askPrompt('Tên sự kiện', ev.name, n => { if (n.trim()) { ev.name = n.trim(); rerender(); } }); });
  root.querySelectorAll('[data-ev-date]').forEach(i => i.onchange = () => { evById(i.dataset.evDate).date = i.value; rerender(); });
  root.querySelectorAll('[data-ev-time]').forEach(i => i.onchange = () => { evById(i.dataset.evTime).time = i.value; save(); });
  root.querySelectorAll('[data-ev-loc]').forEach(i => i.onchange = () => { evById(i.dataset.evLoc).location = i.value.trim(); save(); });
  root.querySelectorAll('[data-ev-kind]').forEach(s => s.onclick = () => { const ev = evById(s.dataset.evKind); ev.kind = ev.kind === 'main' ? 'sub' : 'main'; rerender(); });
  root.querySelectorAll('[data-ev-couple]').forEach(s => s.onclick = () => { const ev = evById(s.dataset.evCouple); ev.coupleOnly = !ev.coupleOnly; rerender(); });
  root.querySelectorAll('[data-ev-del]').forEach(b => b.onclick = () => {
    const ev = evById(b.dataset.evDel); const n = state.tasks.filter(t => t.eventId === ev.id).length;
    const doDelete = () => { state.tasks.forEach(t => { if (t.eventId === ev.id) t.eventId = null; }); state.expenses.forEach(e => { if (e.eventId === ev.id) e.eventId = null; }); state.guests.forEach(g => { g.eventIds = (g.eventIds || []).filter(x => x !== ev.id); }); removeWithUndo(state.events, ev.id, ev.name); };
    if (n) askConfirm(`"${ev.name}" có ${n} việc — việc sẽ chuyển sang "Việc chung". Xoá sự kiện?`, doDelete);
    else doDelete();
  });
  const ne = root.querySelector('#newEvName'); if (ne) { ne.onkeydown = e => { if (e.key === 'Enter' && ne.value.trim()) { state.events.push({ id: uid(), name: ne.value.trim(), kind: 'main', date: '', time: '', location: '', order: state.events.length }); addingEvent = false; rerender(); } if (e.key === 'Escape') { addingEvent = false; renderPlanList(); } }; ne.onblur = () => { if (!ne.value.trim()) { addingEvent = false; renderPlanList(); } }; }
  // thêm việc
  root.querySelectorAll('[data-add-for]').forEach(inp => inp.onkeydown = e => {
    if (e.key !== 'Enter') return; const evId = inp.dataset.addFor || null;
    if (!addTask(evId, inp.value)) return;
    rerender(); const again = view().querySelector(`[data-add-for="${evId || ''}"]`); if (again) again.focus();
  });
  // dòng việc — mọi ô sửa thẳng tại chỗ, tự lưu, không cần thu gọn/mở rộng
  root.querySelectorAll('.task-row[data-task]').forEach(row => {
    const t = state.tasks.find(x => x.id === row.dataset.task);
    row.querySelector('[data-important]').onchange = e => { t.important = e.target.checked; save(); render(); };
    row.querySelectorAll('[data-setp]').forEach(b => b.onclick = () => setProgress(t, Number(b.dataset.setp)));
    row.querySelectorAll('[data-tf]').forEach(el => el.onchange = () => {
      const f = el.dataset.tf, v = el.value;
      if (f === 'title') { if (v.trim()) { t.title = v.trim(); const m = taskMoney(t); if (m) m.title = t.title; } }
      else if (f === 'prepDays') t.prepDays = v === '' ? null : Math.max(0, Number(v) || 0);
      else if (f === 'deadline') t.deadlineDate = v || '';
      else if (f === 'assigneeId') {
        if (v === '__new__') { el.value = t.assigneeId || ''; askPrompt('Tên người phụ trách mới', '', n => { if (!n.trim()) return; const c = { id: uid(), group: 'assignee', label: n.trim(), order: cats('assignee').length }; state.categories.push(c); t.assigneeId = c.id; rerender(); }); return; }
        else t.assigneeId = v || null;
      }
      else t[f] = v || null;
      rerender();
    });
    row.querySelectorAll('[data-reset-date]').forEach(b => b.onclick = () => { t.deadlineDate = ''; rerender(); });
    row.querySelectorAll('.money-input').forEach(el => {
      el.oninput = () => { const digits = el.value.replace(/\D/g, ''); el.value = digits ? Number(digits).toLocaleString('vi-VN') : ''; };
      el.onchange = () => { const m = ensureTaskMoney(t); m[el.dataset.mf] = Number(el.value.replace(/\D/g, '')) || 0; cleanupTaskMoney(t); rerender(); };
    });
    row.querySelector('[data-task-del]').onclick = () => { const m = taskMoney(t); if (m) state.expenses = state.expenses.filter(e => e !== m); removeWithUndo(state.tasks, t.id, t.title); if (m) toast(`Đã xoá "${t.title}" (kèm khoản chi)`, () => { state.tasks.push(t); state.expenses.push(m); }); };
  });
}
function cleanupTaskMoney(t) { const m = taskMoney(t); if (m && !m.planned && !m.actualPaid && !(m.installments || []).length) state.expenses = state.expenses.filter(e => e !== m); }
function setProgress(t, p) { t.progress = p; if (p >= 100) t.doneAt = t.doneAt || todayISO(); else t.doneAt = null; save(); render(); }

// Chốt 07/12/2026: Timeline chuyển sang Tổng quan (thay tab "Nhìn lại"), xếp theo việc SẮP TỚI HẠN trước
// thay vì gom theo sự kiện; mỗi việc là 1 thanh từ ngày bắt đầu tới hạn chót (trống ngày bắt đầu → lùi 7 ngày).
const TL_LEAD_DAYS = 7;
function taskStart(t) {
  const dl = taskDeadline(t); if (!dl) return null;
  if (t.prepDays != null) return addDays(dl, -Math.max(0, Number(t.prepDays) || 0));
  if (t.startDate && t.startDate <= dl) return t.startDate;
  return addDays(dl, -TL_LEAD_DAYS);
}
const TL_BUCKETS = [
  { key: 'late', title: '⚠ Quá hạn', cls: 'red', test: d => d < 0 },
  { key: 'soon', title: 'Trong 7 ngày', cls: '', test: d => d <= 7 },
  { key: 'month', title: 'Trong 30 ngày', cls: '', test: d => d <= 30 },
  { key: 'later', title: 'Xa hơn', cls: '', test: () => true },
];
function timelineHTML() {
  const today = todayISO();
  const withDate = state.tasks.filter(t => taskDeadline(t) && (t.progress || 0) < 100);
  const done = state.tasks.filter(t => (t.progress || 0) >= 100).length;
  const noDate = state.tasks.filter(t => !taskDeadline(t) && (t.progress || 0) < 100);
  if (!withDate.length) return `<div class="card"><div class="card-body"><div class="empty">Chưa có việc nào có ngày. Vào Kế hoạch đặt hạn cho việc để Timeline hiện lên.</div></div></div>`;

  const dates = [today, ...withDate.flatMap(t => [taskStart(t), taskDeadline(t)])].filter(Boolean).sort();
  let start = parseISO(dates[0]), end = parseISO(dates[dates.length - 1]);
  start = new Date(start.getFullYear(), start.getMonth(), 1);
  end = new Date(end.getFullYear(), end.getMonth() + 1, 1);
  if ((end - start) / 86400000 < 60) end = new Date(start.getFullYear(), start.getMonth() + 3, 1);
  const span = (end - start) / 86400000;
  const pct = iso => Math.max(0, Math.min(100, (parseISO(iso) - start) / 86400000 / span * 100));
  const months = []; for (let d = new Date(start); d < end; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const monthHead = months.map(m => `<div style="width:${(new Date(m.getFullYear(), m.getMonth() + 1, 1) - m) / 86400000 / span * 100}%">Th${m.getMonth() + 1}${m === months[0] || m.getMonth() === 0 ? ' ' + m.getFullYear() : ''}</div>`).join('');
  const grid = months.slice(1).map(m => `<div class="tl-grid" style="left:${pct(toISO(m))}%"></div>`).join('') + `<div class="tl-today" style="left:${pct(today)}%"></div>`;
  const evColor = {}; sortedEvents().forEach((e, i) => evColor[e.id] = PIE_SERIES[i % PIE_SERIES.length]);

  const rows = withDate.map(t => ({ t, dl: taskDeadline(t), left: daysDiff(today, taskDeadline(t)) })).sort((a, b) => a.dl.localeCompare(b.dl) || byOrder(a.t, b.t));
  const buckets = TL_BUCKETS.map(b => ({ ...b, items: [] }));
  rows.forEach(r => buckets[buckets.findIndex(b => b.test(r.left))].items.push(r));

  const body = buckets.filter(b => b.items.length).map(b => {
    const items = b.items.map(({ t, dl, left }) => {
      const s = taskStart(t), x1 = pct(s), x2 = pct(dl), pr = t.progress || 0;
      const ev = evById(t.eventId);
      const ecol = ev ? evColor[ev.id] : 'var(--ink-faint)';
      const lateB = left < 0 && pr < 100;
      const barCls = lateB ? 'late' : (pr >= 100 ? 'done' : (pr > 0 ? 'doing' : 'todo'));
      const meta = `${esc(ev ? ev.name : 'Việc chung')} · ${fmtDs(s)} → ${fmtDs(dl)}${t.assigneeId ? ' · ' + esc(catLabel(t.assigneeId)) : ''}`;
      return `<div class="tl-row" data-task="${t.id}" style="border-left:4px solid ${ecol}">
        <div class="tl-label"><div class="t">${esc(t.title)}</div><div class="m"><span class="tl-chip" style="background:${ecol}"></span>${meta}</div></div>
        <div class="tl-lane">${grid}<div class="tl-bar ${barCls}" style="left:${x1}%;width:${Math.max(x2 - x1, 1.2)}%" title="${esc(ev ? ev.name : 'Việc chung')} · ${fmtD(s)} → ${fmtD(dl, true)}"><i style="width:${pr}%"></i></div><span class="tl-tag ${lateB ? 'late' : ''}${x2 > 82 ? ' flip' : ''}" style="left:${x2}%">${left < 0 ? 'quá ' + -left + ' ngày' : fmtDs(dl)}</span></div>
      </div>`;
    }).join('');
    return `<div class="tl-grp ${b.cls}">${b.title} (${b.items.length})</div>${items}`;
  }).join('');

  return `<div class="card tl-card">
    <div class="tl-head"><div></div><div class="tl-months">${monthHead}</div></div>
    ${body}
    ${noDate.length ? `<div class="tl-grp">Chưa có ngày (${noDate.length})</div>${noDate.map(t => `<div class="tl-row" data-task="${t.id}" style="border-left:4px solid ${t.eventId && evColor[t.eventId] ? evColor[t.eventId] : 'var(--ink-faint)'}"><div class="tl-label"><div class="t">${esc(t.title)}</div><div class="m"><span class="tl-chip" style="background:${t.eventId && evColor[t.eventId] ? evColor[t.eventId] : 'var(--ink-faint)'}"></span>${esc(t.eventId ? evById(t.eventId)?.name || '' : 'Việc chung')} · đặt hạn ở Kế hoạch</div></div><div class="tl-lane">${grid}</div></div>`).join('')}` : ''}
    <div class="legend"><span><i style="background:var(--bg);border:1.5px solid var(--gold)"></i> Chưa làm</span><span><i style="background:var(--warning)"></i> Đang làm</span><span><i style="background:var(--success)"></i> Đã xong</span><span><i style="background:var(--status-critical)"></i> Quá hạn</span><span><i style="width:2px;height:12px;background:var(--accent);opacity:.55"></i> Hôm nay</span><span>Viền màu bên trái mỗi dòng = sự kiện · ${done} việc xong không hiện ở đây</span></div>
  </div>`;
}

let guestFilter = { q: '', owner: '', group: '', ev: '', evMin: '', invited: '', tier: '', status: '', hc: '' };
const guestUI = { collapsed: new Set() };
const guestOwnerId = g => catById(g.groupId)?.parentId || null;
function defaultRate(label){ const l=(label||'').toLowerCase(); if(l.includes('không')) return 0; if(l.includes('chưa')) return 70; if(l.includes('đi')||l.includes('nhận')) return 100; return 50; }
function statusRate(id){ const c=catById(id); if(!c) return 0; return typeof c.rate==='number'?c.rate:defaultRate(c.label); }
function parseGuestLine(line) {
  let t = line.trim(); if (!t) return null;
  let headcount = 1, phone = '';
  const hm = t.match(/\s[x×](\d)\s*$/i); if (hm) { headcount = Number(hm[1]); t = t.slice(0, hm.index).trim(); }
  const pm = t.match(/(\+?\d[\d .]{7,})\s*$/); if (pm) { phone = pm[1].replace(/\s/g, ''); t = t.slice(0, pm.index).replace(/[-,–:]\s*$/, '').trim(); }
  const hm2 = t.match(/\s[x×](\d)\s*$/i); if (hm2) { headcount = Number(hm2[1]); t = t.slice(0, hm2.index).trim(); }
  return t ? { name: t, headcount, phone } : null;
}
function renderGuests() {
  const guests = state.guests, groups = cats('guestGroup');
  const gids = new Set(groups.map(c => c.id));
  const ungrouped = g => !(g.groupId && gids.has(g.groupId));
  const expectedTotal = sum(groups, c => c.expected);
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const evScope = guestFilter.ev ? guests.filter(g => (g.eventIds || []).includes(guestFilter.ev)) : guests;
  const invited = evScope.filter(g => g.invited), confirmed = evScope.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(guestFilter.ev || null), spt = state.settings.seatsPerTable || 10;
  const chuaCat = cats('guestStatus').find(c => /chưa/i.test(c.label));
  const rateOf = g => g.statusId ? statusRate(g.statusId) : (chuaCat ? statusRate(chuaCat.id) : 70);
  const weightedSeats = sum(evScope, g => (g.headcount || 1) * rateOf(g) / 100), expectTables = Math.ceil(weightedSeats / spt);
  const tiers = cats('guestTier'), vip = tiers[0];
  const evChips = (sel) => guestEvents().map(e => `<span class="chip ${sel.includes(e.id) ? 'on' : ''}" data-ev="${e.id}">${esc(e.name)}</span>`).join('');
  const defaultEvs = guestEvents().filter(e => e.kind === 'main').map(e => e.id);
  const groupSel = (name, val) => `<select name="${name}">${catOpts('guestGroup', 'Nhóm…').map(o => `<option value="${o[0]}" ${o[0] === val ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  const quick = `<form class="quick-form" id="quickGuest">
    <div class="row"><input name="name" placeholder="Tên khách *" required style="grid-column:span 2">${groupSel('groupId', guestFilter.group && guestFilter.group !== '_' ? guestFilter.group : '')}<select name="headcount">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">Đi ${n} người</option>`).join('')}</select></div>
    <div class="row"><select name="tierId">${catOpts('guestTier', 'Mức…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><select name="channelId">${catOpts('guestChannel', 'Kênh mời…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><input name="phone" placeholder="SĐT"></div>
    <div class="row" style="grid-template-columns:1fr auto;align-items:center"><div class="chips" id="quickEv">${evChips(defaultEvs)}</div><button class="btn primary sm" type="submit">Lưu &amp; thêm tiếp</button></div>
  </form>
  <details style="margin-top:12px"><summary class="small muted" style="cursor:pointer">Dán cả danh sách (mỗi dòng 1 người)</summary>
    <form class="quick-form" id="bulkGuest" style="margin-top:8px">
      <div class="row">${groupSel('groupId', guestFilter.group && guestFilter.group !== '_' ? guestFilter.group : '')}<div class="chips" id="bulkEv">${evChips(defaultEvs)}</div></div>
      <textarea name="lines" rows="5" placeholder="Nguyễn Văn A&#10;Trần Thị B x2&#10;Lê C - 0912345678&#10;(x2 = đi 2 người; số điện thoại để cuối dòng)" style="border:1px solid var(--border-strong);border-radius:8px;padding:8px 10px;background:var(--bg);color:var(--ink);font-size:.84rem"></textarea>
      <div style="display:flex;justify-content:flex-end"><button class="btn primary sm" type="submit">Thêm tất cả</button></div>
    </form></details>`;
  const lbl = id => id ? catLabel(id) : '';
  const searchStr = g => { const hc = g.headcount || 1; return [g.name, g.phone, g.relationNote, lbl(g.groupId), lbl(guestOwnerId(g)), lbl(g.tierId), lbl(g.statusId), lbl(g.carerId), lbl(g.channelId), 'đi ' + hc, 'đi' + hc, hc + ' người'].filter(Boolean).join(' ').toLowerCase(); };
  // Lọc nhiều chiều (chốt 09/12/2026): mỗi cột của bảng là 1 hàng chip lọc, chip nào cũng kèm số đếm
  // tính theo CÁC BỘ LỌC CÒN LẠI đang bật, để biết trước bấm vào sẽ ra bao nhiêu người.
  const evIdSet = new Set(guestEvents().map(e => e.id));
  const nEvOf = g => (g.eventIds || []).filter(id => evIdSet.has(id)).length;
  const passes = (g, f) => {
    if (f.ev && !(g.eventIds || []).includes(f.ev)) return false;
    const n = nEvOf(g);
    if (f.evMin === 'none' ? n !== 0 : f.evMin && n < Number(f.evMin)) return false;
    if (f.owner && guestOwnerId(g) !== f.owner) return false;
    if (f.group && (f.group === '_' ? !ungrouped(g) : g.groupId !== f.group)) return false;
    if (f.invited === 'yes' && !g.invited) return false;
    if (f.invited === 'no' && g.invited) return false;
    if (f.tier && (f.tier === 'none' ? !!g.tierId : g.tierId !== f.tier)) return false;
    if (f.status && (f.status === 'none' ? !!g.statusId : g.statusId !== f.status)) return false;
    const hc = g.headcount || 1;
    if (f.hc && (f.hc === '3' ? hc < 3 : hc !== Number(f.hc))) return false;
    if (f.q && !searchStr(g).includes(f.q)) return false;
    return true;
  };
  const countIf = (key, val) => guests.filter(g => passes(g, { ...guestFilter, [key]: val })).length;
  const filtered = guests.filter(g => passes(g, guestFilter));
  const activeKeys = ['ev', 'evMin', 'owner', 'group', 'invited', 'tier', 'status', 'hc'].filter(k => guestFilter[k]);
  const forceOpen = !!(guestFilter.q || activeKeys.length);
  const fRow = (label, key, items, wide) => `<div class="fbar-row${wide ? ' wide' : ''}"><span class="fbar-lbl">${esc(label)}</span><div class="chips">${items.map(it => it.sep ? '<span class="fbar-sep"></span>' : `<span class="chip ${(guestFilter[key] || '') === it.v ? 'on' : ''} ${countIf(key, it.v) ? '' : 'faint'}" data-f="${key}" data-fv="${esc(it.v)}">${esc(it.t)} <b>${countIf(key, it.v)}</b></span>`).join('')}</div></div>`;
  const someNull = (field) => guests.some(g => !g[field]);
  const filterBar = `<div class="fbar">
    ${fRow('Mời dự', 'ev', [{ v: '', t: 'Tất cả' }, ...guestEvents().map(e => ({ v: e.id, t: e.name }))], true)}
    ${fRow('Số lễ dự', 'evMin', [{ v: '', t: 'Tất cả' }, { v: '2', t: 'Từ 2 lễ' }, { v: '3', t: 'Từ 3 lễ' }, { v: '4', t: 'Từ 4 lễ' }, { v: 'none', t: 'Chưa chọn lễ' }])}
    ${fRow('Khách của', 'owner', [{ v: '', t: 'Mọi người' }, ...cats('guestOwner').map(c => ({ v: c.id, t: c.label }))])}
    ${fRow('Đã mời', 'invited', [{ v: '', t: 'Tất cả' }, { v: 'yes', t: 'Đã mời' }, { v: 'no', t: 'Chưa mời' }])}
    ${fRow('Xác nhận', 'status', [{ v: '', t: 'Tất cả' }, ...cats('guestStatus').map(c => ({ v: c.id, t: c.label })), ...(someNull('statusId') ? [{ v: 'none', t: 'Chưa đặt' }] : [])])}
    ${fRow('Mức', 'tier', [{ v: '', t: 'Tất cả' }, ...tiers.map(c => ({ v: c.id, t: c.label })), ...(someNull('tierId') ? [{ v: 'none', t: 'Chưa đặt' }] : [])])}
    ${fRow('Đi mấy người', 'hc', [{ v: '', t: 'Tất cả' }, { v: '1', t: 'Đi 1' }, { v: '2', t: 'Đi 2' }, { v: '3', t: 'Đi 3+' }])}
  </div>`;
  const fSeats = sum(filtered, g => g.headcount || 1);
  const fSummary = `<div class="fbar-sum small">Đang xem <b>${filtered.length}</b> khách · <b>${fSeats}</b> suất${activeKeys.length || guestFilter.q ? ` <button class="btn ghost sm" id="clearF">Xoá lọc</button>` : ''}</div>`;
  const opt = (group, val) => catOpts(group, '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (val || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('');
  const evToggles = g => { const on = g.eventIds || []; return guestEvents().map(e => `<span class="chip ${on.includes(e.id) ? 'on' : ''}" data-ev-toggle="${e.id}">${esc(e.name)}</span>`).join(''); };
  const carerSel = g => `<select class="cell-sel" data-cell="carerId">${opt('assignee', g.carerId)}</select>`;
  const tierPill = g => { const c = catById(g.tierId); const i = c ? tiers.indexOf(c) : -1; return `<span class="pill ${i === 0 ? 'accent' : i === 1 ? 'ok' : 'neutral'} clickable-pill" data-cycle-tier title="Bấm để đổi mức">${c ? esc(c.label) : '—'}</span>`; };
  const guestTr = g => `<tr data-g="${g.id}"><td class="clickable" data-edit title="Bấm tên để sửa đầy đủ / thêm ghi chú">${esc(g.name)}${g.phone ? `<div class="sub">${esc(g.phone)}</div>` : ''}<div class="sub grp-sub">${esc(lbl(g.groupId) || 'chưa phân nhóm')}${guestOwnerId(g) ? ' · ' + esc(lbl(guestOwnerId(g))) : ''}${g.relationNote ? ' · ' + esc(g.relationNote) : ''}</div></td><td class="n"><span class="hc"><button class="btn icon-btn" data-hc="-1">−</button><b class="num">${g.headcount || 1}</b><button class="btn icon-btn" data-hc="1">+</button></span></td><td><div class="chips ev-cell">${evToggles(g)}</div></td><td><span class="tick ${g.invited ? 'on' : ''}" data-inv title="Bấm để đổi">${g.invited ? '✓' : ''}</span></td><td>${tierPill(g)}</td><td>${carerSel(g)}</td><td class="n"><button class="btn icon-btn" data-del-guest title="Xoá khách này">✕</button></td></tr>`;
  const bucket = new Map(); groups.forEach(c => bucket.set(c.id, [])); bucket.set('_', []);
  filtered.forEach(g => bucket.get(ungrouped(g) ? '_' : g.groupId).push(g));
  const section = (key, label, sub, expected) => {
    const list = bucket.get(key) || [], n = list.length;
    if (!n) return '';
    const open = forceOpen || !guestUI.collapsed.has(key);
    const short = expected && n < expected;
    const body = open ? `<div class="table-wrap"><table class="tbl guest-tbl"><thead><tr><th>Tên · nhóm</th><th class="n">Đi</th><th>Mời dự</th><th>Đã mời</th><th>Mức</th><th>Người care</th><th></th></tr></thead><tbody>${list.map(guestTr).join('')}</tbody></table></div>` : '';
    return `<div class="g-sect" data-sect="${key}"><div class="g-head ${open ? '' : 'collapsed'}" data-collapse="${key}"><div class="g-head-l"><i class="g-caret">${open ? '▾' : '▸'}</i><span class="g-head-name">${esc(label)}</span>${sub ? `<span class="g-head-sub">${esc(sub)}</span>` : ''}</div><span class="g-count ${short ? 'short' : ''}">${n}${expected ? ' / ' + expected : ''}</span></div>${body}</div>`;
  };
  let listHTML = groups.map(c => section(c.id, c.label, c.parentId ? catLabel(c.parentId) : '', c.expected || 0)).join('') + section('_', 'Chưa phân nhóm', '', 0);
  if (!guests.length) listHTML = '<div class="empty">Chưa có khách. Dùng "Thêm nhanh" ở trên hoặc dán cả danh sách.</div>';
  else if (!filtered.length) listHTML = '<div class="empty">Không có khách khớp bộ lọc.</div>';
  const jumpCount = g => guests.filter(x => x.groupId === g.id).length;
  const ungroupedCount = guests.filter(ungrouped).length;
  const jumpChips = `<div class="chips grp-jump" id="grpJump"><span class="chip ${!guestFilter.group ? 'on' : ''}" data-gjump="">Tất cả <b>${guests.length}</b></span>${groups.map(c => `<span class="chip ${guestFilter.group === c.id ? 'on' : ''} ${jumpCount(c) ? '' : 'faint'}" data-gjump="${c.id}">${esc(c.label)} <b>${jumpCount(c)}</b></span>`).join('')}${ungroupedCount ? `<span class="chip ${guestFilter.group === '_' ? 'on' : ''}" data-gjump="_">Chưa nhóm <b>${ungroupedCount}</b></span>` : ''}</div>`;
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Khách mời</h1><p>Khách gom theo nhóm, hiện đầy đủ chi tiết. Bấm chip nhóm bên dưới để xem nhanh một nhóm. Bấm tên khách để sửa đầy đủ.</p></div></div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">${guestFilter.ev ? 'Mời dự ' + esc(evById(guestFilter.ev)?.name || '') : 'Đã nhập / dự kiến'}</div><div class="v num">${evScope.length}${!guestFilter.ev ? `<small>/${expectedTotal}</small>` : ''}</div><div class="d">${guestFilter.ev ? seats + ' suất' : expectedTotal > guests.length ? `còn thiếu ${expectedTotal - guests.length}` : 'đủ theo dự kiến'}</div></div>
      <div class="stat-card"><div class="k">Đã mời</div><div class="v num">${invited.length}</div><div class="d">${evScope.length - invited.length} chưa mời</div></div>
      <div class="stat-card"><div class="k">Xác nhận đi</div><div class="v num ok">${confirmed.length}</div><div class="d">${sum(confirmed, g => g.headcount || 1)} suất đã xác nhận</div></div>
      <div class="stat-card"><div class="k">Số mâm tối đa</div><div class="v num">${Math.ceil(seats / spt)}</div><div class="d">${seats} suất nếu đi hết</div></div>
      <div class="stat-card"><div class="k">Số mâm dự kiến (theo tỉ lệ đi)</div><div class="v num accent">${expectTables}</div><div class="d">${Math.round(weightedSeats)} suất kỳ vọng · chỉnh tỉ lệ ở Cài đặt</div></div>
    </div>
    <div class="card"><div class="card-head"><h3>Thêm nhanh</h3></div><div class="card-body pad">${quick}</div></div>
    <div class="toolbar"><div class="search"><svg class="icon" viewBox="0 0 24 24" style="width:16px;height:16px"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="gq" placeholder="Tìm: tên, SĐT, nhóm, mức (thân), đi 2…" value="${esc(guestFilter.q)}"></div>
      </div>
    ${filterBar}
    <div class="jump-label small faint">Nhảy nhanh tới nhóm:</div>
    ${jumpChips}
    ${fSummary}
    <div class="g-list">${listHTML}</div></section>`;
  const keepFocus = (id) => { const i = document.getElementById(id); if (i) { i.focus(); i.setSelectionRange?.(i.value.length, i.value.length); } };
  const qf = document.getElementById('quickGuest');
  qf.querySelectorAll('#quickEv .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  qf.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(qf); const name = fd.get('name').trim(); if (!name) return;
    state.guests.push({ id: uid(), name, groupId: fd.get('groupId') || null, headcount: Number(fd.get('headcount')) || 1, tierId: fd.get('tierId') || null, channelId: fd.get('channelId') || null, phone: fd.get('phone').trim(), eventIds: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev), invited: false, statusId: null, carerId: null, table: '', relationNote: '' });
    const keep = { groupId: fd.get('groupId'), tierId: fd.get('tierId'), channelId: fd.get('channelId'), evs: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev) };
    save(); renderGuests(); toast(`Đã thêm ${name}`);
    const nf = document.getElementById('quickGuest'); if (nf) { nf.groupId.value = keep.groupId; nf.tierId.value = keep.tierId; nf.channelId.value = keep.channelId; nf.querySelectorAll('#quickEv .chip').forEach(c => c.classList.toggle('on', keep.evs.includes(c.dataset.ev))); nf.name.focus(); }
  };
  const bf = document.getElementById('bulkGuest');
  bf.querySelectorAll('#bulkEv .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  bf.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(bf); const evs = [...bf.querySelectorAll('#bulkEv .chip.on')].map(c => c.dataset.ev);
    const items = fd.get('lines').split(/\n/).map(parseGuestLine).filter(Boolean); if (!items.length) return;
    const added = items.map(it => ({ id: uid(), name: it.name, groupId: fd.get('groupId') || null, headcount: it.headcount, phone: it.phone, tierId: null, channelId: null, eventIds: evs, invited: false, statusId: null, carerId: null, table: '', relationNote: '' }));
    state.guests.push(...added); save(); renderGuests();
    toast(`Đã thêm ${added.length} khách`, () => { state.guests = state.guests.filter(g => !added.includes(g)); });
  };
  document.getElementById('gq').oninput = e => { guestFilter.q = e.target.value.trim().toLowerCase(); renderGuests(); keepFocus('gq'); };
  view().querySelectorAll('[data-f]').forEach(c => c.onclick = () => { const k = c.dataset.f, v = c.dataset.fv; guestFilter[k] = guestFilter[k] === v ? '' : v; renderGuests(); });
  view().querySelectorAll('[data-gjump]').forEach(c => c.onclick = () => { guestFilter.group = guestFilter.group === c.dataset.gjump ? '' : c.dataset.gjump; renderGuests(); });
  document.getElementById('clearF')?.addEventListener('click', () => { Object.assign(guestFilter, { q: '', owner: '', group: '', ev: '', evMin: '', invited: '', tier: '', status: '', hc: '' }); renderGuests(); });
  view().querySelectorAll('[data-collapse]').forEach(h => h.onclick = () => { const k = h.dataset.collapse; if (guestUI.collapsed.has(k)) guestUI.collapsed.delete(k); else guestUI.collapsed.add(k); renderGuests(); });
  view().querySelectorAll('tbody tr[data-g]').forEach(el => {
    const g = state.guests.find(x => x.id === el.dataset.g);
    el.querySelector('[data-edit]')?.addEventListener('click', () => guestForm(g));
    el.querySelector('[data-inv]')?.addEventListener('click', () => { g.invited = !g.invited; if (g.invited) g.invitedAt = todayISO(); save(); renderGuests(); if (g.invited) toast(`Đã mời ${g.name}`, () => { g.invited = false; }); });
    el.querySelector('[data-del-guest]')?.addEventListener('click', () => removeWithUndo(state.guests, g.id, g.name));
    el.querySelector('[data-cycle-tier]')?.addEventListener('click', () => { const i = tiers.findIndex(c => c.id === g.tierId); g.tierId = tiers[(i + 1) % tiers.length]?.id || null; save(); renderGuests(); });
    el.querySelectorAll('[data-hc]').forEach(b => b.onclick = () => { g.headcount = Math.max(1, (g.headcount || 1) + Number(b.dataset.hc)); save(); renderGuests(); });
    el.querySelectorAll('[data-cell]').forEach(i => i.onchange = () => { const f = i.dataset.cell; g[f] = i.tagName === 'SELECT' ? (i.value || null) : i.value.trim(); save(); if (f === 'statusId') renderGuests(); });
    el.querySelectorAll('[data-ev-toggle]').forEach(c => c.onclick = () => { const id = c.dataset.evToggle, list = g.eventIds = g.eventIds || [], i = list.indexOf(id); if (i < 0) list.push(id); else list.splice(i, 1); c.classList.toggle('on', i < 0); save(); if (guestFilter.ev) renderGuests(); });
  });
}
function renderSettings() {
  const groupsDef = [
    ['guestGroup', 'Nhóm khách (kèm số dự kiến, thuộc khách của ai)'], ['guestOwner', 'Khách của ai'], ['guestChannel', 'Kênh mời'], ['guestTier', 'Mức quan tâm khách'], ['guestStatus', 'Trạng thái xác nhận'],
    ['assignee', 'Người phụ trách / người care'], ['expenseCategory', 'Hạng mục chi'], ['vendor', 'Nhà cung cấp (tên · SĐT)'],
  ];
  const block = ([g, title]) => {
    const rows = cats(g).map((c, i, arr) => `<div class="cat-row" data-cat="${c.id}"><span class="lbl">${esc(c.label)}</span><span class="extra">${g === 'guestGroup' ? `${esc(c.parentId ? catLabel(c.parentId) : '')} · dự kiến ${c.expected || 0}` : g === 'guestStatus' ? `tỉ lệ đi ${statusRate(c.id)}%` : g === 'vendor' ? esc(c.phone || '') : ''}</span><button class="btn icon-btn" data-up ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn icon-btn" data-down ${i === arr.length - 1 ? 'disabled' : ''}>↓</button><button class="btn icon-btn" data-ren>✎</button><button class="btn icon-btn" data-del>✕</button></div>`).join('');
    const extra = g === 'guestGroup' ? `<select data-f="parentId">${catOpts('guestOwner', 'Khách của…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><input class="narrow" type="number" data-f="expected" placeholder="Dự kiến" min="0">` : g === 'vendor' ? `<input class="narrow" data-f="phone" placeholder="SĐT">` : g === 'guestStatus' ? `<input class="narrow" type="number" data-f="rate" placeholder="% đi" min="0" max="100">` : '';
    return `<div class="card" data-group="${g}"><div class="card-head"><h3>${title}</h3></div><div class="cat-list">${rows || '<div class="empty">Trống</div>'}</div><div class="cat-add"><input data-f="label" placeholder="Thêm mới… (Enter)">${extra}<button class="btn sm" data-add>+</button></div></div>`;
  };
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Cài đặt</h1><p>Mọi danh mục đều thêm / sửa / xoá / sắp xếp được. Xoá có Hoàn tác vài giây.</p></div></div>
    <div class="settings-grid">
      <div class="card"><div class="card-head"><h3>Chung</h3></div><div class="card-body pad form-grid">
        ${F.text('coupleName', 'Tên hiển thị', state.settings.coupleName, '', 'full')}
        ${F.num('totalBudget', 'Ngân sách tổng (₫)', state.settings.totalBudget)}
        ${F.num('seatsPerTable', 'Người / mâm', state.settings.seatsPerTable)}
        <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="saveSettings">Lưu</button></div>
      </div></div>
      <div class="card"><div class="card-head"><h3>Dữ liệu</h3></div><div class="card-body pad" style="display:flex;flex-direction:column;gap:10px">
        <div class="small muted">Dữ liệu chỉ nằm trên máy này. Sao lưu ra file để giữ bản thứ 2 hoặc chuyển máy.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="backup">Sao lưu (tải file)</button><label class="btn sm" style="cursor:pointer">Nhập lại từ file<input type="file" id="restore" accept="application/json" hidden></label><button class="btn sm danger ghost" id="wipe">Xoá toàn bộ</button></div>
        <div class="small faint" id="lastBackup">${state.settings.lastBackup ? 'Sao lưu lần cuối: ' + state.settings.lastBackup : 'Chưa sao lưu lần nào.'}</div>
      </div></div>
      <div class="card"><div class="card-head"><h3>Google Sheet</h3></div><div class="card-body pad" style="display:flex;flex-direction:column;gap:10px">
        <div class="small muted">Bấm "Lưu lên Google Sheet" là app ghi đè toàn bộ 5 tab (Phong bì · Khách mời · Việc · Chi phí · Ghi chú) vào file Sheet này — bản chụp mới nhất, không mất khi đổi máy / xoá trình duyệt. Chỉ chạy khi mở app trong claude.ai (có kết nối Google Sheets); mở chỗ khác thì tải file CSV thay thế.</div>
        ${F.text('sheetId', 'Mã Google Sheet (phần giữa /d/ và /edit trong link)', state.settings.sheetId || '', '', 'full')}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm primary" id="sheetSync">Lưu lên Google Sheet</button><a class="btn sm ghost" id="sheetOpen" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${esc(state.settings.sheetId || '')}/edit">Mở file Sheet</a><button class="btn sm ghost" id="csvAll">Tải 5 file CSV</button></div>
        <div class="small faint">${state.settings.lastSheetSync ? 'Lưu lên Sheet lần cuối: ' + esc(state.settings.lastSheetSync) : 'Chưa lưu lên Sheet lần nào.'}</div>
      </div></div>
      ${groupsDef.map(block).join('')}
    </div></section>`;
  document.getElementById('saveSettings').onclick = () => { const p = view(); state.settings.coupleName = p.querySelector('[name=coupleName]').value.trim(); state.settings.totalBudget = Number(p.querySelector('[name=totalBudget]').value) || 0; state.settings.seatsPerTable = Math.max(1, Number(p.querySelector('[name=seatsPerTable]').value) || 10); save(); render(); toast('Đã lưu cài đặt'); };
  document.getElementById('backup').onclick = backup;
  document.getElementById('sheetSync').onclick = ev => { state.settings.sheetId = view().querySelector('[name=sheetId]').value.trim(); save(); syncToSheet(ev.target); };
  document.getElementById('csvAll').onclick = exportCSVs;
  view().querySelector('[name=sheetId]').onchange = ev => { state.settings.sheetId = ev.target.value.trim(); save(); document.getElementById('sheetOpen').href = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(state.settings.sheetId) + '/edit'; };
  document.getElementById('restore').onchange = restore;
  document.getElementById('wipe').onclick = () => askConfirm('Xoá TOÀN BỘ dữ liệu trên máy này? Hãy sao lưu trước. Không hoàn tác được.', () => { state = seedState(); save(); render(); });
  view().querySelectorAll('[data-group]').forEach(card => {
    const g = card.dataset.group;
    const add = () => {
      const lbl = card.querySelector('[data-f=label]').value.trim(); if (!lbl) return;
      const c = { id: uid(), group: g, label: lbl, order: cats(g).length };
      if (g === 'guestGroup') { c.parentId = card.querySelector('[data-f=parentId]').value || null; c.expected = Number(card.querySelector('[data-f=expected]').value) || 0; }
      if (g === 'vendor') c.phone = card.querySelector('[data-f=phone]').value.trim();
      if (g === 'guestStatus') { const rv = card.querySelector('[data-f=rate]').value; if (rv !== '') c.rate = Math.max(0, Math.min(100, Number(rv) || 0)); }
      state.categories.push(c); save(); renderSettings();
    };
    card.querySelector('[data-add]').onclick = add;
    card.querySelector('[data-f=label]').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    card.querySelectorAll('[data-cat]').forEach(row => {
      const c = catById(row.dataset.cat);
      row.querySelector('[data-del]').onclick = () => removeWithUndo(state.categories, c.id, c.label);
      row.querySelector('[data-ren]').onclick = () => {
        askPrompt('Tên mới', c.label, nl => {
          if (nl.trim()) c.label = nl.trim();
          if (g === 'guestGroup') { askPrompt('Số khách dự kiến', c.expected || 0, ex => { c.expected = Number(ex) || 0; save(); renderSettings(); }, { type: 'number' }); }
          else if (g === 'guestStatus') { askPrompt('Tỉ lệ đi (%) của trạng thái này', c.rate ?? defaultRate(c.label), rv => { c.rate = Math.max(0, Math.min(100, Number(rv) || 0)); save(); renderSettings(); }, { type: 'number' }); }
          else if (g === 'vendor') { askPrompt('SĐT / liên hệ', c.phone || '', ph => { c.phone = ph.trim(); save(); renderSettings(); }); }
          else { save(); renderSettings(); }
        });
      };
      const move = dir => { const list = cats(g); const i = list.indexOf(c); const j = i + dir; if (j < 0 || j >= list.length) return; list.forEach((x, k) => x.order = k); list[i].order = j; list[j].order = i; save(); renderSettings(); };
      row.querySelector('[data-up]').onclick = () => move(-1);
      row.querySelector('[data-down]').onclick = () => move(1);
    });
  });
}

// ---------- Backup / restore / export ----------
async function download(name, text, type = 'application/json') {
  // Trong claude.ai, trang không tự tải file được (sandbox chặn) → phải xin qua capability "downloads"; chỗ khác dùng link tải thường.
  try { if (window.claude && typeof claude.use === 'function') { const dl = await claude.use('downloads'); if (dl) { await dl.save({ filename: name, data: text }); return; } } }
  catch (e) { if (e && e.code === 'not_granted') { toast('Bạn đã tắt quyền tải file cho trang này.'); return; } console.warn('downloads', e); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function backup() { state.settings.lastBackup = new Date().toLocaleString('vi-VN'); save(); download(`wedding-plan-${todayISO()}.json`, JSON.stringify(state, null, 2)); render(); }
function restore(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.events || !d.categories) throw new Error('Không đúng định dạng'); askConfirm('Thay toàn bộ dữ liệu hiện tại bằng file này?', () => { state = d; save(); render(); toast('Đã nhập dữ liệu'); }, { okLabel: 'Thay dữ liệu' }); } catch (err) { toast('Không đọc được file: ' + err.message); } };
  r.readAsText(f);
}
function exportSummary() {
  const lines = ['WEDDING PLAN — TỔNG KẾT ' + fmtD(todayISO(), true), '', '== VIỆC ĐÃ LÀM =='];
  state.tasks.filter(t => t.progress >= 100).forEach(t => lines.push(`${fmtD(t.doneAt, true)}\t${t.title}\t${t.eventId ? evById(t.eventId)?.name || '' : 'Chung'}\t${t.assigneeId ? catLabel(t.assigneeId) : ''}`));
  lines.push('', '== CHI PHÍ ==', 'Sản phẩm/dịch vụ\tHạng mục\tNhà cung cấp\tDự kiến\tĐã trả');
  state.expenses.forEach(e => lines.push(`${e.title}\t${catLabel(e.categoryId)}\t${e.vendorId ? catLabel(e.vendorId) : ''}\t${e.planned || 0}\t${expPaid(e)}`));
  lines.push('', '== KHÁCH MỜI ==', 'Tên\tKhách của\tNhóm\tSố người\tĐã mời\tXác nhận\tMức\tBàn');
  state.guests.forEach(g => lines.push(`${g.name}\t${catLabel(guestOwnerId(g))}\t${catLabel(g.groupId)}\t${g.headcount || 1}\t${g.invited ? 'x' : ''}\t${g.statusId ? catLabel(g.statusId) : ''}\t${g.tierId ? catLabel(g.tierId) : ''}\t${g.table || ''}`));
  lines.push('', '== PHONG BÌ ==', 'Người gửi\tHình thức\tCủa\tGiá trị\tGhi chú');
  (state.envelopes || []).forEach(e => lines.push(`${e.name}\t${envMethodLabel(e.method)}\t${envSideLabel(e.side)}\t${e.amount || 0}\t${e.note || ''}`));
  download(`wedding-plan-tong-ket-${todayISO()}.tsv`, lines.join('\n'), 'text/tab-separated-values');
}

// ---------- Ghi chú ở Tổng quan (chốt 15/12/2026) ----------
// 2 loại: (1) ghi chú THÊM tự gõ ở đây (state.notes), (2) ghi chú LẤY từ việc trong các sự kiện (task.note) + ghi chú của sự kiện (event.note).
function notesCardHTML() {
  // Chốt 15/12/2026: 2 khu cạnh nhau, gọn — trái: ghi chú lấy từ việc trong sự kiện; phải: ghi chú anh thêm riêng.
  const notes = [...(state.notes || [])].sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''));
  const own = notes.map(n => `<div class="note-row" data-note="${n.id}"><input class="note-text" value="${esc(n.text)}" data-note-text><span class="meta">${n.createdAt ? fmtDs(n.createdAt.slice(0, 10)) : ''}</span><button class="btn icon-btn" data-note-del title="Xoá">✕</button></div>`).join('');
  const groups = [...sortedEvents().map(e => ({ ev: e, tasks: state.tasks.filter(t => t.eventId === e.id && (t.note || '').trim()) })), { ev: null, tasks: state.tasks.filter(t => !t.eventId && (t.note || '').trim()) }];
  let fromTasks = '', nTask = 0;
  groups.forEach(({ ev, tasks }) => {
    const evNote = ev && (ev.note || '').trim();
    if (!tasks.length && !evNote) return;
    fromTasks += `<div class="note-grp">${esc(ev ? ev.name : 'Việc chung')}</div>`;
    if (evNote) fromTasks += `<div class="note-row src" data-go-plan><span class="body"><b>Sự kiện</b> — ${esc(evNote)}</span></div>`;
    tasks.forEach(t => { nTask++; fromTasks += `<div class="note-row src" data-go-plan title="${esc(t.title)} · hạn ${fmtD(taskDeadline(t))} · ${t.progress || 0}%"><span class="body"><b>${esc(t.title)}</b> — ${esc(t.note.trim())}</span><span class="meta">${fmtDs(taskDeadline(t))}</span></div>`; });
  });
  return `<div class="cols-eq notes-2">
    <div class="card"><div class="card-head"><h3>Ghi chú từ việc trong sự kiện</h3><span class="small faint">${nTask} việc có ghi chú · bấm để mở Kế hoạch</span></div>
      <div class="card-body">${fromTasks || '<div class="empty">Chưa có. Ghi chú viết ở dòng việc trong Kế hoạch sẽ tự hiện ở đây.</div>'}</div></div>
    <div class="card"><div class="card-head"><h3>Ghi chú riêng</h3><span class="small faint">${notes.length} ghi chú</span></div>
      <form class="ov-quickadd" id="noteAdd"><span class="plus">+</span><input name="ntext" autocomplete="off" placeholder="Thêm ghi chú… (Enter)"></form>
      <div class="card-body">${own || '<div class="empty">Chưa có ghi chú riêng.</div>'}</div></div>
  </div>`;
}
function bindNotesCard(root) {
  const f = root.querySelector('#noteAdd');
  if (f) f.onsubmit = e => { e.preventDefault(); const v = f.ntext.value.trim(); if (!v) return; state.notes = state.notes || []; state.notes.push({ id: uid(), text: v, createdAt: new Date().toISOString() }); save(); renderOverview(); toast('Đã thêm ghi chú'); root.querySelector('#noteAdd input')?.focus(); };
  root.querySelectorAll('[data-note]').forEach(row => {
    const n = state.notes.find(x => x.id === row.dataset.note); if (!n) return;
    row.querySelector('[data-note-text]').onchange = ev => { n.text = ev.target.value.trim(); save(); };
    row.querySelector('[data-note-del]').onclick = () => { removeWithUndo(state.notes, n.id, 'ghi chú'); };
  });
  root.querySelectorAll('[data-go-plan]').forEach(el => el.onclick = () => { location.hash = '#/plan'; });
}

// ---------- Kiểm phong bì (chốt 15/12/2026) ----------
// Dùng sau cưới: ghi tên người gửi, hình thức (phong bì / chuyển khoản / trao vàng), giá trị, ghi chú, của vợ hay chồng.
let envFilter = { q: '', method: '', side: '' };
let envLast = { method: 'phong_bi', side: 'chong' };
const parseMoney = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
function renderEnvelopes() {
  const all = [...(state.envelopes || [])].sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''));
  const q = envFilter.q.toLowerCase();
  const list = all.filter(e => (!q || (e.name || '').toLowerCase().includes(q) || (e.note || '').toLowerCase().includes(q)) && (!envFilter.method || e.method === envFilter.method) && (!envFilter.side || e.side === envFilter.side));
  const total = sum(all, e => e.amount), fTotal = sum(list, e => e.amount);
  const byM = ENV_METHODS.map(([k, l]) => ({ k, l, n: all.filter(e => e.method === k).length, v: sum(all.filter(e => e.method === k), e => e.amount) }));
  const byS = ENV_SIDES.map(([k, l]) => ({ k, l, n: all.filter(e => e.side === k).length, v: sum(all.filter(e => e.side === k), e => e.amount) }));
  const opts = (arr, cur) => arr.map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const rows = list.map(e => `<tr data-env="${e.id}">
      <td><input class="cell-in" value="${esc(e.name)}" data-ef="name" placeholder="Tên"></td>
      <td><select class="cell-sel" data-ef="method">${opts(ENV_METHODS, e.method)}</select></td>
      <td><select class="cell-sel" data-ef="side">${opts(ENV_SIDES, e.side)}</select></td>
      <td class="n"><input class="cell-in amt" inputmode="numeric" value="${e.amount ? Number(e.amount).toLocaleString('vi-VN') : ''}" data-ef="amount" placeholder="0"></td>
      <td><input class="cell-in" value="${esc(e.note || '')}" data-ef="note" placeholder="Ghi chú"></td>
      <td class="sub">${e.createdAt ? fmtDs(e.createdAt.slice(0, 10)) : ''}</td>
      <td><button class="btn icon-btn" data-env-del title="Xoá">✕</button></td></tr>`).join('');
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Kiểm phong bì</h1><p>Sau cưới ghi từng người: tên, hình thức gửi, giá trị, của vợ hay chồng. Bấm "Lưu lên Google Sheet" để giữ bản ngoài máy.</p></div>
      <div class="actions"><button class="btn sm" id="envSheet">Lưu lên Google Sheet</button><button class="btn sm ghost" id="envCsv">Tải file CSV</button></div></div>
    <div class="stat-grid env-sum">
      <div class="stat-card"><div class="k">Tổng mừng cưới</div><div class="v big accent num">${fmtMoney(total)}</div><div class="d">${all.length} lượt</div></div>
      ${byM.filter(m => m.k !== 'khac' || m.n).map(m => `<div class="stat-card"><div class="k">${esc(m.l)}</div><div class="v num">${fmtMoney(m.v)}</div><div class="d">${m.n} lượt</div></div>`).join('')}
      ${byS.map(s => `<div class="stat-card"><div class="k">Khách của ${esc(s.l).toLowerCase()}</div><div class="v num">${fmtMoney(s.v)}</div><div class="d">${s.n} lượt · ${total ? Math.round(s.v / total * 100) : 0}%</div></div>`).join('')}
    </div>
    <div class="card"><div class="card-head"><h3>Ghi phong bì mới</h3><span class="small faint">Enter ở ô nào cũng thêm được · hình thức & vợ/chồng giữ nguyên lựa chọn trước để nhập liên tục</span></div>
      <form class="env-form" id="envAdd">
        <div class="field wide"><label>Tên người gửi</label><input data-ef="name" autocomplete="off" placeholder="VD: Cô Lan (hàng xóm)"></div>
        <div class="field"><label>Hình thức</label><select data-ef="method">${opts(ENV_METHODS, envLast.method)}</select></div>
        <div class="field"><label>Của</label><select data-ef="side">${opts(ENV_SIDES, envLast.side)}</select></div>
        <div class="field"><label>Giá trị (₫)</label><input data-ef="amount" inputmode="numeric" placeholder="500.000"></div>
        <div class="field wide"><label>Ghi chú</label><input data-ef="note" autocomplete="off" placeholder="VD: 1 chỉ vàng SJC, gửi qua mẹ…"></div>
        <button class="btn primary" type="submit">+ Thêm</button>
      </form></div>
    <div class="toolbar"><div class="search"><svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="envQ" value="${esc(envFilter.q)}" placeholder="Tìm tên / ghi chú…"></div>
      <div class="chips">${[['', 'Tất cả'], ...ENV_METHODS].map(([k, l]) => `<span class="chip ${envFilter.method === k ? 'on' : ''}" data-fm="${k}">${esc(l)}</span>`).join('')}</div>
      <div class="chips">${[['', 'Vợ + chồng'], ...ENV_SIDES].map(([k, l]) => `<span class="chip ${envFilter.side === k ? 'on' : ''}" data-fs="${k}">${esc(l)}</span>`).join('')}</div></div>
    <div class="table-wrap"><table class="tbl env-tbl"><thead><tr><th>Người gửi</th><th>Hình thức</th><th>Của</th><th class="n">Giá trị</th><th>Ghi chú</th><th>Ngày</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7" class="empty">${all.length ? 'Không có dòng nào khớp bộ lọc.' : 'Chưa ghi phong bì nào.'}</td></tr>`}</tbody>
      <tfoot><tr><td colspan="3">${list.length === all.length ? 'Tổng cộng' : `Theo lọc (${list.length}/${all.length})`}</td><td class="n num">${fmtMoney(fTotal)}</td><td colspan="3" class="sync-line">${state.settings.lastSheetSync ? 'Đã lưu lên Google Sheet lúc <b>' + esc(state.settings.lastSheetSync) + '</b>' : 'Chưa lưu lên Google Sheet lần nào.'}</td></tr></tfoot></table></div></section>`;
  const root = view();
  const form = root.querySelector('#envAdd');
  form.onsubmit = e => {
    e.preventDefault();
    const g = k => form.querySelector(`[data-ef=${k}]`);
    const name = g('name').value.trim(); if (!name) { g('name').focus(); return; }
    envLast = { method: g('method').value, side: g('side').value };
    state.envelopes = state.envelopes || [];
    state.envelopes.push({ id: uid(), name, method: envLast.method, side: envLast.side, amount: parseMoney(g('amount').value), note: g('note').value.trim(), createdAt: new Date().toISOString() });
    save(); renderEnvelopes(); toast('Đã ghi ' + name); view().querySelector('#envAdd [data-ef=name]')?.focus();
  };
  root.querySelector('#envQ').oninput = ev => { envFilter.q = ev.target.value; renderEnvelopes(); const i = view().querySelector('#envQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
  root.querySelectorAll('[data-fm]').forEach(c => c.onclick = () => { envFilter.method = c.dataset.fm; renderEnvelopes(); });
  root.querySelectorAll('[data-fs]').forEach(c => c.onclick = () => { envFilter.side = c.dataset.fs; renderEnvelopes(); });
  root.querySelectorAll('[data-env]').forEach(tr => {
    const e = state.envelopes.find(x => x.id === tr.dataset.env); if (!e) return;
    tr.querySelectorAll('[data-ef]').forEach(i => i.onchange = () => { const f = i.dataset.ef; e[f] = f === 'amount' ? parseMoney(i.value) : i.value.trim(); save(); if (f !== 'name' && f !== 'note') renderEnvelopes(); });
    tr.querySelector('[data-env-del]').onclick = () => removeWithUndo(state.envelopes, e.id, e.name);
  });
  root.querySelector('#envSheet').onclick = ev => syncToSheet(ev.target);
  root.querySelector('#envCsv').onclick = () => { const rows = sheetTabs()['Phong bì']; download(`phong-bi-${todayISO()}.csv`, '﻿' + rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv'); };
}

// ---------- Lưu lên Google Sheet (chốt 15/12/2026) ----------
// Chạy qua kết nối Google Sheets của claude.ai (capability mcp) khi mở app trong claude.ai. Mở ở chỗ khác → không có kết nối, tự tải CSV thay thế.
function sheetTabs() {
  const envs = [...(state.envelopes || [])].sort((x, y) => (x.createdAt || '').localeCompare(y.createdAt || ''));
  return {
    'Phong bì': [['Người gửi', 'Hình thức', 'Của', 'Giá trị (₫)', 'Ghi chú', 'Ngày ghi'], ...envs.map(e => [e.name || '', envMethodLabel(e.method), envSideLabel(e.side), Number(e.amount) || 0, e.note || '', e.createdAt ? e.createdAt.slice(0, 10) : ''])],
    'Khách mời': [['Tên', 'SĐT', 'Khách của', 'Nhóm', 'Số người', 'Mời dự', 'Kênh mời', 'Đã mời', 'Xác nhận', 'Mức', 'Bàn', 'Ghi chú'], ...state.guests.map(g => [g.name || '', g.phone || '', catLabel(guestOwnerId(g)), catLabel(g.groupId), g.headcount || 1, (g.eventIds || []).map(id => evById(id)?.name || '').filter(Boolean).join(', '), g.channelId ? catLabel(g.channelId) : '', g.invited ? 'x' : '', g.statusId ? catLabel(g.statusId) : '', g.tierId ? catLabel(g.tierId) : '', g.table || '', g.note || ''])],
    'Việc': [['Việc', 'Sự kiện', 'Phụ trách', 'Hạn', 'Tiến độ %', 'Quan trọng', 'Ghi chú'], ...state.tasks.map(t => [t.title || '', t.eventId ? evById(t.eventId)?.name || '' : 'Việc chung', t.assigneeId ? catLabel(t.assigneeId) : '', taskDeadline(t) || '', t.progress || 0, t.important ? 'x' : '', t.note || ''])],
    'Chi phí': [['Sản phẩm / dịch vụ', 'Sự kiện', 'Hạng mục', 'Nhà cung cấp', 'Dự kiến (₫)', 'Đã trả (₫)', 'Ghi chú'], ...state.expenses.map(e => [e.title || '', e.eventId ? evById(e.eventId)?.name || '' : '', e.categoryId ? catLabel(e.categoryId) : '', e.vendorId ? catLabel(e.vendorId) : '', Number(e.planned) || 0, expPaid(e), e.note || ''])],
    'Ghi chú': [['Ghi chú', 'Nguồn', 'Ngày'], ...(state.notes || []).map(n => [n.text || '', 'Ghi chú thêm', n.createdAt ? n.createdAt.slice(0, 10) : '']), ...state.tasks.filter(t => (t.note || '').trim()).map(t => [t.note.trim(), 'Việc: ' + t.title + (t.eventId ? ' (' + (evById(t.eventId)?.name || '') + ')' : ''), taskDeadline(t) || '']), ...state.events.filter(e => (e.note || '').trim()).map(e => [e.note.trim(), 'Sự kiện: ' + e.name, e.date || ''])],
  };
}
function exportCSVs() { const tabs = sheetTabs(); for (const name in tabs) download(`wedding-plan-${name.toLowerCase().replace(/\s+/g, '-')}-${todayISO()}.csv`, '﻿' + tabs[name].map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv'); }
async function getMcp() { try { if (window.claude && typeof claude.use === 'function') return await claude.use('mcp'); } catch (e) { console.warn('mcp', e); } return null; }
async function syncToSheet(btn) {
  const id = (state.settings.sheetId || '').trim();
  if (!id) { toast('Chưa có mã Google Sheet — vào Cài đặt điền.'); return; }
  const mcp = await getMcp();
  if (!mcp) { toast('Chỉ lưu thẳng lên Google Sheet được khi mở app trong claude.ai. Đang tải file CSV thay thế…'); exportCSVs(); return; }
  const call = async (tool, input) => {
    let r;
    if (typeof mcp.server === 'function') { const srv = await mcp.server('Google Sheets'); if (srv && typeof srv[tool] === 'function') r = await srv[tool](input); }
    if (r === undefined) { const res = await mcp.callTool('Google Sheets', tool, input); r = res && res.payload !== undefined ? res.payload : res; }
    return r && r.content !== undefined ? r.content : r;
  };
  const old = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Đang lưu…'; }
  try {
    const tabs = sheetTabs();
    const meta = await call('get_spreadsheet', { spreadsheetId: id, fields: ['sheets.properties.sheetId', 'sheets.properties.title'] });
    const sheets = {}; (meta.sheets || []).forEach(s => { sheets[s.properties.title] = s.properties.sheetId; });
    const missing = Object.keys(tabs).filter(n => sheets[n] === undefined);
    if (missing.length) {
      const r = await call('update_spreadsheet', { spreadsheetId: id, requests: missing.map(n => ({ addSheet: { properties: { title: n } } })) });
      (r.replies || []).forEach(x => { if (x.addSheet) sheets[x.addSheet.properties.title] = x.addSheet.properties.sheetId; });
    }
    // xoá nội dung cũ rồi ghi đè toàn bộ — mỗi lần lưu là bản chụp đầy đủ mới nhất
    await call('update_spreadsheet', { spreadsheetId: id, requests: Object.keys(tabs).map(n => ({ updateCells: { range: { sheetId: sheets[n] }, fields: 'userEnteredValue' } })) });
    for (const n of Object.keys(tabs)) await call('update_values', { spreadsheetId: id, range: `'${n}'!A1`, values: tabs[n] });
    state.settings.lastSheetSync = new Date().toLocaleString('vi-VN'); save(); render(); toast('Đã lưu toàn bộ dữ liệu lên Google Sheet');
  } catch (e) {
    console.warn('sync sheet', e);
    const code = e && e.code ? ` (${e.code})` : '';
    toast('Không lưu được lên Google Sheet' + code + '. Kiểm tra mã Sheet ở Cài đặt và kết nối Google Sheets trong claude.ai.');
  } finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
}

// ---------- Router ----------
function render() {
  const hash = location.hash.replace(/^#\/?/, '') || 'overview';
  const [tab, sub] = hash.split('/');
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  renderTopbar();
  ({ overview: () => renderOverview(sub), plan: () => renderPlan(sub), guests: renderGuests, envelopes: renderEnvelopes, settings: renderSettings }[tab] || (() => renderOverview()))();
  closeNav();
}
const sidebar = document.getElementById('sidebar'), scrim = document.getElementById('scrim');
function closeNav() { sidebar.classList.remove('open'); scrim.hidden = true; }
document.getElementById('openNav').onclick = () => { sidebar.classList.add('open'); scrim.hidden = false; };
scrim.onclick = closeNav;
window.addEventListener('hashchange', () => { document.getElementById('view').scrollTop = 0; render(); });
document.getElementById('quickAdd').onclick = () => { const tab = location.hash.split('/')[1]; if (tab === 'guests') guestForm(); else if (tab === 'envelopes') view().querySelector('#envAdd [data-ef=name]')?.focus(); else { location.hash = '#/plan'; setTimeout(() => view().querySelector('[data-add-for]')?.focus(), 50); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('modalRoot').innerHTML = ''; });
// Cập nhật nhãn âm lịch ngay khi chọn ngày ở bất kỳ ô date nào
document.addEventListener('input', e => { const t = e.target; if (t && t.tagName === 'INPUT' && t.type === 'date') { const w = t.closest('.date-wrap'); if (w) { const lu = w.querySelector('.luna'); if (lu) lu.textContent = lunarShort(t.value); } } });

// ---------- Boot ----------
(async () => {
  try { state = await idbGet(KEY); } catch (e) { console.warn('IDB lỗi, dùng bộ nhớ tạm', e); }
  if (!state) { state = seedState(); save(); }
  state.tasks.forEach(t => {
    if (t.deadlineMode) { t.fixed = t.deadlineMode === 'fixed'; if (t.fixed) t.daysBefore = null; delete t.deadlineMode; }
    if (t.daysBefore != null && !t.fixed) { const ev = evById(t.eventId); if (ev?.date) t.deadlineDate = addDays(ev.date, -(Number(t.daysBefore) || 0)) || t.deadlineDate; }
    delete t.daysBefore; delete t.fixed;
    if (t.prepDays == null && t.startDate) { const _dl = taskDeadline(t); if (_dl) { const _d = daysDiff(t.startDate, _dl); if (_d != null && _d >= 0) t.prepDays = _d; } }
  });
  state.events.forEach(e => { delete e.budgetLimit; });
  state.notes = state.notes || []; state.envelopes = state.envelopes || [];
  if (state.settings.sheetId === undefined) state.settings.sheetId = DEFAULT_SHEET_ID;
  if (!state.settings.lastBackup || (Date.now() - (state.settings.lastBackupTs || 0)) > 7 * 86400000) { /* nhắc nhẹ trong Cài đặt, không chặn */ }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
