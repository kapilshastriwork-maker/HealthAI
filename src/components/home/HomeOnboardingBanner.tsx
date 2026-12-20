"use client";

import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  LoaderCircle,
  Sparkles,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db, type UserProfile } from "@/lib/db/dexie";

const LOADING = "loading" as const;

/**
 * Non-intrusive Home CTA that appears only after IndexedDB confirms there is no
 * saved profile yet. The demo loader is imported on click to keep initial Home
 * JavaScript small.
 */
export function HomeOnboardingBanner() {
  const profileState = useLiveQuery<UserProfile | null, typeof LOADING>(
    async () => (await db.userProfile.get("active")) ?? null,
    [],
    LOADING,
  );
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hide while loading and whenever a profile already exists.
  if (profileState !== null) {
    return null;
  }

  async function handleLoadDemo() {
    setIsLoadingDemo(true);
    setError(null);

    try {
      const { loadDemoPatient } = await import("@/lib/db/demo-patient");
      await loadDemoPatient();
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load the demo patient. Please try again.",
      );
    } finally {
      setIsLoadingDemo(false);
    }
  }

  return (
    <Card className="relative overflow-hidden border-primary/15 bg-linear-to-r from-primary-soft via-white to-white p-4 sm:p-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary-accent/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_12px_24px_-12px_rgba(15,118,110,0.9)]">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal" dot>
                Local vault ready
              </Badge>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                No profile saved yet
              </span>
            </div>
            <h2 className="mt-1.5 text-balance text-base font-bold tracking-[-0.02em] text-ink sm:text-[17px]">
              Start with your profile — or explore a demo patient
            </h2>
            <p className="mt-1 max-w-2xl text-pretty text-xs leading-5 text-ink-muted sm:text-[13px]">
              Set up your health profile so lab ranges and guidance fit you, or
              load Jyoti&apos;s 2025–2026 records to see a complete local vault
              in one click.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
          <Link
            href="/profile"
            className={buttonVariants({
              size: "md",
              className: "h-10 rounded-xl",
            })}
          >
            <UserRound className="size-4" aria-hidden="true" />
            Setup Health Profile
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>

          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={handleLoadDemo}
            disabled={isLoadingDemo}
            className="h-10 rounded-xl bg-white"
          >
            {isLoadingDemo ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
            )}
            {isLoadingDemo ? "Loading Jyoti…" : "1-Click Load Demo Patient"}
          </Button>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="relative mt-3 rounded-xl border border-rose-100 bg-high-soft px-3.5 py-2.5 text-xs font-medium text-high"
        >
          {error}
        </p>
      ) : null}
    </Card>
  );
}
