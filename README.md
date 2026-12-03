# MedStock

Batch-aware medicine inventory and expiry management web application for small pharmacies (MERN stack).

> MedStock is a student/MVP project and is not certified pharmacy or medical software. All seed data is fictional.

## Architecture & Rules

- `/server` — Node.js, Express, Mongoose (MongoDB), `bcrypt`, `jsonwebtoken`, `dayjs`
- `/client` — React 18, Vite, Tailwind CSS, React Router, `lucide-react`
- Non-negotiable domain rules are documented in [ARCHITECTURE.md](ARCHITECTURE.md):
  - Multi-tenant isolation (`pharmacyId` derived strictly from verified JWT)
  - Non-negative integer stock with atomic MongoDB updates (`$inc` + `quantity >= amount`)
  - Dynamic date-only batch status (`EMPTY`, `EXPIRED`, `NEAR EXPIRY`, `OK`)
  - Non-expired `sellableStock` and FEFO (First Expired, First Out) ordering

## Prerequisites

- **Node.js** 20+ and **npm**
- **Docker Desktop** (for local MongoDB 7 replica set) or a local MongoDB instance

## Quick Start

1. **Start MongoDB**

   ```bash
   docker compose up -d --wait
   ```

2. **Configure environment variables**

   ```bash
   cp server/.env.example server/.env
   ```

   Edit `server/.env` if needed (especially `JWT_SECRET`, minimum 32 characters).

3. **Install dependencies & seed demo data**

   ```bash
   npm --prefix server install
   npm --prefix client install
   npm --prefix server run seed
   ```

4. **Start the backend and frontend dev servers**

   ```bash
   # Terminal 1 — Express API on http://localhost:5000
   npm --prefix server run dev

   # Terminal 2 — React + Vite UI on http://localhost:5173
   npm --prefix client run dev
   ```

5. Open `http://localhost:5173` in your browser.

## Environment Variables (`server/.env`)

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Express API port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/medstock?directConnection=true` |
| `JWT_SECRET` | Signing secret (min 32 bytes, required) | `change-this-to-a-random-secret-at-least-32-chars` |
| `JWT_EXPIRY_MINUTES` | JWT lifetime in minutes | `480` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
| `APP_TIMEZONE` | Calendar timezone for date-only checks | `Asia/Kolkata` |

## Demo Login Credentials (from `server/seed.js`)

| Pharmacy | Email | Password | Initial Alert Window |
|---|---|---|---|
| Demo Pharmacy A | `pharmacist.a@medstock.local` | `demo1234` | `60` days |
| Demo Pharmacy B | `pharmacist.b@medstock.local` | `demo1234` | `45` days |

## Verification & Builds

- **Run backend unit & Supertest integration tests:**

  ```bash
  npm --prefix server test
  ```

- **Build production frontend bundle:**

  ```bash
  npm --prefix client run build
  ```
