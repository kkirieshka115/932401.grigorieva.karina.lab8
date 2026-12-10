<img width="1898" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_29" src="https://github.com/user-attachments/assets/cff019da-0454-455e-83b2-146acfd3c572" />
<img width="1893" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_35" src="https://github.com/user-attachments/assets/76da53de-ef6a-44ad-8fd7-2cba34e0b131" />
<img width="1897" height="923" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_41" src="https://github.com/user-attachments/assets/67cdceb7-ea8d-42a2-9cde-d4a2d21375af" />
<img width="1896" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_53" src="https://github.com/user-attachments/assets/54f09d43-796d-4eab-b64f-1d5daed597e0" />

# MANUL — Система бронирования столиков ресторана

**Выполнила:** Григорьева Карина, группа 932401  
**Лабораторная работа №8:** Клиент-серверное веб-приложение с реляционной базой данных SQLite и полным циклом CRUD-операций для ресторана авторской кухни Сибири «MANUL».

**Стек технологий:** HTML5 (`<dialog>`), CSS3 (Grid, Flexbox, CSS Variables), JavaScript (ES6+, Fetch API), Node.js, Express, SQLite3, Chrome DevTools.

---

## Реализованный функционал

- **Полный CRUD бронирований:** создание заявки гостем через пошаговые модальные окна `<dialog>` (форма ввода → чек подтверждения), просмотр списка, редактирование данных/статуса и удаление записей в панели хостес без перезагрузки страницы.
- **Контроль доступности столов в реальном времени:** динамический расчёт занятых и свободных мест на выбранную дату (`GET /api/availability`), визуальный индикатор загрузки зала и автоматическая блокировка бронирования при отсутствии мест или закрытии зала.
- **Панель управления хостес (`admin.html`):**
  - настройка вместимости зала (`0–50` столов) и режим закрытия ресторана на спецобслуживание;
  - фильтрация заявок по статусам («Все», «Ожидают», «Подтверждено», «Отменено») и по конкретной дате;
  - быстрое редактирование параметров визита и смена статуса брони.
- **Трёхуровневая валидация и защита данных:** проверка имени, диапазона гостей (`1–10`), запрет бронирования на прошедшее время и контроль свободных столов на клиенте (JS), на сервере (Express) и на уровне ограничений базы данных (`CHECK` в SQLite).

---

## Инструкция по установке и запуску

1. Убедитесь, что установлен **Node.js** (версии 18 или выше).
2. Откройте терминал в корневой папке проекта `932401.grigorieva.karina.lab8` и установите зависимости:
   ```bash
   npm install
   ```
3. Запустите сервер:
   ```bash
   node server.js
   ```
4. При первом запуске сервер автоматически создаст файл базы данных `manul.db`, инициализирует таблицы `reservations` и `settings` и наполнит их демонстрационными записями.
5. Откройте приложение в браузере:
   - Страница для гостей: `http://localhost:3000`
   - Панель хостес: `http://localhost:3000/admin.html`

---

## Схема базы данных (`db.js` / `manul.db`)

В базе данных используются две таблицы: `reservations` для хранения заявок гостей и `settings` для хранения текущей вместимости зала (`total_tables`).

```mermaid
erDiagram
    RESERVATIONS {
        INTEGER id PK "AUTOINCREMENT — уникальный идентификатор брони"
        TEXT name "NOT NULL — имя гостя"
        INTEGER party_size "NOT NULL CHECK (1..10) — количество персон"
        TEXT date_time "NOT NULL — дата и время визита (ISO)"
        TEXT status "DEFAULT 'pending' CHECK — статус (pending, confirmed, cancelled)"
        TEXT phone "Контактный телефон"
        TEXT email "Электронная почта"
        TEXT comment "Пожелания к посадке"
    }
    SETTINGS {
        TEXT key PK "Название параметра (total_tables)"
        TEXT value "NOT NULL — количество столов в зале (0..50)"
    }
```

---

## Примеры API-запросов (`curl`)

**Получить список подтверждённых бронирований на конкретную дату:**
```bash
curl "http://localhost:3000/api/reservations?status=confirmed&date=2026-12-12"
```

**Проверить доступность столиков на дату:**
```bash
curl "http://localhost:3000/api/availability?date=2026-12-12"
```

**Создать новое бронирование (`POST`, ответ `201 Created`):**
```bash
curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Мария Ковалёва\",\"party_size\":2,\"date_time\":\"2026-12-15T19:30\",\"phone\":\"+7 (915) 222-33-44\"}"
```

**Проверка защиты от некорректного количества персон (`POST`, ответ `400 Bad Request`):**
```bash
curl -i -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Тест Персон\",\"party_size\":15,\"date_time\":\"2026-12-15T19:30\"}"
```

**Обновить данные и статус бронирования (`PUT`, ответ `200 OK`):**
```bash
curl -X PUT http://localhost:3000/api/reservations/5 \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Мария Ковалёва\",\"party_size\":2,\"date_time\":\"2026-12-15T19:30\",\"status\":\"confirmed\"}"
```

**Удалить бронирование (`DELETE`, ответ `200 OK`):**
```bash
curl -X DELETE http://localhost:3000/api/reservations/5
```

---
