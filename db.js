const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'manul.db');
const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve({ lastID: this.lastID, changes: this.changes });
        });
    });
}

function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function all(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function futureDateISO(daysAhead, timeStr) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${timeStr}`;
}

async function initDb() {
    await run('PRAGMA foreign_keys = ON');

    await run(`
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      party_size INTEGER NOT NULL CHECK (party_size >= 1 AND party_size <= 10),
      date_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      comment TEXT DEFAULT ''
    )
  `);

    await run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

    const tablesSetting = await get('SELECT value FROM settings WHERE key = ?', ['total_tables']);
    if (!tablesSetting) {
        await run('INSERT INTO settings (key, value) VALUES (?, ?)', ['total_tables', '8']);
    }

    const countRow = await get('SELECT COUNT(*) AS count FROM reservations');
    if (countRow.count === 0) {
        const seed = [
            ['Алина Морозова', 2, futureDateISO(1, '19:00'), 'confirmed', '+7 (916) 412-88-10', 'alina.m@example.ru', 'Столик у окна-глаза, пожалуйста'],
            ['Дмитрий Соколов', 4, futureDateISO(1, '20:30'), 'pending', '+7 (903) 755-19-44', 'sokolov.d@example.ru', 'Деловой ужин'],
            ['Екатерина Белова', 6, futureDateISO(2, '18:30'), 'confirmed', '+7 (926) 301-22-90', 'belova.katya@example.ru', 'День рождения, без аллергий'],
            ['Максим Орлов', 2, futureDateISO(2, '21:00'), 'cancelled', '+7 (985) 640-11-05', 'orlov.max@example.ru', 'Перенос визита']
        ];

        for (const item of seed) {
            await run(
                `INSERT INTO reservations (name, party_size, date_time, status, phone, email, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                item
            );
        }
    }
}

async function getTotalTables() {
    const row = await get('SELECT value FROM settings WHERE key = ?', ['total_tables']);
    return row ? Number(row.value) : 8;
}

async function setTotalTables(count) {
    await run(
        `INSERT INTO settings (key, value) VALUES ('total_tables', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [String(count)]
    );
    return count;
}

async function getReservations({ status, date } = {}) {
    const conditions = [];
    const params = [];

    if (status && status !== 'all') {
        conditions.push('status = ?');
        params.push(status);
    }
    if (date) {
        conditions.push('date_time LIKE ?');
        params.push(`${date}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return all(`SELECT * FROM reservations ${whereClause} ORDER BY date_time ASC`, params);
}

async function getReservationById(id) {
    return get('SELECT * FROM reservations WHERE id = ?', [id]);
}

async function countActiveReservationsByDate(dateOnly, excludeId = null) {
    if (excludeId) {
        const row = await get(
            `SELECT COUNT(*) AS count FROM reservations
       WHERE date_time LIKE ? AND status != 'cancelled' AND id != ?`,
            [`${dateOnly}%`, excludeId]
        );
        return row.count;
    }
    const row = await get(
        `SELECT COUNT(*) AS count FROM reservations
     WHERE date_time LIKE ? AND status != 'cancelled'`,
        [`${dateOnly}%`]
    );
    return row.count;
}

async function createReservation({ name, party_size, date_time, status = 'pending', phone = '', email = '', comment = '' }) {
    const result = await run(
        `INSERT INTO reservations (name, party_size, date_time, status, phone, email, comment)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, party_size, date_time, status, phone, email, comment]
    );
    return getReservationById(result.lastID);
}

async function updateReservation(id, { name, party_size, date_time, status, phone = '', email = '', comment = '' }) {
    await run(
        `UPDATE reservations
     SET name = ?, party_size = ?, date_time = ?, status = ?, phone = ?, email = ?, comment = ?
     WHERE id = ?`,
        [name, party_size, date_time, status, phone, email, comment, id]
    );
    return getReservationById(id);
}

async function deleteReservation(id) {
    return run('DELETE FROM reservations WHERE id = ?', [id]);
}

module.exports = {
    initDb,
    getTotalTables,
    setTotalTables,
    getReservations,
    getReservationById,
    countActiveReservationsByDate,
    createReservation,
    updateReservation,
    deleteReservation
};