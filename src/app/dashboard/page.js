"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookmarkCheck,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { UploadDropzone } from "@/components/UploadDropzone";
import { EndpointExplorer } from "@/components/EndpointExplorer";
import { CopyButton } from "@/components/CopyButton";
import { CountdownTimer } from "@/components/CountdownTimer";

export default function DashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [workbooks, setWorkbooks] = useState([]);
  const [logs, setLogs] = useState([]);

  const [selectedWorkbookId, setSelectedWorkbookId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [activeSection, setActiveSection] = useState("workbooks"); // workbooks | apikeys | logs | temp
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [browserTempApis, setBrowserTempApis] = useState([]);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();

      if (!meData.user) {
        router.push("/login?next=/dashboard");
        return;
      }
      setUser(meData.user);

      const wbRes = await fetch("/api/workbooks");
      if (wbRes.ok) {
        const wbData = await wbRes.json();
        const list = wbData.workbooks || [];
        setWorkbooks(list);
        setLogs(wbData.logs || []);
        setSelectedWorkbookId((prev) => {
          if (prev && list.some((w) => w.id === prev)) return prev;
          return list[0]?.id || null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      loadDashboard();
      try {
        const saved = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
        setBrowserTempApis(saved.filter((t) => t.expiresAt && t.expiresAt > Date.now()));
      } catch {
        setBrowserTempApis([]);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [loadDashboard]);

  const loadWorkbookDetail = useCallback(async (wbId) => {
    if (!wbId) {
      setSelectedDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/workbooks/${wbId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedDetail(data);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      loadWorkbookDetail(selectedWorkbookId);
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedWorkbookId, loadWorkbookDetail]);

  async function handleTogglePublic(wb) {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/workbooks/${wb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !wb.isPublic }),
      });
      if (res.ok) {
        await loadDashboard();
        await loadWorkbookDetail(wb.id);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleToggleAccessMode(wb) {
    setBusyAction(true);
    try {
      const nextMode = wb.accessMode === "crud" ? "read" : "crud";
      const res = await fetch(`/api/workbooks/${wb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessMode: nextMode }),
      });
      if (res.ok) {
        await loadDashboard();
        await loadWorkbookDetail(wb.id);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteWorkbook(wb) {
    if (!window.confirm(`Delete "${wb.name}", its uploaded file, and all its API endpoints?`)) {
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/workbooks/${wb.id}`, { method: "DELETE" });
      if (res.ok) {
        setSelectedDetail(null);
        await loadDashboard();
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRotateApiKey() {
    if (!window.confirm("Rotate your API key? Existing private API clients will need the new key.")) {
      return;
    }
    setRotatingKey(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rotate_key" }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } finally {
      setRotatingKey(false);
    }
  }

  async function handleClaimTempApi(tempItem) {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/temp/${tempItem.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageToken: tempItem.manageToken }),
      });
      if (res.ok) {
        const updatedTemp = browserTempApis.filter((t) => t.id !== tempItem.id);
        setBrowserTempApis(updatedTemp);
        window.localStorage.setItem("xls2api_temp_apis", JSON.stringify(updatedTemp));
        setActiveSection("workbooks");
        await loadDashboard();
        setSelectedWorkbookId(tempItem.id);
      }
    } finally {
      setBusyAction(false);
    }
  }

  const totalEndpoints = workbooks.reduce((sum, w) => sum + (w.sheetCount || 0), 0);
  const totalRows = workbooks.reduce((sum, w) => sum + (w.totalRows || 0), 0);
  const totalHits = workbooks.reduce((sum, w) => sum + (w.hitCount || 0), 0);

  const filteredWorkbooks = workbooks.filter((wb) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.trim().toLowerCase();
    return (
      wb.name.toLowerCase().includes(q) ||
      wb.originalFilename.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar initialUser={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {/* Header + Primary Action */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Dashboard</h1>
            <p className="text-xs text-[var(--text-muted)]">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Workbook
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Workbooks", value: workbooks.length, icon: FileSpreadsheet, tone: "text-emerald-400" },
            { label: "Endpoints", value: totalEndpoints, icon: Layers, tone: "text-sky-400" },
            { label: "Rows", value: totalRows.toLocaleString(), icon: Database, tone: "text-violet-400" },
            { label: "Requests", value: totalHits.toLocaleString(), icon: Activity, tone: "text-amber-400" },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="panel-card rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">{stat.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold">{stat.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl tint-chip ${stat.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          {[
            { id: "workbooks", label: `Files & Endpoints (${workbooks.length})`, icon: FileSpreadsheet },
            { id: "apikeys", label: "API Keys & Security", icon: KeyRound },
            { id: "logs", label: `Request Logs (${logs.length})`, icon: Activity },
            { id: "temp", label: `24h Temp APIs (${browserTempApis.length})`, icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "panel-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* SECTION 1: FILES & ENDPOINTS */}
        {activeSection === "workbooks" && (
          <>
            {workbooks.length === 0 ? (
              <div className="panel-card rounded-3xl p-8 max-w-2xl mx-auto space-y-4 text-center">
                <h2 className="font-display text-xl font-bold">Upload your first spreadsheet</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Drop an Excel or CSV file below (or load the 3-sheet sample) to create permanent
                  REST endpoints in your dashboard.
                </p>
                <UploadDropzone
                  mode="dashboard"
                  onSuccess={async (res) => {
                    await loadDashboard();
                    if (res.workbook?.id) setSelectedWorkbookId(res.workbook.id);
                  }}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                {/* Left Sidebar: Workbook List */}
                <div className="lg:col-span-4 space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      placeholder="Search your files..."
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] pl-9 pr-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                    {filteredWorkbooks.map((wb) => {
                      const isSelected = wb.id === selectedWorkbookId;
                      return (
                        <button
                          key={wb.id}
                          type="button"
                          onClick={() => setSelectedWorkbookId(wb.id)}
                          className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer space-y-2 ${
                            isSelected
                              ? "border-emerald-500/60 bg-emerald-500/10 shadow-sm"
                              : "panel-card hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-sm font-bold">{wb.name}</h3>
                              <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                                {wb.originalFilename}
                              </p>
                            </div>
                            {wb.isPublic ? (
                              <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" title="Public" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" title="API Key Required" />
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="rounded tint-chip px-1.5 py-0.5 text-[var(--text-secondary)]">
                              {wb.sheetCount} sheet(s)
                            </span>
                            <span className="rounded tint-chip px-1.5 py-0.5 text-[var(--text-secondary)]">
                              {wb.totalRows} rows
                            </span>
                            <span className="rounded tint-chip px-1.5 py-0.5 text-emerald-400">
                              {wb.hitCount || 0} hits
                            </span>
                            <span className="rounded tint-chip px-1.5 py-0.5 text-[var(--text-muted)] uppercase">
                              {wb.accessMode}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Workspace: Selected Workbook & Endpoints */}
                <div className="lg:col-span-8 space-y-5">
                  {loadingDetail && (
                    <div className="panel-card rounded-2xl p-10 flex items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                    </div>
                  )}

                  {!loadingDetail && selectedDetail?.workbook && (
                    <>
                      <div className="panel-card rounded-2xl p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h2 className="font-display text-xl font-bold">
                                {selectedDetail.workbook.name}
                              </h2>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                  selectedDetail.workbook.isPublic
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : "bg-amber-500/15 text-amber-400"
                                }`}
                              >
                                {selectedDetail.workbook.isPublic ? "PUBLIC" : "API KEY REQUIRED"}
                              </span>
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                              {selectedDetail.workbook.originalFilename} •{" "}
                              {(selectedDetail.workbook.fileSize / 1024).toFixed(1)} KB
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleTogglePublic(selectedDetail.workbook)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40 cursor-pointer"
                            >
                              {selectedDetail.workbook.isPublic ? (
                                <>
                                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                                  Make Private
                                </>
                              ) : (
                                <>
                                  <Globe className="h-3.5 w-3.5 text-emerald-400" />
                                  Make Public
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleToggleAccessMode(selectedDetail.workbook)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40 cursor-pointer"
                            >
                              Mode:{" "}
                              <span className="text-emerald-400 uppercase">
                                {selectedDetail.workbook.accessMode}
                              </span>
                            </button>

                            <a
                              href={`/api/workbooks/${selectedDetail.workbook.id}/download?type=original`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Original
                            </a>

                            <a
                              href={`/api/workbooks/${selectedDetail.workbook.id}/download?type=xlsx`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Export .xlsx
                            </a>

                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteWorkbook(selectedDetail.workbook)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>

                      <EndpointExplorer
                        workbook={selectedDetail.workbook}
                        sheets={selectedDetail.sheets}
                        apiKey={user?.apiKey}
                        onDataMutated={() => {
                          loadWorkbookDetail(selectedDetail.workbook.id);
                          loadDashboard();
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* SECTION 2: API KEYS */}
        {activeSection === "apikeys" && (
          <div className="panel-card max-w-2xl rounded-3xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-emerald-400" />
                Personal API Key
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Use this key whenever you set a workbook to <strong>Private (API Key Required)</strong>.
              </p>
            </div>

            <div className="code-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <code className="font-mono text-xs sm:text-sm text-emerald-400 break-all">
                {user?.apiKey}
              </code>
              <CopyButton text={user?.apiKey || ""} label="Copy API Key" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[var(--text-muted)]">
                Pass via <code>x-api-key</code> or <code>Authorization: Bearer ...</code>
              </p>
              <button
                type="button"
                disabled={rotatingKey}
                onClick={handleRotateApiKey}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/20 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rotatingKey ? "animate-spin" : ""}`} />
                Rotate API Key
              </button>
            </div>
          </div>
        )}

        {/* SECTION 3: REQUEST LOGS */}
        {activeSection === "logs" && (
          <div className="panel-card rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h2 className="font-display text-base font-bold">Recent Endpoint Activity</h2>
              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Method</th>
                    <th className="px-4 py-2.5 font-semibold">Workbook / Sheet</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover-surface">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-emerald-400">
                        {log.method}
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {log.workbookId} / <span className="text-emerald-400">{log.sheetSlug}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            log.status < 400
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-rose-500/15 text-rose-400"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">
                        {log.durationMs} ms
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                        No API hits logged yet. Call any endpoint in the Playground to see live logs!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 4: BROWSER 24H TEMP APIS */}
        {activeSection === "temp" && (
          <div className="space-y-3">
            {browserTempApis.length === 0 ? (
              <div className="panel-card rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm text-[var(--text-secondary)]">
                  No active 24-hour temporary APIs found in this browser.
                </p>
                <Link
                  href="/#workbench"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  Create a 24h Temp API
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {browserTempApis.map((item) => (
                  <div key={item.id} className="panel-card rounded-2xl p-5 space-y-3 border-amber-500/25">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold">{item.name}</h3>
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          {item.originalFilename}
                        </p>
                      </div>
                      <CountdownTimer expiresAt={item.expiresAt} compact />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href={`/temp/${item.id}?manage=${encodeURIComponent(item.manageToken)}`}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40"
                      >
                        Open Temp Workspace
                      </Link>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleClaimTempApi(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        Claim Permanently
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="panel-card w-full max-w-xl rounded-3xl p-6 space-y-4 shadow-2xl border-[var(--border-strong)]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Upload New Workbook</h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <UploadDropzone
              mode="dashboard"
              onSuccess={async (res) => {
                setShowUploadModal(false);
                setActiveSection("workbooks");
                await loadDashboard();
                if (res.workbook?.id) setSelectedWorkbookId(res.workbook.id);
              }}
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
