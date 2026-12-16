# MeasureBill — MERN Stack Measurement & Billing Software

Web-based measurement and billing application for marble, granite, tile, window/door frame, and interior finishing works.

## Features Implemented
- **Customer & Project Management**: Multiple projects/jobs per customer with auto-generated bill numbers (`JOB-001`) and status tracking (`Draft`, `In Progress`, `Completed`, `Billed`).
- **Flexible Hierarchy**: `Customer → Project → Rooms / Areas → Units (Windows, Doors, Walls, Floors, Washrooms) → Dynamic Categories → Measurement Rows`.
- **Accurate Feet-Inches Engine**:
  - Parses compact strings (`"2.9"` = 2 ft 9 in, `"4.10"` = 4 ft 10 in) safely without decimal truncation bugs, rejects invalid inches (`> 11`), and displays instant live decimal conversions (`2' 9" = 2.75 ft`).
  - Supports `2.9 × 3 = 8.25` confirmed business arithmetic and both `Exact Inch Math` and `Register 2-Decimal Truncate` modes.
  - Supports **5 calculation types** (`Feet-Inches × Nag`, `Length × Width`, `Quantity × Rate`, `Manual Measurement`, `Manual Amount`) plus **Negative Deduction (`-`) rows**.
- **Dynamic Custom Categories & Rates**: Default categories (`FB`, `Atti / Patti`, `Chappas`, `Polish`, `L' Groove`, tile sizes, `Tap Holes`, `Drain Jali`, `Gotti Holes`) plus ability to create custom categories, per-project rate overrides, and immutable saved invoice snapshots.
- **Consolidated `* Sum-up *` & Extra Charges**: Supports labor (`Mistri + Kuli`), percentage surcharges (`10% lifting chrg`), lump-sum charges (`Marble repolishing`), optional Discount & GST, partial payments, remaining balance, and audit logs.
- **Single Window, Room & Full Project PDFs**: Direct PDF download (`pdfkit`) and print-friendly React invoice preview.
- **Bilingual UI Toggle**: Switch between `English` and `English + मराठी` labels anytime.

## Environment Configuration

### Backend (`server/.env`)
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/material_billing
JWT_SECRET=material_billing_dev_secret_2026
CLIENT_ORIGIN=http://localhost:5173
```
Update `MONGODB_URI` in `server/.env` with your MongoDB Atlas or local MongoDB connection string before starting the backend.

### Frontend (`client/.env`)
```env
VITE_PORT=5173
VITE_API_URL=/api
VITE_API_PROXY_TARGET=http://localhost:5000
```

## Running Separately (Recommended)

### 1. Start Backend API (Terminal 1)
```powershell
npm run dev:server
```
Or from `server/`:
```powershell
cd D:\Fprojects\MaterialBilling\server
npm run dev
```

### 2. Start Frontend UI (Terminal 2)
```powershell
npm run dev:client
```
Or from `client/`:
```powershell
cd D:\Fprojects\MaterialBilling\client
npm run dev
```

Open `http://localhost:5173` in your browser. Auto-seeding is disabled so your live MongoDB database stays clean until you add customers, categories, and projects through the app.
