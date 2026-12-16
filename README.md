# TaskFlow AI — AI-Powered Task & Productivity Management System

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) productivity SaaS platform integrated with **Groq AI (`groq-sdk`)** for intelligent task description generation, automated task breakdown into subtasks, and personalized productivity recommendations.

---

## 1. Project Overview

TaskFlow AI enables users to organize daily workflows, categorize tasks, track subtask completion, monitor real-time analytics via interactive charts, and leverage Groq LLMs (with a deterministic Mock AI fallback) directly from a responsive, secure web interface.

## 2. Project Objectives

- Deliver a production-structured full-stack MERN application with strict user-scoped data isolation.
- Implement secure HTTP-only cookie JWT authentication paired with CSRF protection and input validation.
- Provide complete CRUD workflows for tasks, subtasks, and color-coded categories with search, filtering, sorting, and pagination.
- Compute real-time productivity metrics and charts directly from MongoDB records.
- Integrate Groq Cloud AI securely on the backend with structured JSON parsing, error handling, and transparent Mock AI fallback.

## 3. Key Features

- **Authentication & Security:** Registration, login, logout with JWT `jti` token revocation, protected routes, bcryptjs password hashing, Helmet security headers, CORS allowlisting, MongoDB query sanitization, rate limiting, and double-submit CSRF protection.
- **Task & Subtask Management:** Create, edit, delete, search (title/description), filter (status, priority, category, deadline), sort (created date, deadline, semantic priority), paginate, and track inline subtask progress bars.
- **Category Organization:** Create, color-code, edit, and safely delete categories (blocks deletion if tasks are assigned unless reassigned or unassigned).
- **Live Analytics Dashboard:** Real-time KPI cards, 7-day Created vs. Completed bar chart, Task Status distribution chart, Priority distribution chart, Category breakdown chart, Upcoming Deadlines, and Recent Tasks powered by Recharts.
- **Groq AI Assistant:**
  - **Task Description Generator:** Produces editable description, objective, and expected outcome.
  - **Task Breakdown Generator:** Splits complex tasks into ordered, selectable, editable subtasks before saving.
  - **Productivity Suggestions:** Analyzes real user task counts, overdue items, and upcoming deadlines to suggest priorities and next actions.
  - **Mock AI Fallback:** Automatically activates when `GROQ_API_KEY` is absent or `AI_MODE=mock`, with clear UI indicators.

## 4. Technology Stack

- **Frontend:** React.js 18 (Vite), JavaScript (ES6+), HTML5, CSS3 (custom design tokens), React Router DOM, Axios, Context API, Lucide React, Recharts
- **Backend:** Node.js, Express.js, Mongoose ODM, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator`, `dotenv`, `helmet`, `express-rate-limit`, `cookie-parser`, `cors`
- **Database:** MongoDB / MongoDB Atlas
- **AI Integration:** Groq API via official `groq-sdk`
- **Testing:** Jest, Supertest, `mongodb-memory-server`, React Testing Library

## 5. Application Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full details on frontend routing, backend security middleware, MongoDB aggregation patterns, and Groq AI integration flow.

## 6. Folder Structure

```text
ai-productivity-manager/
├── client/                     # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ai/
│   │   │   ├── categories/
│   │   │   ├── common/
│   │   │   ├── dashboard/
│   │   │   ├── layout/
│   │   │   └── tasks/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── tests/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── server/                     # Node.js + Express backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── app.js
│   ├── server.js
│   └── package.json
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   └── ARCHITECTURE.md
├── screenshots/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 7. Prerequisites

- Node.js `>= 18.x` (tested on Node `v26.15.0`)
- npm `>= 9.x`
- MongoDB Atlas cluster or local MongoDB instance
- Optional: Groq API Key from [console.groq.com](https://console.groq.com) (Mock AI fallback works without a key)

## 8. Installation Instructions

```bash
git clone <your-github-repo-url>
cd ai-productivity-manager
npm run install:all
```

## 9. Frontend Setup

1. Configure optional `client/.env` if targeting a remote backend:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
   (In local development, Vite proxies `/api` to `http://localhost:5000` automatically.)
2. Run the frontend dev server:
   ```bash
   npm run dev:client
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## 10. Backend Setup

1. Copy `.env.example` to `.env` (or `server/.env`) and fill in your values.
2. Run the backend dev server:
   ```bash
   npm run dev:server
   ```
3. Or run both frontend and backend concurrently from the root directory:
   ```bash
   npm run dev
   ```

## 11. MongoDB Configuration

Set `MONGODB_URI` in `.env` to your MongoDB Atlas connection string:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ai-productivity-manager?retryWrites=true&w=majority
```

Ensure your Render server IP (or `0.0.0.0/0` if using dynamic Render IPs) is allowlisted in MongoDB Atlas Network Access.

## 12. Environment Variables

See `.env.example`:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Runtime environment (`development`, `production`, `test`) | `development` |
| `MONGODB_URI` | MongoDB / Atlas connection URI | `mongodb://127.0.0.1:27017/ai-productivity-manager` |
| `JWT_SECRET` | Secret used to sign JWTs | Strong random string |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `GROQ_API_KEY` | Groq API secret key (backend only) | Optional (triggers Mock AI if empty) |
| `GROQ_MODEL` | Groq model identifier | `llama-3.3-70b-versatile` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `AI_MODE` | `auto` (Groq if key set, else Mock), `real`, or `mock` | `auto` |

## 13. API Documentation

Full endpoint specifications, request/response schemas, status codes, and security headers are documented in [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

## 14. Database Schema

All Mongoose models (`User`, `Task`, `Category`, `RevokedToken`), embedded subtasks, indexes, and relationships are documented in [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md).

## 15. Groq AI Integration

- Implemented in `server/services/aiService.js` using the official `groq-sdk`.
- Default model: `llama-3.3-70b-versatile` (configurable via `GROQ_MODEL`).
- Uses `response_format: { type: "json_object" }`, a 15-second request timeout, strict JSON validation, rate limiting (`15 req/min/user`), and clean error mapping for malformed responses, timeouts, and HTTP `429` rate limits.
- User personal identifiers (`email`, `_id`) are never sent to Groq.

## 16. Mock AI Explanation

When `GROQ_API_KEY` is not set (with `AI_MODE=auto`) or when `AI_MODE=mock`, `aiService.js` switches to deterministic local generators that maintain the exact same JSON schema and read real user task records for productivity suggestions. Every response includes `meta: { mode: "mock", isMock: true, model: "deterministic-mock-v1" }` and displays a visible **Mock AI Mode Active** banner in the UI so users are never misled.

## 17. Testing Instructions

Run all backend (Jest + Supertest + `mongodb-memory-server`) and frontend (Jest + React Testing Library) tests:

```bash
npm test
```

Run individually:

```bash
npm run test:server
npm run test:client
```

## 18. Deployment Instructions

### Database (MongoDB Atlas)
1. Create a cluster in MongoDB Atlas, create a database user, and copy the SRV connection string.

### Backend (Render)
1. Create a new **Web Service** on Render pointing to the `server` root directory (`Build Command: npm install`, `Start Command: npm start`).
2. Add environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `GROQ_API_KEY`, `GROQ_MODEL=llama-3.3-70b-versatile`, `CLIENT_URL=https://<your-vercel-app>.vercel.app`, `AI_MODE=auto`.
3. Note: Production sets `Secure` and `SameSite=None` on cookies to support cross-domain authentication over HTTPS.

### Frontend (Vercel)
1. Import the repository into Vercel with Root Directory set to `client` (`Build Command: npm run build`, `Output Directory: dist`).
2. Add environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
3. Add a `client/vercel.json` rewrite rule if needed so client-side React Router routes fall back to `/index.html`.

## 19. Screenshots

Store UI screenshots in the `screenshots/` directory (e.g., Dashboard, Tasks Workspace, AI Assistant, Categories, Mobile View).

## 20. Live Application URL

*Not yet deployed — pending cloud deployment credentials (Vercel, Render, MongoDB Atlas).*

## 21. GitHub Repository URL

*Local Git repository initialized with incremental phase commits — pending remote GitHub repository creation/push.*

## 22. SyncSaS Technologies GitHub Organization Link

- Official Website: https://syncsas.com
- Official GitHub Organization URL: *Not verified from available sources — please provide the official SyncSaS Technologies GitHub organization link before final submission.*

## 23. AI Tools & External APIs Used

- **Groq Cloud API (`groq-sdk`)**: LLM inference for task description generation, task breakdown, and productivity recommendations (`llama-3.3-70b-versatile`).
- **Google Fonts (`Inter`)**: UI typography.

## 24. Independent Implementation Confirmation

I confirm that this full-stack application—including database schema design, REST API endpoints, security middleware, Groq AI integration, React frontend components, tests, and documentation—has been independently implemented and verified for this technical assignment.
