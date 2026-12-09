"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Clock,
  LayoutDashboard,
  Trash2,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Infinity as InfinityIcon,
} from "lucide-react";
import { UploadDropzone } from "./UploadDropzone";
import { CountdownTimer } from "./CountdownTimer";
import { CopyButton } from "./CopyButton";

function saveTempApiToLocal(entry) {
  try {
    const existing = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
    const filtered = existing.filter(
      (item) => item.id !== entry.id && item.expiresAt > Date.now()
    );
    filtered.unshift(entry);
    window.localStorage.setItem("xls2api_temp_apis", JSON.stringify(filtered.slice(0, 12)));
  } catch {
    // ignore
  }
}

function removeTempApiFromLocal(id) {
  try {
    const existing = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
    const filtered = existing.filter((item) => item.id !== id);
    window.localStorage.setItem("xls2api_temp_apis", JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

const SAMPLE_JSON = `{
  "sheet": "Products",
  "meta": { "totalRows": 6, "returnedRows": 2 },
  "data": [
    { "_id": 1, "sku": "KEY-01", "price": 129.99, "in_stock": true },
    { "_id": 2, "sku": "MOU-02", "price": 79.50, "in_stock": true }
  ]
}`;

export function LandingClient() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [modeTab, setModeTab] = useState("temp"); // "temp" | "permanent"
  const [recentTemp, setRecentTemp] = useState(null);
  const [savedTempApis, setSavedTempApis] = useState([]);
  const [origin, setOrigin] = useState("");
  const [destroying, setDestroying] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {});

    const raf = requestAnimationFrame(() => {
      setOrigin(window.location.origin);
      try {
        const saved = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
        setSavedTempApis(saved.filter((t) => t.expiresAt && t.expiresAt > Date.now()));
      } catch {
        setSavedTempApis([]);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  function handleTempUploadSuccess(result) {
    const entry = {
      id: result.workbook.id,
      name: result.workbook.name,
      originalFilename: result.workbook.originalFilename,
      expiresAt: result.workbook.expiresAt,
      manageToken: result.manageToken,
      tempApiKey: result.workbook.tempApiKey,
      endpoints: result.endpoints,
    };
    saveTempApiToLocal(entry);
    setRecentTemp(entry);
    setSavedTempApis((prev) => [entry, ...prev.filter((p) => p.id !== entry.id)]);
  }

  async function handleQuickDestroy(entry) {
    setDestroying(true);
    try {
      await fetch(`/api/temp/${entry.id}?manage=${encodeURIComponent(entry.manageToken)}`, {
        method: "DELETE",
      });
      removeTempApiFromLocal(entry.id);
      setSavedTempApis((prev) => prev.filter((p) => p.id !== entry.id));
      if (recentTemp?.id === entry.id) setRecentTemp(null);
    } finally {
      setDestroying(false);
    }
  }

  return (
    <main className="flex-1">
      {/* HERO + DUAL MODE WORKBENCH */}
      <section className="border-b border-[var(--border-subtle)] sheet-grid-bg">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Sharp Copy + Explicit 2-Mode Choice */}
            <div className="lg:col-span-6 space-y-6 pt-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Free Excel-to-REST API
              </div>

              <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl lg:leading-[1.08]">
                Spreadsheets to live REST APIs.
              </h1>

              <p className="max-w-md text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
                Upload Excel or CSV files and query every tab as JSON. Pick a free permanent
                dashboard or a 24h temporary endpoint.
              </p>

              {/* Both Options Clearly Shown & Selectable */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setModeTab("permanent")}
                  className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    modeTab === "permanent"
                      ? "border-emerald-500/60 bg-emerald-500/[0.08]"
                      : "panel-card hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <InfinityIcon className="h-3.5 w-3.5" />
                      Permanent
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">Free Account</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Dashboard, API keys, logs & saved files.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setModeTab("temp")}
                  className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    modeTab === "temp"
                      ? "border-amber-500/60 bg-amber-500/[0.08]"
                      : "panel-card hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
                      <Clock className="h-3.5 w-3.5" />
                      24h Temporary
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">No Login</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Instant API that auto-deletes in 24h.
                  </p>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Open Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-xs font-semibold hover:border-[var(--border-strong)] transition-colors"
                >
                  API Reference
                </Link>
              </div>

              {savedTempApis.length > 0 && !recentTemp && (
                <div className="panel-card rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-400">Active 24h APIs</span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {savedTempApis.length} saved
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {savedTempApis.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className="elevated-card flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                      >
                        <Link
                          href={`/temp/${item.id}?manage=${encodeURIComponent(item.manageToken)}`}
                          className="truncate text-xs font-medium hover:text-emerald-400"
                        >
                          {item.name}
                        </Link>
                        <div className="flex items-center gap-2 shrink-0">
                          <CountdownTimer expiresAt={item.expiresAt} compact />
                          <Link
                            href={`/temp/${item.id}?manage=${encodeURIComponent(item.manageToken)}`}
                            className="text-[11px] font-semibold text-emerald-400 hover:underline"
                          >
                            Open
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Dual-Mode Workbench */}
            <div id="workbench" className="lg:col-span-6">
              <div className="panel-card rounded-2xl p-5 sm:p-6 shadow-xl shadow-black/20 border-[var(--border-strong)]">
                {/* Mode Switcher */}
                <div className="mb-4 grid grid-cols-2 rounded-xl bg-[var(--bg-canvas)] p-1 border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setModeTab("temp")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      modeTab === "temp"
                        ? "bg-[var(--bg-elevated)] text-amber-400 border border-[var(--border-subtle)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    24h Temp (No Sign-In)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeTab("permanent")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      modeTab === "permanent"
                        ? "bg-[var(--bg-elevated)] text-emerald-400 border border-[var(--border-subtle)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <InfinityIcon className="h-3.5 w-3.5" />
                    Permanent (Dashboard)
                  </button>
                </div>

                {/* TAB A: 24H TEMPORARY */}
                {modeTab === "temp" && (
                  <>
                    {!recentTemp ? (
                      <UploadDropzone mode="temp" onSuccess={handleTempUploadSuccess} />
                    ) : (
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            <span className="truncate text-xs font-bold text-emerald-300">
                              {recentTemp.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRecentTemp(null)}
                            className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                          >
                            New Upload
                          </button>
                        </div>

                        <CountdownTimer expiresAt={recentTemp.expiresAt} />

                        {recentTemp.tempApiKey && (
                          <div className="elevated-card rounded-xl p-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <KeyRound className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                              <code className="truncate font-mono text-[11px] text-amber-300">
                                {recentTemp.tempApiKey}
                              </code>
                            </div>
                            <CopyButton text={recentTemp.tempApiKey} label="Key" />
                          </div>
                        )}

                        <div className="space-y-2 max-h-[210px] overflow-y-auto">
                          {recentTemp.endpoints.map((ep) => {
                            const fullUrl = `${origin}${ep.url}`;
                            return (
                              <div key={ep.slug} className="elevated-card rounded-xl p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-semibold">
                                    {ep.name}{" "}
                                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                      ({ep.rowCount})
                                    </span>
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <CopyButton text={fullUrl} />
                                    <a
                                      href={ep.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-emerald-400"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </div>
                                </div>
                                <div className="code-surface rounded-lg px-2.5 py-1 font-mono text-[11px] text-emerald-400 truncate">
                                  {fullUrl}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Link
                            href={`/temp/${recentTemp.id}?manage=${encodeURIComponent(recentTemp.manageToken)}`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                          >
                            Open Playground
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={destroying}
                            onClick={() => handleQuickDestroy(recentTemp)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* TAB B: PERMANENT DASHBOARD */}
                {modeTab === "permanent" && (
                  <>
                    {user ? (
                      <UploadDropzone
                        mode="dashboard"
                        onSuccess={() => router.push("/dashboard")}
                      />
                    ) : (
                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-6 text-center space-y-4">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
                          <LayoutDashboard className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                          <h2 className="font-display text-base font-bold">
                            Free Permanent Workspace
                          </h2>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Keep endpoints online permanently with API keys, data grid & logs.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                          <Link
                            href="/register"
                            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                          >
                            Create Free Account
                          </Link>
                          <Link
                            href="/login"
                            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-semibold hover:border-emerald-500/40 transition-colors"
                          >
                            Sign In
                          </Link>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT LIVE PREVIEW: SHEET -> JSON */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left: Spreadsheet Representation */}
          <div className="panel-card rounded-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5">
              <span className="font-mono text-xs font-semibold">store.xlsx — Products</span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">3 cols · 6 rows</span>
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2">sku</th>
                    <th className="px-4 py-2">price</th>
                    <th className="px-4 py-2">in_stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  <tr>
                    <td className="px-4 py-2.5">KEY-01</td>
                    <td className="px-4 py-2.5">129.99</td>
                    <td className="px-4 py-2.5 text-emerald-400">true</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">MOU-02</td>
                    <td className="px-4 py-2.5">79.50</td>
                    <td className="px-4 py-2.5 text-emerald-400">true</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">HUB-04</td>
                    <td className="px-4 py-2.5">199.00</td>
                    <td className="px-4 py-2.5 text-rose-400">false</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Resulting REST Output */}
          <div className="code-surface rounded-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-xs text-emerald-400">
                GET /api/v1/w/.../products?in_stock=true
              </span>
              <span className="font-mono text-[10px] text-slate-400">200 OK</span>
            </div>
            <pre className="p-4 font-mono text-xs leading-relaxed text-slate-200 overflow-x-auto">
              {SAMPLE_JSON}
            </pre>
          </div>
        </div>
      </section>
    </main>
  );
}
