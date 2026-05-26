# Nest.js RabbitMQ Telegram API

Микросервисный пример на Nest.js: Producer публикует идемпотентные события в RabbitMQ, Consumer читает их, подтверждает обработку вручную и отправляет уведомления через Telegram Bot API.

## Состав

- `apps/producer` - HTTP API для публикации событий в RabbitMQ.
- `apps/consumer` - RabbitMQ consumer и обработчик Telegram-уведомлений.
- `libs/contracts` - общие контракты событий, очередей и routing keys.
- `docker-compose.yml` - RabbitMQ, producer и consumer.

## Архитектурные решения

Producer и Consumer разделены как отдельные Nest-приложения в одном репозитории. Общие имена exchange/queue/routing key и контракт события вынесены в `libs/contracts`, чтобы не дублировать протокол обмена между сервисами.

RabbitMQ используется через `amqplib`, а не через высокоуровневый transport Nest, потому что в задании важны явные publisher confirms, manual ack и контроль повторной обработки. Producer открывает confirm channel и ждет подтверждения брокера. Consumer читает из durable queue с `noAck: false`, подтверждает сообщение только после успешной бизнес-обработки и перекладывает неуспешные события в `notifications.failed` после исчерпания retry.

Идемпотентность завязана на `eventId`: producer генерирует UUID, если клиент не передал свой ключ. Consumer хранит обработанные `eventId` в памяти процесса, что достаточно для демонстрации механики, но для production лучше заменить это на Redis/PostgreSQL с TTL или отдельную таблицу обработанных сообщений.

Telegram-уведомления отправляются plain text. Это намеренно: произвольный текст событий часто содержит `_`, `*`, URL или JSON-фрагменты, которые ломают Telegram Markdown без дополнительного escaping.

## Возможности

- UUID/event id для идемпотентности.
- JSON-сериализация сообщений.
- Publisher confirms и ретраи публикации.
- Ручной ack в consumer.
- Повторная обработка через заголовок `x-retry-count`.
- Failed queue `notifications.failed` после исчерпания ретраев.
- Swagger UI для Producer API.
- Jest-тесты для контрактов и Telegram service.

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

После проверки можно остановить окружение:

```bash
docker compose down
```

## Telegram

Создайте бота через `@BotFather`, получите токен и укажите переменные окружения:

```bash
export TELEGRAM_BOT_TOKEN=123456:token
export TELEGRAM_DEFAULT_CHAT_ID=1085927532
docker compose up --build
```

Для личного чата нужен числовой `chat_id`. Чтобы узнать его, напишите боту любое сообщение и вызовите `getUpdates`; в ответе будет `message.chat.id`. Username вроде `@rtentser` для private chat обычно не подходит и может вернуть `Bad Request: chat not found`.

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

## Проверки

```bash
npm test
npm run build
docker compose config
```

## Ограничения демонстрационной версии

- Deduplication хранится в памяти consumer и сбрасывается при рестарте.
- Retry выполняется немедленным republish в ту же очередь; в production обычно добавляют delayed exchange или retry queues с TTL.
- Telegram token и chat id читаются из env; секреты не должны попадать в git.
