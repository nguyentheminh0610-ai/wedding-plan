/* Sổ Cưới — app chính. Dữ liệu lưu IndexedDB (1 blob), mọi danh mục là dữ liệu. */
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
function fmtD(iso, withYear) { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return withYear ? `${d}/${m}/${y}` : `${d}/${m}`; }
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
  return { version: 1, settings: { totalBudget: 350000000, seatsPerTable: 10, coupleName: 'Minh & Người ấy' }, categories, events, tasks: [], expenses: [], guests: [] };
}

// Thư viện việc gợi ý (phong tục miền Bắc) — chỉ là gợi ý, bấm để thêm
const SUGGESTED = {
  'Chung': ['Chọn ngày lành tháng tốt', 'Đăng ký kết hôn', 'Chốt ngân sách tổng', 'Lên danh sách khách mời', 'Chụp ảnh cưới', 'Mua nhẫn cưới', 'Thuê/may trang phục cô dâu chú rể', 'Đặt lịch trang điểm'],
  'Dạm ngõ': ['Chuẩn bị lễ vật dạm ngõ (trầu cau, chè, rượu)', 'Thống nhất ngày ăn hỏi, ngày cưới với nhà gái', 'Chọn người đại diện phát biểu'],
  'Ăn hỏi': ['Chốt số lượng tráp', 'Đặt tráp / mâm quả', 'Đặt đội bê tráp', 'Chuẩn bị lì xì đội bê tráp', 'Chuẩn bị tiền lễ (lễ đen)', 'Thuê xe đưa nhà trai', 'Chọn áo dài ăn hỏi'],
  'Lễ cưới': ['Đặt nhà hàng / địa điểm tiệc', 'Chốt số mâm cỗ', 'Chọn thực đơn', 'In thiệp mời', 'Phát thiệp', 'Thuê MC / ban nhạc', 'Đặt trang trí sảnh, cổng hoa', 'Đặt xe hoa', 'Đặt hoa cưới cầm tay', 'Chốt lịch trình ngày cưới', 'Chuẩn bị quà lại mặt'],
  'Cưới nhà thờ': ['Học giáo lý hôn nhân', 'Đăng ký lễ với cha xứ', 'Chuẩn bị giấy tờ rửa tội / thêm sức', 'Chọn người làm chứng', 'Trang trí nhà thờ', 'Ca đoàn / nhạc lễ'],
};

// ---------- Data accessors ----------
const cats = g => state.categories.filter(c => c.group === g).sort(byOrder);
const catById = id => state.categories.find(c => c.id === id);
const catLabel = id => catById(id)?.label || '—';
const evById = id => state.events.find(e => e.id === id);
// Sự kiện xếp theo ngày (chưa có ngày thì xuống cuối), cùng ngày thì theo thứ tự thêm
const sortedEvents = () => [...state.events].sort((a, b) => ((a.date || '9999') + (a.time || '')).localeCompare((b.date || '9999') + (b.time || '')) || byOrder(a, b));

// Hạn: việc thuộc sự kiện có ngày và không "giữ nguyên ngày" → tự dịch theo ngày lễ (lưu daysBefore).
function taskRelative(t) { const ev = evById(t.eventId); return !!(ev?.date) && !t.fixed && t.daysBefore != null; }
function taskDeadline(t) {
  if (taskRelative(t)) return addDays(evById(t.eventId).date, -(Number(t.daysBefore) || 0));
  return t.deadlineDate || null;
}
function setTaskDeadline(t, iso) {
  t.deadlineDate = iso || '';
  const ev = evById(t.eventId);
  if (iso && ev?.date && !t.fixed) t.daysBefore = daysDiff(iso, ev.date); else t.daysBefore = null;
}
function taskMoney(t) { return state.expenses.find(e => e.taskId === t.id); }
function ensureTaskMoney(t) {
  let e = taskMoney(t);
  if (!e) { e = { id: uid(), taskId: t.id, title: t.title, categoryId: null, vendorId: null, eventId: t.eventId || null, planned: 0, installments: [], note: '' }; state.expenses.push(e); }
  return e;
}
function eventMoney(evId) { const es = state.expenses.filter(e => (e.eventId || null) === evId); return { planned: sum(es, e => e.planned), paid: sum(es, expPaid) }; }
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
const expPaid = e => sum((e.installments || []).filter(i => i.paid), i => i.amount);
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
  date: (name, label, val = '', cls = '') => `<div class="field ${cls}"><label>${label}</label><input type="date" name="${name}" value="${esc(val)}"></div>`,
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
const instRow = i => `<div class="il" data-id="${i.id}"><input type="text" data-f="label" value="${esc(i.label)}" placeholder="Cọc"><input type="number" data-f="amount" value="${esc(i.amount)}" min="0"><input type="date" data-f="due" value="${esc(i.dueDate || '')}"><input type="checkbox" data-f="paid" ${i.paid ? 'checked' : ''}><button type="button" class="btn icon-btn" data-rm="1">✕</button></div>`;

function guestForm(g) {
  const isNew = !g; g = g || { headcount: 1, eventIds: [], invited: false };
  const evChecks = sortedEvents().map(e => `<label><input type="checkbox" name="ev_${e.id}" ${(g.eventIds || []).includes(e.id) ? 'checked' : ''}> ${esc(e.name)}</label>`).join('');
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
      const data = { name, groupId: fd.get('groupId') || null, headcount: Math.max(1, Number(fd.get('headcount')) || 1), phone: fd.get('phone').trim(), eventIds: sortedEvents().filter(e => fd.get('ev_' + e.id)).map(e => e.id), channelId: fd.get('channelId') || null, invited: !!fd.get('invited'), statusId: fd.get('statusId') || null, tierId: fd.get('tierId') || null, carerId: fd.get('carerId') || null, table: fd.get('table').trim(), relationNote: fd.get('relationNote').trim() };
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
  let html = '';
  if (upcoming.length) {
    const n = upcoming[0];
    html = `<span class="big num">${daysDiff(today, n.date)}</span><span class="label">ngày tới ${esc(n.name)}</span>`;
    if (main && main.id !== n.id) html += `<span class="evt">· ${daysDiff(today, main.date)} ngày tới ${esc(main.name)}</span>`;
  } else html = `<span class="label">Chưa đặt ngày sự kiện nào — vào Kế hoạch bấm tên sự kiện để đặt ngày.</span>`;
  document.getElementById('countdown').innerHTML = html;
  document.getElementById('brandSub').textContent = state.settings.coupleName || '';
}

function renderOverview(mode) {
  const tasks = state.tasks, today = todayISO();
  const stats = { late: 0, soon: 0, done: 0 };
  tasks.forEach(t => { const s = taskStatus(t); if (stats[s] !== undefined) stats[s]++; });
  const overall = tasks.length ? Math.round(sum(tasks, t => t.progress || 0) / tasks.length) : 0;
  const planned = sum(state.expenses, e => e.planned), paid = sum(state.expenses, expPaid);
  const budget = state.settings.totalBudget || 0;
  const dueSoon = state.expenses.flatMap(e => (e.installments || []).filter(i => !i.paid && i.dueDate && daysDiff(today, i.dueDate) <= 14).map(i => ({ e, i })));
  const guests = state.guests, expectedTotal = sum(cats('guestGroup'), c => c.expected), invited = guests.filter(g => g.invited).length;
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const confirmed = guests.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(), tables = Math.ceil(seats / (state.settings.seatsPerTable || 10));
  const attention = tasks.filter(t => ['late', 'soon'].includes(taskStatus(t))).sort((a, b) => ({ late: 0, soon: 1 }[taskStatus(a)] - { late: 0, soon: 1 }[taskStatus(b)]) || (taskDeadline(a) || '').localeCompare(taskDeadline(b) || ''));
  const shortGroups = cats('guestGroup').map(c => ({ c, n: guests.filter(g => g.groupId === c.id).length })).filter(x => x.c.expected && x.n < x.c.expected).sort((a, b) => (a.n / a.c.expected) - (b.n / b.c.expected));

  const seg = `<div class="seg"><button data-mode="now" class="${mode !== 'review' ? 'on' : ''}">Đang làm</button><button data-mode="review" class="${mode === 'review' ? 'on' : ''}">Nhìn lại</button></div>`;

  if (mode === 'review') {
    const doneTasks = tasks.filter(t => (t.progress || 0) >= 100).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
    const byVendor = {};
    state.expenses.forEach(e => { const k = e.vendorId || '_'; (byVendor[k] = byVendor[k] || []).push(e); });
    const vendorRows = Object.entries(byVendor).map(([k, es]) => ({ k, es, paid: sum(es, expPaid) })).sort((a, b) => b.paid - a.paid);
    view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Nhìn lại</h1><p>Toàn bộ việc đã làm, tiền đã chi theo nhà cung cấp và sản phẩm/dịch vụ đã dùng.</p></div><div class="actions">${seg}<button class="btn sm" id="exportSummary">Xuất file</button></div></div>
      <div class="stat-grid">
        <div class="stat-card"><div class="k">Việc đã xong</div><div class="v num">${doneTasks.length}<small>/${tasks.length}</small></div></div>
        <div class="stat-card"><div class="k">Tổng đã chi</div><div class="v num">${fmtMoney(paid)}</div><div class="d">dự kiến ${fmtMoney(planned)}</div></div>
        <div class="stat-card"><div class="k">Nhà cung cấp đã dùng</div><div class="v num">${vendorRows.filter(v => v.k !== '_').length}</div></div>
        <div class="stat-card"><div class="k">Khách đã mời</div><div class="v num">${invited}</div><div class="d">${seats} suất · ${confirmed.length} xác nhận đi</div></div>
      </div>
      <div class="cols-eq">
        <div class="card"><div class="card-head"><h3>Đã chi theo nhà cung cấp</h3></div><div class="card-body">${vendorRows.length ? vendorRows.map(v => `<div class="list-row"><div class="t"><div class="title">${esc(v.k === '_' ? 'Chưa gắn nhà cung cấp' : catLabel(v.k))}</div><div class="meta">${v.es.map(e => esc(e.title)).join(' · ')}</div></div><div class="amt">${fmtMoney(v.paid)}</div></div>`).join('') : '<div class="empty">Chưa có khoản chi.</div>'}</div></div>
        <div class="card"><div class="card-head"><h3>Việc đã làm (mới nhất trước)</h3></div><div class="card-body">${doneTasks.length ? doneTasks.map(t => `<div class="list-row"><div class="t"><div class="title">${esc(t.title)}</div><div class="meta">${esc(t.eventId ? evById(t.eventId)?.name || '' : 'Việc chung')}${t.assigneeId ? ' · ' + esc(catLabel(t.assigneeId)) : ''}</div></div><span class="pill ok">${fmtD(t.doneAt)}</span></div>`).join('') : '<div class="empty">Chưa có việc nào xong.</div>'}</div></div>
      </div></section>`;
    view().querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderOverview(b.dataset.mode));
    document.getElementById('exportSummary').onclick = exportSummary;
    return;
  }

  const evRows = sortedEvents().map(e => { const n = tasks.filter(t => t.eventId === e.id).length, p = eventProgress(e.id); return `<div class="prog-row"><div class="name">${esc(e.name)}<span class="sub">${e.date ? fmtD(e.date, true) : 'chưa đặt ngày'} · ${n} việc</span></div><div class="track"><div class="bar-track"><div class="bar-fill ${e.kind === 'sub' ? 'gold' : ''} ${p >= 100 ? 'ok' : ''}" style="width:${p}%"></div></div></div><div class="pct">${p}%</div></div>`; });
  const gen = tasks.filter(t => !t.eventId); if (gen.length) { const p = eventProgress(null); evRows.push(`<div class="prog-row"><div class="name">Việc chung<span class="sub">${gen.length} việc</span></div><div class="track"><div class="bar-track"><div class="bar-fill ok" style="width:${p}%"></div></div></div><div class="pct">${p}%</div></div>`); }
  const evMoneyRows = sortedEvents().map(e => { const m = eventMoney(e.id); if (!m.planned && !m.paid) return ''; return `<div class="prog-row"><div class="name">${esc(e.name)}</div><div class="track"><div class="bar-track"><div class="bar-fill ${m.planned && m.paid >= m.planned ? 'ok' : ''}" style="width:${m.planned ? Math.min(100, m.paid / m.planned * 100) : 0}%"></div></div></div><div class="pct num">${fmtTr(m.paid)}/${fmtTr(m.planned)}</div></div>`; }).join('');
  const catRows = cats('expenseCategory').map(c => { const es = state.expenses.filter(e => e.categoryId === c.id); if (!es.length) return ''; const pl = sum(es, e => e.planned), pd = sum(es, expPaid); return `<div class="prog-row"><div class="name">${esc(c.label)}</div><div class="track"><div class="bar-track"><div class="bar-fill ${pl && pd >= pl ? 'ok' : ''}" style="width:${pl ? Math.min(100, pd / pl * 100) : 0}%"></div></div></div><div class="pct num">${fmtTr(pd)}/${fmtTr(pl)}</div></div>`; }).join('');

  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Tổng quan</h1><p>Tiến độ việc, ngân sách và khách mời — gộp từ mọi sự kiện.</p></div><div class="actions">${seg}</div></div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">Tiến độ chung</div><div class="v">${overall}%</div><div class="d">${tasks.length} việc · ${stats.done} xong</div></div>
      <div class="stat-card"><div class="k">Quá hạn</div><div class="v ${stats.late ? 'accent' : ''}">${stats.late}</div><div class="d">việc qua hạn chưa xong</div></div>
      <div class="stat-card"><div class="k">Tuần này</div><div class="v ${stats.soon ? 'warn' : ''}">${stats.soon}</div><div class="d">việc tới ngày trong 7 ngày</div></div>
      <div class="stat-card"><div class="k">Đã xong</div><div class="v ok">${stats.done}</div><div class="d">trên ${tasks.length} việc</div></div>
    </div>
    <div class="cols-2">
      <div>
        <div class="card"><div class="card-head"><h3>Tiến độ theo sự kiện</h3><a class="btn ghost sm" href="#/plan">Mở Kế hoạch</a></div><div class="card-body">${evRows.join('') || '<div class="empty">Chưa có sự kiện.</div>'}</div></div>
        <div class="card"><div class="card-head"><h3>Việc cần chú ý</h3></div><div class="card-body">${attention.length ? attention.slice(0, 8).map(t => `<div class="list-row clickable" data-task="${t.id}"><div class="t"><div class="title">${esc(t.title)}</div><div class="meta">${esc(t.eventId ? evById(t.eventId)?.name || '' : 'Việc chung')}${t.assigneeId ? ' · ' + esc(catLabel(t.assigneeId)) : ''} · hạn ${fmtD(taskDeadline(t))} · ${t.progress || 0}%</div></div>${statusPill(t)}</div>`).join('') : '<div class="empty">Không có việc nào cần chú ý. Tốt!</div>'}</div></div>
      </div>
      <div>
        <div class="card"><div class="card-head"><h3>Ngân sách</h3><a class="btn ghost sm" href="#/expenses">Mở Chi phí</a></div>
          <div class="card-body pad"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><span class="small muted">Đã trả / ngân sách</span><span class="num" style="font-family:var(--font-display);font-size:1.3rem;font-weight:600"><span style="color:var(--accent)">${fmtTr(paid)}</span><span class="faint"> / ${fmtTr(budget)}</span></span></div>
          <div class="bar-track" style="height:10px"><div class="bar-fill ${paid > budget ? 'warn' : ''}" style="width:${budget ? Math.min(100, paid / budget * 100) : 0}%"></div></div>
          <div class="small faint" style="margin-top:6px">Dự kiến đã lên ${fmtTr(planned)} · còn ${fmtTr(budget - paid)}${dueSoon.length ? ` · sắp phải trả ${fmtTr(sum(dueSoon, x => x.i.amount))} trong 14 ngày` : ''}</div></div>
          ${evMoneyRows ? `<div class="section-title" style="padding:0 18px;margin:10px 0 0">Theo sự kiện</div><div class="card-body">${evMoneyRows}</div>` : ''}${catRows ? `<div class="section-title" style="padding:0 18px;margin:6px 0 0">Theo hạng mục</div><div class="card-body">${catRows}</div>` : ''}
        </div>
        <div class="card"><div class="card-head"><h3>Khách mời</h3><a class="btn ghost sm" href="#/guests">Mở Khách mời</a></div>
          <div class="card-body pad" style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center">
            <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600">${guests.length}<span class="faint" style="font-size:.9rem">/${expectedTotal}</span></div><div class="small muted">đã nhập / dự kiến</div></div>
            <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600">${invited}</div><div class="small muted">đã mời</div></div>
            <div><div class="num" style="font-family:var(--font-display);font-size:1.4rem;font-weight:600;color:var(--accent)">${tables}</div><div class="small muted">mâm (${seats} suất ÷ ${state.settings.seatsPerTable})</div></div>
          </div>
          ${shortGroups.length ? `<div class="card-body" style="border-top:1px solid var(--border)"><div class="list-row"><div class="t"><div class="title">Nhóm còn sót</div><div class="meta">${shortGroups.slice(0, 3).map(x => `${esc(x.c.label)}: ${x.n}/${x.c.expected}`).join(' · ')}</div></div><span class="pill warn">${shortGroups.length} nhóm</span></div></div>` : ''}
        </div>
      </div>
    </div></section>`;
  view().querySelectorAll('[data-mode]').forEach(b => b.onclick = () => renderOverview(b.dataset.mode));
  view().querySelectorAll('[data-task]').forEach(el => el.onclick = () => { expandedTaskId = el.dataset.task; location.hash = '#/plan'; });
}

let expandedTaskId = null, addingEvent = false;
function renderPlan(sub) {
  const gantt = sub === 'gantt';
  const segA = (on, href, label) => `<a class="${on ? 'on' : ''}" href="${href}" style="text-decoration:none;padding:6px 14px;font-size:.78rem;font-weight:600;color:${on ? 'var(--accent-ink)' : 'var(--ink-soft)'}">${label}</a>`;
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Kế hoạch</h1><p>Gõ tên + Enter để thêm. Bấm tên việc để mở chi tiết (việc con, ngày làm, người làm, tiền). Mọi thứ tự lưu.</p></div>
    <div class="actions"><div class="seg">${segA(!gantt, '#/plan', 'Danh sách')}${segA(gantt, '#/plan/gantt', 'Timeline')}</div><button class="btn sm" id="addEvent">+ Sự kiện</button></div></div><div id="planBody"></div></section>`;
  document.getElementById('addEvent').onclick = () => { addingEvent = true; location.hash = '#/plan'; renderPlanList(); document.getElementById('newEvName')?.focus(); };
  if (gantt) renderGantt(); else renderPlanList();
}

function renderPlanList() {
  const blocks = [...sortedEvents().map(e => ({ ev: e, tasks: state.tasks.filter(t => t.eventId === e.id) })), { ev: null, tasks: state.tasks.filter(t => !t.eventId) }];
  const html = blocks.map(({ ev, tasks }) => {
    const p = ev ? eventProgress(ev.id) : eventProgress(null);
    const m = eventMoney(ev ? ev.id : null);
    const rows = tasks.sort((x, y) => (taskDeadline(x) || '9999').localeCompare(taskDeadline(y) || '9999') || byOrder(x, y)).map(t => taskRowHTML(t)).join('');
    const head = ev ? `<h2 data-ev-name="${ev.id}" title="Bấm để đổi tên">${esc(ev.name)}</h2>
        <input type="date" class="inline" data-ev-date="${ev.id}" value="${esc(ev.date || '')}" title="Ngày">
        <input type="time" class="inline" data-ev-time="${ev.id}" value="${esc(ev.time || '')}" title="Giờ" style="width:92px">
        <input type="text" class="inline" data-ev-loc="${ev.id}" value="${esc(ev.location || '')}" placeholder="Địa điểm" style="min-width:150px">
        <span class="pill ${ev.kind === 'main' ? 'accent' : 'gold'} clickable-pill" data-ev-kind="${ev.id}" title="Bấm để đổi">${ev.kind === 'main' ? 'Lễ chính' : 'Sự kiện phụ'}</span>`
      : `<h2>Việc chung</h2><span class="date">Không thuộc sự kiện nào</span>`;
    const money = m.planned || m.paid ? `<span class="small muted num">${fmtTr(m.paid)} / ${fmtTr(m.planned)}</span>` : '';
    const sugg = suggestionChips(ev);
    return `<div class="event-block ${ev ? ev.kind : 'general'}">
      <div class="event-head">${head}<span class="spacer"></span>${money}<div class="mini-prog"><span>${p}%</span><div class="bar-track"><div class="bar-fill ${ev?.kind === 'sub' ? 'gold' : ''} ${p >= 100 ? 'ok' : ''}" style="width:${p}%"></div></div></div>${ev ? `<button class="btn icon-btn" data-ev-del="${ev.id}" title="Xoá sự kiện">✕</button>` : ''}</div>
      ${tasks.length ? `<div class="task-row head"><span></span><span>Việc</span><span>Ngày làm</span><span>Tiến độ</span><span>Phụ trách</span><span></span></div>${rows}` : ''}
      <div class="add-task"><span>+</span><input data-add-for="${ev ? ev.id : ''}" placeholder="Thêm việc${ev ? ' cho ' + esc(ev.name) : ' chung'}… (Enter). Mẹo: @Nhà trai 15/3 để gắn người & hạn"></div>
      ${sugg}
    </div>`;
  }).join('');
  const newEv = addingEvent ? `<div class="event-block main"><div class="add-task"><span>+</span><input id="newEvName" placeholder="Tên sự kiện mới… (Enter)"></div></div>` : '';
  document.getElementById('planBody').innerHTML = html + newEv;
  bindPlanList(document.getElementById('planBody'));
}
function suggestionChips(ev) {
  const key = ev ? Object.keys(SUGGESTED).find(k => k.toLowerCase() === ev.name.toLowerCase()) : 'Chung';
  if (!key) return '';
  const existing = new Set(state.tasks.map(t => t.title.toLowerCase()));
  const items = SUGGESTED[key].filter(x => !existing.has(x.toLowerCase())).slice(0, 5);
  if (!items.length) return '';
  return `<div class="chips" style="padding:0 16px 12px"><span class="small faint" style="align-self:center">Gợi ý:</span>${items.map(x => `<span class="chip" data-sugg="${esc(x)}" data-sugg-ev="${ev ? ev.id : ''}">+ ${esc(x)}</span>`).join('')}</div>`;
}
function taskRowHTML(t) {
  const p = t.progress || 0, st = taskStatus(t), level = Math.round(p / 25);
  const subs = t.subtasks || [], sd = subs.filter(s => s.done).length;
  const steps = [0, 1, 2, 3, 4].map(i => `<button data-step="${i}" class="${p > 0 && i < level ? 'on' : ''} ${p >= 100 ? 'full' : ''}" title="${(i + 1) * 25 > 100 ? 100 : i === 0 ? 25 : (i + 1) * 25}%"></button>`).join('');
  const dl = taskDeadline(t);
  const rel = taskRelative(t) ? `<span class="pill neutral" title="Tự dịch theo ngày lễ">T-${t.daysBefore}</span>` : '';
  const m = taskMoney(t);
  const money = m && (m.planned || expPaid(m)) ? `<span class="small muted num">· ${fmtTr(expPaid(m))}/${fmtTr(m.planned)}</span>` : '';
  const open = expandedTaskId === t.id;
  return `<div class="task-row ${st === 'done' ? 'done' : ''} ${open ? 'open' : ''}" data-task="${t.id}">
    <input type="checkbox" data-done ${p >= 100 ? 'checked' : ''} title="Đánh dấu xong">
    <div><div class="title" data-toggle>${esc(t.title)} ${statusPill(t)} ${money}</div>${!open && subs.length ? `<div class="subs">${sd}/${subs.length} việc con · ${subs.map(s => (s.done ? '✓ ' : '') + esc(s.title)).join(' · ')}</div>` : ''}${!open && t.note ? `<div class="subs">${esc(t.note)}</div>` : ''}</div>
    <div class="dates">${dl ? fmtD(dl, true) : '<span class="faint">chưa có ngày</span>'} ${rel}</div>
    <div class="steps-wrap"><div class="steps">${steps}</div><span class="pctlbl">${p}%</span></div>
    <div class="who">${t.assigneeId ? esc(catLabel(t.assigneeId)) : '<span class="faint">—</span>'}</div>
    <button class="btn icon-btn" data-toggle title="${open ? 'Thu gọn' : 'Chi tiết'}">${open ? '▴' : '▾'}</button>
  </div>${open ? taskDetailHTML(t) : ''}`;
}
function taskDetailHTML(t) {
  const m = taskMoney(t) || { planned: '', installments: [], categoryId: null, vendorId: null };
  const ev = evById(t.eventId);
  const subs = (t.subtasks || []).map(s => `<div class="sl" data-sub="${s.id}"><input type="checkbox" ${s.done ? 'checked' : ''} data-sub-done><input type="text" value="${esc(s.title)}" data-sub-title><button type="button" class="btn icon-btn" data-sub-rm>✕</button></div>`).join('');
  const ins = (m.installments || []).map(i => `<div class="il" data-ins="${i.id}"><input type="text" value="${esc(i.label)}" data-ins-f="label" placeholder="Cọc"><input type="number" value="${esc(i.amount)}" data-ins-f="amount" min="0" placeholder="Số tiền"><input type="date" value="${esc(i.dueDate || '')}" data-ins-f="dueDate"><input type="checkbox" ${i.paid ? 'checked' : ''} data-ins-f="paid" title="Đã trả"><button type="button" class="btn icon-btn" data-ins-rm>✕</button></div>`).join('');
  return `<div class="task-detail" data-detail="${t.id}">
    <div class="form-grid">
      <div class="field full"><label>Tên việc</label><input type="text" value="${esc(t.title)}" data-tf="title"></div>
      <div class="field full"><label>Việc con</label><div class="sub-list">${subs}</div><div class="add-task" style="padding:4px 0 0"><span>+</span><input data-sub-add placeholder="Thêm việc con… (Enter)"></div></div>
      <div class="field"><label>Phụ trách</label><select data-tf="assigneeId">${catOpts('assignee', '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (t.assigneeId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
      <div class="field"><label>Thuộc sự kiện</label><select data-tf="eventId">${evOpts('Việc chung').map(o => `<option value="${esc(o[0])}" ${o[0] === (t.eventId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
      <div class="field"><label>Ngày làm việc này ${ev?.date && !t.fixed ? '<span class="faint">(tự dịch theo ngày ' + esc(ev.name) + ')</span>' : ''}</label><input type="date" value="${esc(taskDeadline(t) || '')}" data-tf="deadline">${ev?.date ? `<label class="small muted" style="text-transform:none;letter-spacing:0;display:flex;gap:6px;align-items:center;margin-top:4px"><input type="checkbox" data-tf="fixed" ${t.fixed ? 'checked' : ''}> Giữ nguyên ngày này (không dịch theo lễ)</label>` : ''}</div>
      <div class="field full"><label>Ghi chú</label><textarea data-tf="note" rows="2">${esc(t.note || '')}</textarea></div>
      <div class="field full" style="border-top:1px dashed var(--border);padding-top:12px"><label>Tiền cho việc này (để trống nếu không tốn)</label>
        <div class="form-grid" style="gap:8px">
          <div class="field"><label>Dự kiến chi (₫)</label><input type="number" min="0" value="${esc(m.planned || '')}" data-mf="planned" placeholder="vd 120000000"></div>
          <div class="field"><label>Hạng mục</label><select data-mf="categoryId">${catOpts('expenseCategory', '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (m.categoryId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
          <div class="field"><label>Nhà cung cấp</label><select data-mf="vendorId">${catOpts('vendor', '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (m.vendorId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
          <div class="field"><label>Đã trả</label><div class="num" style="padding:8px 0;font-weight:600">${fmtMoney(expPaid(m))}</div></div>
          <div class="field full"><label>Đợt trả (tên · số tiền · hẹn trả · đã trả)</label><div class="inst-list">${ins}</div><button type="button" class="btn sm" data-ins-add style="margin-top:6px;align-self:flex-start">+ Đợt trả</button></div>
        </div></div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:12px"><button type="button" class="btn ghost sm danger" data-task-del>Xoá việc</button><button type="button" class="btn sm" data-toggle>Thu gọn ▴</button></div>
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
  const t = { id: uid(), title, eventId: evId || null, assigneeId, deadlineDate: '', daysBefore: null, fixed: false, progress: 0, subtasks: [], note: '', order: state.tasks.length };
  if (deadline) setTaskDeadline(t, deadline); else if (evById(evId)?.date) { t.daysBefore = 30; }
  state.tasks.push(t); return t;
}
function bindPlanList(root) {
  const rerender = () => { save(); render(); };
  // sự kiện: sửa tại chỗ
  root.querySelectorAll('[data-ev-name]').forEach(h => h.onclick = () => { const ev = evById(h.dataset.evName); const n = prompt('Tên sự kiện:', ev.name); if (n && n.trim()) { ev.name = n.trim(); rerender(); } });
  root.querySelectorAll('[data-ev-date]').forEach(i => i.onchange = () => { evById(i.dataset.evDate).date = i.value; rerender(); });
  root.querySelectorAll('[data-ev-time]').forEach(i => i.onchange = () => { evById(i.dataset.evTime).time = i.value; save(); });
  root.querySelectorAll('[data-ev-loc]').forEach(i => i.onchange = () => { evById(i.dataset.evLoc).location = i.value.trim(); save(); });
  root.querySelectorAll('[data-ev-kind]').forEach(s => s.onclick = () => { const ev = evById(s.dataset.evKind); ev.kind = ev.kind === 'main' ? 'sub' : 'main'; rerender(); });
  root.querySelectorAll('[data-ev-del]').forEach(b => b.onclick = () => { const ev = evById(b.dataset.evDel); const n = state.tasks.filter(t => t.eventId === ev.id).length; if (n && !confirm(`"${ev.name}" có ${n} việc — việc sẽ chuyển sang "Việc chung". Xoá sự kiện?`)) return; state.tasks.forEach(t => { if (t.eventId === ev.id) { t.eventId = null; t.daysBefore = null; } }); state.expenses.forEach(e => { if (e.eventId === ev.id) e.eventId = null; }); state.guests.forEach(g => { g.eventIds = (g.eventIds || []).filter(x => x !== ev.id); }); removeWithUndo(state.events, ev.id, ev.name); });
  const ne = root.querySelector('#newEvName'); if (ne) { ne.onkeydown = e => { if (e.key === 'Enter' && ne.value.trim()) { state.events.push({ id: uid(), name: ne.value.trim(), kind: 'main', date: '', time: '', location: '', order: state.events.length }); addingEvent = false; rerender(); } if (e.key === 'Escape') { addingEvent = false; renderPlanList(); } }; ne.onblur = () => { if (!ne.value.trim()) { addingEvent = false; renderPlanList(); } }; }
  // thêm việc
  root.querySelectorAll('[data-add-for]').forEach(inp => inp.onkeydown = e => {
    if (e.key !== 'Enter') return; const evId = inp.dataset.addFor || null;
    if (!addTask(evId, inp.value)) return;
    rerender(); const again = view().querySelector(`[data-add-for="${evId || ''}"]`); if (again) again.focus();
  });
  root.querySelectorAll('[data-sugg]').forEach(c => c.onclick = () => { addTask(c.dataset.suggEv || null, c.dataset.sugg); rerender(); });
  // dòng việc
  root.querySelectorAll('.task-row[data-task]').forEach(row => {
    const t = state.tasks.find(x => x.id === row.dataset.task);
    row.querySelectorAll('[data-toggle]').forEach(el => el.onclick = () => { expandedTaskId = expandedTaskId === t.id ? null : t.id; renderPlanList(); });
    row.querySelector('[data-done]').onchange = e => setProgress(t, e.target.checked ? 100 : 0);
    row.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const i = Number(b.dataset.step); const v = i === 0 ? 25 : Math.min(100, (i + 1) * 25); setProgress(t, t.progress === v && v === 25 ? 0 : v); });
  });
  // chi tiết việc
  root.querySelectorAll('[data-detail]').forEach(d => {
    const t = state.tasks.find(x => x.id === d.dataset.detail);
    d.querySelectorAll('[data-toggle]').forEach(el => el.onclick = () => { expandedTaskId = null; renderPlanList(); });
    d.querySelectorAll('[data-tf]').forEach(el => el.onchange = () => {
      const f = el.dataset.tf, v = el.type === 'checkbox' ? el.checked : el.value;
      if (f === 'title') { if (v.trim()) { t.title = v.trim(); const m = taskMoney(t); if (m) m.title = t.title; } }
      else if (f === 'deadline') setTaskDeadline(t, v);
      else if (f === 'fixed') { t.fixed = v; setTaskDeadline(t, taskDeadline(t) || t.deadlineDate); }
      else if (f === 'eventId') { const cur = taskDeadline(t); t.eventId = v || null; const m = taskMoney(t); if (m) m.eventId = t.eventId; setTaskDeadline(t, cur); }
      else t[f] = v;
      rerender();
    });
    d.querySelector('[data-sub-add]').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) { (t.subtasks = t.subtasks || []).push({ id: uid(), title: e.target.value.trim(), done: false }); syncProgressFromSubs(t); rerender(); view().querySelector(`[data-detail="${t.id}"] [data-sub-add]`)?.focus(); } };
    d.querySelectorAll('[data-sub]').forEach(sl => {
      const s = t.subtasks.find(x => x.id === sl.dataset.sub);
      sl.querySelector('[data-sub-done]').onchange = e => { s.done = e.target.checked; syncProgressFromSubs(t); rerender(); };
      sl.querySelector('[data-sub-title]').onchange = e => { s.title = e.target.value.trim() || s.title; save(); };
      sl.querySelector('[data-sub-rm]').onclick = () => { t.subtasks = t.subtasks.filter(x => x !== s); syncProgressFromSubs(t); rerender(); };
    });
    d.querySelectorAll('[data-mf]').forEach(el => el.onchange = () => {
      const m = ensureTaskMoney(t); const f = el.dataset.mf;
      m[f] = f === 'planned' ? (Number(el.value) || 0) : (el.value || null);
      cleanupTaskMoney(t); rerender();
    });
    d.querySelector('[data-ins-add]').onclick = () => { ensureTaskMoney(t).installments.push({ id: uid(), label: '', amount: 0, dueDate: '', paid: false }); rerender(); };
    d.querySelectorAll('[data-ins]').forEach(il => {
      const m = taskMoney(t); const i = m.installments.find(x => x.id === il.dataset.ins);
      il.querySelectorAll('[data-ins-f]').forEach(el => el.onchange = () => { const f = el.dataset.insF; i[f] = f === 'paid' ? el.checked : f === 'amount' ? (Number(el.value) || 0) : el.value; if (f === 'paid' && i.paid) i.paidDate = todayISO(); rerender(); });
      il.querySelector('[data-ins-rm]').onclick = () => { m.installments = m.installments.filter(x => x !== i); cleanupTaskMoney(t); rerender(); };
    });
    d.querySelector('[data-task-del]').onclick = () => { const m = taskMoney(t); if (m) state.expenses = state.expenses.filter(e => e !== m); expandedTaskId = null; removeWithUndo(state.tasks, t.id, t.title); if (m) toast(`Đã xoá "${t.title}" (kèm khoản chi)`, () => { state.tasks.push(t); state.expenses.push(m); }); };
  });
}
function cleanupTaskMoney(t) { const m = taskMoney(t); if (m && !m.planned && !(m.installments || []).length) state.expenses = state.expenses.filter(e => e !== m); }
function syncProgressFromSubs(t) { const s = t.subtasks || []; if (!s.length) return; const p = Math.round(s.filter(x => x.done).length / s.length * 4) * 25; t.progress = p; t.doneAt = p >= 100 ? (t.doneAt || todayISO()) : null; }
function setProgress(t, p) { t.progress = p; if (p >= 100) t.doneAt = t.doneAt || todayISO(); else t.doneAt = null; save(); render(); }

function renderGantt() {
  const today = todayISO();
  const dates = [today];
  state.events.forEach(e => e.date && dates.push(e.date));
  state.tasks.forEach(t => { const d = taskDeadline(t); if (d) dates.push(d); });
  dates.sort();
  let start = parseISO(dates[0]), end = parseISO(dates[dates.length - 1]);
  start = new Date(start.getFullYear(), start.getMonth(), 1);
  end = new Date(end.getFullYear(), end.getMonth() + 1, 1);
  if ((end - start) / 86400000 < 60) end = new Date(start.getFullYear(), start.getMonth() + 3, 1);
  const total = (end - start) / 86400000;
  const pct = iso => Math.max(0, Math.min(100, (parseISO(iso) - start) / 86400000 / total * 100));
  const months = []; for (let d = new Date(start); d < end; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const monthHead = months.map(m => { const w = (new Date(m.getFullYear(), m.getMonth() + 1, 1) - m) / 86400000 / total * 100; return `<div style="width:${w}%">Th${m.getMonth() + 1}${m.getMonth() === 0 || m === months[0] ? ' ' + m.getFullYear() : ''}</div>`; }).join('');
  const grid = months.slice(1).map(m => `<div class="g-grid" style="left:${pct(toISO(m))}%"></div>`).join('');
  const todayLine = `<div class="g-today" style="left:${pct(today)}%"></div>`;
  const rowsFor = (tasks) => tasks.sort((x, y) => (taskDeadline(x) || '9').localeCompare(taskDeadline(y) || '9')).map(t => {
    const d = taskDeadline(t); const st = taskStatus(t);
    if (!d) return `<div class="g-row"><div class="g-label">${esc(t.title)}<span class="m">chưa có ngày</span></div><div class="g-lane">${grid}</div></div>`;
    const l = pct(d);
    return `<div class="g-row"><div class="g-label">${esc(t.title)}<span class="m">${fmtD(d, true)}${t.assigneeId ? ' · ' + esc(catLabel(t.assigneeId)) : ''} · ${t.progress || 0}%${st === 'late' ? ' · quá hạn' : ''}</span></div><div class="g-lane">${grid}<div class="g-dot ${st}" data-task="${t.id}" style="left:${l}%" title="${fmtD(d, true)}"><i style="width:${t.progress || 0}%"></i></div></div></div>`;
  }).join('');
  const blocks = sortedEvents().map(e => `<div class="g-row evt"><div class="g-label" data-ev="${e.id}" style="cursor:pointer">${esc(e.name)}<span class="m">${e.date ? fmtD(e.date, true) : 'chưa đặt ngày'}</span></div><div class="g-lane">${grid}${todayLine}${e.date ? `<div class="g-mile ${e.kind === 'sub' ? 'gold' : ''}" style="left:calc(${pct(e.date)}% - 7px)"></div>` : ''}</div></div>${rowsFor(state.tasks.filter(t => t.eventId === e.id))}`).join('');
  const gen = state.tasks.filter(t => !t.eventId);
  const genBlock = gen.length ? `<div class="g-row evt"><div class="g-label">Việc chung</div><div class="g-lane">${grid}${todayLine}</div></div>${rowsFor(gen)}` : '';
  document.getElementById('planBody').innerHTML = `<div class="gantt"><div class="gantt-inner"><div class="g-head"><div></div><div class="g-months">${monthHead}</div></div>${blocks}${genBlock}</div></div>
    <div class="legend"><span><i style="background:var(--accent)"></i> Đang làm</span><span><i style="background:var(--success)"></i> Xong</span><span><i style="background:var(--danger)"></i> Quá hạn</span><span><i style="background:var(--warning)"></i> Tuần này</span><span><i style="background:var(--accent);width:9px;transform:rotate(45deg)"></i> Mốc sự kiện</span><span><i style="background:var(--accent);width:2px;height:12px;opacity:.5"></i> Hôm nay</span></div>`;
  view().querySelectorAll('.g-dot[data-task]').forEach(b => b.onclick = () => { expandedTaskId = b.dataset.task; location.hash = '#/plan'; });
  view().querySelectorAll('[data-ev]').forEach(h => h.onclick = () => { location.hash = '#/plan'; });
}

function renderExpenses() {
  const today = todayISO();
  const planned = sum(state.expenses, e => e.planned), paid = sum(state.expenses, expPaid);
  const due = state.expenses.flatMap(e => (e.installments || []).filter(i => !i.paid && i.dueDate).map(i => ({ e, i, d: daysDiff(today, i.dueDate) }))).sort((a, b) => a.d - b.d);
  const due14 = due.filter(x => x.d <= 14);
  const byCat = {}; state.expenses.forEach(e => { const k = e.categoryId || '_'; (byCat[k] = byCat[k] || []).push(e); });
  const catOrder = cats('expenseCategory').map(c => c.id).concat(['_']);
  const rows = catOrder.filter(k => byCat[k]).map(k => byCat[k].map(e => {
    const pd = expPaid(e), ins = (e.installments || []);
    const pills = ins.length ? ins.map(i => `<span class="pill ${i.paid ? 'ok' : (i.dueDate && daysDiff(today, i.dueDate) <= 14 ? 'warn' : 'neutral')}">${esc(i.label)}${i.paid ? ' ✓' : i.dueDate ? ' · ' + fmtD(i.dueDate) : ''}</span>`).join(' ') : '<span class="pill neutral">Chưa có đợt</span>';
    return `<tr class="clickable" data-exp="${e.id}" ${e.taskId ? `data-task-link="${e.taskId}"` : ''}><td>${esc(e.title)}${e.taskId ? ' <span class="pill neutral" title="Gắn với việc trong Kế hoạch">việc</span>' : ''}<div class="sub">${esc(catLabel(e.categoryId))}${e.eventId ? ' · ' + esc(evById(e.eventId)?.name || '') : ''}${e.note ? ' · ' + esc(e.note) : ''}</div></td><td>${e.vendorId ? esc(catLabel(e.vendorId)) : '<span class="faint">—</span>'}</td><td>${pills}</td><td class="n">${(e.planned || 0).toLocaleString('vi-VN')}</td><td class="n">${pd.toLocaleString('vi-VN')}</td></tr>`;
  }).join('')).join('');
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Chi phí</h1><p>Ngân sách ${fmtMoney(state.settings.totalBudget)} · mỗi khoản ghi rõ sản phẩm/dịch vụ, nhà cung cấp và các đợt trả.</p></div><div class="actions"><button class="btn primary sm" id="addExp">+ Thêm khoản chi</button></div></div>
    <div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat-card"><div class="k">Dự kiến</div><div class="v num">${fmtMoney(planned)}</div><div class="d">${state.expenses.length} khoản · ngân sách ${fmtTr(state.settings.totalBudget)}${planned > state.settings.totalBudget ? ' — <b>vượt</b>' : ''}</div></div>
      <div class="stat-card"><div class="k">Đã trả</div><div class="v num accent">${fmtMoney(paid)}</div><div class="d">${planned ? Math.round(paid / planned * 100) : 0}% dự kiến · còn ${fmtTr(state.settings.totalBudget - paid)} ngân sách</div></div>
      <div class="stat-card"><div class="k">Sắp phải trả (14 ngày)</div><div class="v num ${due14.length ? 'warn' : ''}">${fmtMoney(sum(due14, x => x.i.amount))}</div><div class="d">${due14.length ? `${due14.length} đợt — gần nhất ${due14[0].d <= 0 ? 'hôm nay / quá hẹn' : due14[0].d + ' ngày nữa'}` : 'không có'}</div></div>
    </div>
    ${due.length ? `<div class="card"><div class="card-head"><h3>Lịch trả tiếp theo</h3></div><div class="card-body">${due.slice(0, 6).map(x => `<div class="list-row clickable" data-exp="${x.e.id}"><div class="t"><div class="title">${esc(x.e.title)} — ${esc(x.i.label)}</div><div class="meta">${x.e.vendorId ? esc(catLabel(x.e.vendorId)) + ' · ' : ''}${fmtD(x.i.dueDate, true)} · ${x.d < 0 ? `<span class="pill danger">quá hẹn ${-x.d} ngày</span>` : x.d === 0 ? '<span class="pill warn">hôm nay</span>' : x.d + ' ngày nữa'}</div></div><div class="amt">${fmtMoney(x.i.amount)}</div><button class="btn sm" data-pay="${x.e.id}:${x.i.id}">Đã trả</button></div>`).join('')}</div></div>` : ''}
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Sản phẩm / dịch vụ</th><th>Nhà cung cấp</th><th>Đợt trả</th><th class="n">Dự kiến</th><th class="n">Đã trả</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="empty">Chưa có khoản chi. Bấm "+ Thêm khoản chi".</td></tr>'}</tbody>${rows ? `<tfoot><tr><td>Tổng</td><td></td><td></td><td class="n">${planned.toLocaleString('vi-VN')}</td><td class="n">${paid.toLocaleString('vi-VN')}</td></tr></tfoot>` : ''}</table></div></section>`;
  document.getElementById('addExp').onclick = () => expenseForm();
  view().querySelectorAll('[data-exp]').forEach(el => el.addEventListener('click', e => { if (e.target.closest('[data-pay]')) return; if (el.dataset.taskLink) { expandedTaskId = el.dataset.taskLink; location.hash = '#/plan'; return; } expenseForm(state.expenses.find(x => x.id === el.dataset.exp)); }));
  view().querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { const [eid, iid] = b.dataset.pay.split(':'); const i = state.expenses.find(x => x.id === eid)?.installments.find(x => x.id === iid); if (i) { i.paid = true; i.paidDate = todayISO(); save(); render(); toast('Đã ghi nhận đã trả'); } });
}

let guestFilter = { q: '', owner: '', group: '', only: '', ev: '' };
const guestOwnerId = g => catById(g.groupId)?.parentId || null;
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
  const expectedTotal = sum(groups, c => c.expected);
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const evScope = guestFilter.ev ? guests.filter(g => (g.eventIds || []).includes(guestFilter.ev)) : guests;
  const invited = evScope.filter(g => g.invited), confirmed = evScope.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(guestFilter.ev || null), spt = state.settings.seatsPerTable || 10;
  const tiers = cats('guestTier'), vip = tiers[0];
  const groupRows = groups.map(c => { const n = guests.filter(g => g.groupId === c.id).length, ex = c.expected || 0, p = ex ? Math.min(100, n / ex * 100) : (n ? 100 : 0); return `<div class="grp-row prog-row clickable ${guestFilter.group === c.id ? 'open' : ''}" data-grp="${c.id}" title="Bấm để lọc nhóm này"><div class="name">${esc(c.label)}<span class="sub">${c.parentId ? esc(catLabel(c.parentId)) : ''}</span></div><div class="track"><div class="bar-track"><div class="bar-fill ${ex && n >= ex ? 'ok' : ''}" style="width:${p}%"></div></div></div><div class="pct num ${ex && n < ex ? 'short' : ''}">${n}/${ex || '?'}</div></div>`; }).join('');
  const evChips = (sel) => sortedEvents().map(e => `<span class="chip ${sel.includes(e.id) ? 'on' : ''}" data-ev="${e.id}">${esc(e.name)}</span>`).join('');
  const defaultEvs = sortedEvents().filter(e => e.kind === 'main').map(e => e.id);
  const groupSel = (name, val) => `<select name="${name}">${catOpts('guestGroup', 'Nhóm…').map(o => `<option value="${o[0]}" ${o[0] === val ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  const quick = `<form class="quick-form" id="quickGuest">
    <div class="row"><input name="name" placeholder="Tên khách *" required style="grid-column:span 2">${groupSel('groupId', guestFilter.group)}<select name="headcount">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">Đi ${n} người</option>`).join('')}</select></div>
    <div class="row"><select name="tierId">${catOpts('guestTier', 'Mức…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><select name="channelId">${catOpts('guestChannel', 'Kênh mời…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><input name="phone" placeholder="SĐT"></div>
    <div class="row" style="grid-template-columns:1fr auto;align-items:center"><div class="chips" id="quickEv">${evChips(defaultEvs)}</div><button class="btn primary sm" type="submit">Lưu &amp; thêm tiếp</button></div>
  </form>
  <details style="margin-top:12px"><summary class="small muted" style="cursor:pointer">Dán cả danh sách (mỗi dòng 1 người)</summary>
    <form class="quick-form" id="bulkGuest" style="margin-top:8px">
      <div class="row">${groupSel('groupId', guestFilter.group)}<div class="chips" id="bulkEv">${evChips(defaultEvs)}</div></div>
      <textarea name="lines" rows="5" placeholder="Nguyễn Văn A&#10;Trần Thị B x2&#10;Lê C - 0912345678&#10;(x2 = đi 2 người; số điện thoại để cuối dòng)" style="border:1px solid var(--border-strong);border-radius:8px;padding:8px 10px;background:var(--bg);color:var(--ink);font-size:.84rem"></textarea>
      <div style="display:flex;justify-content:flex-end"><button class="btn primary sm" type="submit">Thêm tất cả</button></div>
    </form></details>`;
  const filtered = evScope.filter(g => (!guestFilter.owner || guestOwnerId(g) === guestFilter.owner) && (!guestFilter.group || g.groupId === guestFilter.group) && (!guestFilter.q || (g.name + ' ' + (g.phone || '') + ' ' + (g.relationNote || '')).toLowerCase().includes(guestFilter.q)) && (guestFilter.only !== 'uninvited' || !g.invited) && (guestFilter.only !== 'vip' || (vip && g.tierId === vip.id)) && (guestFilter.only !== 'unconfirmed' || !goStatus || g.statusId !== goStatus.id));
  const tierPill = g => { const c = catById(g.tierId); const i = c ? tiers.indexOf(c) : -1; return `<span class="pill ${i === 0 ? 'accent' : i === 1 ? 'ok' : 'neutral'} clickable-pill" data-cycle-tier title="Bấm để đổi mức">${c ? esc(c.label) : '—'}</span>`; };
  const stSel = g => `<select class="cell-sel" data-cell="statusId">${catOpts('guestStatus', '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (g.statusId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  const carerSel = g => `<select class="cell-sel" data-cell="carerId">${catOpts('assignee', '—').map(o => `<option value="${esc(o[0])}" ${o[0] === (g.carerId || '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  let listHTML;
  if (guestFilter.only === 'uninvited') {
    const byGroup = {}; filtered.forEach(g => (byGroup[g.groupId || '_'] = byGroup[g.groupId || '_'] || []).push(g));
    const keys = groups.map(c => c.id).filter(k => byGroup[k]).concat(byGroup._ ? ['_'] : []);
    listHTML = keys.length ? keys.map(k => `<div class="card"><div class="card-head"><h3>${esc(k === '_' ? 'Chưa xếp nhóm' : catLabel(k))}</h3><span class="small faint">${byGroup[k].length} người chưa mời</span></div><div class="card-body">${byGroup[k].map(g => `<div class="list-row" data-g="${g.id}"><div class="t"><div class="title" data-edit style="cursor:pointer">${esc(g.name)}${g.headcount > 1 ? ` <span class="faint small">×${g.headcount}</span>` : ''}</div><div class="meta">${g.phone ? `<a href="tel:${esc(g.phone)}">${esc(g.phone)}</a> · ` : ''}${g.channelId ? esc(catLabel(g.channelId)) : ''}${g.relationNote ? ' · ' + esc(g.relationNote) : ''}</div></div><button class="btn sm primary" data-inv>Đã mời</button></div>`).join('')}</div></div>`).join('')
      : '<div class="empty">Không còn ai chưa mời trong bộ lọc này.</div>';
  } else {
    const rows = filtered.map(g => `<tr data-g="${g.id}"><td class="clickable" data-edit>${esc(g.name)}${g.phone ? `<div class="sub">${esc(g.phone)}</div>` : ''}${g.relationNote ? `<div class="sub">${esc(g.relationNote)}</div>` : ''}</td><td>${esc(catLabel(guestOwnerId(g)))}<div class="sub">${esc(catLabel(g.groupId))}</div></td><td class="n"><span class="hc"><button class="btn icon-btn" data-hc="-1">−</button><b class="num">${g.headcount || 1}</b><button class="btn icon-btn" data-hc="1">+</button></span></td><td>${(g.eventIds || []).map(id => esc(evById(id)?.name || '')).filter(Boolean).join(', ') || '<span class="faint">—</span>'}</td><td><span class="tick ${g.invited ? 'on' : ''}" data-inv title="Bấm để đổi">${g.invited ? '✓' : ''}</span></td><td>${stSel(g)}</td><td>${tierPill(g)}</td><td>${carerSel(g)}</td><td><input class="cell-in" data-cell="table" value="${esc(g.table || '')}" placeholder="—" style="width:48px"></td></tr>`).join('');
    listHTML = `<div class="table-wrap"><table class="tbl"><thead><tr><th>Tên</th><th>Khách của · nhóm</th><th class="n">Đi</th><th>Mời dự</th><th>Đã mời</th><th>Xác nhận</th><th>Mức</th><th>Người care</th><th>Bàn</th></tr></thead><tbody>${rows || `<tr><td colspan="9" class="empty">${guests.length ? 'Không có khách khớp bộ lọc.' : 'Chưa có khách. Dùng "Thêm nhanh" hoặc dán danh sách ở trên.'}</td></tr>`}</tbody></table></div>
    <div class="small faint">${filtered.length} khách · bấm tên để sửa SĐT/ghi chú · các ô Đi, Đã mời, Xác nhận, Mức, Người care, Bàn sửa thẳng tại chỗ.</div>`;
  }
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Khách mời</h1><p>Chọn nhóm là app tự biết khách của ai. Số người đi → tổng suất → số mâm.</p></div><div class="actions"><div class="chips" id="evScope"><span class="chip ${!guestFilter.ev ? 'on' : ''}" data-scope="">Tất cả</span>${sortedEvents().map(e => `<span class="chip ${guestFilter.ev === e.id ? 'on' : ''}" data-scope="${e.id}">${esc(e.name)}</span>`).join('')}</div></div></div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">${guestFilter.ev ? 'Mời dự ' + esc(evById(guestFilter.ev)?.name || '') : 'Đã nhập / dự kiến'}</div><div class="v num">${evScope.length}${!guestFilter.ev ? `<small>/${expectedTotal}</small>` : ''}</div><div class="d">${guestFilter.ev ? seats + ' suất' : expectedTotal > guests.length ? `còn thiếu ${expectedTotal - guests.length}` : 'đủ theo dự kiến'}</div></div>
      <div class="stat-card"><div class="k">Đã mời</div><div class="v num">${invited.length}</div><div class="d">${evScope.length - invited.length} chưa mời</div></div>
      <div class="stat-card"><div class="k">Xác nhận đi</div><div class="v num ok">${confirmed.length}</div><div class="d">${sum(confirmed, g => g.headcount || 1)} suất đã xác nhận</div></div>
      <div class="stat-card"><div class="k">Số mâm ước tính</div><div class="v num accent">${Math.ceil(seats / spt)}</div><div class="d">${seats} suất ÷ ${spt}/mâm</div></div>
    </div>
    <div class="cols-2">
      <div class="card"><div class="card-head"><h3>Rà soát theo nhóm</h3><span class="small faint">bấm nhóm để lọc · sửa số dự kiến ở Cài đặt</span></div><div class="card-body">${groupRows || '<div class="empty">Chưa có nhóm. Thêm ở Cài đặt.</div>'}</div></div>
      <div class="card"><div class="card-head"><h3>Thêm nhanh</h3></div><div class="card-body pad">${quick}</div></div>
    </div>
    <div class="toolbar"><div class="search"><svg class="icon" viewBox="0 0 24 24" style="width:16px;height:16px"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="gq" placeholder="Tìm tên / SĐT / ghi chú…" value="${esc(guestFilter.q)}"></div>
      <div class="chips" id="ownerChips"><span class="chip ${!guestFilter.owner && !guestFilter.group ? 'on' : ''}" data-owner="">Tất cả</span>${cats('guestOwner').map(c => `<span class="chip ${guestFilter.owner === c.id ? 'on' : ''}" data-owner="${c.id}">${esc(c.label)}</span>`).join('')}${guestFilter.group ? `<span class="chip on" data-owner="">${esc(catLabel(guestFilter.group))} ✕</span>` : ''}</div>
      <div class="chips" id="onlyChips"><span class="chip ${guestFilter.only === 'uninvited' ? 'on' : ''}" data-only="uninvited">Đi mời (chưa mời)</span><span class="chip ${guestFilter.only === 'unconfirmed' ? 'on' : ''}" data-only="unconfirmed">Chưa xác nhận</span><span class="chip ${guestFilter.only === 'vip' ? 'on' : ''}" data-only="vip">${vip ? esc(vip.label) : 'VIP'}</span></div></div>
    ${listHTML}</section>`;
  const keepFocus = (id) => { const i = document.getElementById(id); if (i) { i.focus(); i.setSelectionRange?.(i.value.length, i.value.length); } };
  const qf = document.getElementById('quickGuest');
  qf.querySelectorAll('#quickEv .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  qf.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(qf); const name = fd.get('name').trim(); if (!name) return;
    state.guests.push({ id: uid(), name, groupId: fd.get('groupId') || null, headcount: Number(fd.get('headcount')) || 1, tierId: fd.get('tierId') || null, channelId: fd.get('channelId') || null, phone: fd.get('phone').trim(), eventIds: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev), invited: false, statusId: null, carerId: null, table: '', relationNote: '' });
    const keep = { groupId: fd.get('groupId'), tierId: fd.get('tierId'), channelId: fd.get('channelId'), evs: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev) };
    save(); renderGuests(); toast(`Đã thêm ${name}`);
    const nf = document.getElementById('quickGuest'); nf.groupId.value = keep.groupId; nf.tierId.value = keep.tierId; nf.channelId.value = keep.channelId; nf.querySelectorAll('#quickEv .chip').forEach(c => c.classList.toggle('on', keep.evs.includes(c.dataset.ev))); nf.name.focus();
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
  view().querySelectorAll('[data-scope]').forEach(c => c.onclick = () => { guestFilter.ev = c.dataset.scope; renderGuests(); });
  view().querySelectorAll('[data-owner]').forEach(c => c.onclick = () => { guestFilter.owner = c.dataset.owner; guestFilter.group = ''; renderGuests(); });
  view().querySelectorAll('[data-grp]').forEach(r => r.onclick = () => { guestFilter.group = guestFilter.group === r.dataset.grp ? '' : r.dataset.grp; guestFilter.owner = ''; renderGuests(); if (guestFilter.group) document.getElementById('quickGuest')?.name.focus(); });
  view().querySelectorAll('[data-only]').forEach(c => c.onclick = () => { guestFilter.only = guestFilter.only === c.dataset.only ? '' : c.dataset.only; renderGuests(); });
  view().querySelectorAll('[data-g]').forEach(el => {
    const g = state.guests.find(x => x.id === el.dataset.g);
    el.querySelector('[data-edit]')?.addEventListener('click', () => guestForm(g));
    el.querySelector('[data-inv]')?.addEventListener('click', () => { g.invited = !g.invited; if (g.invited) g.invitedAt = todayISO(); save(); renderGuests(); if (g.invited) toast(`Đã mời ${g.name}`, () => { g.invited = false; }); });
    el.querySelectorAll('[data-hc]').forEach(b => b.onclick = () => { g.headcount = Math.max(1, (g.headcount || 1) + Number(b.dataset.hc)); save(); renderGuests(); });
    el.querySelectorAll('[data-cell]').forEach(i => i.onchange = () => { const f = i.dataset.cell; g[f] = f === 'table' ? i.value.trim() : (i.value || null); save(); if (f !== 'table') renderGuests(); });
    el.querySelector('[data-cycle-tier]')?.addEventListener('click', () => { const i = tiers.findIndex(c => c.id === g.tierId); g.tierId = tiers[(i + 1) % tiers.length]?.id || null; save(); renderGuests(); });
  });
}

function renderSettings() {
  const groupsDef = [
    ['guestGroup', 'Nhóm khách (kèm số dự kiến, thuộc khách của ai)'], ['guestOwner', 'Khách của ai'], ['guestChannel', 'Kênh mời'], ['guestTier', 'Mức quan tâm khách'], ['guestStatus', 'Trạng thái xác nhận'],
    ['assignee', 'Người phụ trách / người care'], ['expenseCategory', 'Hạng mục chi'], ['vendor', 'Nhà cung cấp (tên · SĐT)'],
  ];
  const block = ([g, title]) => {
    const rows = cats(g).map((c, i, arr) => `<div class="cat-row" data-cat="${c.id}"><span class="lbl">${esc(c.label)}</span><span class="extra">${g === 'guestGroup' ? `${esc(c.parentId ? catLabel(c.parentId) : '')} · dự kiến ${c.expected || 0}` : g === 'vendor' ? esc(c.phone || '') : ''}</span><button class="btn icon-btn" data-up ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn icon-btn" data-down ${i === arr.length - 1 ? 'disabled' : ''}>↓</button><button class="btn icon-btn" data-ren>✎</button><button class="btn icon-btn" data-del>✕</button></div>`).join('');
    const extra = g === 'guestGroup' ? `<select data-f="parentId">${catOpts('guestOwner', 'Khách của…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><input class="narrow" type="number" data-f="expected" placeholder="Dự kiến" min="0">` : g === 'vendor' ? `<input class="narrow" data-f="phone" placeholder="SĐT">` : '';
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
      ${groupsDef.map(block).join('')}
    </div></section>`;
  document.getElementById('saveSettings').onclick = () => { const p = view(); state.settings.coupleName = p.querySelector('[name=coupleName]').value.trim(); state.settings.totalBudget = Number(p.querySelector('[name=totalBudget]').value) || 0; state.settings.seatsPerTable = Math.max(1, Number(p.querySelector('[name=seatsPerTable]').value) || 10); save(); render(); toast('Đã lưu cài đặt'); };
  document.getElementById('backup').onclick = backup;
  document.getElementById('restore').onchange = restore;
  document.getElementById('wipe').onclick = () => { if (confirm('Xoá TOÀN BỘ dữ liệu trên máy này? Hãy sao lưu trước. Không hoàn tác được.')) { state = seedState(); save(); render(); } };
  view().querySelectorAll('[data-group]').forEach(card => {
    const g = card.dataset.group;
    const add = () => {
      const lbl = card.querySelector('[data-f=label]').value.trim(); if (!lbl) return;
      const c = { id: uid(), group: g, label: lbl, order: cats(g).length };
      if (g === 'guestGroup') { c.parentId = card.querySelector('[data-f=parentId]').value || null; c.expected = Number(card.querySelector('[data-f=expected]').value) || 0; }
      if (g === 'vendor') c.phone = card.querySelector('[data-f=phone]').value.trim();
      state.categories.push(c); save(); renderSettings();
    };
    card.querySelector('[data-add]').onclick = add;
    card.querySelector('[data-f=label]').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    card.querySelectorAll('[data-cat]').forEach(row => {
      const c = catById(row.dataset.cat);
      row.querySelector('[data-del]').onclick = () => removeWithUndo(state.categories, c.id, c.label);
      row.querySelector('[data-ren]').onclick = () => {
        const nl = prompt('Tên mới:', c.label); if (nl === null) return; if (nl.trim()) c.label = nl.trim();
        if (g === 'guestGroup') { const ex = prompt('Số khách dự kiến:', c.expected || 0); if (ex !== null) c.expected = Number(ex) || 0; }
        if (g === 'vendor') { const ph = prompt('SĐT / liên hệ:', c.phone || ''); if (ph !== null) c.phone = ph.trim(); }
        save(); renderSettings();
      };
      const move = dir => { const list = cats(g); const i = list.indexOf(c); const j = i + dir; if (j < 0 || j >= list.length) return; list.forEach((x, k) => x.order = k); list[i].order = j; list[j].order = i; save(); renderSettings(); };
      row.querySelector('[data-up]').onclick = () => move(-1);
      row.querySelector('[data-down]').onclick = () => move(1);
    });
  });
}

// ---------- Backup / restore / export ----------
function download(name, text, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function backup() { state.settings.lastBackup = new Date().toLocaleString('vi-VN'); save(); download(`so-cuoi-${todayISO()}.json`, JSON.stringify(state, null, 2)); render(); }
function restore(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.events || !d.categories) throw new Error('Không đúng định dạng'); if (confirm('Thay toàn bộ dữ liệu hiện tại bằng file này?')) { state = d; save(); render(); toast('Đã nhập dữ liệu'); } } catch (err) { alert('Không đọc được file: ' + err.message); } };
  r.readAsText(f);
}
function exportSummary() {
  const lines = ['SỔ CƯỚI — TỔNG KẾT ' + fmtD(todayISO(), true), '', '== VIỆC ĐÃ LÀM =='];
  state.tasks.filter(t => t.progress >= 100).forEach(t => lines.push(`${fmtD(t.doneAt, true)}\t${t.title}\t${t.eventId ? evById(t.eventId)?.name || '' : 'Chung'}\t${t.assigneeId ? catLabel(t.assigneeId) : ''}`));
  lines.push('', '== CHI PHÍ ==', 'Sản phẩm/dịch vụ\tHạng mục\tNhà cung cấp\tDự kiến\tĐã trả');
  state.expenses.forEach(e => lines.push(`${e.title}\t${catLabel(e.categoryId)}\t${e.vendorId ? catLabel(e.vendorId) : ''}\t${e.planned || 0}\t${expPaid(e)}`));
  lines.push('', '== KHÁCH MỜI ==', 'Tên\tKhách của\tNhóm\tSố người\tĐã mời\tXác nhận\tMức\tBàn');
  state.guests.forEach(g => lines.push(`${g.name}\t${catLabel(guestOwnerId(g))}\t${catLabel(g.groupId)}\t${g.headcount || 1}\t${g.invited ? 'x' : ''}\t${g.statusId ? catLabel(g.statusId) : ''}\t${g.tierId ? catLabel(g.tierId) : ''}\t${g.table || ''}`));
  download(`so-cuoi-tong-ket-${todayISO()}.tsv`, lines.join('\n'), 'text/tab-separated-values');
}

// ---------- Router ----------
function render() {
  const hash = location.hash.replace(/^#\/?/, '') || 'overview';
  const [tab, sub] = hash.split('/');
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  renderTopbar();
  ({ overview: () => renderOverview(sub), plan: () => renderPlan(sub), expenses: renderExpenses, guests: renderGuests, settings: renderSettings }[tab] || (() => renderOverview()))();
  closeNav();
}
const sidebar = document.getElementById('sidebar'), scrim = document.getElementById('scrim');
function closeNav() { sidebar.classList.remove('open'); scrim.hidden = true; }
document.getElementById('openNav').onclick = () => { sidebar.classList.add('open'); scrim.hidden = false; };
scrim.onclick = closeNav;
window.addEventListener('hashchange', () => { document.getElementById('view').scrollTop = 0; render(); });
document.getElementById('quickAdd').onclick = () => { const tab = location.hash.split('/')[1]; if (tab === 'expenses') expenseForm(); else if (tab === 'guests') guestForm(); else { location.hash = '#/plan'; setTimeout(() => view().querySelector('[data-add-for]')?.focus(), 50); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('modalRoot').innerHTML = ''; });

// ---------- Boot ----------
(async () => {
  try { state = await idbGet(KEY); } catch (e) { console.warn('IDB lỗi, dùng bộ nhớ tạm', e); }
  if (!state) { state = seedState(); save(); }
  state.tasks.forEach(t => { delete t.startDate; if (t.deadlineMode) { t.fixed = t.deadlineMode === 'fixed'; if (t.fixed) t.daysBefore = null; delete t.deadlineMode; } });
  if (!state.settings.lastBackup || (Date.now() - (state.settings.lastBackupTs || 0)) > 7 * 86400000) { /* nhắc nhẹ trong Cài đặt, không chặn */ }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
