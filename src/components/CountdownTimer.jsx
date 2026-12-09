"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

const TOTAL_24H_MS = 24 * 60 * 60 * 1000;

export function CountdownTimer({ expiresAt, onExpire, compact = false }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (expiresAt && current >= expiresAt && onExpire) {
        onExpire();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  const remaining = Math.max(0, (expiresAt || 0) - now);
  const hours = Math.floor(remaining / (1000 * 60 * 60));
  const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
  const pad = (n) => String(n).padStart(2, "0");

  const pct = Math.min(100, Math.max(0, (remaining / TOTAL_24H_MS) * 100));
  const isUrgent = remaining < 15 * 60 * 1000;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs ${
          isUrgent
            ? "border-rose-500/35 bg-rose-500/15 text-rose-400"
            : "border-amber-500/35 bg-amber-500/15 text-amber-400"
        }`}
      >
        <Clock className="h-3 w-3" />
        {remaining === 0 ? "Expired" : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
      </span>
    );
  }

  return (
    <div
      className={`rounded-xl border p-3.5 ${
        isUrgent
          ? "border-rose-500/30 bg-rose-500/10"
          : "border-amber-500/25 bg-amber-500/[0.07]"
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
          <Clock className={`h-3.5 w-3.5 ${isUrgent ? "text-rose-400" : "text-amber-400"}`} />
          Expires in
        </span>
        <span
          className={`font-mono text-base font-bold tracking-tight ${
            isUrgent ? "text-rose-400" : "text-amber-400"
          }`}
        >
          {remaining === 0 ? "00:00:00" : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
        </span>
      </div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full tint-chip">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            isUrgent ? "bg-rose-400" : "bg-amber-400"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
        Auto-deletes uploaded file & endpoints at 24h.
      </p>
    </div>
  );
}
