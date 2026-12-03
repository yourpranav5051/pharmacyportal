# MedStock Architecture & Non-Negotiable Rules

MedStock is a batch-aware medicine inventory and expiry management web application for small pharmacies built on the **MERN** stack:

- **Monorepo Layout:**
  - `/server` — Node.js, Express, Mongoose (MongoDB), `bcrypt`, `jsonwebtoken`, `dayjs`
  - `/client` — React, Vite, Tailwind CSS, `lucide-react`

---

## Non-Negotiable Business Rules

### 1. Multi-Tenant Isolation
- Every database document (`User`, `Medicine`, `Batch`) **MUST** include a `pharmacyId` field (indexed for query performance).
- Every database read, update, and delete query **MUST** filter by the authenticated user's `pharmacyId` extracted from the verified JWT (`req.user.pharmacyId`).
- Never accept `pharmacyId` from `req.body`, `req.query`, or `req.params`.
- Cross-pharmacy access attempts must fail with `404 Not Found` (never leak existence of another pharmacy's records).

### 2. No Negative Stock
- Stock quantities must be whole integers $\ge 0$.
- Reject any stock reduction (`delta < 0`) that would cause `quantity` to drop below `0` (HTTP `409 Conflict`).
- Stock adjustments must use an atomic conditional MongoDB update (e.g., `findOneAndUpdate` checking `quantity >= absDelta` or `$expr: { $gte: [{ $add: ["$quantity", delta] }, 0] }`) so concurrent requests cannot create negative stock.
- Reject `delta === 0`, decimals, and non-integer inputs with HTTP `400 Bad Request`.

### 3. Dynamic Expiry Status
- **NEVER** store batch `status` in the database.
- Always compute `status` and `daysLeft` dynamically at runtime from `expiryDate` and `today` using **date-only comparisons** (`YYYY-MM-DD`, ignoring time-of-day and timezone drift via `dayjs`):
  - `quantity === 0` $\rightarrow$ `EMPTY` (ignored in alerts)
  - `expiryDate < today` $\rightarrow$ `EXPIRED`
  - `0 <= daysLeft <= nearExpiryDays` $\rightarrow$ `NEAR EXPIRY`
  - `daysLeft > nearExpiryDays` $\rightarrow$ `OK`

### 4. Sellable Stock & FEFO
- `sellableStock` for a medicine is the sum of `quantity` across its **non-expired** batches only (`expiryDate >= today`). Expired batches are excluded.
- Always sort batch lists by earliest `expiryDate` first (**FEFO — First Expired, First Out**).
