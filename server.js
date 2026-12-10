const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = 3000;
const ALLOWED_STATUSES = ['pending', 'confirmed', 'cancelled'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function validateReservationInput(body, { isUpdate = false } = {}) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const partySize = Number(body.party_size);
    const dateTime = typeof body.date_time === 'string' ? body.date_time.trim() : '';
    const status = body.status ? String(body.status).trim() : 'pending';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

    if (!name) {
        return { error: 'Укажите имя гостя (поле name обязательно).' };
    }
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 10) {
        return { error: 'Количество персон должно быть целым числом от 1 до 10.' };
    }
    if (!dateTime || Number.isNaN(Date.parse(dateTime))) {
        return { error: 'Укажите корректные дату и время визита.' };
    }
    if (!ALLOWED_STATUSES.includes(status)) {
        return { error: 'Недопустимый статус.' };
    }

    const parsedDate = new Date(dateTime);
    if (!isUpdate && parsedDate <= new Date()) {
        return { error: 'Нельзя оформить бронирование на прошедшие дату или время.' };
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: 'Некорректный формат электронной почты.' };
    }

    return {
        data: { name, party_size: partySize, date_time: dateTime, status, phone, email, comment }
    };
}

app.get('/api/availability', async (req, res) => {
    try {
        const date = req.query.date || new Date().toISOString().slice(0, 10);
        const totalTables = await db.getTotalTables();
        const bookedTables = await db.countActiveReservationsByDate(date);
        const freeTables = Math.max(0, totalTables - bookedTables);

        res.json({
            date,
            total_tables: totalTables,
            booked_tables: bookedTables,
            free_tables: freeTables,
            is_closed: totalTables === 0
        });
    } catch (err) {
        res.status(500).json({ error: 'Ошибка расчёта доступности столиков.' });
    }
});

app.put('/api/settings', async (req, res) => {
    try {
        const totalTables = Number(req.body.total_tables);
        if (!Number.isInteger(totalTables) || totalTables < 0 || totalTables > 50) {
            return res.status(400).json({ error: 'Количество столиков должно быть от 0 до 50.' });
        }
        await db.setTotalTables(totalTables);
        res.json({ total_tables: totalTables });
    } catch (err) {
        res.status(500).json({ error: 'Не удалось сохранить настройки.' });
    }
});

app.get('/api/reservations', async (req, res) => {
    try {
        const { status, date } = req.query;
        if (status && status !== 'all' && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ error: 'Некорректный фильтр status.' });
        }
        const list = await db.getReservations({ status, date });
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка получения списка бронирований.' });
    }
});

app.get('/api/reservations/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'Некорректный ID.' });
        }
        const item = await db.getReservationById(id);
        if (!item) {
            return res.status(404).json({ error: 'Бронирование не найдено.' });
        }
        res.json(item);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера.' });
    }
});

app.post('/api/reservations', async (req, res) => {
    try {
        const { error, data } = validateReservationInput(req.body, { isUpdate: false });
        if (error) {
            return res.status(400).json({ error });
        }

        const dateOnly = data.date_time.slice(0, 10);
        const totalTables = await db.getTotalTables();
        const bookedTables = await db.countActiveReservationsByDate(dateOnly);

        if (totalTables === 0) {
            return res.status(400).json({ error: 'Ресторан закрыт на спецобслуживание.' });
        }
        if (data.status !== 'cancelled' && bookedTables >= totalTables) {
            return res.status(400).json({ error: `На ${dateOnly} все столики уже заняты.` });
        }

        const created = await db.createReservation(data);
        res.status(201).json(created);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка при создании бронирования.' });
    }
});

app.put('/api/reservations/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'Некорректный ID.' });
        }

        const existing = await db.getReservationById(id);
        if (!existing) {
            return res.status(404).json({ error: 'Бронирование не найдено.' });
        }

        const { error, data } = validateReservationInput(req.body, { isUpdate: true });
        if (error) {
            return res.status(400).json({ error });
        }

        if (data.date_time !== existing.date_time && new Date(data.date_time) <= new Date()) {
            return res.status(400).json({ error: 'Новая дата визита не может быть в прошлом.' });
        }

        const updated = await db.updateReservation(id, data);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка при обновлении.' });
    }
});

app.delete('/api/reservations/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'Некорректный ID.' });
        }

        const existing = await db.getReservationById(id);
        if (!existing) {
            return res.status(404).json({ error: 'Бронирование не найдено.' });
        }

        await db.deleteReservation(id);
        res.json({ message: 'Бронирование удалено', id });
    } catch (err) {
        res.status(500).json({ error: 'Ошибка при удалении.' });
    }
});

db.initDb()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Сервер MANUL запущен: http://localhost:${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Ошибка инициализации базы данных:', err);
    });