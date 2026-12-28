# Real Estate CRM & Property Management Platform

A full-stack real estate management platform that centralizes property listings, lead management, leases, transactions, and business analytics. Built with the MERN stack, the platform implements role-based authorization, transactional business workflows, real-time dashboard synchronization, and MongoDB aggregation-based reporting.

[![CI](https://github.com/sindhanur-jagadeesh/real-estate-crm/actions/workflows/ci.yml/badge.svg)](https://github.com/sindhanur-jagadeesh/real-estate-crm/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socket.io)
![JWT](https://img.shields.io/badge/Authentication-JWT-orange)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

## Application Preview

### Business Analytics Dashboard
![Dashboard](docs/screenshots/dashboard.png)

### Property Management
![Properties](docs/screenshots/properties.png)

### Multi-Step Property Listing
![Property Wizard](docs/screenshots/property-wizard.png)

### Lead Management
![Lead Management](docs/screenshots/lead-management.png)

<details>
<summary>View additional screenshots</summary>

### Lease Management
![Leases](docs/screenshots/leases.png)

### Transaction Management
![Transactions](docs/screenshots/transactions.png)

</details>

## Problem Statement

Real estate teams often manage property listings, customer leads, lease agreements, and financial transactions across separate tools. This creates fragmented data, manual administrative workflows, inconsistent records, and limited visibility into business performance.

Real Estate CRM addresses these challenges through a centralized platform that automates lead conversion, manages property operations, enforces role-based access, and provides real-time business insights.

## Key Features

- **Role-Based Access Control:** JWT authentication and authorization across Admin, Manager, Agent, and Viewer roles, with a development role-switcher utility.
- **Property Management:** Create, update, filter, search, and delete property listings through a multi-step listing wizard.
- **Lead Management:** Track prospective customers throughout the lead lifecycle and prevent direct status updates from bypassing conversion invariants.
- **Automated Lead Conversion:** Automatically generate dependent `Lease` and `Transaction` records when a lead is accepted.
- **Transactional Data Integrity:** Coordinate lead acceptance through MongoDB sessions and transactions (with atomic conditional claiming and `409 Conflict` handling for concurrent requests).
- **Real-Time Synchronization:** Broadcast JWT-authenticated Socket.IO events (`{resource}.{action}`) to update the dashboard KPIs, activity feed, and open resource tables live.
- **Business Analytics:** Calculate weekly revenue trends, lead conversion rates (overall and by source), and top listing popularity via MongoDB aggregation pipelines.
- **Validated Forms & Draft Persistence:** Validate each step of the 5-step property wizard with Zod and persist unfinished drafts in browser `localStorage` for recovery after reloads or connection drops.

## System Architecture

```mermaid
flowchart TD
  A[React Frontend]
  B[Express REST API]
  C[Socket.IO Server]
  D[JWT Authentication and RBAC]
  E[CRUD Controllers]
  F[Lead Conversion Workflow]
  G[Analytics Controller]
  H[Mongoose ODM]
  I[(MongoDB)]

  A -->|HTTP Requests| B
  C -->|Real-time Events| A
  B --> D
  D --> E
  D --> F
  D --> G
  E --> H
  F -->|Database Transactions| H
  G -->|Aggregation Pipelines| H
  H --> I
  E -.-> C
  F -.-> C
```

## Engineering Highlights

### Transactional Lead Conversion
Lead acceptance (`POST /api/leads/:id/accept`) coordinates multiple dependent database operations:
1. Validate the lead ID, linked property existence, and ensure the property is not `Sold`.
2. Atomically claim the lead (`status` ≠ `Accepted`) to prevent concurrent duplicate conversions.
3. Create the dependent `Lease` and `Transaction` records.
4. Update an `Available` property's status to `Pending`.

These operations run inside a MongoDB session/transaction on replica sets (with a manual rollback fallback for standalone local MongoDB instances) and return `409 Conflict` on already-accepted, non-acceptable (`Rejected`/`Closed`), or concurrent write-conflict/duplicate-key requests. Explicit lead status transitions prevent reverting an `Accepted` or `Closed` lead back to a pre-conversion status, `convertedAt` records conversion permanently, and MongoDB unique indexes enforce at most one `Lease` and one `lead_acceptance` `Transaction` per lead (while still allowing multiple manual rent payments). Direct `POST`/`PUT` calls to `/api/leads` cannot set `status: "Accepted"` or spoof/clear `convertedAt`.

### Real-Time Event Synchronization
Socket.IO connections are authenticated with the same JWT cookie (or handshake token). Successful CRUD mutations and lead conversions emit `{resource}.{action}` events that automatically refresh Dashboard KPIs, analytics panels, activity logs, toast notifications, and open resource tables.

### Database-Level Analytics
MongoDB aggregation pipelines (`$match`, `$group`, `$isoWeekYear`, `$isoWeek`, `$lookup`, `$unwind`, `$project`) compute weekly revenue trends, overall and per-source lead conversion rates, and top 5 listing popularity directly at the database layer.

### Multi-Step Form Validation & Draft Recovery
Zod schemas validate each step independently (`Basics`, `Pricing`, `Location`, `Details`) as well as the full form on final review/submit. Browser `localStorage` persists draft data and the active step for up to 7 days with a restore/discard banner on any step.

### Database Indexing
MongoDB indexes cover text search and commonly filtered fields across collections (see [Database Design](#database-design)).

## Technology Stack

- **Frontend:** React 18, Vite 5, React Router 6, Tailwind CSS 3, Zod 4, Socket.IO Client
- **Backend:** Node.js, Express 4, Mongoose 8, Socket.IO 4, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, Helmet, CORS
- **Database:** MongoDB (Atlas or local replica set recommended for multi-document transactions)
- **Testing & CI:** Vitest, Supertest, `mongodb-memory-server` (`MongoMemoryReplSet`), React Testing Library, GitHub Actions
- **Tooling:** npm workspaces, `concurrently`, `nodemon`

## Role-Based Access Control

| Operation | Admin | Manager | Agent | Viewer |
| --- | :---: | :---: | :---: | :---: |
| View dashboard | ✅ | ✅ | ✅ | ✅ |
| View properties | ✅ | ✅ | ✅ | ✅ |
| View leads | ✅ | ✅ | ✅ | ✅ |
| View leases and transactions | ✅ | ✅ | ✅ | ✅ |
| Create records | ✅ | ✅ | ✅ | ❌ |
| Update records | ✅ | ✅ | ✅ | ❌ |
| Delete records | ✅ | ✅ | ✅ | ❌ |
| Accept leads | ✅ | ✅ | ✅ | ❌ |
| View user list | ✅ | ✅ | ❌ | ❌ |
| Switch roles in production | ❌ | ❌ | ❌ | ❌ |

### Security Notes
- Registration (`POST /api/auth/register`) always assigns the default `agent` role and ignores any supplied `role` field.
- Backend `requireAuth` and `requireRole` middleware enforce permissions independently of frontend route guards, and **the database `user.role` is always authoritative** — previously issued JWT role claims cannot retain elevated privileges after a role downgrade.
- `POST /api/auth/switch-role` and JWT `role`-claim overrides are disabled unless **both** `NODE_ENV=development` **and** `ENABLE_ROLE_SWITCHER=true` are explicitly set. Production always rejects role switching (`403 Forbidden`), even for admins.
- `JWT_SECRET` is read lazily at sign/verify time so `dotenv.config()` always takes precedence over the development fallback.

## API Documentation

See the [API Reference](docs/API.md) for all endpoints, authentication requirements, query parameters, status codes, and request/response examples derived from the actual controllers.

## Database Design

```mermaid
erDiagram
  USER ||--o{ PROPERTY : references
  USER ||--o{ LEAD : references
  USER ||--o{ LEASE : references
  USER ||--o{ TRANSACTION : references
  PROPERTY ||--o{ LEAD : associated_with
  PROPERTY ||--o{ LEASE : associated_with
  PROPERTY ||--o{ TRANSACTION : associated_with
  LEAD ||--o{ LEASE : generates
  LEAD ||--o{ TRANSACTION : generates
```

### Indexes

| Collection | Indexed Fields |
| --- | --- |
| Properties | `title` (text), `description` (text), `address.city` (1) |
| Leads | `name` (text), `email` (1), `status` (1) |
| Leases | `property` (1), `status` (1); **`lead` (1, unique)** |
| Transactions | `property` (1), `status` (1), `date` (-1); **`lead` + `origin` (unique, partial where `origin: "lead_acceptance"`)** |

## Getting Started

### Prerequisites
- Node.js 18 or higher
- npm 9 or higher
- MongoDB Atlas or a local MongoDB replica set
- Git

> **Important:** The lead conversion workflow uses MongoDB multi-document transactions. A standalone local MongoDB instance does not support transactions natively — use MongoDB Atlas or a local replica set (the controller includes a manual rollback fallback for local standalone testing, but replica sets provide true ACID transactions).

### 1. Clone the repository
```bash
git clone https://github.com/sindhanur-jagadeesh/real-estate-crm.git
cd real-estate-crm
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `server/.env.example` to `server/.env`.

Linux / macOS:
```bash
cp server/.env.example server/.env
```

Windows PowerShell:
```powershell
Copy-Item server/.env.example server/.env
```

Configure `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and optional seed defaults in `server/.env`.

### 4. Seed an admin account (optional)
```bash
npm run seed -w server
```

### 5. Start the application
```bash
npm run dev
```

### 6. Access the application

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| Health check | http://localhost:5000/api/health |

## Testing and CI/CD

Run all automated tests and production build verification locally:

```bash
npm run test:server   # Backend integration tests (Vitest + Supertest + MongoMemoryReplSet)
npm run test:client   # Frontend validation & wizard tests (Vitest + React Testing Library)
npm test              # Both suites
npm run build         # Vite production build
```

### Verified Test Summary
- **Total:** **5 test files, 27 tests passing**
- **Backend (`npm run test:server`):** **4 test files, 25 tests passing**
  - `auth.test.js` (9): registration role safety & login, invalid credentials, missing/invalid JWT, viewer write restrictions, production role-switch block (including admins), user-list RBAC, explicit `NODE_ENV=development` + `ENABLE_ROLE_SWITCHER=true` gating, and authoritative DB role rejecting stale privileged JWTs after downgrade.
  - `resources.test.js` (5): property CRUD/search/limit, invalid property rejection, lead lifecycle & `Accepted` bypass block, lease/transaction CRUD, malformed/missing IDs.
  - `workflow.test.js` (8): valid acceptance creates Lease + Transaction and updates statuses, duplicate accept returns `409`, missing/sold property handling, transaction rollback on failure (resetting `convertedAt`), concurrent acceptance returns `[200, 409]` with zero duplicates, invalid status reversion blocked after acceptance (`Accepted` → `Closed` allowed, `Closed` terminal), rejecting `Rejected`/`Closed` acceptance & spoofed `convertedAt`, and DB-level unique index enforcement with multiple manual transactions allowed.
  - `analytics_socket.test.js` (3): empty DB analytics, KPI aggregation accuracy on fixture data, unauthenticated Socket.IO rejection & authenticated `property.created` broadcast.
- **Frontend (`npm run test:client`):** **1 test file, 2 tests passing**
  - `propertyWizard.test.jsx` (2): Zod step validation (including optional empty `area`) and `localStorage` draft persistence, restore banner, and discard behavior.

### GitHub Actions CI
The workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request to `main`:

```mermaid
flowchart LR
  A[Push or PR to main] --> B[npm ci]
  B --> C[Backend Tests]
  C --> D[Frontend Tests]
  D --> E[Production Build]
```

It uses an isolated `MongoMemoryReplSet` and a CI-only `JWT_SECRET`, requiring no production credentials. The CI status badge at the top of this README reflects the live workflow status.

## Engineering Trade-Offs

- **MongoDB transactions with standalone fallback:** True multi-document ACID transactions require a replica set (Atlas or local replica set). Keeping a manual rollback fallback improves local developer ergonomics when running standalone `mongod`, at the cost of extra code complexity and weaker isolation than native replica-set transactions.
- **Shared CRUD factory vs. per-resource controllers:** `createCrudController` eliminates repetitive boilerplate across four resources and enforces consistent pagination, regex-escaped search, and realtime emits. Resource-specific invariants (like blocking direct `status: "Accepted"` updates on leads) are layered cleanly as route middleware.
- **Role-switcher via JWT claim:** Re-issuing the JWT with a `role` claim makes role testing fast without mutating DB accounts, while being gated to `admin` in production. The trade-off is that a full production system should disable arbitrary role switching entirely and add token revocation/short TTLs.
- **Global Socket.IO broadcast:** All authenticated clients receive resource events to keep small-team dashboards synchronized with minimal infrastructure. Larger multi-tenant deployments should scope events into per-organization/per-user rooms with field-level authorization.
- **Client-side `localStorage` drafts:** Zero backend latency and instant recovery across reloads or connection drops, but drafts are device-specific and not synced across browsers or users.
- **Inline Tailwind CSS vs. component library:** Faster bundle size and full dark-theme styling control with no heavy UI dependency, while requiring more explicit markup for complex widgets (tables, modals, steppers).

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml           # GitHub Actions CI pipeline
├── docs/
│   ├── API.md               # REST API & Socket.IO reference
│   └── screenshots/         # App preview screenshots (see README inside)
├── server/                  # Express API workspace
│   ├── src/
│   │   ├── config/          # MongoDB connection (db.js)
│   │   ├── controllers/     # CRUD factory, leadWorkflowController, analyticsController
│   │   ├── middleware/      # auth (JWT/RBAC), errorHandler
│   │   ├── models/          # User, property, lead, lease, transaction
│   │   ├── routes/          # health, auth, properties, leads, leases, transactions, analytics
│   │   ├── seed/            # seedAdmin.js
│   │   ├── utils/           # jwt.js
│   │   ├── socket.js        # Authenticated Socket.IO server
│   │   ├── app.js
│   │   └── server.js
│   └── tests/               # Vitest + Supertest + MongoMemoryReplSet suites
├── client/                  # React (Vite + Tailwind CSS) workspace
│   ├── src/
│   │   ├── api/             # Fetch clients for auth, resources, analytics
│   │   ├── components/      # PropertyWizard, ResourceManager, RoleSwitcher, StatusBadge, etc.
│   │   ├── context/         # AuthContext, SocketContext
│   │   ├── hooks/           # useLocalDraft
│   │   ├── pages/           # Home, Dashboard, Login, Register, Properties, NewProperty, Leads, Leases, Transactions
│   │   ├── schemas/         # Zod validation schemas
│   │   ├── __tests__/       # Vitest + React Testing Library tests
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tailwind.config.js
│   └── postcss.config.js
├── package.json             # npm workspaces root
└── README.md
```

## Roadmap and License

### Planned Next Improvements
- Add live deployment (frontend + API + MongoDB Atlas) and link the live URL in GitHub About.
- Add pagination controls to `ResourceManager` tables and room-scoped Socket.IO events for multi-tenant isolation.
- Enforce stricter Zod validation on backend request bodies (currently validated by Mongoose schemas) and add an explicit `LICENSE` file.

### License
No license file is currently included in this repository.
