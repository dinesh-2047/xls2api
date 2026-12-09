"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Clock,
  LogOut,
  Moon,
  Star,
  Sun,
  Menu,
  X,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";

function GitHubIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export function BrandLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 transition-transform group-hover:scale-105">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="9" height="16" rx="2" />
          <line x1="3" y1="10" x2="12" y2="10" />
          <line x1="7.5" y1="4" x2="7.5" y2="20" />
          <path d="M16 7c1.5 0 2 .8 2 2v1.5c0 .8.6 1.5 1.5 1.5-.9 0-1.5.7-1.5 1.5V15c0 1.2-.5 2-2 2" />
        </svg>
      </div>
      <span className="font-display text-lg font-bold tracking-tight">
        xls<span className="text-emerald-400">2</span>api
      </span>
    </Link>
  );
}

function NavbarInner({ initialUser = null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState(initialUser);
  const [tempCount, setTempCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setUser(data.user || null);
      })
      .catch(() => {});

    const raf = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem("xls2api_temp_apis") || "[]");
        const valid = saved.filter((t) => t.expiresAt && t.expiresAt > Date.now());
        if (valid.length !== saved.length) {
          window.localStorage.setItem("xls2api_temp_apis", JSON.stringify(valid));
        }
        if (active) setTempCount(valid.length);
      } catch {
        if (active) setTempCount(0);
      }
    });
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  const navLinkClass = (active) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      active
        ? "text-[var(--text-primary)] tint-chip"
        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover-surface"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 backdrop-blur-xl">
      <div className="relative mx-auto flex h-15 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center">
          <BrandLogo />
        </div>

        <nav className="hidden md:flex md:absolute md:left-1/2 md:-translate-x-1/2 items-center gap-1">
          <Link href="/#workbench" className={navLinkClass(pathname === "/" || pathname.startsWith("/temp"))}>
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>24h Temp</span>
            {tempCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                {tempCount}
              </span>
            )}
          </Link>
          <Link href="/dashboard" className={navLinkClass(pathname.startsWith("/dashboard"))}>
            Dashboard
          </Link>
          <Link href="/docs" className={navLinkClass(pathname.startsWith("/docs"))}>
            Docs
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="https://github.com/dinesh-2047/xls2api"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            <span>Star</span>
            <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium hover:border-emerald-500/40 transition-colors"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-rose-400 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/login"
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 space-y-2">
          <Link
            href="/#workbench"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/5"
          >
            <span>24h Temp</span>
            {tempCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                {tempCount}
              </span>
            )}
          </Link>
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/5"
          >
            Dashboard
          </Link>
          <Link
            href="/docs"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/5"
          >
            Docs
          </Link>
          <a
            href="https://github.com/dinesh-2047/xls2api"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/5"
          >
            <GitHubIcon className="h-4 w-4" />
            Star on GitHub
          </a>
          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-400"
              >
                Sign Out
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm font-medium"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function Navbar({ initialUser = null }) {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 h-15 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between px-4 sm:px-6">
            <BrandLogo />
          </div>
        </header>
      }
    >
      <NavbarInner initialUser={initialUser} />
    </Suspense>
  );
}
