<img width="1898" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_29" src="https://github.com/user-attachments/assets/cff019da-0454-455e-83b2-146acfd3c572" />
<img width="1893" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_35" src="https://github.com/user-attachments/assets/76da53de-ef6a-44ad-8fd7-2cba34e0b131" />
<img width="1897" height="923" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_41" src="https://github.com/user-attachments/assets/67cdceb7-ea8d-42a2-9cde-d4a2d21375af" />
<img width="1896" height="925" alt="MANUL — Ресторан авторской кухни Сибири, группа Вкладки окна  — Яндекс Браузер 11 12 2026 1_37_53" src="https://github.com/user-attachments/assets/54f09d43-796d-4eab-b64f-1d5daed597e0" />

```mermaid
erDiagram
    RESERVATIONS {
        INTEGER id PK "Уникальный номер (AUTOINCREMENT)"
        TEXT name "Имя гостя (NOT NULL)"
        INTEGER party_size "Количество персон (1..10)"
        TEXT date_time "Дата и время визита (ISO)"
        TEXT status "pending | confirmed | cancelled"
        TEXT phone "Телефон"
        TEXT email "Электронная почта"
        TEXT comment "Комментарий"
    }
    SETTINGS {
        TEXT key PK "Название настройки (total_tables)"
        TEXT value "Количество столов в зале (0..50)"
    }
```
DELETE /api/reservations/5 -> 200 {"message":"Бронирование удалено","id":5}
DELETE /api/reservations/5 -> 404 {"error":"Бронирование не найдено."}
