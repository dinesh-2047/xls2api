"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Code2,
  Play,
  Table2,
  Layers,
  Plus,
  Trash2,
  Search,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { CopyButton } from "./CopyButton";

const METHOD_STYLES = {
  GET: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  POST: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  PATCH: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  DELETE: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

export function EndpointExplorer({
  workbook,
  sheets,
  apiKey = null,
  onDataMutated,
}) {
  const [selectedSlug, setSelectedSlug] = useState(sheets?.[0]?.slug || "");
  const [activeTab, setActiveTab] = useState("playground"); // playground | grid | snippets | schema
  const [origin, setOrigin] = useState("");

  // Playground state
  const [method, setMethod] = useState("GET");
  const [querySearch, setQuerySearch] = useState("");
  const [querySort, setQuerySort] = useState("");
  const [queryOrder, setQueryOrder] = useState("asc");
  const [queryLimit, setQueryLimit] = useState("25");
  const [rawArray, setRawArray] = useState(false);
  const [rowIdInput, setRowIdInput] = useState("1");
  const [bodyDrafts, setBodyDrafts] = useState({});
  const [sending, setSending] = useState(false);
  const [responseState, setResponseState] = useState(null);

  // Grid state
  const [gridFilter, setGridFilter] = useState("");
  const [addingRow, setAddingRow] = useState(false);
  const [newRowValues, setNewRowValues] = useState({});
  const [gridBusy, setGridBusy] = useState(false);

  // Snippets tab
  const [snippetLang, setSnippetLang] = useState("curl");

  useEffect(() => {
    const raf = requestAnimationFrame(() => setOrigin(window.location.origin));
    return () => cancelAnimationFrame(raf);
  }, []);

  const activeSheet = useMemo(
    () => sheets?.find((s) => s.slug === selectedSlug) || sheets?.[0] || null,
    [sheets, selectedSlug]
  );

  const defaultBodyText = useMemo(() => {
    if (!activeSheet) return "{}";
    const sample = {};
    for (const col of activeSheet.columns || []) {
      const schemaEntry = activeSheet.schema?.find((s) => s.key === col.key);
      if (schemaEntry?.type === "number") sample[col.key] = 99;
      else if (schemaEntry?.type === "boolean") sample[col.key] = true;
      else if (schemaEntry?.type === "email") sample[col.key] = "dev@xls2api.io";
      else sample[col.key] = `Sample ${col.label}`;
    }
    return JSON.stringify(sample, null, 2);
  }, [activeSheet]);

  const bodyText = activeSheet && Object.prototype.hasOwnProperty.call(bodyDrafts, activeSheet.slug)
    ? bodyDrafts[activeSheet.slug]
    : defaultBodyText;

  const setBodyText = (val) => {
    if (!activeSheet) return;
    setBodyDrafts((prev) => ({ ...prev, [activeSheet.slug]: val }));
  };

  if (!activeSheet) {
    return (
      <div className="panel-card rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
        No sheets available in this workbook.
      </div>
    );
  }

  const basePath = workbook.isTemp
    ? `/api/v1/t/${workbook.id}/${activeSheet.slug}`
    : `/api/v1/w/${workbook.id}/${activeSheet.slug}`;

  const fullBaseUrl = `${origin}${basePath}`;

  const buildRequestPath = () => {
    if (method === "PATCH" || method === "DELETE") {
      return `${basePath}/${encodeURIComponent(rowIdInput || "1")}`;
    }
    if (method === "POST") {
      return basePath;
    }
    const params = new URLSearchParams();
    if (queryLimit && queryLimit !== "100") params.set("limit", queryLimit);
    if (querySearch.trim()) params.set("search", querySearch.trim());
    if (querySort) {
      params.set("sort", querySort);
      params.set("order", queryOrder);
    }
    if (rawArray) params.set("raw", "true");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const requestPath = buildRequestPath();
  const fullRequestUrl = `${origin}${requestPath}`;
  const isCrud = workbook.accessMode === "crud";
  const effectiveApiKey = workbook.isPublic ? null : workbook.tempApiKey || apiKey;

  async function executeRequest() {
    setSending(true);
    const t0 = performance.now();
    try {
      const headers = {};
      if (effectiveApiKey) {
        headers["x-api-key"] = effectiveApiKey;
      }
      const opts = { method, headers };
      if (method === "POST" || method === "PATCH") {
        headers["Content-Type"] = "application/json";
        opts.body = bodyText;
      }
      const res = await fetch(requestPath, opts);
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // leave text as-is (e.g. CSV)
      }
      setResponseState({
        status: res.status,
        ok: res.ok,
        elapsed,
        body: formatted,
        ttlHeader: res.headers.get("X-TTL-Remaining-Seconds"),
      });
      if ((method === "POST" || method === "PATCH" || method === "DELETE") && res.ok && onDataMutated) {
        onDataMutated();
      }
    } catch (err) {
      setResponseState({
        status: 0,
        ok: false,
        elapsed: 0,
        body: JSON.stringify({ error: err.message }, null, 2),
      });
    } finally {
      setSending(false);
    }
  }

  async function handleGridAddRow(e) {
    e.preventDefault();
    setGridBusy(true);
    try {
      const headers = { "Content-Type": "application/json" };
      if (effectiveApiKey) headers["x-api-key"] = effectiveApiKey;
      const res = await fetch(basePath, {
        method: "POST",
        headers,
        body: JSON.stringify(newRowValues),
      });
      if (res.ok) {
        setAddingRow(false);
        setNewRowValues({});
        if (onDataMutated) onDataMutated();
      }
    } finally {
      setGridBusy(false);
    }
  }

  async function handleGridDeleteRow(rowId) {
    setGridBusy(true);
    try {
      const headers = {};
      if (effectiveApiKey) headers["x-api-key"] = effectiveApiKey;
      const res = await fetch(`${basePath}/${encodeURIComponent(rowId)}`, {
        method: "DELETE",
        headers,
      });
      if (res.ok && onDataMutated) {
        onDataMutated();
      }
    } finally {
      setGridBusy(false);
    }
  }

  const filteredGridRows = (activeSheet.rows || []).filter((row) => {
    if (!gridFilter.trim()) return true;
    const needle = gridFilter.trim().toLowerCase();
    return Object.values(row).some(
      (v) => v !== null && v !== undefined && String(v).toLowerCase().includes(needle)
    );
  });

  const authHeaderSnippet = effectiveApiKey
    ? `\n  -H "x-api-key: ${effectiveApiKey}"`
    : "";

  const snippets = {
    curl: `curl -X GET "${fullBaseUrl}?limit=20"${authHeaderSnippet}`,
    javascript: `const res = await fetch("${fullBaseUrl}?limit=20", {${
      effectiveApiKey
        ? `\n  headers: {\n    "x-api-key": "${effectiveApiKey}"\n  }`
        : ""
    }\n});\nconst { data, meta } = await res.json();\nconsole.log(data);`,
    react: `import { useEffect, useState } from "react";

export function SheetTable() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    fetch("${fullBaseUrl}?raw=true"${
      effectiveApiKey
        ? `, {\n      headers: { "x-api-key": "${effectiveApiKey}" }\n    }`
        : ""
    })
      .then((r) => r.json())
      .then(setRows);
  }, []);

  return <pre>{JSON.stringify(rows, null, 2)}</pre>;
}`,
    python: `import requests

url = "${fullBaseUrl}"
${
  effectiveApiKey
    ? `headers = {"x-api-key": "${effectiveApiKey}"}\nres = requests.get(url, params={"limit": 20}, headers=headers)`
    : `res = requests.get(url, params={"limit": 20})`
}
payload = res.json()
print(payload["data"])`,
  };

  return (
    <div className="space-y-4">
      {/* Sheet Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {sheets.map((sh) => {
          const active = sh.slug === activeSheet.slug;
          return (
            <button
              key={sh.slug}
              type="button"
              onClick={() => setSelectedSlug(sh.slug)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-400 shadow-sm"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{sh.name}</span>
              <span className="rounded-md tint-chip px-1.5 py-0.5 font-mono text-[10px]">
                {sh.rowCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Endpoint URL Bar */}
      <div className="panel-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(isCrud ? ["GET", "POST", "PATCH", "DELETE"] : ["GET"]).map((m) => (
              <span
                key={m}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${METHOD_STYLES[m]}`}
              >
                {m}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <CopyButton text={fullBaseUrl} label="Copy Endpoint" />
            <a
              href={basePath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-emerald-400 transition-colors"
            >
              Open JSON
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="code-surface rounded-xl px-3.5 py-2.5 font-mono text-xs sm:text-sm overflow-x-auto whitespace-nowrap flex items-center justify-between gap-2">
          <span className="text-emerald-400 select-all">{fullBaseUrl}</span>
        </div>

        {/* Explorer Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-t border-[var(--border-subtle)] pt-3">
          {[
            { id: "playground", label: "API Playground", icon: Play },
            { id: "grid", label: `Data Grid (${activeSheet.rows?.length || 0})`, icon: Table2 },
            { id: "snippets", label: "Code Snippets", icon: Code2 },
            { id: "schema", label: `Schema (${activeSheet.columnCount})`, icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "text-[var(--text-secondary)] hover-surface hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: API PLAYGROUND */}
      {activeTab === "playground" && (
        <div className="panel-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs font-bold focus:outline-none focus:border-emerald-500"
            >
              <option value="GET">GET</option>
              {isCrud && <option value="POST">POST</option>}
              {isCrud && <option value="PATCH">PATCH</option>}
              {isCrud && <option value="DELETE">DELETE</option>}
            </select>

            <div className="flex-1 code-surface rounded-xl px-3 py-2 font-mono text-xs flex items-center overflow-x-auto whitespace-nowrap">
              {fullRequestUrl}
            </div>

            <button
              type="button"
              onClick={executeRequest}
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-60"
            >
              {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Send Request
            </button>
          </div>

          {method === "GET" && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  ?search=
                </label>
                <input
                  type="text"
                  value={querySearch}
                  onChange={(e) => setQuerySearch(e.target.value)}
                  placeholder="keyword..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  ?sort=
                </label>
                <select
                  value={querySort}
                  onChange={(e) => setQuerySort(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Default (_id)</option>
                  {(activeSheet.columns || []).map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.key}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  ?order=
                </label>
                <select
                  value={queryOrder}
                  onChange={(e) => setQueryOrder(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="asc">asc</option>
                  <option value="desc">desc</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  ?limit=
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={queryLimit}
                  onChange={(e) => setQueryLimit(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs w-full cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rawArray}
                    onChange={(e) => setRawArray(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span className="font-mono">raw=true</span>
                </label>
              </div>
            </div>
          )}

          {(method === "PATCH" || method === "DELETE") && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Target Row ID (`_id` or `id`):
              </label>
              <input
                type="text"
                value={rowIdInput}
                onChange={(e) => setRowIdInput(e.target.value)}
                className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {(method === "POST" || method === "PATCH") && (
            <div>
              <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1.5">
                JSON Request Body
              </label>
              <textarea
                rows={6}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="code-surface w-full rounded-xl p-3 font-mono text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {responseState && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {responseState.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                  )}
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono font-bold ${
                      responseState.ok
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    HTTP {responseState.status}
                  </span>
                  <span className="font-mono text-[var(--text-muted)]">
                    {responseState.elapsed} ms
                  </span>
                  {responseState.ttlHeader && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-400">
                      TTL: {responseState.ttlHeader}s left
                    </span>
                  )}
                </div>
                <CopyButton text={responseState.body} label="Copy JSON" />
              </div>
              <pre className="code-surface max-h-[380px] overflow-auto rounded-xl p-4 font-mono text-xs leading-relaxed">
                {responseState.body}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SPREADSHEET DATA GRID */}
      {activeTab === "grid" && (
        <div className="panel-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={gridFilter}
                onChange={(e) => setGridFilter(e.target.value)}
                placeholder="Filter rows in this sheet..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
            {isCrud && (
              <button
                type="button"
                onClick={() => setAddingRow((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Row via API
              </button>
            )}
          </div>

          {addingRow && (
            <form
              onSubmit={handleGridAddRow}
              className="elevated-card rounded-xl p-3.5 space-y-3 border border-emerald-500/30"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(activeSheet.columns || []).map((col) => (
                  <div key={col.key}>
                    <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                      {col.key}
                    </label>
                    <input
                      type="text"
                      value={newRowValues[col.key] ?? ""}
                      onChange={(e) =>
                        setNewRowValues((prev) => ({ ...prev, [col.key]: e.target.value }))
                      }
                      placeholder={col.label}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingRow(false)}
                  className="rounded-lg px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={gridBusy}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer disabled:opacity-50"
                >
                  {gridBusy ? "Saving..." : "Insert Row"}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="px-3 py-2.5 font-mono text-[10px] text-[var(--text-muted)]">_id</th>
                  {(activeSheet.columns || []).map((col) => (
                    <th key={col.key} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      <span className="block">{col.label}</span>
                      <span className="font-mono text-[10px] font-normal text-emerald-400">
                        {col.key}
                      </span>
                    </th>
                  ))}
                  {isCrud && <th className="px-3 py-2.5 text-right text-[10px] text-[var(--text-muted)]">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredGridRows.slice(0, 100).map((row) => (
                  <tr key={row._id} className="hover-surface">
                    <td className="px-3 py-2 font-mono text-[11px] text-[var(--text-muted)]">
                      {row._id}
                    </td>
                    {(activeSheet.columns || []).map((col) => {
                      const val = row[col.key];
                      return (
                        <td
                          key={col.key}
                          className="px-3 py-2 max-w-[240px] truncate font-mono text-[11px]"
                          title={val !== null && val !== undefined ? String(val) : ""}
                        >
                          {val === null || val === undefined ? (
                            <span className="text-[var(--text-muted)] italic">null</span>
                          ) : typeof val === "boolean" ? (
                            <span className={val ? "text-emerald-400" : "text-rose-400"}>
                              {String(val)}
                            </span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                    {isCrud && (
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          disabled={gridBusy}
                          onClick={() => handleGridDeleteRow(row._id)}
                          title="Delete row"
                          className="rounded-md p-1 text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {filteredGridRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={(activeSheet.columns?.length || 0) + (isCrud ? 2 : 1)}
                      className="px-4 py-8 text-center text-[var(--text-muted)]"
                    >
                      No matching rows found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CODE SNIPPETS */}
      {activeTab === "snippets" && (
        <div className="panel-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {[
                { id: "curl", label: "cURL" },
                { id: "javascript", label: "JavaScript" },
                { id: "react", label: "React" },
                { id: "python", label: "Python" },
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setSnippetLang(lang.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    snippetLang === lang.id
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/35"
                      : "text-[var(--text-secondary)] hover:bg-white/5"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <CopyButton text={snippets[snippetLang]} label="Copy Snippet" />
          </div>
          <pre className="code-surface overflow-x-auto rounded-xl p-4 font-mono text-xs leading-relaxed">
            {snippets[snippetLang]}
          </pre>
        </div>
      )}

      {/* TAB 4: SCHEMA */}
      {activeTab === "schema" && (
        <div className="panel-card rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Excel Column</th>
                <th className="px-4 py-3 font-semibold">JSON Key</th>
                <th className="px-4 py-3 font-semibold">Inferred Type</th>
                <th className="px-4 py-3 font-semibold">Nullable</th>
                <th className="px-4 py-3 font-semibold">Sample Values</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {(activeSheet.schema || []).map((col) => (
                <tr key={col.key} className="hover-surface">
                  <td className="px-4 py-2.5 font-medium">{col.name}</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-400">{col.key}</td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px]">
                      {col.type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[var(--text-muted)]">
                    {col.nullable ? "true" : "false"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)] truncate max-w-[260px]">
                    {(col.sampleValues || []).map((v) => JSON.stringify(v)).join(", ") || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
