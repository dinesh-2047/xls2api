# xls2api

**Convert Excel (`.xlsx`, `.xls`, `.ods`) and CSV/TSV workbooks into live, queryable REST APIs in seconds — free and Vercel-ready.**

Upload a spreadsheet and every worksheet tab becomes its own CORS-enabled JSON endpoint with filtering, sorting, pagination, full-text search, and optional CRUD writes. Use a **free permanent Customer Dashboard** or drop a file without signing in for a **24-hour self-destructing temporary API**.

---

## Why `xls2api`?

Teams, indie hackers, and students keep critical datasets in Excel and CSV files — product catalogs, pricing sheets, event rosters, order logs, mock datasets. Turning a spreadsheet into a real backend API normally means setting up a database, writing schemas, building endpoints, and deploying a server.

Existing spreadsheet-to-API services often gate basic features behind paywalls, require accounts even for quick 1-day prototypes, or only support Google Sheets. **`xls2api` solves this by giving you:**

1. **Zero-Friction Prototyping (No Sign-In):** Drop an Excel file and get live REST endpoints in 2 seconds. After 24 hours, both the uploaded file and parsed data are permanently wiped from backend storage.
2. **Full Customer Dashboard (100% Free):** Create an account to manage every uploaded workbook, toggle Public vs. API-Key access, edit rows in a spreadsheet grid, inspect schemas, test endpoints in a built-in playground, and monitor request logs.
3. **Serverless & Vercel Native:** Engineered from the ground up to run reliably on Vercel Serverless Functions without relying on local disk persistence.

---

## What It Does

### Two Modes — Both Free

| Feature | Permanent Dashboard (Free Account) | 24-Hour Temporary API (No Login) |
| :--- | :--- | :--- |
| **Sign-in required** | Yes (Email + Password) | No |
| **Endpoint prefix** | `/api/v1/w/{workbookId}/{sheetSlug}` | `/api/v1/t/{token}/{sheetSlug}` |
| **Lifetime** | Permanent (until deleted) | 24 hours (auto-deletes file & data) |
| **Multi-sheet endpoints** | Yes (1 endpoint per tab) | Yes (1 endpoint per tab) |
| **Filter, sort, search, paginate** | Yes | Yes |
| **Full CRUD (`POST`/`PATCH`/`DELETE`)** | Toggleable (`read` / `crud`) | Toggleable (`read` / `crud`) |
| **API Key protection** | Personal `xls2_live_...` key | Optional temporary API key |
| **Re-export `.xlsx` / `.csv`** | Yes | Yes |
| **Request logs & hit counter** | Yes | Hit counter |
| **Claim to permanent account** | — | Yes (before 24h expiry) |

### Core Capabilities

- **Multi-Format Parsing:** `.xlsx`, `.xls`, `.csv`, `.ods`, and `.tsv` (up to **4 MB**, **25 sheets**, **25,000 rows/sheet**).
- **Automatic Schema Inference:** Detects `string`, `number`, `boolean`, `date`, `email`, `url`, and `nullable` fields from your cells.
- **Rich REST Query Engine:** Full-text search (`?search=`), column filters (`?filter[col]=`, `?where=`), operators (`gt:`, `gte:`, `lt:`, `lte:`, `contains:`, `neq:`, `null`), sorting (`?sort=&order=`), pagination (`?limit=&offset=` or `?page=&per_page=`), field projection (`?fields=`), plain array mode (`?raw=true`), and CSV export (`?format=csv`).
- **Built-In API Explorer:** Interactive Playground, live Spreadsheet Data Grid, copy-paste code snippets (`cURL`, `JavaScript`, `React`, `Python`), and Schema Inspector.
- **Light & Dark Themes:** Crisp Light mode by default with an optional Carbon Dark mode toggle.

---

## How It Works

### Architecture Overview

```text
  Browser / Client
         │
         │  1. Upload .xlsx / .xls / .csv (<= 4 MB)
         ▼
  Next.js Route Handlers (/api/temp/upload or /api/workbooks)
         │
         ├──► SheetJS Parser & Schema Inference (src/lib/excel.js)
         │       • Normalizes headers & slugs
         │       • Assigns stable row _id
         │       • Strips prototype-pollution keys
         │
         ├──► Structured Data Store (src/lib/storage.js)
         │       • Neon PostgreSQL (primary) / Upstash Redis / Local .data/
         │
         └──► Raw File Storage
                 • Cloudinary (raw resource) / Vercel Blob / DB / Local
         │
         │  2. Query / Mutate via REST
         ▼
  /api/v1/w/{workbookId}/{sheetSlug}   (Permanent)
  /api/v1/t/{token}/{sheetSlug}        (24h Ephemeral)
```

### How 24-Hour Auto-Deletion Works

Temporary uploads guarantee that both the uploaded Excel file and parsed JSON data are permanently purged after 24 hours:

1. **Lazy Expiration on Every Request:** Whenever a `/api/v1/t/...` or `/api/temp/...` route is accessed after `expiresAt`, the backend immediately deletes the raw file from Cloudinary/Blob/disk, deletes all sheets and metadata from the database, and returns `410 Gone` (`TEMP_API_EXPIRED`).
2. **Scheduled Sweep (`vercel.json`):** A daily Vercel Cron job hits `GET /api/cron/cleanup` (`0 0 * * *`) to remove any expired temporary workbooks and raw files that were never revisited.
3. **Native Redis TTL (when using Upstash Redis):** Temporary keys are also written with `EX 86400` so Redis automatically evicts them at 24 hours.
4. **Early Manual Destruction:** Clicking **Delete Now** in the temporary workspace calls `DELETE /api/temp/{id}` (authorized by the secret `manageToken`) and wipes the file and rows immediately.

---

## REST API Quick Reference

### Endpoint Patterns

```text
GET    /api/v1/w/{workbookId}                      # Workbook index & sheet list
GET    /api/v1/w/{workbookId}/{sheetSlug}          # Query rows in a sheet
POST   /api/v1/w/{workbookId}/{sheetSlug}          # Insert row(s) [CRUD mode]
GET    /api/v1/w/{workbookId}/{sheetSlug}/{rowId}  # Get single row (_id or id)
PATCH  /api/v1/w/{workbookId}/{sheetSlug}/{rowId}  # Update row [CRUD mode]
DELETE /api/v1/w/{workbookId}/{sheetSlug}/{rowId}  # Delete row [CRUD mode]
```

*(Replace `/api/v1/w/{workbookId}` with `/api/v1/t/{token}` for 24-hour temporary endpoints.)*

### Query Parameters (`GET`)

```bash
# Search, filter with operators, sort, select fields, and paginate
curl "https://your-app.vercel.app/api/v1/w/wb_123/products?filter[price]=lte:150&sort=price&order=asc&fields=sku,name,price&limit=20"

# Full-text search across all columns
curl "https://your-app.vercel.app/api/v1/w/wb_123/products?search=keyboard"

# Return a plain JSON array [...] instead of { sheet, meta, columns, data }
curl "https://your-app.vercel.app/api/v1/w/wb_123/products?raw=true"

# Download filtered result directly as CSV
curl "https://your-app.vercel.app/api/v1/w/wb_123/products?status=shipped&format=csv"
```

### Authentication (Private Workbooks)

```bash
curl "https://your-app.vercel.app/api/v1/w/wb_123/orders" \
  -H "x-api-key: xls2_live_your_api_key"
# or: -H "Authorization: Bearer xls2_live_your_api_key"
```

---

## Tech Stack

- **Framework:** Next.js `16.5` (App Router, JavaScript), React `19`
- **Styling:** Tailwind CSS `v4`, `lucide-react`
- **Spreadsheet Parsing & Export:** SheetJS (`xlsx`)
- **Database:** Neon Serverless PostgreSQL (`@neondatabase/serverless`) — with Upstash Redis (`@upstash/redis`) and local `.data/` fallbacks
- **Raw File Storage:** Cloudinary (`cloudinary`) — with Vercel Blob (`@vercel/blob`) and DB/local fallbacks
- **Auth:** Built-in Node `crypto.scryptSync` password hashing + HMAC-SHA256 signed HTTP-only cookies

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/                 # register, login, logout, me (+ API key rotation)
│   │   ├── cron/cleanup/         # Vercel Cron endpoint for 24h temp cleanup
│   │   ├── health/               # Service health & cleanup trigger
│   │   ├── temp/                 # No-login 24h upload, status, destroy & claim
│   │   ├── workbooks/            # Authenticated CRUD & .xlsx/.csv/original downloads
│   │   └── v1/
│   │       ├── w/[workbookId]/   # Permanent REST API endpoints
│   │       └── t/[token]/        # 24h Temporary REST API endpoints
│   ├── dashboard/                # Customer Dashboard
│   ├── docs/                     # Interactive scrollable API Documentation
│   ├── login/ & register/        # Auth pages
│   ├── temp/[id]/                # 24h Temporary API workspace & countdown
│   └── page.js                   # Landing page (Permanent & 24h Temp workbench)
├── components/                   # Navbar, Footer, UploadDropzone, EndpointExplorer, DocsClient, etc.
└── lib/
    ├── auth.js                   # scrypt hashing, session tokens, API key auth
    ├── excel.js                  # SheetJS parser, schema inference, CSV/XLSX export
    ├── queryEngine.js            # Filter, search, sort, pagination, field projection
    ├── restHandler.js            # Shared REST controller for /v1/w and /v1/t
    ├── storage.js                # Unified Neon Postgres / Redis / Cloudinary / Local adapter
    └── uploadHelper.js           # Multipart upload validation
```

---

## Getting Started Locally

### 1. Clone and install dependencies

```bash
git clone https://github.com/dinesh-2047/xls2api.git
cd xls2api
npm install
```

### 2. Configure environment variables (optional for local dev)

`xls2api` works **out of the box locally** using `.data/` on disk with zero configuration. To test with Neon PostgreSQL and Cloudinary locally, copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

```env
DATABASE_URL="postgresql://..."
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"
AUTH_SECRET="your-random-32-byte-secret"
```

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/new).
3. Add these **Environment Variables** in **Project Settings → Environment Variables**:
   - `DATABASE_URL` — Neon or Vercel Postgres connection string (tables auto-create on first request)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — for storing and deleting uploaded spreadsheets
   - `AUTH_SECRET` — random secret string for signing session cookies
   - `CRON_SECRET` *(optional)* — protects `/api/cron/cleanup` (`Authorization: Bearer <CRON_SECRET>`)
4. Deploy. `vercel.json` automatically configures the daily cleanup cron at `/api/cron/cleanup`.

---

## Scripts

```bash
npm run dev     # Start local dev server
npm run lint    # Run ESLint
npm run build   # Build production bundle
npm run start   # Start production server
```
