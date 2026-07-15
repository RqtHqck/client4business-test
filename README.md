# Approval Service

Сервис согласования контента (публикации, сценарии, правки и внешние источники).

## Функциональность

- Создание заявки на согласование с указанием ревьюеров.
- Получение списка заявок в рамках одного workspace.
- Получение деталей одной заявки.
- Согласование (`approve`), отклонение (`reject`) или отмена (`cancel`) заявки.
- Идемпотентность создания через заголовок `Idempotency-Key`.
- Аудит всех решений в таблице `approval_decisions`.
- Заглушка авторизации через заголовки (для локальной разработки).

## Технологии

- Node.js 18+, NestJS, Prisma ORM, PostgreSQL, Docker.

## Запуск

### Требования

- Node.js 18+
- Docker & Docker Compose (рекомендуется)

### Локальный запуск с Docker

1. Клонируйте репозиторий.
2. Скопируйте `.env.example` в `.env` и при необходимости отредактируйте.
3. Выполните:

```bash
docker-compose up --build
Сервис будет доступен по адресу: http://localhost:3000.

Локальный запуск без Docker
Установите зависимости:

bash
npm install
Запустите PostgreSQL и настройте DATABASE_URL в .env.

Выполните миграции:

bash
npm run migrate:dev
Запустите сервис в режиме разработки:

bash
npm run start:dev
API
Все эндпоинты (кроме /health и /ready) требуют авторизационных заголовков.

Заголовки авторизации (заглушка)
Заголовок	Описание
X-User-Id	Идентификатор пользователя (строка)
X-Workspace-Id	Идентификатор рабочего пространства (строка)
X-Actions	Список действий через запятую, например: approval:read,approval:create
Действия:

approval:read — чтение заявок

approval:create — создание заявки

approval:decide — approve / reject

approval:cancel — cancel

Идемпотентность
При создании заявки можно передать заголовок Idempotency-Key. Повторный запрос с тем же ключом вернёт существующую заявку (без дублирования).

Эндпоинты
Метод	Путь	Описание
GET	/health	Проверка работоспособности
GET	/ready	Проверка готовности (зависимости)
POST	/api/v1/workspaces/{workspace_id}/approval-requests	Создать заявку
GET	/api/v1/workspaces/{workspace_id}/approval-requests	Список заявок в workspace
GET	/api/v1/workspaces/{workspace_id}/approval-requests/{request_id}	Получить заявку по ID
POST	/api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/approve	Согласовать
POST	/api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/reject	Отклонить
POST	/api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/cancel	Отменить
Примеры тел запросов
Создание заявки:

json
{
  "sourceType": "publication",
  "sourceId": "pub_123",
  "title": "Instagram reel draft",
  "description": "Needs final approval",
  "reviewerUserIds": ["usr_1", "usr_2"]
}
Approve:

json
{ "comment": "Approved" }
Reject:

json
{ "reason": "Brand tone is wrong" }
Cancel:

json
{ "reason": "Draft was removed" }
Тестирование
Запуск E2E-тестов:

bash
npm run test:e2e
Внимание: тесты используют ту же БД, что и разработка. Для изоляции рекомендуется настроить отдельную тестовую БД (например, SQLite в памяти).

Дизайн и архитектура
Подробнее в DESIGN.md.

```
