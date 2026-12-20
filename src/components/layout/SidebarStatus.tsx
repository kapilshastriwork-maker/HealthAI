"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { HardDrive, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

type LlmState =
  | { phase: "loading" }
  | { phase: "ready"; configured: boolean; provider: string }
  | { phase: "error" };

interface HealthResponse {
  status?: string;
  provider?: string;
  llmConfigured?: boolean;
}

const FALLBACK_PROVIDER = "AI Provider";

const subscribeToNothing = () => () => {};
const getVaultSnapshot = () => typeof indexedDB !== "undefined";
const getVaultServerSnapshot = () => false;

function useLocalVaultAvailable() {
  return useSyncExternalStore(
    subscribeToNothing,
    getVaultSnapshot,
    getVaultServerSnapshot,
  );
}

function StatusRow({
  icon,
  label,
  value,
  dotClassName,
  pulse = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  dotClassName: string;
  pulse?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
        <span className="text-ink-muted" aria-hidden="true">
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            dotClassName,
            pulse && "animate-pulse",
          )}
        />
        <span className="text-[10px] font-semibold text-ink-muted">{value}</span>
      </span>
    </div>
  );
}

/**
 * Live readiness indicator for the sidebar. Polls the stateless /api/health
 * route on mount and whenever the tab regains focus. Never receives or renders
 * secret values.
 */
export function SidebarStatus({
  collapsed,
  documentCount = 0,
  readingCount = 0,
}: {
  collapsed: boolean;
  documentCount?: number;
  readingCount?: number;
}) {
  const [llm, setLlm] = useState<LlmState>({ phase: "loading" });
  const vaultAvailable = useLocalVaultAvailable();

  useEffect(() => {
    let cancelled = false;

    async function checkHealth() {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`Health check failed (${response.status})`);
        }

        const payload = (await response.json()) as HealthResponse;
        if (!cancelled) {
          setLlm({
            phase: "ready",
            configured: payload.llmConfigured === true,
            provider: payload.provider?.trim() || FALLBACK_PROVIDER,
          });
        }
      } catch {
        if (!cancelled) {
          setLlm({ phase: "error" });
        }
      }
    }

    void checkHealth();

    const handleFocus = () => {
      void checkHealth();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // Show the short provider name (e.g. "NVIDIA NIM" for "NVIDIA NIM (Nemotron)").
  const providerName =
    llm.phase === "ready"
      ? llm.provider.split(" (")[0]?.trim() || llm.provider
      : FALLBACK_PROVIDER;

  const llmReady = llm.phase === "ready" && llm.configured;

  const llmLabel =
    llm.phase === "loading"
      ? "Checking…"
      : llm.phase === "error"
        ? "Offline"
        : llm.configured
          ? "Connected"
          : "Key needed";

  const llmDot = llmReady
    ? "bg-emerald-500"
    : llm.phase === "loading"
      ? "bg-amber-400"
      : "bg-amber-500";

  const vaultLabel = vaultAvailable ? "On-device" : "Unavailable";
  const vaultDot = vaultAvailable ? "bg-emerald-500" : "bg-amber-500";

  const summary = `${providerName}: ${llmLabel}. Local Vault: ${vaultLabel} — ${documentCount} docs, ${readingCount} readings.`;

  if (collapsed) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={summary}
        title={summary}
        className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-subtle px-2 py-3"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-full ring-4 ring-white",
            llmDot,
            llm.phase === "loading" && "animate-pulse",
          )}
        />
        <span className="h-px w-4 bg-line" aria-hidden="true" />
        <span
          aria-hidden="true"
          className={cn("size-2 rounded-full ring-4 ring-white", vaultDot)}
        />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-line bg-surface-subtle/90 p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-ink-muted">
          API &amp; Storage Status
        </p>
        <span className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-primary-accent"
          />
          Live
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        <StatusRow
          icon={<Sparkles className="size-3.5" />}
          label={providerName}
          value={llmLabel}
          dotClassName={llmDot}
          pulse={llm.phase === "loading"}
        />
        <StatusRow
          icon={<HardDrive className="size-3.5" />}
          label="Local Vault"
          value={vaultLabel}
          dotClassName={vaultDot}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
          Vault
        </span>
        <span className="clinical-value text-[10px] font-medium text-ink-secondary">
          {documentCount} docs · {readingCount} readings
        </span>
      </div>
    </div>
  );
}
