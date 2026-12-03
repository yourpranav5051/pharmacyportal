# MedStock Frontend (Mobile & Desktop Ready)

Responsive **React + Vite + Tailwind CSS** frontend for **MedStock** — a batch-aware medicine inventory, expiry tracking, and reorder management web/mobile application for small pharmacies.

> **Note:** MedStock is a student MVP prototype and not certified pharmacy or medical software.

## Features Implemented

- **Responsive Mobile & Desktop UI**:
  - **Mobile / Tablet**: Native-app style sticky header, bottom tab navigation bar (`Home`, `Stock`, `Reports`, `Reorder`, `Settings`), bottom-sheet modals, and card-based stock views.
  - **Laptop / Desktop**: Fixed navigation sidebar, spacious multi-column KPI dashboard, searchable tables, and slide-over FEFO batch drawer.
- **Multi-Pharmacy Isolation & Demo Accounts**:
  - Separate isolated workspaces (`CarePlus Pharmacy` and `GreenCross Medicals`) plus option to register a new pharmacy.
- **Batch & FEFO Expiry Engine** (`src/utils/stockLogic.js`):
  - Dynamic date-only status calculation (`EXPIRED`, `NEAR EXPIRY`, `OK`, `EMPTY`).
  - Expired batches are automatically excluded from `sellableStock` and low-stock threshold checks.
  - **FEFO (First Expired, First Out)** batch ordering highlights which batch to dispense first.
  - Strict validation prevents negative stock, double-click over-reductions, invalid dates, and duplicate batch numbers.
- **Reports & Reorder List**:
  - Printable & CSV-exportable **Inventory Report**, **Expiry Report**, **Stock Movement Log**, and **Reorder List** (with WhatsApp/text clipboard copy).
- **Configurable Settings & QA Date Preview**:
  - Adjustable `nearExpiryDays` (`30`, `60`, `90`, or custom days) and a date preview tool to verify expiry transitions.

## Running Locally

```bash
cd medstock-frontend
npm install
npm run dev
```

## Running Unit Tests & Production Build

```bash
npm test
npm run build
```

## Demo Credentials

- **Pharmacy 1 (Pharmacist):** `careplus@medstock.demo` / `demo123`
- **Pharmacy 1 (Assistant):** `assistant@medstock.demo` / `demo123`
- **Pharmacy 2 (Pharmacist):** `greencross@medstock.demo` / `demo123`
