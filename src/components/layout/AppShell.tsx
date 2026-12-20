"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import { BrandMark } from "@/components/layout/BrandMark";
import {
  getRouteMeta,
  isNavActive,
  primaryNavigation,
  profileNavigation,
  type NavItem,
} from "@/components/layout/navigation";
import { SidebarStatus } from "@/components/layout/SidebarStatus";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "healthai:sidebar-collapsed";

function SidebarLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        title={
          collapsed ? `${item.label} — ${item.description}` : item.description
        }
        className={cn(
          "group relative flex h-11 items-center rounded-xl text-sm transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
          collapsed ? "justify-center px-0" : "gap-3 px-3",
          active
            ? "bg-primary-soft font-semibold text-primary shadow-[inset_0_0_0_1px_rgba(15,118,110,0.10)]"
            : "font-medium text-ink-secondary hover:bg-surface-muted/80 hover:text-ink",
        )}
      >
        {active ? (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
          />
        ) : null}

        <Icon
          aria-hidden="true"
          strokeWidth={active ? 2.2 : 1.9}
          className={cn(
            "size-[18px] shrink-0 transition-colors",
            active
              ? "text-primary"
              : "text-slate-400 group-hover:text-ink-secondary",
          )}
        />

        {!collapsed ? (
          <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <span className="truncate">{item.label}</span>
            {active ? (
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full bg-primary-accent"
              />
            ) : null}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

function SidebarContent({
  collapsed,
  pathname,
  documentCount,
  readingCount,
  onNavigate,
  onCloseMobile,
}: {
  collapsed: boolean;
  pathname: string;
  documentCount: number;
  readingCount: number;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}) {
  return (
    <>
      {/* Brand header */}
      <div
        className={cn(
          "flex h-[76px] shrink-0 items-center border-b border-line/80",
          collapsed
            ? "justify-center px-0"
            : onCloseMobile
              ? "justify-between gap-2 pl-4 pr-3"
              : "px-4",
        )}
      >
        <Link
          href="/"
          onClick={onNavigate}
          aria-label="HealthAI home"
          className={cn(
            "flex min-w-0 items-center rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
            collapsed ? "justify-center" : "gap-3",
          )}
        >
          <BrandMark className="size-10 drop-shadow-[0_8px_16px_rgba(15,118,110,0.22)]" />
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block text-[19px] font-extrabold leading-none tracking-[-0.04em] text-ink">
                Health<span className="text-primary">AI</span>
              </span>
              <span className="mt-1.5 block whitespace-nowrap text-[10.5px] font-medium leading-none tracking-[0.005em] text-ink-muted">
                Personal Clinical Intelligence
              </span>
            </span>
          ) : null}
        </Link>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Primary navigation */}
      <nav
        aria-label="Primary navigation"
        className="scrollbar-thin flex-1 overflow-y-auto px-3 py-5"
      >
        {!collapsed ? (
          <p className="mb-2.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted/80">
            Workspace
          </p>
        ) : null}

        <ul className="space-y-1.5">
          {primaryNavigation.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={isNavActive(pathname, item.href)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </nav>

      {/* Profile + live status */}
      <div className="shrink-0 border-t border-line/80 p-3">
        <ul>
          <SidebarLink
            item={profileNavigation}
            active={isNavActive(pathname, profileNavigation.href)}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        </ul>
        <div className="mt-3">
          <SidebarStatus
            collapsed={collapsed}
            documentCount={documentCount}
            readingCount={readingCount}
          />
        </div>
      </div>
    </>
  );
}

/**
 * Shared application frame: collapsible desktop sidebar, mobile slide-over
 * navigation, sticky contextual header, and the global clinical disclaimer.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const route = getRouteMeta(pathname);

  const profile = useLiveQuery(() => db.userProfile.get("active"), []);
  const vaultCounts = useLiveQuery(
    async () => {
      const [documents, readings] = await Promise.all([
        db.documents.count(),
        db.biomarkerObservations.count(),
      ]);
      return { documents, readings };
    },
    [],
    { documents: 0, readings: 0 },
  );

  const firstName = profile?.name.trim().split(/\s+/)[0] ?? "";
  const profileLabel =
    profile && firstName
      ? `Hi, ${firstName} · BMI ${profile.bmi.toFixed(1)}`
      : "Setup Health Profile";

  // Restore the desktop sidebar preference after hydration.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1") {
        setCollapsed(true);
      }
    } catch {
      // Local storage can be unavailable in hardened browser modes.
    }
  }, []);

  // Close the mobile drawer whenever navigation completes.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock page scroll and support Escape while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);

    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Preference persistence is best-effort only.
    }
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-white/95 backdrop-blur-xl transition-[width] duration-300 ease-out lg:flex",
          collapsed ? "w-[84px]" : "w-[260px]",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          pathname={pathname}
          documentCount={vaultCounts.documents}
          readingCount={vaultCounts.readings}
        />

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[26px] z-10 hidden size-6 items-center justify-center rounded-full border border-line bg-white text-ink-muted shadow-[0_4px_12px_-4px_rgba(15,23,42,0.2)] transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-3.5" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </aside>

      {/* Mobile slide-over drawer (inert removes it from the a11y tree when closed) */}
      <div
        inert={!mobileOpen}
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <button
          type="button"
          tabIndex={mobileOpen ? 0 : -1}
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "absolute inset-0 h-full w-full cursor-default bg-slate-950/35 backdrop-blur-[2px] transition-opacity duration-300",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          id="mobile-navigation"
          role="dialog"
          aria-modal="true"
          aria-label="HealthAI navigation"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col border-r border-line bg-white shadow-float transition-transform duration-300 ease-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <SidebarContent
            collapsed={false}
            pathname={pathname}
            documentCount={vaultCounts.documents}
            readingCount={vaultCounts.readings}
            onNavigate={() => setMobileOpen(false)}
            onCloseMobile={() => setMobileOpen(false)}
          />
        </div>
      </div>

      {/* Main column */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding-left] duration-300 ease-out",
          collapsed ? "lg:pl-[84px]" : "lg:pl-[260px]",
        )}
      >
        <header className="sticky top-0 z-30 border-b border-line/80 bg-white/80 backdrop-blur-xl">
          <div className="flex h-[76px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/25 hover:bg-primary-soft/50 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 lg:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-[17px] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-lg">
                  {route.title}
                </h1>
                <p className="mt-0.5 hidden truncate text-xs text-ink-muted sm:block">
                  {route.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/profile"
                title={profileLabel}
                className="group inline-flex h-11 items-center gap-2.5 rounded-full border border-line bg-surface p-1 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-primary/25 hover:shadow-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 md:pr-4"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                  {profile && firstName ? (
                    <span aria-hidden="true">{firstName.charAt(0).toUpperCase()}</span>
                  ) : (
                    <UserRound className="size-4" aria-hidden="true" />
                  )}
                </span>
                <span className="hidden md:block">
                  <span className="block text-[9.5px] font-bold uppercase leading-none tracking-[0.12em] text-ink-muted">
                    Patient Profile
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-none text-ink">
                    {profileLabel}
                  </span>
                </span>
                <span className="sr-only md:hidden">{profileLabel}</span>
              </Link>

              <Link
                href="/records?upload=1"
                aria-label="Upload record"
                className={buttonVariants({
                  size: "md",
                  className:
                    "h-11 rounded-full px-3.5 shadow-[0_10px_24px_-12px_rgba(15,118,110,0.8)] sm:px-4",
                })}
              >
                <Upload className="size-4" strokeWidth={2.2} aria-hidden="true" />
                <span className="hidden sm:inline">Upload Record</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-8">
            {children}
          </div>
        </main>

        <footer className="border-t border-line/70 bg-white/45">
          <div className="mx-auto flex w-full max-w-[1440px] items-start justify-center gap-2 px-4 py-4 text-center text-[11px] leading-relaxed text-ink-muted sm:items-center sm:px-6 lg:px-8">
            <ShieldCheck
              className="mt-0.5 size-3.5 shrink-0 text-primary/70 sm:mt-0"
              aria-hidden="true"
            />
            <p>
              Informational clinical assistant — not a substitute for
              professional medical diagnosis.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
