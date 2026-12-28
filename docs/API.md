# API Reference

Base URL: `http://localhost:5000/api`

All authenticated routes accept either:
- An `httpOnly` JWT cookie named `token` (set automatically on register/login), **or**
- An `Authorization: Bearer <token>` header.

Error responses follow a consistent shape:

```json
{
  "success": false,
  "message": "Human-readable error description"
}
```

---

## Health

### `GET /api/health`
- **Access:** Public
- **Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "real-estate-crm-api",
  "uptime": 42.15,
  "timestamp": "2026-12-28T16:00:00.000Z",
  "db": "connected"
}
```

---

## Authentication

### `POST /api/auth/register`
Creates a new user account. Always assigns the default role (`agent`) regardless of any `role` field in the request body. Sets the `token` `httpOnly` cookie.
- **Access:** Public
- **Request body:**
```json
{
  "name": "Alice Agent",
  "email": "alice@crm.local",
  "password": "Password123!"
}
```
- **Responses:**
  - `201 Created`: `{ "success": true, "user": { "id": "...", "name": "...", "email": "...", "role": "agent", "isActive": true, "lastLoginAt": null, "createdAt": "...", "updatedAt": "..." } }`
  - `400 Bad Request`: missing required fields or Mongoose validation error
  - `409 Conflict`: email already exists

### `POST /api/auth/login`
Authenticates an account and sets the `token` `httpOnly` cookie.
- **Access:** Public
- **Request body:**
```json
{
  "email": "alice@crm.local",
  "password": "Password123!"
}
```
- **Responses:**
  - `200 OK`: `{ "success": true, "user": { ... } }`
  - `400 Bad Request`: missing email or password
  - `401 Unauthorized`: invalid credentials
  - `403 Forbidden`: account deactivated

### `GET /api/auth/me`
Returns the currently authenticated user (honoring a valid JWT `role` claim when role switching is active).
- **Access:** Authenticated
- **Responses:**
  - `200 OK`: `{ "success": true, "user": { ... } }`
  - `401 Unauthorized`: missing, invalid, or expired token

### `POST /api/auth/logout`
Clears the `token` cookie.
- **Access:** Public / Authenticated
- **Response (`200 OK`):** `{ "success": true, "message": "Logged out" }`

### `POST /api/auth/switch-role`
Re-issues the JWT cookie with a different role claim for previewing RBAC views.
- **Access:** Only available when **both** `NODE_ENV=development` **and** `ENABLE_ROLE_SWITCHER=true`. Always disabled in production (including for admins).
- **Request body:** `{ "role": "viewer" }` (one of `admin`, `manager`, `agent`, `viewer`)
- **Responses:**
  - `200 OK`: `{ "success": true, "role": "viewer", "message": "Role switched to viewer" }`
  - `400 Bad Request`: invalid role name
  - `401 Unauthorized`: not authenticated
  - `403 Forbidden`: disabled unless explicitly enabled in development

### `GET /api/auth/users`
Lists all user accounts (excluding password hashes), sorted newest first.
- **Access:** `admin`, `manager`
- **Responses:**
  - `200 OK`: `{ "success": true, "users": [ ... ] }`
  - `401 Unauthorized` / `403 Forbidden`

---

## Resource Management

All four resources share the CRUD controller factory ([resourceController.js](../server/src/controllers/resourceController.js)):

| Method | Endpoint Pattern | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/<resource>` | Authenticated (`admin`, `manager`, `agent`, `viewer`) | List records with optional search, exact filters, and `limit` (1–500, default `200`) |
| `GET` | `/api/<resource>/:id` | Authenticated | Fetch a single record by ObjectId |
| `POST` | `/api/<resource>` | `admin`, `manager`, `agent` | Create a record |
| `PUT` | `/api/<resource>/:id` | `admin`, `manager`, `agent` | Update a record (`runValidators: true`) |
| `DELETE` | `/api/<resource>/:id` | `admin`, `manager`, `agent` | Delete a record |

**Standard list response (`200 OK`):**
```json
{
  "success": true,
  "count": 1,
  "total": 12,
  "data": [ ... ]
}
```

**Standard single-record response (`200 OK` / `201 Created`):**
```json
{
  "success": true,
  "data": { ... }
}
```

**Standard delete response (`200 OK`):**
```json
{
  "success": true,
  "message": "Deleted"
}
```

**Common error codes:** `400` (validation error or malformed ObjectId), `401` (unauthenticated), `403` (viewer attempting write), `404` (not found).

### Resources & Query Parameters

| Resource | Base Path | Search (`?q=`) Fields | Exact Filter Params | Notes |
| --- | --- | --- | --- | --- |
| Properties | `/api/properties` | `title`, `description` | `status`, `type`, `purpose`, `city` | Server automatically sets `listedBy` from `req.user._id` on create |
| Leads | `/api/leads` | `name`, `email`, `phone` | `status`, `source`, `assignedTo` | Enforces explicit status transitions (`Accepted` → `Closed` only; `Closed` is terminal). Direct `POST`/`PUT` cannot set `status: "Accepted"` or modify `convertedAt`. |
| Leases | `/api/leases` | `tenantName`, `tenantPhone` | `status`, `property` | Sorted by `createdAt: -1` |
| Transactions | `/api/transactions` | — | `status`, `type`, `property` | Sorted by `date: -1` |

#### Example: Create Property (`POST /api/properties`)
```json
{
  "title": "2BHK in HSR Layout",
  "description": "Sunlit corner apartment near park",
  "type": "Apartment",
  "purpose": "Rent",
  "price": 40000,
  "status": "Available",
  "address": { "street": "123 Main Rd", "city": "Bengaluru", "state": "Karnataka", "zip": "560102" },
  "beds": 2,
  "baths": 2,
  "area": 1200,
  "amenities": ["Lift", "Parking"]
}
```

#### Example: Create Lead (`POST /api/leads`)
```json
{
  "name": "Priya Menon",
  "email": "priya@example.com",
  "phone": "9999999999",
  "source": "Website",
  "status": "Qualified",
  "propertyOfInterest": "<propertyObjectId>",
  "notes": "Looking to move next month"
}
```

#### Example: Create Lease (`POST /api/leases`)
```json
{
  "lead": "<leadObjectId>",
  "property": "<propertyObjectId>",
  "tenantName": "Priya Menon",
  "tenantPhone": "9999999999",
  "startDate": "2026-01-01",
  "endDate": "2026-12-31",
  "monthlyRent": 40000,
  "deposit": 40000,
  "status": "Active"
}
```

#### Example: Create Transaction (`POST /api/transactions`)
```json
{
  "lead": "<leadObjectId>",
  "property": "<propertyObjectId>",
  "type": "Rent Payment",
  "amount": 40000,
  "date": "2026-01-01",
  "method": "UPI",
  "status": "Completed"
}
```

---

## Business Workflows

### `POST /api/leads/:id/accept`
Atomically claims an eligible lead (`status` in `New`, `Contacted`, `Qualified` and `convertedAt: null`), validates its linked property (must exist and not be `Sold`), sets `status: "Accepted"` and `convertedAt`, creates a dependent `Lease` (unique per lead) and `Transaction` (`type: "Lease"`, `origin: "lead_acceptance"`, `status: "Pending"`, unique per lead for `lead_acceptance`), and updates an `Available` property to `Pending`. Uses a MongoDB session/transaction on replica sets and falls back to manual rollback on standalone MongoDB instances.

For `Rent` properties, `monthlyRent` equals `property.price`; for `Sale` properties, it uses `Math.round(property.price / 12)`.

Emits Socket.IO events on success: `lead.updated`, `lease.created`, `transaction.created`, `property.updated`.

- **Access:** `admin`, `manager`, `agent`
- **Request body:** None required
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "lead": { ... },
    "lease": { ... },
    "transaction": { ... },
    "property": { ... }
  }
}
```
- **Error codes:**
  - `400 Bad Request`: invalid lead id, missing `propertyOfInterest`, deleted property, or property already `Sold`
  - `401 Unauthorized` / `403 Forbidden`
  - `404 Not Found`: lead does not exist
  - `409 Conflict`: lead already accepted/converted, lead is `Rejected`/`Closed`, existing lease detected, duplicate-key conflict, or concurrent acceptance conflict

---

## Analytics

### `GET /api/analytics/kpis`
Runs three MongoDB aggregation pipelines in parallel:
1. **Weekly revenue trend** — completed transactions grouped by ISO week/year (latest 12 weeks).
2. **Lead conversion** — overall accepted/total ratio plus per-source breakdown.
3. **Listing popularity** — top 5 properties by linked lead count (`$lookup` joined with `properties`).

- **Access:** Authenticated
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "revenueTrend": [
      { "year": 2026, "week": 41, "label": "2026-W41", "revenue": 75000, "count": 2 }
    ],
    "conversion": {
      "total": 4,
      "accepted": 2,
      "conversionRate": 50,
      "bySource": [
        { "source": "Website", "total": 2, "accepted": 1, "conversionRate": 50 }
      ]
    },
    "listingPopularity": [
      { "propertyId": "...", "title": "Popular Loft", "leads": 2, "accepted": 1 }
    ]
  }
}
```

---

## Real-Time Socket.IO Events

Connections are authenticated using the `token` cookie (or `handshake.auth.token`). Unauthenticated connections are rejected with `Unauthorized`.

Broadcast events follow `{resource}.{action}` where:
- `resource`: `property`, `lead`, `lease`, `transaction`
- `action`: `created`, `updated`, `deleted` (`{ id }` payload on delete; full document on create/update)
