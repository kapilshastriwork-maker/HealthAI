"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CircleAlert,
  CircleCheck,
  FilePlus2,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

import { DocumentUploadZone } from "@/components/records/DocumentUploadZone";
import { RecordCard } from "@/components/records/RecordCard";
import { RecordInspector } from "@/components/records/RecordInspector";
import {
  getRecordAccent,
  RECORD_ACCENT_STYLES,
  RECORD_FILTERS,
  type RecordFilterId,
} from "@/components/records/records-ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { db, type VaultDocument } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

interface RecordsWorkspaceProps {
  autoExpandUpload?: boolean;
}

interface FeedbackState {
  tone: "success" | "error";
  message: string;
}

export function RecordsWorkspace({
  autoExpandUpload = false,
}: RecordsWorkspaceProps) {
  const documents = useLiveQuery(() => db.documents.toArray(), []);
  const allMedications = useLiveQuery(() => db.medications.toArray(), []);

  const [filter, setFilter] = useState<RecordFilterId>("all");
  const [search, setSearch] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const sortedDocuments = useMemo<VaultDocument[]>(
    () =>
      [...(documents ?? [])].sort(
        (left, right) =>
          right.reportDate.localeCompare(left.reportDate) ||
          right.uploadedAt.localeCompare(left.uploadedAt),
      ),
    [documents],
  );

  const medicationCountByDocument = useMemo(() => {
    const counts = new Map<string, number>();
    for (const medication of allMedications ?? []) {
      counts.set(
        medication.documentId,
        (counts.get(medication.documentId) ?? 0) + 1,
      );
    }
    return counts;
  }, [allMedications]);

  const isLoading = documents === undefined || allMedications === undefined;

  const normalizedSearch = search.trim().toLowerCase();
  const activeFilterDefinition = RECORD_FILTERS.find(
    (definition) => definition.id === filter,
  );

  const filteredDocuments = sortedDocuments.filter((document) => {
    if (
      activeFilterDefinition?.docType &&
      document.docType !== activeFilterDefinition.docType
    ) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    return (
      document.title.toLowerCase().includes(normalizedSearch) ||
      document.facilityName.toLowerCase().includes(normalizedSearch) ||
      document.reportDate.toLowerCase().includes(normalizedSearch)
    );
  });

  const selectedDocument =
    sortedDocuments.find((document) => document.id === selectedDocumentId) ??
    null;
  const drawerOpen = Boolean(selectedDocument);
  const selectedIdForQuery = selectedDocument?.id ?? null;

  const selectedObservations = useLiveQuery(
    () =>
      db.biomarkerObservations
        .where("documentId")
        .equals(selectedIdForQuery ?? "__no_document__")
        .toArray(),
    [selectedIdForQuery],
  );

  const selectedMedications = useLiveQuery(
    () =>
      db.medications
        .where("documentId")
        .equals(selectedIdForQuery ?? "__no_document__")
        .toArray(),
    [selectedIdForQuery],
  );

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedDocumentId(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  function resetFilters() {
    setFilter("all");
    setSearch("");
  }

  function handleDeleted(documentId: string) {
    setSelectedDocumentId(null);
    setFeedback({
      tone: "success",
      message:
        "Record deleted. Your timeline and Vitals were recomputed from the remaining reports.",
    });
    void documentId;
  }

  function filterCount(definition: (typeof RECORD_FILTERS)[number]): number {
    if (!definition.docType) {
      return sortedDocuments.length;
    }

    return sortedDocuments.filter(
      (document) => document.docType === definition.docType,
    ).length;
  }

  const hasActiveFilters = filter !== "all" || normalizedSearch.length > 0;

  return (
    <div className="mt-6 space-y-5">
      {feedback ? (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
            feedback.tone === "success"
              ? "border-emerald-100 bg-normal-soft text-normal"
              : "border-rose-100 bg-high-soft text-high",
          )}
        >
          <div className="flex items-start gap-2.5">
            {feedback.tone === "success" ? (
              <CircleCheck
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CircleAlert
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <p className="text-xs font-medium leading-5">{feedback.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Expandable upload pipeline */}
      <DocumentUploadZone
        variant="records"
        collapsible
        autoExpand={autoExpandUpload}
      />

      {/* Timeline card */}
      <Card className="overflow-hidden">
        <div className="border-b border-line/80 bg-linear-to-r from-primary-soft/40 via-white to-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-[-0.02em] text-ink">
                  Medical timeline
                </h2>
                <span className="clinical-value rounded-md border border-line bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                  {sortedDocuments.length}{" "}
                  {sortedDocuments.length === 1 ? "record" : "records"}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Newest report date first. Older reports stay in your
                longitudinal history.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, facility, or date…"
                aria-label="Search medical records"
                className="h-10 rounded-xl bg-white pl-10 pr-10"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear record search"
                  className="absolute right-2.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-line/70 pt-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label="Filter records by type"
              className="scrollbar-thin -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0"
            >
              {RECORD_FILTERS.map((definition) => {
                const active = definition.id === filter;
                const count = filterCount(definition);

                return (
                  <button
                    key={definition.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(definition.id)}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                      active
                        ? "border-primary bg-primary text-white shadow-[0_8px_18px_-10px_rgba(15,118,110,0.9)]"
                        : "border-line bg-white text-ink-secondary hover:border-primary/25 hover:text-primary",
                    )}
                  >
                    {definition.label}
                    <span
                      className={cn(
                        "clinical-value rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold leading-none",
                        active
                          ? "bg-white/15 text-white"
                          : "bg-surface-subtle text-ink-muted",
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-lg px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 lg:self-auto"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset filters
              </button>
            ) : null}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {isLoading ? (
            <div className="space-y-3.5" aria-label="Loading timeline">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="flex gap-4 rounded-2xl border border-line bg-white p-5"
                >
                  <Skeleton className="size-9 rounded-xl" />
                  <div className="flex-1 space-y-2.5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : sortedDocuments.length === 0 ? (
            <div className="relative overflow-hidden rounded-2xl border border-dashed border-line-strong bg-surface-subtle/65 px-5 py-12 text-center sm:py-14">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 h-40 w-72 -translate-x-1/2 rounded-full bg-primary-accent/10 blur-3xl"
              />
              <div className="relative mx-auto flex max-w-md flex-col items-center">
                <span className="flex size-16 items-center justify-center rounded-2xl border border-teal-100 bg-white text-primary shadow-card">
                  <FilePlus2
                    className="size-7"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </span>
                <h3 className="mt-4 text-balance text-xl font-bold tracking-[-0.025em] text-ink">
                  Your medical timeline starts here
                </h3>
                <p className="mt-2 text-pretty text-sm leading-6 text-ink-muted">
                  Upload a lab report or prescription above. Agent 1 verifies
                  and extracts it; Agents 2 &amp; 3 normalize units and save
                  everything to your local vault.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/profile"
                    className={buttonVariants({
                      variant: "outline",
                      size: "md",
                    })}
                  >
                    Load Demo Patient
                  </Link>
                </div>
              </div>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface-subtle/60 px-5 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-white text-ink-muted">
                <Search className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-base font-bold tracking-[-0.02em] text-ink">
                No records match these filters
              </h3>
              <p className="mt-1.5 max-w-sm text-pretty text-xs leading-5 text-ink-muted">
                Try a different document type or a broader search term such as
                a facility name or report date.
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={resetFilters}
                className="mt-4"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Reset search &amp; filters
              </Button>
            </div>
          ) : (
            <ol className="relative space-y-3.5 before:absolute before:bottom-5 before:left-[7px] before:top-5 before:w-px before:bg-line">
              {filteredDocuments.map((document) => {
                const accent = getRecordAccent(document.flaggedCount);
                const accentStyles = RECORD_ACCENT_STYLES[accent];

                return (
                  <li key={document.id} className="relative pl-6 sm:pl-7">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-0 top-6 z-10 size-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(226,232,240,1)]",
                        accentStyles.dot,
                      )}
                    />
                    <RecordCard
                      document={document}
                      medicationCount={
                        medicationCountByDocument.get(document.id) ?? 0
                      }
                      selected={selectedDocument?.id === document.id}
                      onSelect={(documentId) =>
                        setSelectedDocumentId(documentId)
                      }
                    />
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </Card>

      {/* Slide-over record inspector */}
      <div
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
        className={cn(
          "fixed inset-0 z-50",
          drawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <button
          type="button"
          tabIndex={drawerOpen ? 0 : -1}
          aria-label="Close record inspector"
          onClick={() => setSelectedDocumentId(null)}
          className={cn(
            "absolute inset-0 h-full w-full cursor-default bg-slate-950/35 backdrop-blur-[2px] transition-opacity duration-300",
            drawerOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          id="record-inspector-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={
            selectedDocument
              ? `${selectedDocument.title} record details`
              : "Record inspector"
          }
          className={cn(
            "absolute inset-y-0 right-0 flex w-full max-w-[600px] flex-col overflow-hidden bg-surface shadow-float transition-transform duration-300 ease-out",
            drawerOpen ? "translate-x-0" : "translate-x-full",
          )}
        >
          {selectedDocument ? (
            <RecordInspector
              key={selectedDocument.id}
              document={selectedDocument}
              observations={selectedObservations ?? []}
              medications={selectedMedications ?? []}
              onClose={() => setSelectedDocumentId(null)}
              onDeleted={handleDeleted}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
