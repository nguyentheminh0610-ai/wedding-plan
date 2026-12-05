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
const sortedEvents = () => [...state.events].sort(byOrder);

function taskDeadline(t) {
  if (t.deadlineMode === 'relative') { const ev = evById(t.eventId); return ev?.date ? addDays(ev.date, -(Number(t.daysBefore) || 0)) : null; }
  return t.deadlineDate || null;
}
function taskStart(t) { if (t.startDate) return t.startDate; const d = taskDeadline(t); return d ? addDays(d, -7) : null; }
function taskStatus(t) {
  const today = todayISO(), dl = taskDeadline(t), st = taskStart(t);
  if ((t.progress || 0) >= 100) return 'done';
  if (dl && dl < today) return 'late';
  if (st && st <= today && !(t.progress > 0)) return 'rush';
  if (dl && daysDiff(today, dl) <= 7) return 'soon';
  return 'normal';
}
const STATUS_PILL = { late: ['danger', 'Quá hạn'], rush: ['warn', 'Sắp bị vội'], soon: ['neutral', 'Tuần này'], done: ['ok', 'Xong'] };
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
function eventForm(ev) {
  const isNew = !ev; ev = ev || { kind: 'main' };
  openModal(isNew ? 'Thêm sự kiện' : 'Sửa sự kiện', `<div class="form-grid">
    ${F.text('name', 'Tên sự kiện', ev.name, 'vd Lễ lại mặt', 'full')}
    ${F.date('date', 'Ngày (dương lịch)', ev.date)} ${F.time('time', 'Giờ', ev.time)}
    ${F.text('location', 'Địa điểm', ev.location, '', 'full')}
    ${F.select('kind', 'Loại', [['main', 'Lễ chính'], ['sub', 'Sự kiện phụ']], ev.kind)}
    ${F.text('lunar', 'Ngày âm (ghi nhớ)', ev.lunar, 'vd 12/3 âm')}
    ${F.area('note', 'Ghi chú', ev.note)}
  </div>`, {
    onSubmit: fd => {
      const name = fd.get('name').trim(); if (!name) return false;
      const data = { name, date: fd.get('date'), time: fd.get('time'), location: fd.get('location').trim(), kind: fd.get('kind'), lunar: fd.get('lunar').trim(), note: fd.get('note').trim() };
      if (isNew) state.events.push({ id: uid(), order: state.events.length, ...data }); else Object.assign(ev, data);
    },
    onDelete: isNew ? null : () => {
      if (state.tasks.some(t => t.eventId === ev.id) && !confirm('Sự kiện này có việc bên dưới. Việc sẽ chuyển sang "Việc chung". Xoá?')) return;
      state.tasks.forEach(t => { if (t.eventId === ev.id) t.eventId = null; });
      state.guests.forEach(g => { g.eventIds = (g.eventIds || []).filter(x => x !== ev.id); });
      removeWithUndo(state.events, ev.id, ev.name);
    },
  });
}

function taskForm(t, defaults = {}) {
  const isNew = !t; t = t || { progress: 0, deadlineMode: 'fixed', subtasks: [], ...defaults };
  const subs = (t.subtasks || []).map(s => subRow(s)).join('');
  openModal(isNew ? 'Thêm việc' : 'Sửa việc', `<div class="form-grid">
    ${F.text('title', 'Việc', t.title, 'vd Đặt đội bê tráp', 'full')}
    ${F.select('eventId', 'Thuộc sự kiện', evOpts('Việc chung'), t.eventId || '')}
    ${F.select('assigneeId', 'Phụ trách', catOpts('assignee', '—'), t.assigneeId || '')}
    ${F.date('startDate', 'Ngày bắt đầu (trống = hạn − 7 ngày)', t.startDate)}
    <div class="field"><label>Hạn</label>
      <div class="check-row" style="margin-bottom:6px"><label><input type="radio" name="deadlineMode" value="fixed" ${t.deadlineMode !== 'relative' ? 'checked' : ''}> Ngày cố định</label><label><input type="radio" name="deadlineMode" value="relative" ${t.deadlineMode === 'relative' ? 'checked' : ''}> Trước sự kiện</label></div>
      <input type="date" name="deadlineDate" value="${esc(t.deadlineDate || '')}" id="dlFixed">
      <div id="dlRel" style="display:flex;gap:6px;align-items:center"><input type="number" name="daysBefore" value="${esc(t.daysBefore ?? 30)}" min="0" style="width:90px"><span class="small muted">ngày trước sự kiện</span></div>
    </div>
    ${F.select('progress', 'Tiến độ', [[0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '100% — xong']].map(x => [String(x[0]), x[1]]), String(t.progress || 0))}
    <div class="field full"><label>Việc con</label><div class="sub-list" id="subList">${subs}</div><button type="button" class="btn sm" id="addSub" style="margin-top:6px;align-self:flex-start">+ Việc con</button></div>
    ${F.area('note', 'Ghi chú', t.note)}
  </div>`, {
    onSubmit: (fd, form) => {
      const title = fd.get('title').trim(); if (!title) return false;
      const subtasks = [...form.querySelectorAll('#subList .sl')].map(r => ({ id: r.dataset.id || uid(), title: r.querySelector('input[type=text]').value.trim(), done: r.querySelector('input[type=checkbox]').checked })).filter(s => s.title);
      const data = { title, eventId: fd.get('eventId') || null, assigneeId: fd.get('assigneeId') || null, startDate: fd.get('startDate') || '', deadlineMode: fd.get('deadlineMode'), deadlineDate: fd.get('deadlineDate') || '', daysBefore: Number(fd.get('daysBefore')) || 0, progress: Number(fd.get('progress')), subtasks, note: fd.get('note').trim() };
      if (data.progress >= 100 && !t.doneAt) data.doneAt = todayISO(); if (data.progress < 100) data.doneAt = null;
      if (isNew) state.tasks.push({ id: uid(), order: state.tasks.length, ...data }); else Object.assign(t, data);
    },
    onDelete: isNew ? null : () => removeWithUndo(state.tasks, t.id, t.title),
  });
  const form = document.getElementById('modalForm');
  const syncMode = () => { const rel = form.deadlineMode.value === 'relative'; form.querySelector('#dlFixed').style.display = rel ? 'none' : ''; form.querySelector('#dlRel').style.display = rel ? '' : 'none'; };
  form.querySelectorAll('[name=deadlineMode]').forEach(r => r.onchange = syncMode); syncMode();
  form.querySelector('#addSub').onclick = () => { form.querySelector('#subList').insertAdjacentHTML('beforeend', subRow({ id: uid(), title: '', done: false })); form.querySelector('#subList .sl:last-child input[type=text]').focus(); };
  form.querySelector('#subList').addEventListener('click', e => { if (e.target.dataset.rm) e.target.closest('.sl').remove(); });
}
const subRow = s => `<div class="sl" data-id="${s.id}"><input type="checkbox" ${s.done ? 'checked' : ''}><input type="text" value="${esc(s.title)}" placeholder="Việc con"><button type="button" class="btn icon-btn" data-rm="1">✕</button></div>`;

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
    ${F.select('ownerId', 'Khách của', catOpts('guestOwner', '—'), g.ownerId || '')}
    ${F.select('groupId', 'Nhóm', catOpts('guestGroup', '—'), g.groupId || '')}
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
      const data = { name, ownerId: fd.get('ownerId') || null, groupId: fd.get('groupId') || null, headcount: Math.max(1, Number(fd.get('headcount')) || 1), phone: fd.get('phone').trim(), eventIds: sortedEvents().filter(e => fd.get('ev_' + e.id)).map(e => e.id), channelId: fd.get('channelId') || null, invited: !!fd.get('invited'), statusId: fd.get('statusId') || null, tierId: fd.get('tierId') || null, carerId: fd.get('carerId') || null, table: fd.get('table').trim(), relationNote: fd.get('relationNote').trim() };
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
  const stats = { late: 0, rush: 0, soon: 0, done: 0 };
  tasks.forEach(t => { const s = taskStatus(t); if (stats[s] !== undefined) stats[s]++; });
  const overall = tasks.length ? Math.round(sum(tasks, t => t.progress || 0) / tasks.length) : 0;
  const planned = sum(state.expenses, e => e.planned), paid = sum(state.expenses, expPaid);
  const budget = state.settings.totalBudget || 0;
  const dueSoon = state.expenses.flatMap(e => (e.installments || []).filter(i => !i.paid && i.dueDate && daysDiff(today, i.dueDate) <= 14).map(i => ({ e, i })));
  const guests = state.guests, expectedTotal = sum(cats('guestGroup'), c => c.expected), invited = guests.filter(g => g.invited).length;
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const confirmed = guests.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(), tables = Math.ceil(seats / (state.settings.seatsPerTable || 10));
  const attention = tasks.filter(t => ['late', 'rush', 'soon'].includes(taskStatus(t))).sort((a, b) => ({ late: 0, rush: 1, soon: 2 }[taskStatus(a)] - { late: 0, rush: 1, soon: 2 }[taskStatus(b)]));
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
  const catRows = cats('expenseCategory').map(c => { const es = state.expenses.filter(e => e.categoryId === c.id); if (!es.length) return ''; const pl = sum(es, e => e.planned), pd = sum(es, expPaid); return `<div class="prog-row"><div class="name">${esc(c.label)}</div><div class="track"><div class="bar-track"><div class="bar-fill ${pl && pd >= pl ? 'ok' : ''}" style="width:${pl ? Math.min(100, pd / pl * 100) : 0}%"></div></div></div><div class="pct num">${fmtTr(pd)}/${fmtTr(pl)}</div></div>`; }).join('');

  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Tổng quan</h1><p>Tiến độ việc, ngân sách và khách mời — gộp từ mọi sự kiện.</p></div><div class="actions">${seg}</div></div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">Tiến độ chung</div><div class="v">${overall}%</div><div class="d">${tasks.length} việc · ${stats.done} xong</div></div>
      <div class="stat-card"><div class="k">Quá hạn</div><div class="v ${stats.late ? 'accent' : ''}">${stats.late}</div><div class="d">việc qua hạn chưa xong</div></div>
      <div class="stat-card"><div class="k">Sắp bị vội</div><div class="v ${stats.rush ? 'warn' : ''}">${stats.rush}</div><div class="d">đã tới ngày nên bắt đầu, còn 0%</div></div>
      <div class="stat-card"><div class="k">Tuần này</div><div class="v">${stats.soon}</div><div class="d">việc tới hạn trong 7 ngày</div></div>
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
          ${catRows ? `<div class="card-body" style="border-top:1px solid var(--border)">${catRows}</div>` : ''}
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
  view().querySelectorAll('[data-task]').forEach(el => el.onclick = () => taskForm(state.tasks.find(t => t.id === el.dataset.task)));
}

function renderPlan(sub) {
  const gantt = sub === 'gantt';
  const head = `<div class="panel-head"><div><h1>Kế hoạch</h1><p>Mỗi sự kiện một khối, việc nằm bên dưới. Bấm ô tiến độ để chọn 0 / 25 / 50 / 75 / 100%.</p></div>
    <div class="actions"><div class="seg"><a class="${!gantt ? 'on' : ''}" href="#/plan" style="text-decoration:none;padding:6px 14px;font-size:.78rem;font-weight:600;color:${!gantt ? 'var(--accent-ink)' : 'var(--ink-soft)'}">Danh sách</a><a class="${gantt ? 'on' : ''}" href="#/plan/gantt" style="text-decoration:none;padding:6px 14px;font-size:.78rem;font-weight:600;color:${gantt ? 'var(--accent-ink)' : 'var(--ink-soft)'}">Timeline</a></div>
    <button class="btn sm" id="addEvent">+ Sự kiện</button><button class="btn sm" id="suggest">Việc gợi ý</button><button class="btn primary sm" id="addTask">+ Việc</button></div></div>`;
  view().innerHTML = `<section class="panel">${head}<div id="planBody"></div></section>`;
  document.getElementById('addEvent').onclick = () => eventForm();
  document.getElementById('addTask').onclick = () => taskForm();
  document.getElementById('suggest').onclick = suggestModal;
  if (gantt) renderGantt(); else renderPlanList();
}

function renderPlanList() {
  const blocks = [...sortedEvents().map(e => ({ ev: e, tasks: state.tasks.filter(t => t.eventId === e.id) })), { ev: null, tasks: state.tasks.filter(t => !t.eventId) }];
  const html = blocks.map(({ ev, tasks }) => {
    const p = ev ? eventProgress(ev.id) : eventProgress(null);
    const rows = tasks.sort(byOrder).map(t => taskRowHTML(t)).join('');
    const headInfo = ev ? `<span class="date">${ev.date ? fmtD(ev.date, true) + (ev.time ? ' · ' + ev.time : '') : 'chưa đặt ngày'}${ev.location ? ' · ' + esc(ev.location) : ''}</span><span class="pill ${ev.kind === 'main' ? 'accent' : 'gold'}">${ev.kind === 'main' ? 'Lễ chính' : 'Sự kiện phụ'}</span>` : `<span class="date">Không thuộc sự kiện nào</span>`;
    return `<div class="event-block ${ev ? ev.kind : 'general'}">
      <div class="event-head"><h2 ${ev ? `data-ev="${ev.id}"` : ''}>${esc(ev ? ev.name : 'Việc chung')}</h2>${headInfo}<span class="spacer"></span><div class="mini-prog"><span>${p}%</span><div class="bar-track"><div class="bar-fill ${ev?.kind === 'sub' ? 'gold' : ''} ${p >= 100 ? 'ok' : ''}" style="width:${p}%"></div></div></div></div>
      ${tasks.length ? `<div class="task-row head"><span></span><span>Việc</span><span>Bắt đầu → Hạn</span><span>Tiến độ</span><span>Phụ trách</span><span></span></div>${rows}` : ''}
      <div class="add-task"><span>+</span><input data-add-for="${ev ? ev.id : ''}" placeholder="Thêm việc${ev ? ' cho ' + esc(ev.name) : ' chung'}… (Enter)"></div>
    </div>`;
  }).join('');
  document.getElementById('planBody').innerHTML = html;
  bindPlanList(document.getElementById('planBody'));
}
function taskRowHTML(t) {
  const p = t.progress || 0, st = taskStatus(t), level = Math.round(p / 25);
  const subs = t.subtasks || [], sd = subs.filter(s => s.done).length;
  const steps = [0, 1, 2, 3, 4].map(i => `<button data-step="${i}" class="${p > 0 && i < level ? 'on' : ''} ${p >= 100 ? 'full' : ''}" title="${i * 25}%"></button>`).join('');
  const dl = taskDeadline(t), stD = taskStart(t);
  const rel = t.deadlineMode === 'relative' ? `<span class="pill neutral">T-${t.daysBefore}</span>` : '';
  return `<div class="task-row ${st === 'done' ? 'done' : ''}" data-task="${t.id}">
    <input type="checkbox" data-done ${p >= 100 ? 'checked' : ''} title="Đánh dấu xong">
    <div><div class="title" data-edit>${esc(t.title)} ${statusPill(t)}</div>${subs.length ? `<div class="subs">${sd}/${subs.length} việc con: ${subs.map(s => (s.done ? '✓ ' : '') + esc(s.title)).join(' · ')}</div>` : ''}${t.note ? `<div class="subs">${esc(t.note)}</div>` : ''}</div>
    <div class="dates">${stD ? fmtD(stD) : '—'} → ${dl ? fmtD(dl) : '—'} ${rel}</div>
    <div class="steps-wrap"><div class="steps">${steps}</div><span class="pctlbl">${p}%</span></div>
    <div class="who">${t.assigneeId ? esc(catLabel(t.assigneeId)) : '<span class="faint">—</span>'}</div>
    <button class="btn icon-btn" data-edit title="Sửa">✎</button>
  </div>`;
}
function bindPlanList(root) {
  root.querySelectorAll('[data-ev]').forEach(h => h.onclick = () => eventForm(evById(h.dataset.ev)));
  root.querySelectorAll('.task-row[data-task]').forEach(row => {
    const t = state.tasks.find(x => x.id === row.dataset.task);
    row.querySelectorAll('[data-edit]').forEach(el => el.onclick = () => taskForm(t));
    row.querySelector('[data-done]').onchange = e => setProgress(t, e.target.checked ? 100 : 0);
    row.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const i = Number(b.dataset.step); setProgress(t, i === 0 && t.progress === 25 ? 0 : (i + 1) * 25 > 100 ? 100 : i === 0 ? 25 : (i + 1) * 25); });
  });
  root.querySelectorAll('[data-add-for]').forEach(inp => inp.onkeydown = e => {
    if (e.key !== 'Enter') return; const title = inp.value.trim(); if (!title) return;
    const evId = inp.dataset.addFor || null, ev = evId ? evById(evId) : null;
    state.tasks.push({ id: uid(), title, eventId: evId, assigneeId: null, startDate: '', deadlineMode: ev?.date ? 'relative' : 'fixed', deadlineDate: '', daysBefore: 30, progress: 0, subtasks: [], note: '', order: state.tasks.length });
    save(); render(); const again = view().querySelector(`[data-add-for="${evId || ''}"]`); if (again) again.focus();
  });
}
function setProgress(t, p) { t.progress = p; if (p >= 100) t.doneAt = t.doneAt || todayISO(); else t.doneAt = null; save(); render(); }

function renderGantt() {
  const today = todayISO();
  const dates = [today];
  state.events.forEach(e => e.date && dates.push(e.date));
  state.tasks.forEach(t => { const s = taskStart(t), d = taskDeadline(t); if (s) dates.push(s); if (d) dates.push(d); });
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
  const rowsFor = (tasks) => tasks.sort(byOrder).map(t => {
    const s = taskStart(t), d = taskDeadline(t); const st = taskStatus(t);
    if (!s || !d) return `<div class="g-row"><div class="g-label">${esc(t.title)}<span class="m">chưa có hạn</span></div><div class="g-lane">${grid}</div></div>`;
    const l = pct(s), w = Math.max(0.6, pct(d) - l);
    return `<div class="g-row"><div class="g-label">${esc(t.title)}<span class="m">${t.assigneeId ? esc(catLabel(t.assigneeId)) + ' · ' : ''}${t.progress || 0}%${st === 'late' ? ' · quá hạn' : st === 'rush' ? ' · sắp vội' : ''}</span></div><div class="g-lane">${grid}<div class="g-bar ${st}" data-task="${t.id}" style="left:${l}%;width:${w}%" title="${fmtD(s)} → ${fmtD(d)}"><div class="fill" style="width:${t.progress || 0}%"></div></div></div></div>`;
  }).join('');
  const blocks = sortedEvents().map(e => `<div class="g-row evt"><div class="g-label" data-ev="${e.id}" style="cursor:pointer">${esc(e.name)}<span class="m">${e.date ? fmtD(e.date, true) : 'chưa đặt ngày'}</span></div><div class="g-lane">${grid}${todayLine}${e.date ? `<div class="g-mile ${e.kind === 'sub' ? 'gold' : ''}" style="left:calc(${pct(e.date)}% - 7px)"></div>` : ''}</div></div>${rowsFor(state.tasks.filter(t => t.eventId === e.id))}`).join('');
  const gen = state.tasks.filter(t => !t.eventId);
  const genBlock = gen.length ? `<div class="g-row evt"><div class="g-label">Việc chung</div><div class="g-lane">${grid}${todayLine}</div></div>${rowsFor(gen)}` : '';
  document.getElementById('planBody').innerHTML = `<div class="gantt"><div class="gantt-inner"><div class="g-head"><div></div><div class="g-months">${monthHead}</div></div>${blocks}${genBlock}</div></div>
    <div class="legend"><span><i style="background:var(--accent)"></i> Đang làm</span><span><i style="background:var(--success)"></i> Xong</span><span><i style="background:var(--danger)"></i> Quá hạn</span><span><i style="background:var(--warning-bg);border:1px solid var(--warning)"></i> Sắp bị vội</span><span><i style="background:var(--accent);width:9px;transform:rotate(45deg)"></i> Mốc sự kiện</span><span><i style="background:var(--accent);width:2px;height:12px;opacity:.5"></i> Hôm nay</span></div>`;
  view().querySelectorAll('.g-bar[data-task]').forEach(b => b.onclick = () => taskForm(state.tasks.find(t => t.id === b.dataset.task)));
  view().querySelectorAll('[data-ev]').forEach(h => h.onclick = () => eventForm(evById(h.dataset.ev)));
}

function suggestModal() {
  const existing = new Set(state.tasks.map(t => t.title.toLowerCase()));
  const evSel = evOpts('Việc chung');
  const body = Object.entries(SUGGESTED).map(([grp, items]) => `<div><div class="section-title" style="margin-top:6px">${esc(grp)}</div><div class="check-row" style="flex-direction:column;gap:6px">${items.map(it => `<label style="${existing.has(it.toLowerCase()) ? 'opacity:.45' : ''}"><input type="checkbox" name="sg" value="${esc(it)}" data-grp="${esc(grp)}" ${existing.has(it.toLowerCase()) ? 'disabled' : ''}> ${esc(it)}${existing.has(it.toLowerCase()) ? ' <span class="small faint">(đã có)</span>' : ''}</label>`).join('')}</div></div>`).join('');
  openModal('Việc gợi ý (phong tục miền Bắc)', `<p class="small muted" style="margin:0">Tick những việc còn thiếu. Việc sẽ gắn vào sự kiện cùng tên nếu có, hoặc chọn bên dưới.</p>${F.select('fallbackEv', 'Việc không khớp tên sự kiện → gắn vào', evSel, '')}${body}`, {
    submitLabel: 'Thêm các việc đã chọn',
    onSubmit: (fd, form) => {
      const fb = fd.get('fallbackEv') || null;
      form.querySelectorAll('input[name=sg]:checked').forEach(cb => {
        const ev = state.events.find(e => e.name.toLowerCase() === cb.dataset.grp.toLowerCase());
        const evId = ev ? ev.id : fb;
        state.tasks.push({ id: uid(), title: cb.value, eventId: evId, assigneeId: null, startDate: '', deadlineMode: evId && evById(evId)?.date ? 'relative' : 'fixed', deadlineDate: '', daysBefore: 30, progress: 0, subtasks: [], note: '', order: state.tasks.length });
      });
    },
  });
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
    return `<tr class="clickable" data-exp="${e.id}"><td>${esc(e.title)}<div class="sub">${esc(catLabel(e.categoryId))}${e.eventId ? ' · ' + esc(evById(e.eventId)?.name || '') : ''}${e.note ? ' · ' + esc(e.note) : ''}</div></td><td>${e.vendorId ? esc(catLabel(e.vendorId)) : '<span class="faint">—</span>'}</td><td>${pills}</td><td class="n">${(e.planned || 0).toLocaleString('vi-VN')}</td><td class="n">${pd.toLocaleString('vi-VN')}</td></tr>`;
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
  view().querySelectorAll('[data-exp]').forEach(el => el.addEventListener('click', e => { if (e.target.closest('[data-pay]')) return; expenseForm(state.expenses.find(x => x.id === el.dataset.exp)); }));
  view().querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { const [eid, iid] = b.dataset.pay.split(':'); const i = state.expenses.find(x => x.id === eid)?.installments.find(x => x.id === iid); if (i) { i.paid = true; i.paidDate = todayISO(); save(); render(); toast('Đã ghi nhận đã trả'); } });
}

let guestFilter = { q: '', owner: '', only: '' };
function renderGuests() {
  const guests = state.guests, groups = cats('guestGroup');
  const expectedTotal = sum(groups, c => c.expected);
  const goStatus = cats('guestStatus').find(c => c.label === 'Đi');
  const invited = guests.filter(g => g.invited), confirmed = guests.filter(g => goStatus && g.statusId === goStatus.id);
  const seats = guestSeats(), spt = state.settings.seatsPerTable || 10;
  const vip = cats('guestTier')[0];
  const groupRows = groups.map(c => { const n = guests.filter(g => g.groupId === c.id).length, ex = c.expected || 0, p = ex ? Math.min(100, n / ex * 100) : (n ? 100 : 0); return `<div class="grp-row prog-row"><div class="name">${esc(c.label)}<span class="sub">${c.parentId ? esc(catLabel(c.parentId)) : ''}</span></div><div class="track"><div class="bar-track"><div class="bar-fill ${ex && n >= ex ? 'ok' : ''}" style="width:${p}%"></div></div></div><div class="pct num ${ex && n < ex ? 'short' : ''}">${n}/${ex || '?'}</div></div>`; }).join('');
  const perEvent = sortedEvents().map(e => `<span class="pill neutral">${esc(e.name)}: ${guestSeats(e.id)} suất → ${Math.ceil(guestSeats(e.id) / spt)} mâm</span>`).join(' ');
  const quick = `<form class="quick-form" id="quickGuest">
    <div class="row"><input name="name" placeholder="Tên khách *" required style="grid-column:span 2"><select name="ownerId">${catOpts('guestOwner', 'Khách của…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><select name="groupId">${catOpts('guestGroup', 'Nhóm…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select></div>
    <div class="row"><select name="headcount">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">Đi ${n} người</option>`).join('')}</select><select name="tierId">${catOpts('guestTier', 'Mức…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><select name="channelId">${catOpts('guestChannel', 'Kênh mời…').map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select><input name="phone" placeholder="SĐT"></div>
    <div class="row" style="grid-template-columns:1fr auto;align-items:center"><div class="chips" id="quickEv">${sortedEvents().map(e => `<span class="chip ${e.kind === 'main' ? 'on' : ''}" data-ev="${e.id}">${esc(e.name)}</span>`).join('')}</div><button class="btn primary sm" type="submit">Lưu &amp; thêm tiếp</button></div>
  </form>`;
  const filtered = guests.filter(g => (!guestFilter.owner || g.ownerId === guestFilter.owner) && (!guestFilter.q || (g.name + ' ' + (g.phone || '')).toLowerCase().includes(guestFilter.q)) && (guestFilter.only !== 'uninvited' || !g.invited) && (guestFilter.only !== 'vip' || (vip && g.tierId === vip.id)) && (guestFilter.only !== 'unconfirmed' || !goStatus || g.statusId !== goStatus.id));
  const tierPill = id => { const c = catById(id); if (!c) return '<span class="faint">—</span>'; const i = cats('guestTier').indexOf(c); return `<span class="pill ${i === 0 ? 'accent' : i === 1 ? 'ok' : 'neutral'}">${esc(c.label)}</span>`; };
  const stPill = id => { const c = catById(id); if (!c) return '<span class="faint">—</span>'; const l = c.label.toLowerCase(); return `<span class="pill ${l.includes('không') ? 'danger' : l === 'đi' ? 'ok' : 'warn'}">${esc(c.label)}</span>`; };
  const rows = filtered.map(g => `<tr data-g="${g.id}"><td class="clickable" data-edit>${esc(g.name)}${g.relationNote ? `<div class="sub">${esc(g.relationNote)}</div>` : ''}</td><td>${esc(catLabel(g.ownerId))}</td><td>${esc(catLabel(g.groupId))}</td><td class="n">${g.headcount || 1}</td><td>${(g.eventIds || []).map(id => esc(evById(id)?.name || '')).filter(Boolean).join(', ') || '<span class="faint">—</span>'}</td><td>${g.channelId ? esc(catLabel(g.channelId)) : '<span class="faint">—</span>'}</td><td><span class="tick ${g.invited ? 'on' : ''}" data-inv title="Bấm để đổi">${g.invited ? '✓' : ''}</span></td><td>${stPill(g.statusId)}</td><td>${tierPill(g.tierId)}</td><td>${g.carerId ? esc(catLabel(g.carerId)) : '<span class="faint">—</span>'}</td><td>${esc(g.table || '—')}</td></tr>`).join('');
  view().innerHTML = `<section class="panel"><div class="panel-head"><div><h1>Khách mời</h1><p>Khách của ai → nhóm (mỗi nhóm có số dự kiến để rà sót). Số người đi → tổng suất → số mâm.</p></div><div class="actions"><button class="btn primary sm" id="addGuest">+ Thêm khách (đầy đủ)</button></div></div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">Đã nhập / dự kiến</div><div class="v num">${guests.length}<small>/${expectedTotal}</small></div><div class="d">${expectedTotal > guests.length ? `còn thiếu ${expectedTotal - guests.length}` : 'đủ theo dự kiến'}</div></div>
      <div class="stat-card"><div class="k">Đã mời</div><div class="v num">${invited.length}</div><div class="d">${guests.length - invited.length} chưa mời</div></div>
      <div class="stat-card"><div class="k">Xác nhận đi</div><div class="v num ok">${confirmed.length}</div><div class="d">${sum(confirmed, g => g.headcount || 1)} suất đã xác nhận</div></div>
      <div class="stat-card"><div class="k">Số mâm ước tính</div><div class="v num accent">${Math.ceil(seats / spt)}</div><div class="d">${seats} suất ÷ ${spt}/mâm</div></div>
    </div>
    <div class="cols-2">
      <div class="card"><div class="card-head"><h3>Rà soát theo nhóm</h3><span class="small faint">đã nhập / dự kiến · sửa số dự kiến ở Cài đặt</span></div><div class="card-body">${groupRows || '<div class="empty">Chưa có nhóm. Thêm ở Cài đặt.</div>'}</div></div>
      <div class="card"><div class="card-head"><h3>Thêm nhanh</h3></div><div class="card-body pad">${quick}</div></div>
    </div>
    ${perEvent ? `<div class="small muted" style="margin:-8px 0 14px">${perEvent}</div>` : ''}
    <div class="toolbar"><div class="search"><svg class="icon" viewBox="0 0 24 24" style="width:16px;height:16px"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="gq" placeholder="Tìm tên / SĐT…" value="${esc(guestFilter.q)}"></div>
      <div class="chips" id="ownerChips"><span class="chip ${!guestFilter.owner ? 'on' : ''}" data-owner="">Tất cả</span>${cats('guestOwner').map(c => `<span class="chip ${guestFilter.owner === c.id ? 'on' : ''}" data-owner="${c.id}">${esc(c.label)}</span>`).join('')}</div>
      <div class="chips" id="onlyChips"><span class="chip ${guestFilter.only === 'uninvited' ? 'on' : ''}" data-only="uninvited">Chưa mời</span><span class="chip ${guestFilter.only === 'unconfirmed' ? 'on' : ''}" data-only="unconfirmed">Chưa xác nhận</span><span class="chip ${guestFilter.only === 'vip' ? 'on' : ''}" data-only="vip">${vip ? esc(vip.label) : 'VIP'}</span></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Tên</th><th>Khách của</th><th>Nhóm</th><th class="n">Đi</th><th>Mời dự</th><th>Kênh</th><th>Đã mời</th><th>Xác nhận</th><th>Mức</th><th>Người care</th><th>Bàn</th></tr></thead><tbody>${rows || `<tr><td colspan="11" class="empty">${guests.length ? 'Không có khách khớp bộ lọc.' : 'Chưa có khách. Dùng "Thêm nhanh" ở trên.'}</td></tr>`}</tbody></table></div>
    <div class="small faint">${filtered.length} khách hiển thị · bấm tên để sửa đầy đủ, bấm ô "Đã mời" để đổi nhanh.</div></section>`;
  document.getElementById('addGuest').onclick = () => guestForm();
  const qf = document.getElementById('quickGuest');
  qf.querySelectorAll('#quickEv .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  qf.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(qf); const name = fd.get('name').trim(); if (!name) return;
    state.guests.push({ id: uid(), name, ownerId: fd.get('ownerId') || null, groupId: fd.get('groupId') || null, headcount: Number(fd.get('headcount')) || 1, tierId: fd.get('tierId') || null, channelId: fd.get('channelId') || null, phone: fd.get('phone').trim(), eventIds: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev), invited: false, statusId: null, carerId: null, table: '', relationNote: '' });
    const keep = { ownerId: fd.get('ownerId'), groupId: fd.get('groupId'), evs: [...qf.querySelectorAll('#quickEv .chip.on')].map(c => c.dataset.ev) };
    save(); render(); toast(`Đã thêm ${name}`);
    const nf = document.getElementById('quickGuest'); nf.ownerId.value = keep.ownerId; nf.groupId.value = keep.groupId; nf.querySelectorAll('#quickEv .chip').forEach(c => c.classList.toggle('on', keep.evs.includes(c.dataset.ev))); nf.name.focus();
  };
  document.getElementById('gq').oninput = e => { guestFilter.q = e.target.value.trim().toLowerCase(); renderGuests(); document.getElementById('gq').focus(); const i = document.getElementById('gq'); i.setSelectionRange(i.value.length, i.value.length); };
  view().querySelectorAll('[data-owner]').forEach(c => c.onclick = () => { guestFilter.owner = c.dataset.owner; renderGuests(); });
  view().querySelectorAll('[data-only]').forEach(c => c.onclick = () => { guestFilter.only = guestFilter.only === c.dataset.only ? '' : c.dataset.only; renderGuests(); });
  view().querySelectorAll('tr[data-g]').forEach(tr => {
    const g = state.guests.find(x => x.id === tr.dataset.g);
    tr.querySelector('[data-edit]').onclick = () => guestForm(g);
    tr.querySelector('[data-inv]').onclick = () => { g.invited = !g.invited; if (g.invited) g.invitedAt = todayISO(); save(); renderGuests(); };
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
  state.guests.forEach(g => lines.push(`${g.name}\t${catLabel(g.ownerId)}\t${catLabel(g.groupId)}\t${g.headcount || 1}\t${g.invited ? 'x' : ''}\t${g.statusId ? catLabel(g.statusId) : ''}\t${g.tierId ? catLabel(g.tierId) : ''}\t${g.table || ''}`));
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
document.getElementById('quickAdd').onclick = () => { const tab = location.hash.split('/')[1]; if (tab === 'expenses') expenseForm(); else if (tab === 'guests') guestForm(); else taskForm(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('modalRoot').innerHTML = ''; });

// ---------- Boot ----------
(async () => {
  try { state = await idbGet(KEY); } catch (e) { console.warn('IDB lỗi, dùng bộ nhớ tạm', e); }
  if (!state) { state = seedState(); save(); }
  if (!state.settings.lastBackup || (Date.now() - (state.settings.lastBackupTs || 0)) > 7 * 86400000) { /* nhắc nhẹ trong Cài đặt, không chặn */ }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
