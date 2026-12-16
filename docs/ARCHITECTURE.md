# System Architecture

## 1. High-Level Architecture

TaskFlow AI follows a decoupled client-server MERN architecture:

- **Frontend (`client/`)**: React 18 SPA built with Vite, React Router DOM, Context API (`AuthContext`, `ToastContext`), Axios (`withCredentials: true`), Recharts for data visualization, and Lucide React icons.
- **Backend (`server/`)**: Node.js + Express REST API organized into routes, validators (`express-validator`), middleware (auth, CSRF, rate limiting, sanitization, error handling), controllers, services (`aiService.js`), and Mongoose models.
- **Database (`MongoDB / MongoDB Atlas`)**: Persists users, categories, tasks (with embedded subtasks), and revoked JWT IDs (`RevokedToken`).
- **AI Provider (`Groq Cloud API` / Mock Fallback)**: Accessed exclusively from the Express backend via `groq-sdk`.

```
[ React SPA (Vercel / Vite) ]
       │  HTTPS / REST + HTTP-only Cookie + X-CSRF-Token
       ▼
[ Express API Server (Render / Node.js) ]
       ├──► [ MongoDB Atlas via Mongoose ODM ]
       └──► [ Groq Cloud API via groq-sdk ] (or Mock AI Fallback when unconfigured)
```

---

## 2. Frontend Architecture

- **Routing (`client/src/App.jsx`)**:
  - `PublicOnlyRoute` redirects authenticated users away from `/login` and `/register` to `/dashboard`.
  - `ProtectedRoute` verifies session state via `AuthContext` (`/api/auth/me`) and redirects unauthenticated visitors to `/login`.
  - `AppLayout` renders the responsive collapsible sidebar, category quick-filters, top header, and nested page outlet.
- **State & Networking (`client/src/services/api.js`)**:
  - Axios sends HTTP-only cookies (`withCredentials: true`) and attaches the `X-CSRF-Token` header on all state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`).
  - `ToastContext` provides non-blocking feedback for every CRUD and AI action.

---

## 3. Backend & Security Architecture

1. **Authentication Flow**:
   - Passwords are hashed with `bcryptjs` before persisting.
   - Login/Register signs a JWT containing `{ id, jti }` and stores it in an `httpOnly` cookie (`token`).
   - Production cookies use `Secure` and `SameSite=None` to support cross-origin deployment (Vercel frontend + Render backend); development uses `SameSite=Lax`.
   - Logout records the token's `jti` in the TTL-indexed `RevokedToken` collection and clears auth/CSRF cookies, preventing replay of logged-out cookies.
2. **CSRF Protection (`server/middleware/csrfMiddleware.js`)**:
   - Double-submit pattern (`csrfToken` cookie + `X-CSRF-Token` header returned in auth JSON payloads) validated with `crypto.timingSafeEqual` on cookie-authenticated mutations.
3. **Input Validation & Sanitization**:
   - Every route validates params, queries, and body fields via `express-validator`.
   - `mongoSanitizeMiddleware` strips `$` and `.` keys to prevent NoSQL operator injection.
   - Request bodies are capped at `100kb`, security headers are applied via `helmet`, and rate limiters protect `/api`, `/api/auth`, and `/api/ai`.
4. **Strict Data Isolation**:
   - Every task and category query filters by `user: req.user._id` derived from the verified JWT — user IDs in request bodies are never trusted.

---

## 4. AI Integration Architecture (`server/services/aiService.js`)

- **Strict Backend Isolation**: `GROQ_API_KEY` is read only on the server (`server/config/env.js`) and never exposed to React.
- **Structured JSON & Validation**: Requests use Groq's `response_format: { type: 'json_object' }` with a 15-second timeout (`AI_TIMEOUT_MS`), followed by strict JSON parsing and schema validation before returning data to the client.
- **Real User Grounding**: `POST /api/ai/productivity-suggestions` queries the authenticated user's actual tasks and statistics from MongoDB (omitting personal identifiers like email/userId) so recommendations match real deadlines and priorities.
- **User-in-the-Loop**: Generated descriptions and subtasks are returned as editable drafts and are never saved automatically without explicit user confirmation.
- **Configurable Mock AI Fallback**: When `AI_MODE=mock` or (`AI_MODE=auto` with empty `GROQ_API_KEY`), deterministic mock generators preserve the exact API contract and explicitly flag `meta.isMock: true` so the UI informs the user transparently.

---

## 5. Key Technical Decisions

- **Embedded Subtasks**: Subtasks are embedded directly inside `Task` documents because they belong strictly to a single task (max 50), enabling atomic task + subtask progress queries without extra joins.
- **MongoDB Aggregation for Stats & Priority Sorting**: `GET /api/tasks/stats` computes real totals, weekly completion counts (`completedAt`), and distributions via parallel MongoDB aggregations; `sortBy=priority` uses `$switch` weights (`High=3, Medium=2, Low=1`) instead of alphabetical sorting.
- **Safe Category Deletion**: Deleting a category with assigned tasks requires explicit reassignment (`?reassignTo=unassign` or `?reassignTo=<id>`) to prevent orphaned references.
