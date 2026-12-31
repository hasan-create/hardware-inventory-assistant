# KhataVoice — Hardware Shop Inventory Management

## Project Overview

KhataVoice is a full-stack JavaScript inventory management web application built for a local hardware shopkeeper. Instead of maintaining paper diaries or filling out multi-field forms for every sale and restock, the shopkeeper can speak naturally in **Hinglish** (mixed Hindi and English), Hindi, or English, review the interpreted transaction card, and confirm it in one tap to update live inventory.

The app includes four responsive pages—**Dashboard**, **Products**, **Inventory**, and **Transactions**—backed by an Express REST API with Mongoose/MongoDB support (and an automatic atomic local JSON file store when `MONGODB_URI` is not yet configured).

---

## Problem Statement

During a visit to a local hardware shop, the following day-to-day inventory problems stood out:

- The shopkeeper did not use any proper inventory-management system.
- Available stock was checked mainly by looking at bills and physically inspecting shelves.
- Writing down every sale and purchase in a diary took too much time during busy hours.
- Manually calculating remaining quantities and keeping records updated was inconvenient.
- Traditional digital forms create the same friction because they still require repetitive manual data entry.
- The shopkeeper was unfamiliar with complex inventory software.

**Goal:** Reduce manual record-keeping effort to a few seconds per transaction using voice entry, clear confirmation previews, automatic stock calculations, and a simple interface designed for non-technical users.

---

## Features

- **Dashboard (`/`)**
  - Displays live server-side counts for total products, available inventory units, low/out-of-stock alerts, and items awaiting count confirmation.
  - Shows low-stock alerts, recent transactions, quick action buttons, and a prominent voice entry bar.
- **Products (`/products`)**
  - Full CRUD: add, view, search by name, filter by category, edit, and delete products (with confirmation dialog).
  - Supports 8 hardware units: `Pieces`, `Pairs`, `Boxes`, `Kilograms`, `Rolls`, `Sheets`, `Packets`, and `Sets`.
  - Optional purchase price, selling price, low-stock threshold, and notes.
  - CSV import modal with dry-run validation preview, duplicate skipping, and row-level error reporting.
- **Inventory (`/inventory`)**
  - Filterable tabs: `All items`, `Low & out`, `Needs count`, and `In stock`.
  - Inline exact count adjustments and quick **Sale** / **Buy** shortcuts that pre-select the product.
- **Transactions (`/transactions`)**
  - Side-by-side voice entry and manual transaction form fallback.
  - Filterable transaction history (`All transactions`, `Sales`, `Purchases`), latest first, displaying product name snapshot, transaction type, quantity, stock change (`previous → new`), price, entry source (`Manual`, `Voice (Rules)`, `Voice (AI)`), and date/time.
- **Hinglish Voice-Based Transaction Entry**
  - Speech capture (`src/voice/voiceService.js`) is kept strictly separate from transaction parsing so the STT engine can be swapped later.
  - Captures top 3 Web Speech API recognition alternatives (`en-IN` and `hi-IN`).
  - **Smart AI Parse (`POST /api/parse-transaction`):** Uses server-side Gemini (`gemini-3.5-flash-lite`) to interpret casual Hinglish, Devanagari + English code-switching, phonetic speech-to-text mishearings, Hindi trailing verbs (`"aaj 5 handle aur 2 lock bech diye"`), price-vs-quantity phrasing (`"200 ka fevicol diya"` → 1 item at ₹200), dozens, and self-corrections (`"5 handle nahi 3 handle"`).
  - **Offline Rules Fallback (`src/voice/transactionParser.js`):** Standalone deterministic Hinglish/Hindi/English parser when Smart AI is turned off or unreachable.
  - **Human confirmation required:** Inventory never changes until the user reviews and clicks **Confirm & save**.
- **Data Integrity & Safety**
  - Prevents negative stock (overselling returns HTTP `400`).
  - Prevents duplicate product names and duplicate transaction `clientRequestId` submissions (HTTP `409`).
  - Uses MongoDB multi-document transactions on replica sets, atomic `$inc` with rollback on standalone MongoDB, and atomic temp-file writes in the local JSON fallback.
  - Blocks sales/purchases on items whose exact starting quantity has not been confirmed.
  - Keeps `GEMINI_API_KEY` and `MONGODB_URI` strictly server-side with strict input and ID validation.

---

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript (`.js`/`.jsx`), Tailwind CSS v4, React Router v7, Axios, Lucide React
- **Backend:** Node.js, Express 4, JavaScript, REST APIs, Mongoose, Multer, CORS, dotenv
- **Database:** MongoDB (Atlas or local) via `MONGODB_URI`, with atomic local JSON file fallback (`backend/data/store.json`) when `MONGODB_URI` is unset
- **Voice & Parsing:** Browser Web Speech API (`en-IN` / `hi-IN`) + `@google/genai` (`gemini-3.5-flash-lite`) on the server + offline deterministic Hinglish parser

---

## Installation Instructions

1. **Prerequisites**
   - Node.js `v20+` (verified on `v22.24.0`) and `npm`
   - Optional: MongoDB Atlas URI or local MongoDB server
   - Optional: Gemini API key for Smart AI Hinglish parsing
   - A Chromium-based browser (Chrome or Edge) for Web Speech API voice input

2. **Clone and install dependencies**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values (do not commit `.env`):
   ```env
   # Required for Smart AI Hinglish voice parsing (server-side only)
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

   # Optional: MongoDB Atlas or local MongoDB connection string.
   # When left empty, the app uses backend/data/store.json automatically.
   MONGODB_URI=

   # Optional: Allowed frontend origin for CORS
   APP_URL="http://localhost:3000"
   ```

---

## How to Run the Application

```bash
# Development mode (Express API + Vite middleware on http://localhost:3000)
npm run dev

# Build frontend assets for production
npm run build

# Production mode (serves dist/ + /api/* on http://localhost:3000)
npm start

# Run static/type check
npm run lint
```

Open `http://localhost:3000` in your browser. Use the sidebar (or mobile menu drawer) to navigate between **Dashboard**, **Products**, **Inventory**, and **Transactions**.

### REST API Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health and active storage mode (`mongodb` or `local-file`) |
| `GET` | `/api/inventory` | Dashboard summary stats, low-stock alerts, recent transactions, products |
| `GET` | `/api/products` | List products (supports `?search=` and `?category=`) |
| `GET` | `/api/products/:id` | Get a single product |
| `POST` | `/api/products` | Add a product (`409` on duplicate name) |
| `PUT` | `/api/products/:id` | Update product details, exact count, price, or threshold |
| `DELETE` | `/api/products/:id` | Delete a product (transaction snapshots remain intact) |
| `POST` | `/api/products/import` | Upload CSV via multipart `file` or JSON `csvText` (`?dryRun=true` preview supported) |
| `GET` | `/api/transactions` | List transactions latest-first (`?type=SALE|PURCHASE`, `?limit=`) |
| `GET` | `/api/transactions/:id` | Get a single transaction |
| `POST` | `/api/transactions` | Record a `SALE` or `PURCHASE` and atomically update stock |
| `POST` | `/api/parse-transaction` | Parse spoken/typed Hinglish transcript (+ optional `alternatives`) |

---

## Actual Output

All results below come from live runs against `http://localhost:3000`:

### 1. Loaded Inventory Summary (`GET /api/inventory`)
After clearing the store, importing the 21-item hardware CSV (`0` duplicates, `0` errors), setting initial starting counts from each range's midpoint, setting low-stock thresholds at half the minimum, and applying the higher end of each item's unit price range:

```json
{
  "totalProducts": 21,
  "confirmedProducts": 21,
  "unconfirmedProducts": 0,
  "totalExactUnits": 720,
  "lowStockCount": 0,
  "outOfStockCount": 0,
  "alertCount": 0,
  "salesCount": 0,
  "purchasesCount": 0
}
```

Sample live catalog entries:
- `Handle` — `40 Pieces`, `₹250`
- `Drawer Channel / Telescopic` — `20 Pairs`, `₹350`
- `Hinges / Butt & Auto` — `75 Pieces`, `₹160`
- `Screws` — `20 Boxes`, `₹220`
- `Fevicol / Wood Adhesive` — `18 Packets`, `₹290`
- `Ledu / Corner Brackets` — `150 Pieces`, `₹25`
- `Plywood / Laminate` — `15 Sheets`, `₹1800`
- `Edge Banding Tape` — `13 Rolls`, `₹900`
- `Hydraulic Gas Spring / Lifter` — `15 Pieces`, `₹230`

### 2. End-to-End API & Safety Verification (21/21 Passed)
- `GET /api/health` → `mode=local-file, connectedToMongo=false`
- SPA routes (`/`, `/products`, `/inventory`, `/transactions`) return HTML; unknown `/api/*` returns JSON `404`
- `POST /api/products` creates product; duplicate name returns `409`
- `POST /api/transactions` `PURCHASE` (`20 → 25`) and `SALE` (`25 → 10`, triggers low-stock alert at threshold `10`)
- Oversell (`11` requested when `10` available) blocked with HTTP `400`
- Duplicate `clientRequestId` blocked with HTTP `409`
- Multipart CSV dry-run preview (`ready=21, errors=0`), duplicate re-import skipped (`skipped=21`), invalid CSV rows reported cleanly (`errors=2, valid=1`)
- Transaction on an unconfirmed CSV range item blocked with HTTP `400` until exact count is set
- `DELETE /api/products/:id` removes the product while preserving past transaction snapshots

### 3. Hinglish Voice Parsing Output (11/11 Passed)

**Offline deterministic parser (`src/voice/transactionParser.js`):**
- `"aaj 5 handle aur 2 lock bech diye"` → `SALE 5x Handle`, `SALE 2x Lock / Multipurpose & Door`
- `"200 ka fevicol diya"` → `SALE 1x Fevicol / Wood Adhesive ₹200`
- `"bhaiya 3 cup ja beach diya"` → `SALE 3x Hinges / Butt & Auto`
- `"5 handle nahi 3 handle beche"` → `SALE 3x Handle`
- `"आज 2 box screw आए और आधा दर्जन ledu बेचे"` → `PURCHASE 2x Screws`, `SALE 6x Ledu / Corner Brackets`
- `"do sau rupaye mein 4 tower bolt mangwaya"` → `PURCHASE 4x Tower Bolt / Latch ₹200`
- `"4 red mall nikal gaye"` → `SALE 4x Sandpaper`

**Live Gemini Smart AI parser (`POST /api/parse-transaction`, `gemini-3.5-flash-lite`):**
- `"bhaiya aaj subah teen cup ja beach diya aur do darjan lay do maal aaya"` → `SALE 3x Hinges / Butt & Auto`, `PURCHASE 24x Ledu / Corner Brackets` (`4954ms`)
- `"200 ka fevicol customer ko de diya aur 50 wala 3 lock bika"` → `SALE 1x Fevicol / Wood Adhesive ₹200`, `SALE 3x Lock / Multipurpose & Door ₹150` (`1443ms`)
- `"5 handle 2 tower bolt aur 10 screw box stock mein daal do"` → `PURCHASE 5x Handle`, `PURCHASE 2x Tower Bolt / Latch`, `PURCHASE 10x Screws` (`1192ms`)
- `"punch kill sorry 3 packet keel और 2 red mall kam karo"` → `SALE 3x Nails / Brads`, `SALE 2x Sandpaper` (`4318ms`)

---

## Limitations

- **Browser speech dependency:** Web Speech API works best in Chromium browsers (Chrome/Edge), requires microphone permission, and needs an internet connection in most browsers. Firefox and Safari have limited or inconsistent support; use **Type instead** or the manual form as a fallback.
- **Noisy shop environments & accents:** Heavy background noise, fast overlapping speech, or uncommon regional hardware terms can still cause the browser STT engine to mishear words before parsing—which is why every command always requires manual review and confirmation before saving.
- **Smart AI latency & connectivity:** Server-side Gemini parsing typically takes ~1–5 seconds and requires `GEMINI_API_KEY` plus internet access. When unavailable, the app falls back to the simpler offline Hinglish rules parser.
- **Single-shop scope:** There is no user authentication, role-based access control, supplier billing/GST invoicing, barcode scanning, or multi-branch sync yet.
- **No automated sales analytics charts:** The current build focuses on real-time inventory, alerts, voice entry, and transaction history rather than revenue/profit charts or forecasting.
