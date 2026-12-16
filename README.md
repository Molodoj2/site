# Twój Masażysta Gdynia

Статичний сайт салону масажу (HTML + CSS + JS, без збирання). Відкривається будь-яким хостингом статичних файлів, наприклад GitHub Pages.

## Сторінки

| Файл | Що це |
|---|---|
| `index.html` | Головна: перший екран, про нас, топ-послуги, відгуки, галерея, контакти |
| `cennik.html` | Повний прайс за категоріями + як скористатися ваучером |
| `polityka-prywatnosci.html` | Політика приватності та cookies |
| `groupon.html`, `buy.html` | Старі адреси, автоматично переходять на `cennik.html` |

## Як змінити ціни або послуги

Усе в одному файлі: `assets/data/services.json`. Звідти беруться головна і прайс.

- `prices` — список `{ "time": "1h", "price": 150 }`
- `featured: true` — послуга показується на головній
- `category` — одна з назв у `categories`
- `discount` — знижка на все: `0` — немає, `0.2` — мінус 20 %

## Ваучери

Продаж ваучерів тимчасово вимкнено, поки немає онлайн-оплати. Готові сторінки (замовлення `prezent.html` і генератор `voucher.html` з PDF і QR) лежать в історії git, коміт `3f7710c`. Повернути їх: `git checkout 3f7710c -- prezent.html voucher.html assets/js/voucher.js assets/vendor` (плюс посилання в меню).

## Фото

- Галерея: `assets/photo/gallery/thumb/N.webp` (мініатюри 600 px) і `gallery/full/N.webp` (до 1600 px). Порядок задається в `index.html`.
- Перший екран: `assets/photo/hero.webp`. Картинка для соцмереж: `assets/photo/og.jpg` (1200×630).
- Нові фото конвертуйте у WebP, наприклад: `convert photo.jpg -resize '1600x1600>' -quality 80 full/37.webp`.

## Сторонні сервіси

- Бронювання — Booksy (посилання `twojmasazystagdynia.booksy.com`).
- Google Analytics `G-8996E8J8JQ` працює в режимі згоди: статистика збирається лише після «Akceptuję» в банері cookies.
