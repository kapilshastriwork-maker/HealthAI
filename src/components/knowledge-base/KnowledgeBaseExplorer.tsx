"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  FlaskConical,
  LibraryBig,
  RotateCcw,
  ScanSearch,
  Search,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ALL_KB_TOPICS,
  DOMAIN_LABELS,
  DOMAIN_ORDER,
  KB_STATS,
  searchKnowledgeBase,
  type ClinicalDomain,
} from "@/knowledge-base";
import { cn } from "@/lib/utils";

import { formatNumber } from "./kb-ui";
import { TopicCard } from "./TopicCard";
import { TopicInspector } from "./TopicInspector";

type DomainFilter = ClinicalDomain | "all";

const DOMAIN_FILTERS: DomainFilter[] = ["all", ...DOMAIN_ORDER];

const STAT_CARDS = [
  {
    label: "Clinical Topics",
    value: KB_STATS.totalTopics,
    icon: LibraryBig,
    tone: "border-teal-100 bg-primary-soft text-primary",
  },
  {
    label: "Biomarkers",
    value: KB_STATS.biomarkers,
    icon: FlaskConical,
    tone: "border-blue-100 bg-info-soft text-info",
  },
  {
    label: "Condition Protocols",
    value: KB_STATS.conditionProtocols,
    icon: Stethoscope,
    tone: "border-amber-100 bg-low-soft text-low",
  },
  {
    label: "Predictive Insight Rules",
    value: KB_STATS.insightRules,
    icon: Sparkles,
    tone: "border-emerald-100 bg-normal-soft text-normal",
  },
] as const;

function countForDomain(domain: DomainFilter): number {
  return domain === "all"
    ? ALL_KB_TOPICS.length
    : ALL_KB_TOPICS.filter((topic) => topic.domain === domain).length;
}

export function KnowledgeBaseExplorer() {
  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [selectedId, setSelectedId] = useState<string>(
    ALL_KB_TOPICS[0]?.id ?? "",
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filteredTopics = useMemo(
    () => searchKnowledgeBase(query, domainFilter),
    [query, domainFilter],
  );

  const activeTopic =
    filteredTopics.find((topic) => topic.id === selectedId) ??
    filteredTopics[0] ??
    null;

  const hasActiveFilters = query.trim().length > 0 || domainFilter !== "all";

  // Close the slide-over if the viewport grows into the desktop master-detail layout.
  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1280px)");
    const handleDesktopChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setDrawerOpen(false);
      }
    };

    desktopQuery.addEventListener("change", handleDesktopChange);
    return () => {
      desktopQuery.removeEventListener("change", handleDesktopChange);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  function handleSelectTopic(topicId: string) {
    setSelectedId(topicId);

    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(min-width: 1280px)").matches
    ) {
      setDrawerOpen(true);
    }
  }

  function resetFilters() {
    setQuery("");
    setDomainFilter("all");
  }

  return (
    <div>
      {/* Summary stats */}
      <section
        aria-label="Knowledge base summary"
        className="mt-6 grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        {STAT_CARDS.map(({ label, value, icon: Icon, tone }) => (
          <Card
            key={label}
            className="flex items-center gap-3.5 p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/20 hover:shadow-card-hover sm:p-5"
          >
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl border sm:size-11",
                tone,
              )}
            >
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="clinical-value text-[22px] font-semibold leading-none tracking-[-0.04em] text-ink sm:text-2xl">
                {formatNumber(value)}
              </p>
              <p className="mt-1.5 text-[9.5px] font-bold uppercase leading-4 tracking-[0.12em] text-ink-muted sm:text-[10px]">
                {label}
              </p>
            </div>
          </Card>
        ))}
      </section>

      {/* Search + domain filters */}
      <Card className="mt-5 p-4 sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xl">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search topics, symptoms, or diet tips…"
                aria-label="Search clinical knowledge base"
                className="h-11 rounded-xl bg-surface pl-10 pr-10"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-start">
              <span className="clinical-value rounded-lg border border-line bg-surface-subtle px-2.5 py-1.5 text-[11px] font-semibold text-ink-secondary">
                {filteredTopics.length} / {ALL_KB_TOPICS.length} topics
              </span>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Reset
                </button>
              ) : null}
            </div>
          </div>

          <div className="border-t border-line/70 pt-4">
            <div
              role="group"
              aria-label="Filter by clinical domain"
              className="scrollbar-thin -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0"
            >
              {DOMAIN_FILTERS.map((domain) => {
                const active = domain === domainFilter;
                const label =
                  domain === "all" ? "All" : DOMAIN_LABELS[domain];

                return (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => setDomainFilter(domain)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                      active
                        ? "border-primary bg-primary text-white shadow-[0_8px_18px_-10px_rgba(15,118,110,0.9)]"
                        : "border-line bg-white text-ink-secondary hover:border-primary/25 hover:text-primary",
                    )}
                  >
                    {label}
                    <span
                      className={cn(
                        "clinical-value rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold leading-none",
                        active
                          ? "bg-white/15 text-white"
                          : "bg-surface-subtle text-ink-muted",
                      )}
                    >
                      {countForDomain(domain)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Master-detail layout */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section
          aria-label="Clinical topics"
          className="min-w-0 xl:col-span-7 2xl:col-span-8"
        >
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                Reference library
              </p>
              <h2 className="mt-1 text-base font-bold tracking-[-0.02em] text-ink sm:text-lg">
                {domainFilter === "all"
                  ? "All clinical topics"
                  : `${DOMAIN_LABELS[domainFilter]} topics`}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted xl:hidden">
              Tap a topic to inspect
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </span>
          </div>

          {filteredTopics.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredTopics.map((topic) => (
                <TopicCard
                  key={topic.id}
                  topic={topic}
                  selected={activeTopic?.id === topic.id}
                  onSelect={handleSelectTopic}
                />
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl border border-teal-100 bg-primary-soft text-primary">
                <ScanSearch className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-balance text-lg font-bold tracking-[-0.02em] text-ink">
                No clinical topics match your search
              </h3>
              <p className="mt-2 max-w-sm text-pretty text-sm leading-6 text-ink-muted">
                Try a broader term such as “hemoglobin”, “fatigue”, “walking”,
                or “glaucoma”, or clear the current filters.
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                className="mt-5"
                onClick={resetFilters}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Reset search &amp; filters
              </Button>
            </Card>
          )}

          <p className="mt-4 px-1 text-[11px] leading-5 text-ink-muted">
            Every entry is a self-contained TypeScript module under{" "}
            <span className="clinical-value text-ink-secondary">
              src/knowledge-base/domains/
            </span>
            . Edit the module shown in the inspector and re-run{" "}
            <span className="clinical-value text-ink-secondary">
              npm run verify:kb
            </span>{" "}
            to validate your changes.
          </p>
        </section>

        {/* Desktop inspector */}
        <aside
          aria-label="Topic inspector"
          className="hidden xl:col-span-5 xl:block 2xl:col-span-4"
        >
          {activeTopic ? (
            <div className="sticky top-[100px]">
              <Card className="flex max-h-[calc(100vh-124px)] flex-col overflow-hidden">
                <TopicInspector key={activeTopic.id} topic={activeTopic} />
              </Card>
            </div>
          ) : (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl border border-teal-100 bg-primary-soft text-primary">
                <Search className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-base font-bold tracking-[-0.02em] text-ink">
                Select a topic to inspect
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-ink-muted">
                Adjust your search or domain filter to browse the clinical
                library again.
              </p>
            </Card>
          )}
        </aside>
      </div>

      {/* Mobile / tablet slide-over inspector */}
      <div
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
        className={cn(
          "fixed inset-0 z-50 xl:hidden",
          drawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <button
          type="button"
          tabIndex={drawerOpen ? 0 : -1}
          aria-label="Close topic inspector"
          onClick={() => setDrawerOpen(false)}
          className={cn(
            "absolute inset-0 h-full w-full cursor-default bg-slate-950/35 backdrop-blur-[2px] transition-opacity duration-300",
            drawerOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          id="kb-topic-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={
            activeTopic
              ? `${activeTopic.displayName} clinical reference`
              : "Topic inspector"
          }
          className={cn(
            "absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col overflow-hidden bg-surface shadow-float transition-transform duration-300 ease-out",
            drawerOpen ? "translate-x-0" : "translate-x-full",
          )}
        >
          {activeTopic ? (
            <TopicInspector
              key={activeTopic.id}
              topic={activeTopic}
              onClose={() => setDrawerOpen(false)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
