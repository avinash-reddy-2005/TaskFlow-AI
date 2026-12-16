# Database Schema Documentation

This project uses **MongoDB** with **Mongoose ODM** (`server/models/`). All task and category records are strictly isolated per authenticated user via the `user` ObjectId reference.

---

## 1. Entity-Relationship Overview

```
User (1) ────────< (N) Category
  │                     │ (0..1)
  └────────< (N) Task >─┘
                  │
                  └── (embedded array) Subtask[]

RevokedToken (standalone TTL collection for invalidated JWTs)
```

---

## 2. User Schema (`server/models/User.js`)

Collection: `users`

| Field | Type | Constraints / Options | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated primary key | Unique user identifier |
| `name` | `String` | Required, trimmed, 2–80 chars | User display name |
| `email` | `String` | Required, unique, lowercase, trimmed, regex validated | User login email |
| `password` | `String` | Required, min 6 chars, `select: false`, bcryptjs hashed | Hashed password (never serialized in JSON responses) |
| `createdAt` | `Date` | Auto-managed (`timestamps: true`) | Account creation timestamp |
| `updatedAt` | `Date` | Auto-managed (`timestamps: true`) | Last profile update timestamp |

**Indexes:**
- `{ email: 1 }` (`unique: true`)

**Security & Hooks:**
- `pre('save')` hashes `password` with `bcryptjs` (`genSalt(10)`) only when `password` is modified.
- `toJSON` and `toObject` transforms strip `password` and `__v`.
- `comparePassword(candidatePassword)` verifies plaintext password against the stored hash.

---

## 3. Category Schema (`server/models/Category.js`)

Collection: `categories`

| Field | Type | Constraints / Options | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated primary key | Unique category identifier |
| `name` | `String` | Required, trimmed, 1–50 chars | Category label |
| `nameLower` | `String` | Auto-synced lowercase of `name`, `select: false` | Enforces case-insensitive uniqueness per user |
| `color` | `String` | Hex regex `^#[0-9A-Fa-f]{6}$`, default `#6366f1` | Category accent color |
| `user` | `ObjectId` | Required, `ref: 'User'` | Owner user reference |
| `createdAt` | `Date` | Auto-managed (`timestamps: true`) | Creation timestamp |
| `updatedAt` | `Date` | Auto-managed (`timestamps: true`) | Last update timestamp |

**Indexes:**
- `{ user: 1, nameLower: 1 }` (`unique: true`) — prevents duplicate category names for the same user while allowing different users to share the same category name.
- `{ user: 1, createdAt: -1 }` — fast user-scoped retrieval.

**Safe Deletion Rule:**
- Deleting a category assigned to existing tasks returns `409 Conflict` unless `?reassignTo=unassign` or `?reassignTo=<targetCategoryId>` is explicitly specified.

---

## 4. Task Schema (`server/models/Task.js`)

Collection: `tasks`

| Field | Type | Constraints / Options | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated primary key | Unique task identifier |
| `title` | `String` | Required, trimmed, 1–160 chars | Task title |
| `description` | `String` | Optional, trimmed, max 3000 chars, default `""` | Detailed task description |
| `user` | `ObjectId` | Required, `ref: 'User'` | Owner user reference |
| `category` | `ObjectId` | Optional, `ref: 'Category'`, default `null` | Assigned category reference |
| `priority` | `String` | Enum `['Low', 'Medium', 'High']`, default `'Medium'` | Task priority |
| `status` | `String` | Enum `['Pending', 'In Progress', 'Completed']`, default `'Pending'` | Workflow status |
| `deadline` | `Date` | Optional, default `null` | Task due date |
| `completedAt` | `Date` | Auto-managed in `pre('save')` | Set when status becomes `Completed`; cleared if reopened |
| `subtasks` | `Array<Subtask>` | Embedded array (max 50 via validation) | Checklist steps belonging to the task |
| `createdAt` | `Date` | Auto-managed (`timestamps: true`) | Creation timestamp |
| `updatedAt` | `Date` | Auto-managed (`timestamps: true`) | Last update timestamp |

**Embedded Subtask Subschema:**
- `_id`: `ObjectId` (auto-generated)
- `title`: `String` (required, trimmed, max 200 chars)
- `completed`: `Boolean` (default `false`)

**Virtual Field:**
- `subtaskProgress`: `{ total, completed, percentage }` computed dynamically from `subtasks`.

**Indexes:**
- `{ user: 1, createdAt: -1 }`
- `{ user: 1, status: 1 }`
- `{ user: 1, priority: 1 }`
- `{ user: 1, category: 1 }`
- `{ user: 1, deadline: 1 }`
- `{ user: 1, completedAt: 1 }`

---

## 5. RevokedToken Schema (`server/models/RevokedToken.js`)

Collection: `revokedtokens`

| Field | Type | Constraints / Options | Description |
| :--- | :--- | :--- | :--- |
| `jti` | `String` | Required, unique | JWT ID invalidated on logout |
| `expiresAt` | `Date` | Required | Original token expiration time |

**Indexes:**
- `{ expiresAt: 1 }` with `{ expireAfterSeconds: 0 }` — MongoDB TTL index automatically purges expired revocation records.
