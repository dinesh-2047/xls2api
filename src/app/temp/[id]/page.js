"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BookmarkCheck,
  Download,
  Flame,
  KeyRound,
  Loader2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CountdownTimer } from "@/components/CountdownTimer";
import { EndpointExplorer } from "@/components/EndpointExplorer";
import { CopyButton } from "@/components/CopyButton";

function TempWorkspaceInner() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [manageToken, setManageToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [statusState, setStatusState] = useState("loading"); // loading | active | expired | not_found | destroyed
  const [workbook, setWorkbook] = useState(null);
  const [sheets, setSheets] = useState([]);
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState("");
  const [destroying, setDestroying] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const queryManage = searchParams.get("manage");
      if (queryManage) {
        setManageToken(queryManage);
        return;
      }
      try {
        const saved = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
        const found = saved.find((item) => item.id === id);
        if (found?.manageToken) {
          setManageToken(found.manageToken);
        }
      } catch {
        // ignore
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [id, searchParams]);

  const fetchTempDetails = useCallback(async () => {
    if (!id) return;
    try {
      const qs = manageToken ? `?manage=${encodeURIComponent(manageToken)}` : "";
      const res = await fetch(`/api/temp/${id}${qs}`);
      if (res.status === 410) {
        setStatusState("expired");
        return;
      }
      if (res.status === 404) {
        setStatusState("not_found");
        return;
      }
      const data = await res.json();
      setWorkbook(data.workbook);
      setSheets(data.sheets || []);
      setStatusState("active");
    } catch {
      setStatusState("not_found");
    } finally {
      setLoading(false);
    }
  }, [id, manageToken]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      fetchTempDetails();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchTempDetails]);

  async function handleDestroy() {
    if (!manageToken) return;
    setDestroying(true);
    try {
      const res = await fetch(`/api/temp/${id}?manage=${encodeURIComponent(manageToken)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        try {
          const saved = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
          window.localStorage.setItem(
            "xls2api_temp_apis",
            JSON.stringify(saved.filter((item) => item.id !== id))
          );
        } catch {
          // ignore
        }
        setStatusState("destroyed");
      }
    } finally {
      setDestroying(false);
    }
  }

  async function handleClaim() {
    setClaiming(true);
    setClaimMsg("");
    try {
      const res = await fetch(`/api/temp/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      if (!res.ok) {
        setClaimMsg(data.error || "Could not claim this API.");
        return;
      }
      router.push("/dashboard");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
      </div>

      {loading && (
        <div className="panel-card rounded-2xl p-12 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
        </div>
      )}

      {!loading && (statusState === "expired" || statusState === "destroyed" || statusState === "not_found") && (
        <div className="panel-card mx-auto max-w-md rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
            {statusState === "expired" ? (
              <Flame className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>
          <h1 className="font-display text-xl font-bold">
            {statusState === "destroyed"
              ? "File & API Deleted"
              : statusState === "expired"
                ? "24h Temporary API Expired"
                : "Not Found"}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            The uploaded file and all endpoint data have been permanently deleted.
          </p>
          <div className="pt-1">
            <Link
              href="/#workbench"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              Upload New File
            </Link>
          </div>
        </div>
      )}

      {!loading && statusState === "active" && workbook && (
        <div className="space-y-6">
          <div className="panel-card rounded-2xl p-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                    24H TEMP
                  </span>
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    {workbook.originalFilename} • {(workbook.fileSize / 1024).toFixed(1)} KB
                  </span>
                </div>
                <h1 className="font-display text-2xl font-bold">{workbook.name}</h1>
                <p className="text-xs text-[var(--text-muted)]">
                  {workbook.sheetCount} endpoints · {workbook.totalRows} rows · {workbook.hitCount} hits
                </p>

                {workbook.tempApiKey && (
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                    <span className="font-mono text-xs text-amber-300">{workbook.tempApiKey}</span>
                    <CopyButton text={workbook.tempApiKey} label="Key" />
                  </div>
                )}

                {workbook.canManage && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaim}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      {claiming ? "Saving..." : "Save to Account"}
                    </button>

                    <a
                      href={`/api/workbooks/${workbook.id}/download?type=xlsx&manage=${encodeURIComponent(manageToken)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-emerald-500/40 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export .xlsx
                    </a>

                    <button
                      type="button"
                      disabled={destroying}
                      onClick={handleDestroy}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {destroying ? "Deleting..." : "Delete Now"}
                    </button>
                  </div>
                )}

                {claimMsg && <p className="text-xs text-rose-400">{claimMsg}</p>}
              </div>

              <div className="lg:col-span-5">
                <CountdownTimer
                  expiresAt={workbook.expiresAt}
                  onExpire={() => setStatusState("expired")}
                />
              </div>
            </div>
          </div>

          <EndpointExplorer
            workbook={workbook}
            sheets={sheets}
            onDataMutated={fetchTempDetails}
          />
        </div>
      )}
    </main>
  );
}

export default function TempApiPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-12">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
          </div>
        }
      >
        <TempWorkspaceInner />
      </Suspense>
      <Footer />
    </div>
  );
}
