# REST API Documentation

Base URL (local development): `http://localhost:5000/api`  
Authentication: HTTP-only JWT cookie (`token`) + CSRF header (`X-CSRF-Token` matching `csrfToken` cookie) for all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) on authenticated endpoints.

All responses follow a consistent JSON envelope:
- Success: `{ "success": true, "message?": "...", "data": { ... } }`
- Error: `{ "success": false, "message": "...", "errors?": [ { "field": "...", "message": "..." } ] }`

---

## 1. Health Endpoint

### `GET /api/health`
- **Auth:** Public
- **Description:** Returns server health, environment, and AI provider mode (`groq` vs `mock`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "status": "ok",
  "environment": "development",
  "ai": {
    "mode": "mock",
    "isMock": true,
    "model": "deterministic-mock-v1",
    "provider": "Mock AI Fallback"
  },
  "timestamp": "2026-12-16T10:50:00.000Z"
}
```

---

## 2. Authentication Endpoints (`/api/auth`)

### `GET /api/auth/csrf-token`
- **Auth:** Public
- **Description:** Issues a `csrfToken` cookie and returns it in JSON.
- **Response `200 OK`:** `{ "success": true, "data": { "csrfToken": "..." } }`

### `POST /api/auth/register`
- **Auth:** Public (rate-limited)
- **Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "Password123!"
}
```
- **Success Response `201 Created`:** Sets `token` (httpOnly) and `csrfToken` cookies; returns `{ "success": true, "message": "Account registered successfully", "data": { "user": { "_id", "name", "email", "createdAt", "updatedAt" }, "csrfToken": "..." } }`
- **Errors:** `400` validation error, `409` duplicate email.

### `POST /api/auth/login`
- **Auth:** Public (rate-limited)
- **Request Body:** `{ "email": "jane@example.com", "password": "Password123!" }`
- **Success Response `200 OK`:** Sets `token` (httpOnly) and `csrfToken` cookies; returns user + `csrfToken`.
- **Errors:** `400` validation error, `401` invalid credentials.

### `POST /api/auth/logout`
- **Auth:** Cookie + `X-CSRF-Token`
- **Description:** Revokes the active JWT (`RevokedToken` collection) and clears `token` and `csrfToken` cookies.
- **Success Response `200 OK`:** `{ "success": true, "message": "Logged out successfully" }`

### `GET /api/auth/me`
- **Auth:** Protected (`token` cookie or Bearer token)
- **Success Response `200 OK`:** Returns `{ "success": true, "data": { "user": { ... }, "csrfToken": "..." } }`.
- **Errors:** `401` unauthenticated or revoked/expired token.

---

## 3. Task Endpoints (`/api/tasks`)

All endpoints require authentication (`401` if unauthenticated) and CSRF token on mutations (`403` if missing/mismatched). All queries are strictly scoped to `req.user._id`.

### `POST /api/tasks`
- **Description:** Create a new task.
- **Body:** `{ "title": "string (required)", "description": "string", "category": "ObjectId|null", "priority": "Low|Medium|High", "status": "Pending|In Progress|Completed", "deadline": "ISO8601|null", "subtasks": [{ "title": "string", "completed": false }] }`
- **Success Response `201 Created`:** `{ "success": true, "message": "Task created successfully", "data": { "task": { ... } } }`
- **Errors:** `400` validation failure, `404` category not found.

### `GET /api/tasks`
- **Description:** Retrieve authenticated user's tasks with search, filtering, sorting, and pagination.
- **Query Parameters:**
  - `search`: Matches `title` or `description` (case-insensitive)
  - `priority`: `Low` | `Medium` | `High`
  - `status`: `Pending` | `In Progress` | `Completed`
  - `category`: `unassigned` | Category `ObjectId`
  - `deadline`: `overdue` | `today` | `upcoming` | `none`
  - `sortBy`: `createdAt` | `deadline` | `priority` | `updatedAt` | `title`
  - `order`: `asc` | `desc`
  - `page`: integer >= 1 (default `1`)
  - `limit`: integer 1–100 (default `10`)
- **Success Response `200 OK`:** `{ "success": true, "data": { "tasks": [...], "pagination": { "total", "page", "limit", "totalPages", "hasNextPage", "hasPrevPage" } } }`

### `GET /api/tasks/stats`
- **Description:** Calculate live dashboard statistics from MongoDB for the authenticated user.
- **Success Response `200 OK`:** Returns `summary` (`totalTasks`, `completedTasks`, `pendingTasks`, `inProgressTasks`, `overdueTasks`, `completionPercentage`), `byStatus`, `byPriority`, `byCategory`, `weeklyCompletion` (7 days), `upcomingDeadlines`, and `recentTasks`.

### `GET /api/tasks/:id`
- **Params:** `id` (MongoId)
- **Success Response `200 OK`:** `{ "success": true, "data": { "task": { ... } } }`
- **Errors:** `400` invalid ID, `404` task not found or belongs to another user.

### `PUT /api/tasks/:id`
- **Params:** `id` (MongoId)
- **Body:** Any subset of `{ title, description, category, priority, status, deadline, subtasks }`
- **Success Response `200 OK`:** Returns updated task.
- **Errors:** `400` invalid input/ID, `404` task or category not found.

### `PATCH /api/tasks/:id/status`
- **Params:** `id` (MongoId)
- **Body:** `{ "status": "Pending" | "In Progress" | "Completed" }`
- **Success Response `200 OK`:** Updates status and manages `completedAt` timestamp.

### `DELETE /api/tasks/:id`
- **Params:** `id` (MongoId)
- **Success Response `200 OK`:** `{ "success": true, "message": "Task deleted successfully" }`
- **Errors:** `400` invalid ID, `404` task not found.

### `POST /api/tasks/:id/subtasks`
- **Body:** `{ "title": "string", "completed": false }`
- **Success Response `201 Created`:** Returns updated task with recalculated `subtaskProgress`.

### `PATCH /api/tasks/:id/subtasks/:subtaskId`
- **Body:** `{ "title"?: "string", "completed"?: true|false }`
- **Success Response `200 OK`:** Returns updated task.

### `DELETE /api/tasks/:id/subtasks/:subtaskId`
- **Success Response `200 OK`:** Removes subtask and returns updated task.

---

## 4. Category Endpoints (`/api/categories`)

All endpoints require authentication and user ownership.

### `POST /api/categories`
- **Body:** `{ "name": "string (1-50)", "color"?: "#RRGGBB" }`
- **Success Response `201 Created`:** Returns created category.
- **Errors:** `400` validation error, `409` duplicate category name for this user.

### `GET /api/categories`
- **Success Response `200 OK`:** Returns `{ "success": true, "data": { "categories": [ { ..., "taskCount": 3 } ] } }`.

### `PUT /api/categories/:id`
- **Params:** `id` (MongoId)
- **Body:** `{ "name"?: "string", "color"?: "#RRGGBB" }`
- **Success Response `200 OK`:** Returns updated category.
- **Errors:** `404` not found, `409` duplicate name.

### `DELETE /api/categories/:id`
- **Params:** `id` (MongoId)
- **Query:** Optional `reassignTo=unassign` or `reassignTo=<targetCategoryId>`
- **Success Response `200 OK`:** Deletes category (after reassigning/unassigning tasks if specified).
- **Errors:** `409` if tasks are still assigned and `reassignTo` is omitted; `404` if category or target category not found.

---

## 5. AI Endpoints (`/api/ai`)

All endpoints require authentication and are rate-limited (`15 req/min/user`). Executed exclusively on the backend via `groq-sdk` (or deterministic Mock AI when `GROQ_API_KEY` is absent or `AI_MODE=mock`).

### `GET /api/ai/status`
- **Success Response `200 OK`:** `{ "success": true, "data": { "mode": "groq|mock", "isMock": boolean, "model": "string", "provider": "string" } }`

### `POST /api/ai/generate-description`
- **Body:** `{ "title": "string (2-160)", "context"?: "string", "category"?: "string" }`
- **Success Response `200 OK`:** `{ "success": true, "data": { "description": "...", "objective": "...", "expectedOutcome": "...", "meta": { ... } } }`
- **Errors:** `400` invalid input, `429` Groq rate limit, `502`/`504` AI provider failure.

### `POST /api/ai/breakdown-task`
- **Body:** `{ "title": "string (2-160)", "description"?: "string" }`
- **Success Response `200 OK`:** `{ "success": true, "data": { "subtasks": [ { "order": 1, "title": "...", "action": "..." } ], "meta": { ... } } }`

### `POST /api/ai/productivity-suggestions`
- **Body:** `{ "focus"?: "string" }`
- **Success Response `200 OK`:** `{ "success": true, "data": { "suggestedPriorities": [...], "overdueRecommendations": [...], "upcomingReminders": [...], "productivityTips": [...], "nextActions": [...], "meta": { ... } } }`
