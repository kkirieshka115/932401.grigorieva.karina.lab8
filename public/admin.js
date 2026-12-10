const listEl = document.getElementById('reservations-list');
const alertEl = document.getElementById('admin-alert');
const tabButtons = document.querySelectorAll('.tab-item');
const filterDateInput = document.getElementById('filter-date');
const resetDateBtn = document.getElementById('reset-date-btn');

const tablesInput = document.getElementById('total-tables-input');
const saveTablesBtn = document.getElementById('save-tables-btn');
const closeHallBtn = document.getElementById('close-hall-btn');
const openHallBtn = document.getElementById('open-hall-btn');

const adminAvailText = document.getElementById('admin-avail-text');
const adminAvailCounter = document.getElementById('admin-avail-counter');
const adminAvailFill = document.getElementById('admin-avail-fill');

const editDialog = document.getElementById('edit-dialog');
const editForm = document.getElementById('edit-form');
const editId = document.getElementById('edit-id');
const editName = document.getElementById('edit-name');
const editParty = document.getElementById('edit-party');
const editStatus = document.getElementById('edit-status');
const editDateTime = document.getElementById('edit-datetime');
const editPhone = document.getElementById('edit-phone');
const editEmail = document.getElementById('edit-email');
const editComment = document.getElementById('edit-comment');
const deleteResBtn = document.getElementById('delete-res-btn');
const closeEditBtn = document.getElementById('close-edit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

let activeStatus = 'all';
let cachedReservations = [];

const STATUS_LABELS = {
    pending: 'Ожидает',
    confirmed: 'Подтверждено',
    cancelled: 'Отменено'
};

function getTomorrowLocalISO() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatDateRu(isoDate) {
    const [yyyy, mm, dd] = isoDate.split('-');
    return `${dd}.${mm}.${yyyy}`;
}

function showAdminAlert(msg, type = 'success') {
    alertEl.textContent = msg;
    alertEl.className = `alert-banner show ${type}`;
    setTimeout(() => {
        alertEl.className = 'alert-banner';
    }, 3500);
}

async function updateHallCapacity(newCount) {
    try {
        const res = await fetch('/api/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ total_tables: newCount })
        });
        const data = await res.json();
        if (!res.ok) {
            showAdminAlert(data.error || 'Ошибка обновления.', 'error');
            return;
        }
        tablesInput.value = data.total_tables;
        showAdminAlert(
            data.total_tables === 0
                ? 'Зал закрыт на спецобслуживание (0 столов).'
                : `Количество столиков установлено: ${data.total_tables}.`
        );
        loadAvailability();
    } catch (err) {
        showAdminAlert('Ошибка соединения.', 'error');
    }
}

saveTablesBtn.addEventListener('click', () => updateHallCapacity(Number(tablesInput.value)));
closeHallBtn.addEventListener('click', () => updateHallCapacity(0));
openHallBtn.addEventListener('click', () => updateHallCapacity(8));

async function loadAvailability() {
    const checkDate = filterDateInput.value || getTomorrowLocalISO();
    const displayDate = formatDateRu(checkDate);

    try {
        const res = await fetch(`/api/availability?date=${encodeURIComponent(checkDate)}`);
        const data = await res.json();
        tablesInput.value = data.total_tables;

        if (data.is_closed) {
            adminAvailText.textContent = `Зал закрыт на ${displayDate}`;
            adminAvailCounter.textContent = '0 столов';
            adminAvailFill.style.width = '100%';
            adminAvailFill.classList.add('full');
            return;
        }

        const percent = data.total_tables > 0
            ? Math.min(100, Math.round((data.booked_tables / data.total_tables) * 100))
            : 100;

        adminAvailText.textContent = `Доступно на ${displayDate}: свободно ${data.free_tables} из ${data.total_tables}`;
        adminAvailCounter.textContent = `Занято: ${data.booked_tables}`;
        adminAvailFill.style.width = `${percent}%`;
        adminAvailFill.classList.toggle('full', data.free_tables === 0);
    } catch (err) {
        adminAvailText.textContent = 'Ошибка загрузки доступности';
    }
}

async function loadReservations() {
    const params = new URLSearchParams();
    if (activeStatus !== 'all') params.set('status', activeStatus);
    if (filterDateInput.value) params.set('date', filterDateInput.value);

    try {
        const res = await fetch(`/api/reservations?${params.toString()}`);
        cachedReservations = await res.json();
        renderReservations();
    } catch (err) {
        listEl.innerHTML = '<p>Ошибка загрузки.</p>';
    }
}

function renderReservations() {
    if (!cachedReservations.length) {
        listEl.innerHTML = '<div class="admin-panel" style="grid-column: 1 / -1;">Бронирований не найдено.</div>';
        return;
    }

    listEl.innerHTML = cachedReservations.map((item) => {
        const formattedDate = new Date(item.date_time).toLocaleString('ru-RU', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        return `
      <article class="res-item-card" tabindex="0" role="button" data-id="${item.id}">
        <div class="res-item-top">
          <div class="res-item-name">${item.name}</div>
          <span class="badge badge-${item.status}">${STATUS_LABELS[item.status] || item.status}</span>
        </div>
        <div class="res-item-info">
          <div><strong>Время:</strong> ${formattedDate}</div>
          <div><strong>Персон:</strong> ${item.party_size}</div>
          ${item.phone ? `<div>Телефон: ${item.phone}</div>` : ''}
          ${item.email ? `<div>Почта: ${item.email}</div>` : ''}
          ${item.comment ? `<div style="font-style: italic; color: var(--text-muted);">«${item.comment}»</div>` : ''}
        </div>
        <div class="res-item-hint">Изменить →</div>
      </article>
    `;
    }).join('');
}

function openEditModal(id) {
    const item = cachedReservations.find((r) => r.id === Number(id));
    if (!item) return;

    editId.value = item.id;
    editName.value = item.name;
    editParty.value = item.party_size;
    editStatus.value = item.status;
    editDateTime.value = item.date_time.slice(0, 16);
    editPhone.value = item.phone || '';
    editEmail.value = item.email || '';
    editComment.value = item.comment || '';

    editDialog.showModal();
}

listEl.addEventListener('click', (e) => {
    const card = e.target.closest('.res-item-card');
    if (card) openEditModal(card.dataset.id);
});

closeEditBtn.addEventListener('click', () => editDialog.close());
cancelEditBtn.addEventListener('click', () => editDialog.close());

editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = editId.value;
    const payload = {
        name: editName.value.trim(),
        party_size: Number(editParty.value),
        status: editStatus.value,
        date_time: editDateTime.value,
        phone: editPhone.value.trim(),
        email: editEmail.value.trim(),
        comment: editComment.value.trim()
    };

    try {
        const res = await fetch(`/api/reservations/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            alert(data.error || 'Ошибка сохранения.');
            return;
        }
        editDialog.close();
        showAdminAlert(`Бронирование гостя ${payload.name} обновлено.`);
        loadReservations();
        loadAvailability();
    } catch (err) {
        alert('Ошибка соединения.');
    }
});

deleteResBtn.addEventListener('click', async () => {
    const id = editId.value;
    if (!confirm(`Удалить бронирование гостя ${editName.value.trim()}?`)) return;

    try {
        const res = await fetch(`/api/reservations/${id}`, { method: 'DELETE' });
        if (!res.ok) {
            alert('Не удалось удалить.');
            return;
        }
        editDialog.close();
        showAdminAlert('Бронирование удалено.');
        loadReservations();
        loadAvailability();
    } catch (err) {
        alert('Ошибка соединения.');
    }
});

tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        tabButtons.forEach((b) => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        activeStatus = btn.dataset.status;
        loadReservations();
    });
});

filterDateInput.addEventListener('change', () => {
    loadReservations();
    loadAvailability();
});

resetDateBtn.addEventListener('click', () => {
    filterDateInput.value = '';
    loadReservations();
    loadAvailability();
});

loadAvailability();
loadReservations();
