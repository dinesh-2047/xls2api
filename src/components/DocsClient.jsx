"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Database,
  FileSpreadsheet,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Search,
  Terminal,
} from "lucide-react";
import { CopyButton } from "./CopyButton";

const SECTIONS = [
  { id: "getting-started", label: "1. Getting Started", icon: BookOpen },
  { id: "urls-and-sheets", label: "2. Sheet & Endpoint URLs", icon: FileSpreadsheet },
  { id: "response-format", label: "3. JSON Response Guide", icon: Code2 },
  { id: "query-and-filter", label: "4. Search, Filter & Sort", icon: Search },
  { id: "crud-operations", label: "5. Add, Edit & Delete (CRUD)", icon: Database },
  { id: "authentication", label: "6. API Keys & Security", icon: KeyRound },
  { id: "temporary-24h", label: "7. 24-Hour Temporary APIs", icon: Clock },
  { id: "code-examples", label: "8. Code Examples", icon: Terminal },
  { id: "troubleshooting", label: "9. Errors & FAQ", icon: HelpCircle },
];

function CodeBlock({ title, code }) {
  return (
    <div className="code-surface rounded-xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2">
        <span className="font-mono text-[11px] text-slate-400">{title || "Example"}</span>
        <CopyButton text={code} label="Copy" />
      </div>
      <pre className="p-4 font-mono text-xs leading-relaxed overflow-x-auto text-slate-200">
        {code}
      </pre>
    </div>
  );
}

function Callout({ type = "tip", title, children }) {
  const isWarn = type === "warn";
  return (
    <div
      className={`rounded-xl border p-4 text-xs leading-relaxed flex items-start gap-3 ${
        isWarn
          ? "border-amber-500/30 bg-amber-500/[0.08] text-[var(--text-secondary)]"
          : "border-emerald-500/30 bg-emerald-500/[0.07] text-[var(--text-secondary)]"
      }`}
    >
      {isWarn ? (
        <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
      ) : (
        <Lightbulb className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
      )}
      <div className="space-y-1">
        {title && (
          <div className={`font-semibold ${isWarn ? "text-amber-300" : "text-emerald-300"}`}>
            {title}
          </div>
        )}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function DocsClient() {
  const [activeSection, setActiveSection] = useState("getting-started");
  const [exampleLang, setExampleLang] = useState("javascript");

  useEffect(() => {
    function handleScroll() {
      const scrollMarker = window.scrollY + 140;
      let current = SECTIONS[0].id;
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el) {
          const top = el.offsetTop;
          if (top <= scrollMarker) {
            current = sec.id;
          }
        }
      }
      setActiveSection(current);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function jumpToSection(id) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }

  const codeExamples = {
    javascript: `// Fetch all products from your sheet API using plain JavaScript
async function loadProducts() {
  const url = "https://your-site.vercel.app/api/v1/w/wb_abc123/products?limit=20";

  const response = await fetch(url, {
    headers: {
      // Only needed if your workbook is set to "API Key" (Private)
      "x-api-key": "xls2_live_your_api_key_here"
    }
  });

  if (!response.ok) {
    throw new Error("Request failed with status " + response.status);
  }

  const result = await response.json();
  console.log("Total rows in sheet:", result.meta.totalRows);
  console.log("Rows returned:", result.data);
}

loadProducts();`,
    react: `import { useEffect, useState } from "react";

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // ?raw=true returns a plain array [...] instead of { meta, data }
    fetch("https://your-site.vercel.app/api/v1/w/wb_abc123/products?raw=true")
      .then((res) => res.json())
      .then((rows) => {
        setProducts(rows);
        setLoading(false);
      });
  }, []);

  if (loading) return <p>Loading spreadsheet data...</p>;

  return (
    <ul>
      {products.map((item) => (
        <li key={item._id}>
          {item.name} — \${item.price}
        </li>
      ))}
    </ul>
  );
}`,
    curl: `# 1. Get the first 10 rows sorted by price (highest first)
curl -X GET "https://your-site.vercel.app/api/v1/w/wb_abc123/products?sort=price&order=desc&limit=10"

# 2. Filter rows where stock is greater than 0 (Private workbook with API key)
curl -X GET "https://your-site.vercel.app/api/v1/w/wb_abc123/products?filter[stock]=gt:0" \\
  -H "x-api-key: xls2_live_your_api_key_here"

# 3. Add a new row to the spreadsheet (Full CRUD mode must be enabled)
curl -X POST "https://your-site.vercel.app/api/v1/w/wb_abc123/products" \\
  -H "Content-Type: application/json" \\
  -d '{"sku": "KEY-99", "name": "Compact Keyboard", "price": 89.99, "in_stock": true}'`,
    python: `import requests

endpoint = "https://your-site.vercel.app/api/v1/w/wb_abc123/products"
headers = {
    # Remove this header if your workbook is Public
    "x-api-key": "xls2_live_your_api_key_here"
}

# Example 1: Search and sort
res = requests.get(endpoint, params={"search": "keyboard", "sort": "price", "order": "asc"}, headers=headers)
payload = res.json()

for row in payload["data"]:
    print(row["_id"], row.get("name"), row.get("price"))

# Example 2: Add a new row (requires Full CRUD mode)
new_row = {"sku": "MOU-55", "name": "Ergonomic Mouse", "price": 59.0, "in_stock": True}
create_res = requests.post(endpoint, json=new_row, headers=headers)
print("Created:", create_res.json())`,
    nextjs: `// Inside a Next.js App Router Server Component or API route
export async function getSheetOrders() {
  const res = await fetch(
    "https://your-site.vercel.app/api/v1/w/wb_abc123/orders?sort=order_date&order=desc",
    {
      headers: {
        Authorization: \`Bearer \${process.env.XLS2API_KEY}\`,
      },
      cache: "no-store", // Always fetch fresh spreadsheet data
    }
  );

  if (!res.ok) {
    throw new Error(\`xls2api error: \${res.status}\`);
  }

  return res.json();
}`,
  };

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      {/* Page Title */}
      <div className="border-b border-[var(--border-subtle)] pb-6 mb-6 space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
          <Code2 className="h-3.5 w-3.5 text-emerald-400" />
          Complete Guide & API Reference
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
          xls2api Documentation
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-3xl leading-relaxed">
          Learn how to turn any Excel workbook or CSV file into a live REST API in minutes—from
          preparing your spreadsheet and querying rows to filtering, editing data, and using 24-hour
          temporary endpoints.
        </p>
      </div>

      {/* Sticky Horizontal Section Tabs (Mobile + Tablet quick switcher that follows scroll) */}
      <div className="lg:hidden sticky top-15 z-30 -mx-4 px-4 py-2.5 mb-6 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md overflow-x-auto">
        <div className="flex items-center gap-1.5 w-max">
          {SECTIONS.map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "panel-card text-[var(--text-secondary)]"
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Docs Layout: Sticky Left Sidebar + Scrollable Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sticky Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-1.5">
          <div className="px-2.5 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            On This Page
          </div>
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover-surface border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{sec.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Scrollable Detailed Content */}
        <div className="lg:col-span-9 space-y-14 pb-16">
          {/* SECTION 1: GETTING STARTED */}
          <section id="getting-started" className="scroll-mt-28 space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">1. Getting Started</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                <strong>xls2api</strong> turns spreadsheets (<code className="font-mono">.xlsx</code>,{" "}
                <code className="font-mono">.xls</code>, <code className="font-mono">.csv</code>,{" "}
                <code className="font-mono">.ods</code>, and <code className="font-mono">.tsv</code>)
                into ready-to-use JSON REST APIs without writing any backend code or setting up a database.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="panel-card rounded-2xl p-5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Option A · Permanent Dashboard (Free)
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Create a free account to keep your endpoints online permanently. Manage all your
                  uploaded files, edit rows in a visual grid, inspect request logs, and protect
                  endpoints with your personal API key.
                </p>
              </div>
              <div className="panel-card rounded-2xl p-5 space-y-2 border-amber-500/25">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Option B · 24h Temporary API (No Login)
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Need a quick test API right now? Drop a file on the{" "}
                  <Link href="/#workbench" className="text-amber-400 underline">
                    home workbench
                  </Link>{" "}
                  without signing in. Your endpoints stay live for 24 hours, after which both your
                  uploaded file and API data are permanently deleted.
                </p>
              </div>
            </div>

            <div className="panel-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold">How to Prepare Your Spreadsheet</h3>
              <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
                <li>
                  <strong>Put column names in Row 1:</strong> The first non-empty row of each sheet
                  is automatically used as the JSON property names (e.g., <code className="font-mono">First Name</code> becomes{" "}
                  <code className="font-mono">First_Name</code>).
                </li>
                <li>
                  <strong>Keep one table per tab:</strong> Each worksheet tab inside your Excel file
                  becomes its own API endpoint. For example, a workbook with tabs{" "}
                  <code className="font-mono">Products</code> and <code className="font-mono">Orders</code> gives you two endpoints.
                </li>
                <li>
                  <strong>Data types are detected automatically:</strong> Numbers, booleans (<code className="font-mono">TRUE</code>/<code className="font-mono">FALSE</code>),
                  dates, emails, and URLs are preserved cleanly in JSON instead of turning everything into plain text.
                </li>
                <li>
                  <strong>File limits:</strong> Up to <strong>4 MB</strong> per file,{" "}
                  <strong>25 sheets</strong> per workbook, and <strong>25,000 rows</strong> per sheet.
                </li>
              </ul>
            </div>

            <Callout title="Beginner Tip: Try the Built-in Sample File">
              Don&apos;t have an Excel file on hand? Click <strong>Try Sample .xlsx</strong> inside any
              upload box to generate and upload a realistic 3-sheet workbook (<code className="font-mono">Products</code>,{" "}
              <code className="font-mono">Orders</code>, <code className="font-mono">Team</code>) in one click.
            </Callout>
          </section>

          {/* SECTION 2: SHEET & ENDPOINT URLS */}
          <section id="urls-and-sheets" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">2. Sheet & Endpoint URLs</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Every uploaded workbook receives a unique identifier, and every sheet tab inside it
                is converted into a URL-friendly slug (lowercase with hyphens, e.g.,{" "}
                <code className="font-mono">&quot;E-Commerce Orders&quot;</code> →{" "}
                <code className="font-mono">e-commerce-orders</code>).
              </p>
            </div>

            <div className="panel-card rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Endpoint Type</th>
                    <th className="px-4 py-3 font-semibold">URL Pattern</th>
                    <th className="px-4 py-3 font-semibold">What It Returns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  <tr>
                    <td className="px-4 py-3 font-semibold">Workbook Index</td>
                    <td className="px-4 py-3 font-mono text-emerald-400">/api/v1/w/&#123;workbookId&#125;</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Lists all sheets, endpoints, row counts, and schemas</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold">Sheet Collection</td>
                    <td className="px-4 py-3 font-mono text-emerald-400">/api/v1/w/&#123;workbookId&#125;/&#123;sheetSlug&#125;</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Queries rows (GET) or inserts new rows (POST)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold">Single Row</td>
                    <td className="px-4 py-3 font-mono text-emerald-400">/api/v1/w/&#123;workbookId&#125;/&#123;sheetSlug&#125;/&#123;rowId&#125;</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Fetch, update (PATCH), or delete a specific row</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-amber-400">24h Temp Sheet</td>
                    <td className="px-4 py-3 font-mono text-amber-400">/api/v1/t/&#123;token&#125;/&#123;sheetSlug&#125;</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">Same REST capabilities, auto-expires after 24 hours</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* SECTION 3: JSON RESPONSE GUIDE */}
          <section id="response-format" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">3. JSON Response Guide</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                By default, <code className="font-mono">GET</code> requests return a structured JSON
                object containing metadata (total rows, pagination info), inferred column schemas,
                and the matching <code className="font-mono">data</code> rows. Every row automatically
                receives an <code className="font-mono">_id</code> number so you can reference it easily.
              </p>
            </div>

            <CodeBlock
              title="GET /api/v1/w/wb_abc123/products?limit=2"
              code={`{
  "sheet": "Products",
  "slug": "products",
  "meta": {
    "totalRows": 6,       // Total rows in this Excel sheet
    "filteredRows": 6,    // Rows matching your search/filter params
    "returnedRows": 2,    // Rows included in this page
    "limit": 2,
    "offset": 0,
    "hasMore": true       // True if more rows exist on the next page
  },
  "columns": [
    { "name": "sku", "key": "sku", "type": "string", "nullable": false },
    { "name": "price", "key": "price", "type": "number", "nullable": false }
  ],
  "data": [
    { "_id": 1, "sku": "KEY-01", "name": "Mechanical Keyboard", "price": 129.99 },
    { "_id": 2, "sku": "MOU-02", "name": "Wireless Mouse", "price": 79.5 }
  ]
}`}
            />

            <Callout title="Want just a plain array without meta/columns?">
              Add <code className="font-mono text-emerald-300">?raw=true</code> to your URL (for example,{" "}
              <code className="font-mono">/api/v1/w/wb_abc123/products?raw=true</code>). The API will
              return <code className="font-mono">[ &#123; ... &#125;, &#123; ... &#125; ]</code> directly—ideal
              for quick frontend prototypes or chart libraries.
            </Callout>
          </section>

          {/* SECTION 4: SEARCH, FILTER & SORT */}
          <section id="query-and-filter" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">4. Search, Filter & Sort</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                You don&apos;t have to download the entire spreadsheet and filter it in your app. Pass
                query parameters directly in the URL to search, filter, sort, paginate, pick specific
                columns, or download results as CSV.
              </p>
            </div>

            <div className="panel-card rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Query Parameter</th>
                    <th className="px-4 py-3 font-semibold">Example URL</th>
                    <th className="px-4 py-3 font-semibold">What It Does</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {[
                    ["search or q", "?search=keyboard", "Searches across every column in every row (case-insensitive)."],
                    ["?column=value", "?status=shipped", "Returns rows where the 'status' column equals 'shipped'."],
                    ["filter[column]", "?filter[price]=gt:100", "Filter using comparison operators (see list below)."],
                    ["where", "?where=stock:lte:5", "Alternative syntax for operator filters: column:operator:value."],
                    ["sort & order", "?sort=price&order=desc", "Sorts results numerically, by date, or alphabetically (asc or desc)."],
                    ["limit & offset", "?limit=25&offset=50", "Fetches 25 rows starting after row 50 (default limit: 100, max: 1000)."],
                    ["page & per_page", "?page=2&per_page=20", "Page-based pagination (default per_page: 50, max: 1000)."],
                    ["fields", "?fields=sku,name,price", "Returns only the requested columns (plus _id) to reduce payload size."],
                    ["raw=true", "?raw=true", "Returns a plain JSON array instead of the { meta, data } wrapper."],
                    ["format=csv", "?format=csv", "Downloads the filtered and sorted result as a .csv file."],
                  ].map(([param, ex, desc]) => (
                    <tr key={param} className="hover-surface">
                      <td className="px-4 py-3 font-mono font-semibold text-emerald-400 whitespace-nowrap">{param}</td>
                      <td className="px-4 py-3 font-mono text-[var(--text-primary)] whitespace-nowrap">{ex}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="panel-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold">Comparison Filter Operators</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Put any of these prefixes before your value inside{" "}
                <code className="font-mono">?filter[col]=...</code> or <code className="font-mono">?where=col:...</code>:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  ["contains:", "?filter[name]=contains:pro", "Matches if the cell contains the text anywhere (e.g., 'MacBook Pro')."],
                  ["gt: and gte:", "?filter[price]=gt:50", "Greater than (gt:) or greater than / equal to (gte:) a number."],
                  ["lt: and lte:", "?filter[stock]=lte:10", "Less than (lt:) or less than / equal to (lte:) a number."],
                  ["neq: and null", "?filter[status]=neq:cancelled", "Matches rows NOT equal to the value, or empty cells (=null)."],
                ].map(([op, ex, desc]) => (
                  <div key={op} className="elevated-card rounded-xl p-3.5 space-y-1">
                    <div className="font-mono font-bold text-emerald-400">{op}</div>
                    <div className="font-mono text-[11px] text-[var(--text-primary)]">{ex}</div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <CodeBlock
              title="Combining multiple query parameters together"
              code={`GET /api/v1/w/wb_abc123/products?filter[category]=Peripherals&filter[price]=lte:150&sort=price&order=asc&fields=sku,name,price`}
            />
          </section>

          {/* SECTION 5: CRUD OPERATIONS */}
          <section id="crud-operations" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">5. Add, Edit & Delete Rows (CRUD)</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                When uploading a file (or later in your Dashboard settings), you can choose between{" "}
                <strong>Read-Only (GET)</strong> and <strong>Full CRUD</strong>. With Full CRUD
                enabled, your spreadsheet works like a lightweight JSON database—you can insert,
                update, and delete rows via HTTP requests and even re-export the updated sheet back
                to <code className="font-mono">.xlsx</code>!
              </p>
            </div>

            <div className="space-y-4">
              <CodeBlock
                title="1. Get a single row by _id (or your sheet's 'id' column)"
                code={`GET /api/v1/w/wb_abc123/products/1`}
              />

              <CodeBlock
                title="2. Add a new row (POST) — send one JSON object or an array of objects"
                code={`POST /api/v1/w/wb_abc123/products
Content-Type: application/json

{
  "sku": "HUB-09",
  "name": "USB-C Multiport Hub",
  "category": "Accessories",
  "price": 69.99,
  "in_stock": true
}`}
              />

              <CodeBlock
                title="3. Update specific fields on row #1 (PATCH or PUT)"
                code={`PATCH /api/v1/w/wb_abc123/products/1
Content-Type: application/json

{
  "price": 109.99,
  "in_stock": false
}`}
              />

              <CodeBlock
                title="4. Delete row #1 permanently (DELETE)"
                code={`DELETE /api/v1/w/wb_abc123/products/1`}
              />
            </div>

            <Callout type="warn" title="Getting 403 Forbidden on POST / PATCH / DELETE?">
              Your workbook is currently in <strong>Read-Only (GET)</strong> mode. Open your{" "}
              <Link href="/dashboard" className="text-amber-300 underline">
                Dashboard
              </Link>
              , select the workbook, and click <strong>Mode: READ</strong> to switch it to{" "}
              <strong>CRUD</strong>.
            </Callout>
          </section>

          {/* SECTION 6: AUTHENTICATION & CORS */}
          <section id="authentication" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">6. API Keys & Security</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                By default, workbooks can be <strong>Public</strong> (great for open datasets or quick
                demos) or <strong>Private (API Key Required)</strong>. You can toggle visibility
                anytime in your Dashboard without changing your endpoint URLs.
              </p>
            </div>

            <div className="panel-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold">How to Send Your API Key</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Find your personal API key (<code className="font-mono text-emerald-400">xls2_live_...</code>)
                under <strong>API Keys & Security</strong> in your Dashboard. You can rotate it anytime
                if a key is exposed. Pass it using any of these three methods:
              </p>
              <CodeBlock
                title="Accepted Authentication Headers"
                code={`# Option 1: Authorization Bearer header (Recommended)
Authorization: Bearer xls2_live_your_api_key_here

# Option 2: x-api-key header
x-api-key: xls2_live_your_api_key_here

# Option 3: Query string (convenient for quick browser tests)
https://your-site.vercel.app/api/v1/w/wb_abc123/products?api_key=xls2_live_your_api_key_here`}
              />
            </div>

            <div className="panel-card rounded-2xl p-5 space-y-2">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Built-in CORS for Frontend Apps
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                All <code className="font-mono">/api/v1/*</code> endpoints include{" "}
                <code className="font-mono">Access-Control-Allow-Origin: *</code> and handle{" "}
                <code className="font-mono">OPTIONS</code> preflight requests, so React, Vue, Svelte,
                and mobile apps can call public endpoints directly without CORS errors.
              </p>
            </div>
          </section>

          {/* SECTION 7: 24-HOUR TEMPORARY APIS */}
          <section id="temporary-24h" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">7. 24-Hour Temporary APIs (No Login)</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                If you want to convert a spreadsheet without creating an account, use the{" "}
                <strong>24h Temp</strong> uploader on the home page. Here is exactly how the lifecycle
                works:
              </p>
            </div>

            <div className="panel-card rounded-2xl p-5 space-y-3 border-amber-500/25">
              <ol className="space-y-2.5 text-xs text-[var(--text-secondary)] list-decimal pl-5 leading-relaxed">
                <li>
                  <strong>Instant Upload:</strong> Drop your file and immediately receive live
                  endpoints (<code className="font-mono text-amber-400">/api/v1/t/&#123;token&#125;/&#123;sheetSlug&#125;</code>)
                  plus a private management URL containing your <code className="font-mono">?manage=</code> token.
                </li>
                <li>
                  <strong>Live Countdown:</strong> Every API response includes headers showing how
                  much time remains before expiration.
                </li>
                <li>
                  <strong>Automatic Deletion at 24 Hours:</strong> Once 24 hours pass, both your
                  uploaded Excel file and all parsed sheet rows are permanently deleted from backend
                  storage. Any further requests return <code className="font-mono">410 Gone</code>.
                </li>
                <li>
                  <strong>Delete Early or Keep Forever:</strong> Use <strong>Delete Now</strong> on
                  your workspace page to wipe your file immediately—or click{" "}
                  <strong>Save to Account</strong> before the timer runs out to move it permanently
                  into your free Dashboard.
                </li>
              </ol>
            </div>

            <CodeBlock
              title="Headers & Expired Response on 24h Temporary APIs"
              code={`# Headers included on active temporary API responses:
X-Temp-API: true
X-Expires-At: 2026-12-18T03:30:00.000Z
X-TTL-Remaining-Seconds: 86342

# Response after 24 hours (HTTP 410 Gone):
{
  "error": "Expired",
  "code": "TEMP_API_EXPIRED",
  "message": "This 24-hour temporary API has expired. The uploaded Excel file and all parsed endpoint data have been permanently deleted from the backend."
}`}
            />
          </section>

          {/* SECTION 8: CODE EXAMPLES */}
          <section id="code-examples" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">8. Copy-Paste Code Examples</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Pick your language or framework below and replace the endpoint URL with the one shown
                in your Dashboard or 24h workspace.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "javascript", label: "JavaScript (fetch)" },
                { id: "react", label: "React" },
                { id: "curl", label: "cURL" },
                { id: "python", label: "Python" },
                { id: "nextjs", label: "Next.js" },
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setExampleLang(lang.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    exampleLang === lang.id
                      ? "bg-emerald-500 text-slate-950"
                      : "panel-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <CodeBlock title={`${exampleLang.toUpperCase()} Example`} code={codeExamples[exampleLang]} />
          </section>

          {/* SECTION 9: TROUBLESHOOTING & STATUS CODES */}
          <section id="troubleshooting" className="scroll-mt-28 space-y-5 border-t border-[var(--border-subtle)] pt-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">9. Common Errors & FAQ</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Quick answers to the most common questions and a complete reference of HTTP status
                codes returned by the API.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                [
                  "Why did my column name change?",
                  "Spaces in Excel headers are converted to underscores (e.g., 'Unit Price' → 'Unit_Price') so they are easy to access in JavaScript and query URLs.",
                ],
                [
                  "How do I make an endpoint private?",
                  "In your Dashboard, select your workbook and click 'Make Private'. Then include your API key in the x-api-key or Authorization: Bearer header.",
                ],
                [
                  "Can I download my data back as Excel?",
                  "Yes. Even if rows were added or edited via POST/PATCH/DELETE, click 'Export .xlsx' in your Dashboard to download an updated Excel workbook.",
                ],
                [
                  "What happens when a 24h Temp API expires?",
                  "Both the original uploaded spreadsheet file and all parsed rows are permanently removed. Subsequent requests receive HTTP 410 Gone.",
                ],
              ].map(([q, a]) => (
                <div key={q} className="panel-card rounded-2xl p-4 space-y-1.5">
                  <div className="text-xs font-bold">{q}</div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{a}</p>
                </div>
              ))}
            </div>

            <div className="panel-card rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Status Code</th>
                    <th className="px-4 py-3 font-semibold">Meaning & How to Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {[
                    ["200 OK", "Request succeeded and JSON (or CSV) data was returned."],
                    ["201 Created", "One or more rows were successfully added via POST."],
                    ["204 No Content", "Successful CORS preflight OPTIONS check."],
                    ["400 Bad Request", "Invalid JSON body, empty file, unsupported format, or file over 4 MB."],
                    ["401 Unauthorized", "Missing or wrong API key for a Private workbook."],
                    ["403 Forbidden", "Write request sent to a Read-Only workbook, or invalid manage token."],
                    ["404 Not Found", "Workbook ID, sheet slug, or row _id does not exist."],
                    ["410 Gone", "24-hour temporary API expired and its file & rows were deleted."],
                  ].map(([code, meaning]) => (
                    <tr key={code} className="hover-surface">
                      <td className="px-4 py-2.5 font-mono font-bold text-emerald-400 whitespace-nowrap">{code}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
