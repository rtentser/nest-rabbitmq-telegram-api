# Nest.js RabbitMQ Telegram API

Микросервисный пример на Nest.js: Producer публикует идемпотентные события в RabbitMQ, Consumer читает их, подтверждает обработку вручную и отправляет уведомления через Telegram Bot API.

## Состав

- `apps/producer` - HTTP API для публикации событий в RabbitMQ.
- `apps/consumer` - RabbitMQ consumer и обработчик Telegram-уведомлений.
- `libs/contracts` - общие контракты событий, очередей и routing keys.
- `docker-compose.yml` - RabbitMQ, producer и consumer.

## Возможности

- UUID/event id для идемпотентности.
- JSON-сериализация сообщений.
- Publisher confirms и ретраи публикации.
- Ручной ack в consumer.
- Повторная обработка через заголовок `x-retry-count`.
- Failed queue `notifications.failed` после исчерпания ретраев.
- Swagger UI для Producer API.
- Jest-тесты для общих контрактов.

## Быстрый запуск в WSL

```bash
cd ~/nest-rabbitmq-telegram-api
cp .env.example .env
npm install
npm test
npm run build
docker compose up --build
```

Swagger будет доступен по адресу:

```text
http://localhost:3000/docs
```

RabbitMQ Management UI:

```text
http://localhost:15672
login: guest
password: guest
```

## Telegram

Создайте бота через `@BotFather`, получите токен и укажите переменные окружения:

```bash
export TELEGRAM_BOT_TOKEN=123456:token
export TELEGRAM_DEFAULT_CHAT_ID=123456789
docker compose up --build
```

`chatId` можно также передать в теле запроса, тогда он переопределит `TELEGRAM_DEFAULT_CHAT_ID`.

## Пример запроса

```bash
curl -X POST http://localhost:3000/notifications \
  -H "content-type: application/json" \
  -d '{
    "title": "Order paid",
    "message": "Order #42 was paid successfully",
    "metadata": {"orderId": 42}
  }'
```

Можно передать собственный `eventId` для идемпотентности:

```json
{
  "eventId": "c4de27a4-5122-47fa-a704-06d14c056bd9",
  "title": "Order paid",
  "message": "Order #42 was paid successfully"
}
```

## Локальная разработка без Docker-сервисов

RabbitMQ можно поднять отдельно:

```bash
docker compose up rabbitmq
```

Затем в двух терминалах:

```bash
RABBITMQ_URL=amqp://guest:guest@localhost:5672 npm run start:dev:producer
RABBITMQ_URL=amqp://guest:guest@localhost:5672 npm run start:dev:consumer
```
