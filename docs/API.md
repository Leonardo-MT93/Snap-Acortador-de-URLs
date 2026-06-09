# Snap API

Base URL: `http://localhost:3000`

All endpoints that require authentication expect a JWT in the `Authorization` header:

```
Authorization: Bearer <token>
```

---

## Health

### `GET /health`

Returns server status. No authentication required.

**Response `200`**
```json
{ "status": "ok" }
```

---

## Auth

### `POST /auth/register`

Creates a new user account and returns a JWT.

**Body**
```json
{
  "email": "user@example.com",
  "password": "minlength8",
  "name": "Jane"
}
```

**Response `201`**
```json
{
  "token": "<jwt>",
  "userId": 1,
  "email": "user@example.com"
}
```

**Errors**
| Status | Reason |
|--------|--------|
| `400` | Missing or invalid fields |
| `409` | Email already registered |

---

### `POST /auth/login`

Authenticates an existing user and returns a JWT.

**Body**
```json
{
  "email": "user@example.com",
  "password": "minlength8"
}
```

**Response `200`**
```json
{
  "token": "<jwt>",
  "userId": 1,
  "email": "user@example.com"
}
```

**Errors**
| Status | Reason |
|--------|--------|
| `400` | Missing fields |
| `401` | Wrong email or password |

---

## URLs

### `POST /urls` 🔒

Creates a short URL. Requires authentication.

**Body**
```json
{ "target": "https://example.com/long-path" }
```

**Response `201`**
```json
{
  "id": 1,
  "slug": "0yV6_w",
  "target": "https://example.com/long-path",
  "userId": 1,
  "createdAt": "2026-06-09 12:00:00"
}
```

**Errors**
| Status | Reason |
|--------|--------|
| `400` | Missing or blank `target` |
| `401` | Missing or invalid token |

---

### `GET /urls`

Returns all short URLs. No authentication required.

**Response `200`**
```json
[
  {
    "id": 1,
    "slug": "0yV6_w",
    "target": "https://example.com/long-path",
    "userId": 1,
    "createdAt": "2026-06-09 12:00:00"
  }
]
```

---

### `DELETE /urls/:slug` 🔒

Deletes a short URL. Only the owner can delete it.

**Response `204`** — no body

**Errors**
| Status | Reason |
|--------|--------|
| `401` | Missing or invalid token |
| `403` | Token belongs to a different user |
| `404` | Slug not found |

---

### `GET /:slug`

Redirects to the target URL. Records a click. No authentication required.

**Response `302`** — `Location: <target>`

**Errors**
| Status | Reason |
|--------|--------|
| `404` | Slug not found |

---

## Dashboard

### `GET /dashboard` 🔒

Returns an analytics summary for the authenticated user's URLs.

**Query parameters**

| Parameter | Type | Default | Constraints | Description |
|-----------|------|---------|-------------|-------------|
| `days` | integer | `30` | 1 – 90 | Number of days to include in the time series |

**Response `200`**
```json
{
  "totals": {
    "urls": 5,
    "clicks": 142,
    "urlsThisMonth": 2,
    "clicksThisMonth": 38
  },
  "clicksPerDay": [
    { "date": "2026-05-10", "clicks": 0 },
    { "date": "2026-05-11", "clicks": 4 },
    "...",
    { "date": "2026-06-09", "clicks": 12 }
  ],
  "period": {
    "days": 30,
    "from": "2026-05-10",
    "to": "2026-06-09"
  }
}
```

`clicksPerDay` always contains `days + 1` entries (from `period.from` to `period.to` inclusive), with `0` for days that had no clicks.

**Errors**
| Status | Reason |
|--------|--------|
| `400` | `days` is not a number or outside 1–90 |
| `401` | Missing or invalid token |
