"use client";

import { useRef, useState } from "react";
import {
  Lock,
  Globe,
  UploadCloud,
  AlertCircle,
  Loader2,
  Zap,
} from "lucide-react";
import { createSampleWorkbookFile } from "@/lib/sampleWorkbook";

export function UploadDropzone({
  mode = "temp",
  onSuccess,
  compact = false,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const [workbookName, setWorkbookName] = useState("");
  const [accessMode, setAccessMode] = useState("crud");
  const [isPublic, setIsPublic] = useState(true);

  async function uploadFile(file) {
    if (!file) return;
    setError("");
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (workbookName.trim()) {
        formData.append("name", workbookName.trim());
      }
      formData.append("accessMode", accessMode);
      formData.append("isPublic", String(isPublic));

      const endpoint = mode === "temp" ? "/api/temp/upload" : "/api/workbooks";
      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      setWorkbookName("");
      if (onSuccess) onSuccess(data);
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadFile(file);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="elevated-card rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Access</span>
          <div className="flex rounded-lg bg-[var(--bg-canvas)] p-0.5 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setIsPublic(true)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                isPublic
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Globe className="h-3 w-3" />
              Public
            </button>
            <button
              type="button"
              onClick={() => setIsPublic(false)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                !isPublic
                  ? "bg-amber-500/20 text-amber-400"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Lock className="h-3 w-3" />
              Key
            </button>
          </div>
        </div>

        <div className="elevated-card rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Methods</span>
          <div className="flex rounded-lg bg-[var(--bg-canvas)] p-0.5 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setAccessMode("read")}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                accessMode === "read"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              GET
            </button>
            <button
              type="button"
              onClick={() => setAccessMode("crud")}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                accessMode === "crud"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              CRUD
            </button>
          </div>
        </div>
      </div>

      {!compact && (
        <input
          type="text"
          value={workbookName}
          onChange={(e) => setWorkbookName(e.target.value)}
          placeholder="Project name (optional)"
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs placeholder:text-[var(--text-muted)] focus:border-emerald-500/60 focus:outline-none"
        />
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border border-dashed p-6 text-center transition-all ${
          dragging
            ? "border-emerald-400 bg-emerald-500/10"
            : "border-[var(--border-strong)] bg-[var(--bg-elevated)]/50 hover:border-emerald-500/60 hover:bg-emerald-500/[0.04]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.ods,.tsv"
          className="hidden"
          onChange={(e) => uploadFile(e.target.files?.[0])}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-2.5 py-3">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
            <p className="text-xs font-medium text-emerald-400">Parsing sheets...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                Drop file or <span className="text-emerald-400">browse</span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                .xlsx · .xls · .csv · .ods — max 4 MB
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--text-muted)]">1 tab = 1 REST endpoint</span>
        <button
          type="button"
          disabled={uploading}
          onClick={() => uploadFile(createSampleWorkbookFile())}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500/40 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Zap className="h-3 w-3" />
          Try Sample .xlsx
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
