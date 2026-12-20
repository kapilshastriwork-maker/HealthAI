"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[HealthAI] Unhandled page error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-8">
      <Card className="relative w-full max-w-xl overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-high-soft blur-3xl"
        />

        <div className="relative flex flex-col items-center text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-rose-100 bg-high-soft text-high">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>

          <h1 className="mt-4 text-balance text-xl font-bold tracking-[-0.025em] text-ink sm:text-2xl">
            Something went wrong on this page
          </h1>
          <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-ink-muted">
            Your records are safe in your browser&apos;s local vault. Try again,
            or head back to the Copilot workspace — if the problem keeps
            happening, reloading the page usually clears it.
          </p>

          {error.digest ? (
            <p className="clinical-value mt-3 rounded-lg border border-line bg-surface-subtle px-2.5 py-1 text-[10.5px] text-ink-muted">
              Reference: {error.digest}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button type="button" size="md" onClick={reset} className="h-10 rounded-xl">
              <RotateCcw className="size-4" aria-hidden="true" />
              Try again
            </Button>
            <Link
              href="/"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "h-10 rounded-xl",
              })}
            >
              <Home className="size-4" aria-hidden="true" />
              Back to Home
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
