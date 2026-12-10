const openBookingBtn = document.getElementById('open-booking-btn');
const bookingDialog = document.getElementById('booking-dialog');
const closeBookingBtn = document.getElementById('close-booking-btn');

const form = document.getElementById('booking-form');
const nameInput = document.getElementById('guest-name');
const phoneInput = document.getElementById('guest-phone');
const emailInput = document.getElementById('guest-email');
const partyInput = document.getElementById('guest-party');
const partyDisplay = document.getElementById('party-display');
const minusBtn = document.getElementById('party-minus');
const plusBtn = document.getElementById('party-plus');
const dateTimeInput = document.getElementById('guest-datetime');
const commentInput = document.getElementById('guest-comment');
const submitBtn = document.getElementById('submit-booking-btn');
const alertBox = document.getElementById('guest-alert');

const availText = document.getElementById('avail-text');
const availCounter = document.getElementById('avail-counter');
const availFill = document.getElementById('avail-fill');

const confirmDialog = document.getElementById('confirm-dialog');
const receiptBox = document.getElementById('receipt-box');
const cancelConfirmBtn = document.getElementById('cancel-confirm-btn');
const sendConfirmBtn = document.getElementById('send-confirm-btn');

let pendingPayload = null;

function getMinDateTimeLocal() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
}

function getTomorrowEveningLocal() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(19, 0, 0, 0);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
}

function formatDateRu(isoDate) {
    const [yyyy, mm, dd] = isoDate.split('-');
    return `${dd}.${mm}.${yyyy}`;
}

function showAlert(message, type = 'error') {
    alertBox.textContent = message;
    alertBox.className = `alert-banner show ${type}`;
}

function hideAlert() {
    alertBox.className = 'alert-banner';
}

function updatePartySize(delta) {
    let current = Number(partyInput.value) || 1;
    current = Math.min(10, Math.max(1, current + delta));
    partyInput.value = String(current);
    partyDisplay.textContent = String(current);
}

minusBtn.addEventListener('click', () => updatePartySize(-1));
plusBtn.addEventListener('click', () => updatePartySize(1));

async function loadAvailability() {
    const selectedDate = (dateTimeInput.value || getTomorrowEveningLocal()).slice(0, 10);
    const displayDate = formatDateRu(selectedDate);
    try {
        const res = await fetch(`/api/availability?date=${encodeURIComponent(selectedDate)}`);
        const data = await res.json();

        if (data.is_closed) {
            availText.textContent = 'Ресторан закрыт (VIP-мероприятие)';
            availCounter.textContent = '0 свободных столов';
            availFill.style.width = '100%';
            availFill.classList.add('full');
            submitBtn.disabled = true;
            return;
        }

        const percent = data.total_tables > 0
            ? Math.min(100, Math.round((data.booked_tables / data.total_tables) * 100))
            : 100;

        availFill.style.width = `${percent}%`;

        if (data.free_tables === 0) {
            availText.textContent = `На ${displayDate} нет свободных столов`;
            availCounter.textContent = `${data.booked_tables} из ${data.total_tables} занято`;
            availFill.classList.add('full');
            submitBtn.disabled = true;
        } else {
            availText.textContent = `Доступно на ${displayDate}: свободно ${data.free_tables} из ${data.total_tables} столов`;
            availCounter.textContent = `Занято: ${data.booked_tables}`;
            availFill.classList.remove('full');
            submitBtn.disabled = false;
        }
    } catch (err) {
        availText.textContent = 'Ошибка загрузки доступности столов';
    }
}

openBookingBtn.addEventListener('click', () => {
    hideAlert();
    dateTimeInput.min = getMinDateTimeLocal();
    dateTimeInput.value = getTomorrowEveningLocal();
    loadAvailability();
    bookingDialog.showModal();
});

closeBookingBtn.addEventListener('click', () => {
    bookingDialog.close();
});

dateTimeInput.addEventListener('change', loadAvailability);

form.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert();

    const name = nameInput.value.trim();
    const party_size = Number(partyInput.value);
    const date_time = dateTimeInput.value;
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const comment = commentInput.value.trim();

    if (!name) {
        showAlert('Пожалуйста, укажите имя.');
        return;
    }
    if (!date_time || new Date(date_time) <= new Date()) {
        showAlert('Выберите корректные дату и время в будущем.');
        return;
    }

    pendingPayload = { name, party_size, date_time, phone, email, comment };

    const formattedDate = new Date(date_time).toLocaleString('ru-RU', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    receiptBox.innerHTML = `
    <div class="receipt-row"><span class="receipt-label">Гость</span><span class="receipt-value">${name}</span></div>
    <div class="receipt-row"><span class="receipt-label">Количество персон</span><span class="receipt-value">${party_size}</span></div>
    <div class="receipt-row"><span class="receipt-label">Дата и время</span><span class="receipt-value">${formattedDate}</span></div>
    ${phone ? `<div class="receipt-row"><span class="receipt-label">Телефон</span><span class="receipt-value">${phone}</span></div>` : ''}
    ${email ? `<div class="receipt-row"><span class="receipt-label">Почта</span><span class="receipt-value">${email}</span></div>` : ''}
    ${comment ? `<div style="margin-top: 6px; border-top: 1px dashed var(--border-color); padding-top: 6px; font-style: italic; color: var(--text-muted);">Комментарий: ${comment}</div>` : ''}
  `;

    bookingDialog.close();
    confirmDialog.showModal();
});

cancelConfirmBtn.addEventListener('click', () => {
    confirmDialog.close();
    bookingDialog.showModal();
});

sendConfirmBtn.addEventListener('click', async () => {
    if (!pendingPayload) return;

    try {
        const res = await fetch('/api/reservations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pendingPayload)
        });
        const result = await res.json();
        confirmDialog.close();

        if (!res.ok) {
            alert(result.error || 'Не удалось забронировать.');
            return;
        }

        alert(`Бронирование на имя ${result.name} успешно создано! Ожидайте подтверждения хостес.`);
        form.reset();
        partyInput.value = '1';
        partyDisplay.textContent = '1';
    } catch (err) {
        confirmDialog.close();
        alert('Ошибка соединения с сервером.');
    }
});
