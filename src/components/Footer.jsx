"use client";

import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--border-subtle)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-2.5">
          <span className="font-display font-bold text-sm text-[var(--text-primary)]">
            xls<span className="text-emerald-400">2</span>api
          </span>
          <span>•</span>
          <span>Free Excel-to-REST API</span>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/dashboard" className="hover:text-[var(--text-primary)] transition-colors">
            Dashboard
          </Link>
          <Link href="/docs" className="hover:text-[var(--text-primary)] transition-colors">
            Docs
          </Link>
          <a
            href="https://github.com/dinesh-2047/xls2api"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
