# Real Estate CRM

A full-stack real estate CRM built with **Node.js, Express, React (Vite), MongoDB and Socket.io**.
This repository grows incrementally — each milestone is shipped as a small, self-contained commit.

## Milestone Roadmap

| Day | Scope | Status |
| --- | --- | --- |
| 1 | Project scaffold: monorepo, Express API, Vite React app, MongoDB wiring, health check | ✅ Done |
| 2 | JWT authentication + role-based access control (RBAC) middleware + role-switcher | ✅ Done |
| 3 | Core CRM data models (Property, Lead, Lease, Transaction) + CRUD APIs + UI | ✅ Done |
| 4 | 5-step property listing wizard with Zod validation + localStorage draft persistence | ✅ Done |
| 5 | Workflow automation: auto-create Lease/Transaction when a lead is accepted | ✅ Done |
| 6 | Realtime dashboard sync with Socket.io | ✅ Done |
| 7 | MongoDB aggregation pipelines for weekly KPIs + analytics dashboard | ✅ Done |

## Tech Stack

- **Backend**: Node.js, Express, Mongoose (MongoDB), JWT, Socket.io
- **Frontend**: React 18, Vite, React Router, Zod (validation)
- **Dev ops**: npm workspaces, concurrently, nodemon

## Project Structure

```
.
├── server/            # Express API
│   └── src/
│       ├── config/    # db.js, env
│   ├── middleware/ # errorHandler, auth (JWT/RBAC)
│   ├── models/     # User, Property, Lead, Lease, Transaction
│   ├── routes/     # /api/health, /api/auth, /api/{properties,leads,leases,transactions}, /api/analytics
│   ├── controllers/ # CRUD factories + lead workflow (accept -> lease/transaction)
│   ├── socket.js    # Socket.IO server (realtime sync)
│   ├── app.js
│   └── server.js
├── client/            # React (Vite) app
│   └── src/
│   ├── pages/     # Home, Dashboard, Login, Register, Properties, NewProperty, Leads, Leases, Transactions
│   ├── components/ # ProtectedRoute, RoleSwitcher, ResourceManager, PropertyWizard
│       ├── api/       # auth + resource API clients
│       ├── schemas/   # Zod validation schemas
│       ├── hooks/      # useLocalDraft (localStorage draft persistence)
│       ├── App.jsx
│       └── main.jsx
├── package.json        # npm workspaces root
└── README.md
```

## Getting Started

Prerequisites: Node.js ≥ 18, npm ≥ 9, MongoDB (local or Atlas).

```bash
# install all workspace dependencies
npm install

# run server + client together (dev)
npm run dev

# run them individually
npm run dev:server   # API on http://localhost:5000
npm run dev:client   # Web app on http://localhost:5173
```

Copy `server/.env.example` to `server/.env` and set `MONGO_URI` to your MongoDB connection string.
The API boots even without MongoDB and reports its DB state at `GET /api/health`.

## Day 1 Deliverables

- Monorepo with npm workspaces (`server` + `client`)
- Express API with Helmet, CORS, JSON parsing, centralised error handling
- MongoDB connection module (Mongoose)
- `/api/health` endpoint returning uptime + DB state
- React app with Vite, React Router, Home + Dashboard pages
- Dev proxy from the client (5173) to the API (5000)
