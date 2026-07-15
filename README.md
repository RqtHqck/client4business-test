# Approval Service

Сервис согласования контента для публикаций, сценариев и др.

## Запуск

### Требования

- Node.js 18+
- Docker & Docker Compose

### Локальный запуск с Docker

1. Клонировать репозиторий
2. Создать `.env` из `.env.example`
3. Выполнить:

```bash
docker-compose up --build
```

Сервис будет доступен на http://localhost:3000.

Локальный запуск без Docker
Установить зависимости: npm install

Запустить PostgreSQL и настроить DATABASE_URL в .env

Выполнить миграции: npm run migrate:dev

Запустить: npm run start:dev

API
Все эндпоинты (кроме /health и /ready) требуют авторизации через заголовки:

X-User-Id: идентификатор пользователя (строка)

X-Workspace-Id: идентификатор рабочего пространства (строка)

X-Actions: список действий через запятую, например approval:read,approval:create

Для идемпотентности при создании можно передавать заголовок Idempotency-Key.

Эндпоинты
GET /health – проверка работоспособности

GET /ready – проверка готовности

POST /api/v1/workspaces/{workspace_id}/approval-requests – создать заявку

GET /api/v1/workspaces/{workspace_id}/approval-requests – список заявок

GET /api/v1/workspaces/{workspace_id}/approval-requests/{request_id} – получить заявку

POST /api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/approve – согласовать

POST /api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/reject – отклонить

POST /api/v1/workspaces/{workspace_id}/approval-requests/{request_id}/cancel – отменить

Примеры тел запросов приведены в ТЗ.

Дизайн
См. DESIGN.md

text

---

## 5. DESIGN.md

```markdown
# DESIGN.md
```
