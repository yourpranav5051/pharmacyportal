# MedStock: Agent Build Prompt and Implementation Plan

**How to use this file**

1. Create an empty repo folder `medstock/`.
2. Save this file as `AGENTS.md` in the repo root. Antigravity (and most coding agents) read it automatically as project instructions. Also keep a copy as `docs/PLAN.md`.
3. Open the folder in Antigravity. In the Manager view, start the agents below. Give each one its **kickoff prompt** from Section 12. Run Phase 0 with a single agent first, then Phases 1 onward in parallel as described in Section 11.
4. Review each agent's plan and its artifacts (test results, screenshots) before approving the merge.

> MedStock is a student project, not certified pharmacy or medical software. All sample data is fictional.

---

## 1. Mission

Build **MedStock**, a web application that helps a small pharmacy track medicines **by batch**: quantity and expiry date per batch, with a dashboard showing which batches are expired, near expiry, and which medicines are low on stock.

The core idea: one **Medicine** has many **Batches**. Status (expired / near expiry / OK) is **calculated from today's date every time and never stored**.

**You are building an MVP.** Do not add features that are not listed in Section 4.

---

## 2. Tech stack (fixed, do not substitute)

| Layer | Choice |
|---|---|
| Language / build | Java 21, Maven |
| Backend framework | Spring Boot 3.x (Web, Data JPA, Security, Validation, Actuator) |
| Database | PostgreSQL 16 |
| Migrations | Flyway (`flyway-core` + `flyway-database-postgresql`) |
| Auth | Spring Security, stateless JWT (use `jjwt` 0.12.x), BCrypt password hashing |
| API docs | springdoc-openapi (Swagger UI at `/swagger-ui.html`) |
| Backend tests | JUnit 5, Mockito, MockMvc, Testcontainers (PostgreSQL) |
| Frontend | React 18 + Vite + React Router; plain `fetch` wrapper; CSS modules or Tailwind. Keep dependencies minimal. |
| Local infra | Docker Compose (Postgres only) |
| CI | GitHub Actions: `mvn verify` and `npm run build` |

---

## 3. Repository layout

```
medstock/
  AGENTS.md                       (this file)
  docs/PLAN.md
  docker-compose.yml              Postgres 16 for local dev
  .env.example                    DB_URL, DB_USER, DB_PASSWORD, JWT_SECRET, JWT_EXPIRY_MINUTES
  .github/workflows/ci.yml
  backend/
    pom.xml
    src/main/java/com/medstock/
      MedStockApplication.java
      config/       SecurityConfig, JwtService, JwtAuthFilter, CorsConfig, OpenApiConfig
      auth/         AuthController, LoginRequest, LoginResponse
      common/       ApiError, GlobalExceptionHandler, CurrentPharmacy, NotFoundException, ConflictException
      medicine/     Medicine, MedicineRepository, MedicineService, MedicineController, DTOs
      batch/        Batch, BatchRepository, BatchService, BatchController, BatchStatus, ExpiryCalculator, DTOs
      dashboard/    DashboardService, DashboardController, DTOs
      report/       ReportService, ReportController, DTOs
      settings/     Pharmacy, PharmacyRepository, AppUser, AppUserRepository, SettingsController, DTOs
      dev/          DevDataSeeder (only active in profile "dev")
    src/main/resources/
      application.yml, application-dev.yml
      db/migration/V1__init.sql
    src/test/java/com/medstock/   (mirrors main; see Section 9)
  frontend/
    package.json, vite.config.js
    src/ api/, components/, pages/, auth/, styles/
```

---

## 4. Scope

### In scope (MVP, Level 1)

1. Login; each user belongs to exactly one pharmacy and sees only that pharmacy's data.
2. Add, view, edit and search medicines (search is case-insensitive and matches part of a name).
3. Separate batches per medicine: batch number, quantity, expiry date.
4. Stock add / reduce on a batch; quantity can never go below zero.
5. Dashboard: counts and lists of expired, near-expiry and low-stock items.
6. Settings: warning period in days (per pharmacy) and low-stock threshold (per medicine).
7. Reports: inventory report (all medicines and batches) and expiry report (expired and near-expiry batches).

### Out of scope (do NOT build unless a human asks)

CSV export, stock movement history, reorder lists, barcode scanning, invoice import, email/WhatsApp alerts, multiple branches, integration with other pharmacy software, user-management screens, patient or customer data of any kind, billing or sales.

If you think something extra is needed, write it in `docs/LATER.md` and move on.

---

## 5. Domain rules (the business logic: get these exactly right)

### 5.1 Batch status (never stored; computed)

```
daysLeft = ChronoUnit.DAYS.between(today, expiryDate)     // dates only, no time
if quantity == 0        -> EMPTY       (ignored in alerts)
else if daysLeft < 0    -> EXPIRED     (expiry date strictly before today)
else if daysLeft <= warnDays -> NEAR_EXPIRY
else                    -> OK
```

- A batch expiring **today** is NOT expired yet; it is NEAR_EXPIRY (daysLeft = 0).
- `today` is always `LocalDate.now(ZoneId.of("Asia/Kolkata"))`, injected as a parameter (use a `Clock` bean so tests can fix the date). Never call `LocalDate.now()` inside business logic without the shared zone.

### 5.2 Stock

- `sellableStock(medicine) = sum(quantity)` of batches with `expiryDate >= today` (expired stock is excluded).
- `lowStock = sellableStock <= medicine.lowStockThreshold`.
- Quantity is a whole number >= 0. Changing stock is `delta` (positive adds, negative reduces); `delta == 0` is rejected; result below zero is rejected (HTTP 409).
- Stock changes must be **one atomic SQL UPDATE** (see Section 7.2) so double clicks cannot create negative or doubled reductions.

### 5.3 Ordering (FEFO)

Batch lists are sorted by earliest expiry first. A medicine's "earliest expiry" is the earliest expiry among its non-empty, non-expired batches (fall back to earliest overall).

### 5.4 Tenant isolation

- `pharmacyId` comes **only** from the validated JWT (`CurrentPharmacy`). Never accept it from a request body, query or path.
- Every repository method that reads or writes tenant data takes `pharmacyId` and filters by it.
- Accessing another pharmacy's record returns **404** (not 403).
- When creating a batch, verify the medicine belongs to the caller's pharmacy (404 otherwise).

### 5.5 Validation (server side, regardless of the UI)

- Medicine: `name` required, max 150 chars; `strength`, `form`, `unit` optional with length limits; `lowStockThreshold` integer >= 0.
- Batch: `batchNumber` required, max 60 chars; `quantity` integer >= 0; `expiryDate` required, valid ISO date (`yyyy-MM-dd`); batch number unique within a medicine (409 on duplicate).
- Settings: `nearExpiryDays` integer between 1 and 365.
- Reject decimals, strings in number fields, and absurd dates (e.g. before year 2000 or after year 2100) with 400 and a clear message.
- Text is stored as-is and must be rendered escaped in the UI (React does this by default; never use `dangerouslySetInnerHTML`).

---

## 6. Database schema (`V1__init.sql`; use exactly this)

```sql
CREATE TABLE pharmacy (
  id                BIGSERIAL PRIMARY KEY,
  name              VARCHAR(150) NOT NULL,
  near_expiry_days  INT NOT NULL DEFAULT 60 CHECK (near_expiry_days BETWEEN 1 AND 365)
);

CREATE TABLE app_user (
  id             BIGSERIAL PRIMARY KEY,
  pharmacy_id    BIGINT NOT NULL REFERENCES pharmacy(id),
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'PHARMACIST'
);

CREATE TABLE medicine (
  id                   BIGSERIAL PRIMARY KEY,
  pharmacy_id          BIGINT NOT NULL REFERENCES pharmacy(id),
  name                 VARCHAR(150) NOT NULL,
  strength             VARCHAR(50),
  form                 VARCHAR(50),
  unit                 VARCHAR(30),
  low_stock_threshold  INT NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  UNIQUE (pharmacy_id, id),
  UNIQUE (pharmacy_id, name, strength, form)
);

CREATE TABLE batch (
  id            BIGSERIAL PRIMARY KEY,
  pharmacy_id   BIGINT NOT NULL,
  medicine_id   BIGINT NOT NULL,
  batch_number  VARCHAR(60) NOT NULL,
  quantity      INT  NOT NULL CHECK (quantity >= 0),
  expiry_date   DATE NOT NULL,
  UNIQUE (medicine_id, batch_number),
  FOREIGN KEY (pharmacy_id, medicine_id) REFERENCES medicine (pharmacy_id, id)
);

CREATE INDEX idx_batch_pharmacy_expiry  ON batch (pharmacy_id, expiry_date);
CREATE INDEX idx_medicine_pharmacy_name ON medicine (pharmacy_id, lower(name));
```

Notes for the agent:
- A `UNIQUE (pharmacy_id, name, strength, form)` treats NULLs as distinct in PostgreSQL. If you want to block duplicates with NULL strength/form, normalise them to empty strings in the service layer or add a unique index on `COALESCE` expressions. Pick one and document it.
- JPA entities map `pharmacy_id` as a plain `Long` column on `Medicine` and `Batch`. Do not model the composite foreign key in JPA; the database enforces it.
- Set `spring.jpa.hibernate.ddl-auto=validate`. Flyway owns the schema. Never use `update` or `create`.

---

## 7. Key backend code (reference implementation to follow)

### 7.1 `ExpiryCalculator` (pure functions, no Spring dependencies)

```java
public enum BatchStatus { EMPTY, EXPIRED, NEAR_EXPIRY, OK }

public final class ExpiryCalculator {
    private ExpiryCalculator() {}

    public static BatchStatus statusOf(int quantity, LocalDate expiry, int warnDays, LocalDate today) {
        if (quantity == 0) return BatchStatus.EMPTY;
        long daysLeft = ChronoUnit.DAYS.between(today, expiry);
        if (daysLeft < 0)         return BatchStatus.EXPIRED;
        if (daysLeft <= warnDays) return BatchStatus.NEAR_EXPIRY;
        return BatchStatus.OK;
    }

    public static boolean isLowStock(int sellable, int threshold) {
        return sellable <= threshold;
    }
}
```

### 7.2 Atomic stock change

```java
@Modifying
@Query("UPDATE Batch b SET b.quantity = b.quantity + :delta WHERE b.id = :id AND b.pharmacyId = :pharmacyId AND b.quantity + :delta >= 0")
int adjustStock(@Param("id") Long id, @Param("pharmacyId") Long pharmacyId, @Param("delta") int delta);
```

```java
@Transactional
public BatchResponse changeStock(Long batchId, int delta) {
    Long pid = currentPharmacy.id();
    if (delta == 0) throw new BadRequestException("delta must not be 0");
    int rows = batchRepo.adjustStock(batchId, pid, delta);
    if (rows == 0) {
        // distinguish "not found" (404) from "would go below zero" (409)
        batchRepo.findByIdAndPharmacyId(batchId, pid).orElseThrow(() -> new NotFoundException("Batch not found"));
        throw new ConflictException("Stock cannot go below zero");
    }
    return toResponse(batchRepo.findByIdAndPharmacyId(batchId, pid).orElseThrow());
}
```

Use `@Modifying(clearAutomatically = true)` so the following read is fresh. Keep JPQL on one line or use a Java text block.

### 7.3 Other repository queries (all filter by `pharmacyId`)

- Batches of a medicine, earliest expiry first.
- Expired: `quantity > 0 AND expiryDate < :today`.
- Near expiry: `quantity > 0 AND expiryDate BETWEEN :today AND :limit` where `limit = today + nearExpiryDays`.
- Sellable stock per medicine: sum of quantity where `expiryDate >= :today`. For the dashboard and lists, compute this for all medicines in **one grouped query**, not one query per medicine (avoid N+1).

### 7.4 Security

- `POST /api/auth/login` is public; `/swagger-ui/**`, `/v3/api-docs/**` are public in dev only. Everything else under `/api/**` requires a valid JWT.
- JWT claims: `sub` = userId, `pharmacyId`, `role`, `exp`. Secret from env var `JWT_SECRET` (minimum 32 bytes; fail startup if missing outside the `dev` profile).
- Wrong email or password returns a generic 401 with the same message for both cases.
- CORS: allow only the configured frontend origin (default `http://localhost:5173`).
- Never log passwords, tokens or full request bodies.

### 7.5 Error format (all errors)

```json
{ "status": 409, "error": "Conflict", "message": "Stock cannot go below zero", "fieldErrors": { } }
```

`GlobalExceptionHandler` (`@RestControllerAdvice`) maps validation errors to 400 with `fieldErrors`, `NotFoundException` to 404, `ConflictException` and database unique violations to 409, and anything else to 500 with a generic message (no stack traces in the response).

---

## 8. REST API contract

All JSON. All endpoints except login need `Authorization: Bearer <jwt>`.

| Method and path | Purpose | Success | Errors |
|---|---|---|---|
| `POST /api/auth/login` | Body `{email, password}` returns `{token, name, pharmacyName}` | 200 | 400, 401 |
| `GET /api/medicines?search=&page=0&size=20` | List and search; each item includes `sellableStock`, `lowStock`, `earliestExpiry`, `worstStatus` | 200 | |
| `POST /api/medicines` | Create | 201 | 400, 409 |
| `GET /api/medicines/{id}` | One medicine with its batches (FEFO order, each with `status` and `daysLeft`) | 200 | 404 |
| `PUT /api/medicines/{id}` | Edit | 200 | 400, 404, 409 |
| `POST /api/medicines/{id}/batches` | Add batch `{batchNumber, quantity, expiryDate}` | 201 | 400, 404, 409 |
| `PUT /api/batches/{id}` | Edit batch number / expiry / quantity | 200 | 400, 404, 409 |
| `PATCH /api/batches/{id}/stock` | Body `{delta}` (non-zero integer) | 200 | 400, 404, 409 |
| `GET /api/dashboard` | `{counts:{expired,nearExpiry,lowStock}, expired:[...], nearExpiry:[...], lowStock:[...]}` | 200 | |
| `GET /api/reports/inventory` | All medicines and all non-empty batches with status | 200 | |
| `GET /api/reports/expiry` | Only EXPIRED and NEAR_EXPIRY batches, earliest expiry first | 200 | |
| `GET /api/settings` / `PUT /api/settings` | `{nearExpiryDays}` | 200 | 400 |

Notes:
- Dashboard, inventory report and expiry report must use the **same service methods** so their numbers always agree.
- Low-stock threshold is edited on the medicine (`PUT /api/medicines/{id}`); the Settings page links to or lists it.
- Every response that contains a batch includes the computed `status` and `daysLeft`.
- Add pagination only to the medicine list. Reports return everything (small data in the MVP).

---

## 9. Testing requirements (a feature is not done without its tests)

Map to these ten acceptance areas. Each must have at least one automated test; the ones marked UI also need a manual or Playwright check.

| # | Area | Must verify |
|---|---|---|
| 1 | Expired detection | Batch expired yesterday is EXPIRED, appears in the expired list, excluded from sellable stock |
| 2 | Near-expiry calculation | With warn=30: 29 and 30 days are NEAR_EXPIRY, 31 is OK; after warn=60, 31 is NEAR_EXPIRY; expiring **today** is not expired |
| 3 | Low stock | Threshold 50: sellable 51 is OK; 50 and 49 are LOW; expired batches not counted |
| 4 | No negative stock | Reduce 10 by 11 is rejected (409) and quantity stays 10; two **concurrent** reductions of 10 from a quantity of 10 leave exactly 0 and one request fails |
| 5 | Dashboard totals | Counts equal a manual count of seed data; update after stock changes |
| 6 | Multiple batches | Batch A (earliest) and Batch B: reduce A only, B unchanged; combined total and earliest expiry correct |
| 7 | Tenant isolation | Pharmacy 1 token requesting Pharmacy 2's medicine, batch, stock change, search and reports gets 404 / nothing leaked; DB composite FK blocks cross-pharmacy batch |
| 8 | Persistence | Data survives app restart (Testcontainers or manual) |
| 9 | Reports accuracy | Inventory and expiry reports match dashboard and DB |
| 10 | Invalid input | Empty name, negative / decimal / text quantity, impossible date, over-long text, duplicate batch number, `<script>` text: clear 400/409 and nothing invalid saved |

Test layers:
- **Unit (JUnit 5):** `ExpiryCalculator` boundaries; service logic with a fixed `Clock`.
- **Repository (Testcontainers PostgreSQL):** CHECK constraint, unique constraints, composite FK, atomic `adjustStock`.
- **API (MockMvc + Testcontainers):** auth, isolation, validation, error format, report/dashboard consistency.
- **Frontend:** at minimum `npm run build` passes with no errors; if time allows, a few Vitest component tests and one Playwright flow (login, add medicine, add batch, reduce stock, see dashboard).

Seed data for tests (relative to a fixed test date, so tests never go stale):
- Pharmacy 1 ("Demo Pharmacy A", warn = 60) and Pharmacy 2 ("Demo Pharmacy B").
- Paracetamol 500 mg (threshold 70): Batch A, 40 units, today+34; Batch B, 60 units, today+155.
- Cetirizine 10 mg (threshold 20): one batch, 15 units, expired yesterday.
- Amoxicillin 250 mg (threshold 30): one batch, 10 units, today+10 (near expiry and low stock).
- One batch with quantity 0 (must create no alerts).
- Pharmacy 2 has its own medicine with a similar name (isolation tests).

---

## 10. Frontend requirements

Pages (React Router):
1. `/login`: email and password; show a generic error on failure; store the token in memory plus `sessionStorage` (acceptable for this student MVP; note the trade-off in the README).
2. `/` **Dashboard**: three count cards (Expired, Near expiry, Low stock) and three lists below; clicking an item opens the medicine page. Colour plus text labels (never colour alone): Expired = red, Near expiry = amber, OK = green, Low stock = blue badge.
3. `/medicines`: search box (debounced), table with name, strength, sellable stock, earliest expiry, status badge; "Add medicine" button.
4. `/medicines/new` and `/medicines/:id/edit`: form with inline validation messages matching server `fieldErrors`.
5. `/medicines/:id`: medicine details; batches table in FEFO order with status badge and days left; buttons: Add batch, Add stock, Reduce stock (small dialog asking for a whole number), Edit batch.
6. `/reports`: tabs for Inventory report and Expiry report (print-friendly CSS; no export feature).
7. `/settings`: change near-expiry warning days (30 / 60 / 90 presets or a custom number 1 to 365).

Rules:
- All API calls go through one `api/client.js` wrapper that adds the token, parses the error format, and redirects to `/login` on 401.
- Disable submit buttons while a request is in flight (prevents double submits). Show friendly error messages from the server `message`.
- Responsive enough for a tablet; do not spend time on pixel polish.
- Accessible basics: labels on inputs, keyboard-usable dialogs, sufficient contrast.

---

## 11. Phases and parallel agent plan

Work in small branches, merge through pull requests, keep `main` always green. Each phase ends with a **gate**: the checks listed must pass before the next phase starts.

### Phase 0: Foundation (single agent, "Agent DB/Infra")
- Create repo layout, `docker-compose.yml` (Postgres 16, volume, healthcheck), `.env.example`, `.gitignore` (include `.env`, `target/`, `node_modules/`).
- Generate Spring Boot project with the dependencies in Section 2; `application.yml` reads all secrets from env vars; `application-dev.yml` has dev defaults.
- Add `V1__init.sql` exactly as in Section 6.
- Create Vite React skeleton that builds.
- Add GitHub Actions CI.
- **Gate:** `docker compose up -d` then `mvn -f backend/pom.xml verify` passes (with a trivial context-loads test running Flyway against Testcontainers) and `npm --prefix frontend run build` passes.

### Phase 1: Core backend and screens (parallel)
- **Agent Backend:** `common/` (errors, handler), `Medicine` and `Batch` entities and repositories, services, controllers for medicines and batches, atomic stock change, `ExpiryCalculator` with full unit tests, `Clock` bean. Use a **temporary fixed demo pharmacy id from a stub `CurrentPharmacy`** until auth lands in Phase 3 (but keep the interface identical).
- **Agent Frontend:** `api/client.js`, layout, routing, Medicines list/search, medicine form, medicine detail with batches and stock dialogs. Use the OpenAPI spec from the backend, or mock responses matching Section 8 until the backend is ready.
- **Agent DB/Test:** `DevDataSeeder` (dev profile, creates the seed data in Section 9 relative to today and BCrypt-hashes demo passwords at runtime; never commit password hashes), repository tests (CHECK, unique, composite FK, concurrency), Postman or `.http` file with all endpoints.
- **Gate:** end-to-end demo works: create Paracetamol with two batches, reduce stock, search it; negative stock rejected; concurrent reduction test passes.

### Phase 2: Dashboard, alerts, settings (parallel)
- **Backend:** `settings` endpoints, dashboard and report services (shared logic, one grouped query for sellable stock), status and `daysLeft` in all batch responses.
- **Frontend:** Dashboard page, status badges, Settings page.
- **DB/Test:** API tests for areas 1, 2, 3, 5, 6, 9 using a fixed `Clock`.
- **Gate:** dashboard totals equal seed data; changing warn days 30 to 60 changes results correctly; expired stock excluded from sellable totals.

### Phase 3: Authentication, isolation, reports UI (parallel)
- **Backend:** `JwtService`, `JwtAuthFilter`, `SecurityConfig`, real `CurrentPharmacy`, login endpoint, remove the stub. Audit every repository call for `pharmacyId`.
- **Frontend:** Login page, auth context, protected routes, 401 redirect, Reports page.
- **DB/Test:** isolation tests (area 7) for every route, validation tests (area 10), persistence (area 8).
- **Gate:** two pharmacy accounts cannot see or change each other's data via UI or API; unauthenticated requests get 401.

### Phase 4: Hardening and delivery (all agents)
- Security review checklist (Section 13), fix findings.
- Full ten-area test run; log results in `docs/TEST_REPORT.md`.
- Dockerfile for the backend (multi-stage), optional single-container serving of the built frontend, deployment notes for Render or Railway with managed Postgres.
- `README.md` (setup in under 10 minutes), `docs/USER_GUIDE.md` (one page), `docs/LATER.md`.
- **Gate (Definition of Done):** see below.

### Definition of Done (whole project)
- All ten test areas pass in CI; no known critical bug (data loss, wrong status, data leaking between pharmacies).
- A new person can follow the README and have the app running locally.
- The full journey works in the browser: login, add medicine, add batches, update stock, see dashboard alerts, open expiry and inventory reports.
- No secrets in Git history; `.env.example` documents every variable.
- Swagger UI documents every endpoint.

### File ownership (to avoid merge conflicts)
- Agent Backend owns `backend/src/main/**` except `dev/` and migrations.
- Agent Frontend owns `frontend/**`.
- Agent DB/Test owns `backend/src/test/**`, `backend/src/main/java/com/medstock/dev/**`, `db/migration/**`, `docker-compose.yml`, CI, Docker and docs.
- If you need a change in another agent's area, leave a note in `docs/HANDOFF.md` rather than editing their files.

---

## 12. Kickoff prompts (copy one into each agent)

### Agent Backend

```
You are the Backend agent on MedStock. Read AGENTS.md fully first and follow it exactly.
Your scope: everything under backend/src/main except the dev/ package and db/migration.
Current phase: <PHASE NUMBER>. Complete only the "Agent Backend" tasks for this phase in Section 11.
Rules: Java 21, Spring Boot 3, the exact schema in Section 6, domain rules in Section 5, API contract in Section 8.
Never accept pharmacyId from the client. Never store batch status. Stock changes must be a single atomic UPDATE.
First produce a short implementation plan and the list of files you will create. Then implement in small commits on a branch named feature/backend-<topic>.
Write tests alongside the code (Section 9). Before finishing, run `mvn -f backend/pom.xml verify` and report the results.
If something is ambiguous or conflicts with AGENTS.md, stop and ask rather than guessing. Do not add features outside Section 4.
```

### Agent Frontend

```
You are the Frontend agent on MedStock. Read AGENTS.md fully first and follow it exactly.
Your scope: frontend/ only.
Current phase: <PHASE NUMBER>. Complete only the "Agent Frontend" tasks for this phase in Section 11.
Follow Section 10 (pages and rules) and the API contract in Section 8. Route every request through api/client.js.
Show status with both colour and text. Disable buttons during requests. Never use dangerouslySetInnerHTML.
First produce a short plan and a component list. Work on a branch named feature/frontend-<topic>.
When done, run `npm --prefix frontend run build`, open the app in the browser, walk through the pages you built, and attach screenshots as artifacts.
If the backend endpoint you need is not ready, mock it exactly per Section 8 and note it in docs/HANDOFF.md.
Do not add features outside Section 4.
```

### Agent DB / Test / Infra

```
You are the Database, Testing and Infrastructure agent on MedStock. Read AGENTS.md fully first and follow it exactly.
Your scope: db/migration, backend/src/test, the dev/ seeder package, docker-compose.yml, CI, Dockerfile and docs/.
Current phase: <PHASE NUMBER>. Complete only the "Agent DB/Test" tasks for this phase in Section 11.
Use the exact schema in Section 6. Use Testcontainers PostgreSQL for repository and API tests, and a fixed Clock for date logic.
Map every test to the ten areas in Section 9 and say which area it covers in its name or comment.
Never commit passwords, password hashes or secrets. Hash demo passwords at runtime in the dev seeder.
Work on a branch named feature/test-<topic>. Before finishing, run `mvn -f backend/pom.xml verify` and summarise pass/fail per test area in docs/TEST_REPORT.md.
Report any bug you find to docs/HANDOFF.md with steps to reproduce; do not edit other agents' files.
```

### Single-agent alternative (if you only want one agent to do everything)

```
You are building MedStock end to end. Read AGENTS.md fully. Execute Phase 0, then Phase 1, 2, 3 and 4 in order,
running each phase gate before continuing. After each phase, commit, summarise what was done and the gate results,
and wait for my approval before starting the next phase. Follow every rule in AGENTS.md and do not add out-of-scope features.
```

---

## 13. Security and quality checklist (Phase 4)

- [ ] Every repository method touching tenant data filters by `pharmacyId`; grep confirms none use bare `findById` for tenant tables.
- [ ] `pharmacyId` is never read from request bodies, params or paths.
- [ ] Cross-pharmacy access returns 404 on every route (tested).
- [ ] Passwords hashed with BCrypt; generic login error; no tokens or passwords in logs.
- [ ] JWT secret from env, at least 32 bytes; app refuses to start without it outside dev.
- [ ] CORS limited to the configured origin; Swagger UI disabled or protected outside dev.
- [ ] All inputs validated server side; errors never leak stack traces or SQL.
- [ ] No `dangerouslySetInnerHTML`; `<script>` test text displays as plain text.
- [ ] Dates use one agreed time zone and a `Clock`; boundary tests exist.
- [ ] No N+1 queries on the medicine list or dashboard.
- [ ] Dependencies pinned; no unused packages; `mvn verify` and `npm run build` are warning-free where practical.
- [ ] No real pharmacy, staff, patient or customer data anywhere in the repo.

---

## 14. Working rules for all agents

1. Read this file before every task. If this file and your own idea disagree, this file wins.
2. Plan first, then code. Keep branches small and commits meaningful.
3. Do not invent requirements, endpoints, columns or libraries beyond this file; ask instead.
4. Prefer simple, readable code over clever code. Add comments only where the reason is not obvious (for example the atomic stock update and the date-zone handling).
5. After changing behaviour, update the tests and `docs/` in the same change.
6. Never claim something works without running it. Report the exact command and its result.
7. Do not touch secrets. Use `.env` locally and keep it out of Git.
8. If blocked for more than a few attempts, write the blocker in `docs/HANDOFF.md` and stop.
