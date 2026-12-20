"use client";

import { useState } from "react";
import {
  ArrowRight,
  CircleAlert,
  FileText,
  FlaskConical,
  LoaderCircle,
  Pill,
  Trash2,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteDocument } from "@/lib/agents/db-manager";
import type {
  BiomarkerObservation,
  MedicationRecord,
  VaultDocument,
} from "@/lib/db/dexie";

import {
  DOC_TYPE_BADGE_VARIANT,
  DOC_TYPE_LABELS,
  FLAG_BADGE_VARIANT,
  formatClinicalNumber,
  formatObservationValue,
  getRecordAccent,
} from "./records-ui";

interface RecordInspectorProps {
  document: VaultDocument;
  observations: BiomarkerObservation[];
  medications: MedicationRecord[];
  onClose: () => void;
  onDeleted: (documentId: string) => void;
}

export function RecordInspector({
  document,
  observations,
  medications,
  onClose,
  onDeleted,
}: RecordInspectorProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const accent = getRecordAccent(document.flaggedCount);
  const sortedObservations = [...observations].sort((left, right) =>
    left.displayName.localeCompare(right.displayName),
  );

  async function handleDelete() {
    if (isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteDocument(document.id);
      onDeleted(document.id);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Unable to delete this record. Please try again.",
      );
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-line/80 bg-linear-to-br from-primary-soft/65 via-white to-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-primary-accent/10 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={DOC_TYPE_BADGE_VARIANT[document.docType]}>
              {DOC_TYPE_LABELS[document.docType]}
            </Badge>
            <Badge
              variant={
                document.flaggedCount > 0
                  ? accent === "rose"
                    ? "high"
                    : "low"
                  : "normal"
              }
              dot
            >
              {document.flaggedCount > 0
                ? `${document.flaggedCount} flagged`
                : "In range"}
            </Badge>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close record inspector"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/85 text-ink-muted shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <h2 className="relative mt-3 text-balance text-[22px] font-bold leading-[1.15] tracking-[-0.03em] text-ink">
          {document.title}
        </h2>

        <div className="relative mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
          <span className="font-medium text-ink-secondary">
            {document.facilityName || "Facility not stated"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="clinical-value tabular-nums font-semibold text-ink-secondary">
            {document.reportDate}
          </span>
        </div>

        {document.summary ? (
          <p className="relative mt-3 rounded-xl border border-line/80 bg-white/75 px-3.5 py-3 text-pretty text-xs leading-5 text-ink-secondary">
            {document.summary}
          </p>
        ) : null}
      </div>

      {/* Scrollable body */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
        {/* Original preview */}
        <section aria-label="Document preview">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              <FileText className="size-3.5 text-primary" aria-hidden="true" />
              Uploaded document preview
            </h3>
            <span className="clinical-value text-[9.5px] uppercase tracking-[0.1em] text-ink-muted">
              {document.mimeType ?? "Stored locally"}
            </span>
          </div>

          {document.fileDataUrl ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface-subtle p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={document.fileDataUrl}
                alt={`Uploaded preview of ${document.title}`}
                className="max-h-[360px] w-full rounded-xl bg-white object-contain"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface-subtle/60 px-4 py-8 text-center">
              <FileText
                className="size-6 text-ink-muted/70"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs font-medium text-ink-secondary">
                No file preview stored for this record.
              </p>
            </div>
          )}
        </section>

        {/* Normalized biomarkers */}
        <section aria-label="Normalized biomarkers">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              <FlaskConical
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              Normalized biomarkers
            </h3>
            <span className="clinical-value rounded-md border border-line bg-surface-subtle px-2 py-0.5 text-[9.5px] font-semibold text-ink-muted">
              {sortedObservations.length}{" "}
              {sortedObservations.length === 1 ? "value" : "values"}
            </span>
          </div>

          {sortedObservations.length > 0 ? (
            <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[520px] border-collapse text-left">
                <thead className="bg-surface-subtle text-[9.5px] uppercase tracking-[0.1em] text-ink-muted">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 font-bold">
                      Biomarker
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-bold">
                      Raw → Canonical SI
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-bold">
                      Reference
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-bold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70 bg-white">
                  {sortedObservations.map((observation) => {
                    const display = formatObservationValue(observation);

                    return (
                      <tr key={observation.id} className="align-top">
                        <td className="px-3.5 py-3">
                          <p className="text-xs font-semibold text-ink">
                            {observation.displayName}
                          </p>
                          {observation.rawName &&
                          observation.rawName.toLowerCase() !==
                            observation.displayName.toLowerCase() ? (
                            <p className="clinical-value mt-0.5 text-[9.5px] text-ink-muted">
                              Reported as {observation.rawName}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-3.5 py-3">
                          {display.raw ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="clinical-value text-[10.5px] text-ink-muted">
                                {display.raw}
                              </span>
                              <ArrowRight
                                className="size-3 shrink-0 text-ink-muted/70"
                                aria-hidden="true"
                              />
                              <span className="clinical-value text-xs font-semibold text-ink">
                                {display.canonical}
                              </span>
                            </div>
                          ) : (
                            <span className="clinical-value text-xs font-semibold text-ink">
                              {display.canonical}
                            </span>
                          )}
                          {observation.unitWarning ? (
                            <p className="mt-1 text-[10px] font-medium leading-4 text-low">
                              {observation.unitWarning}
                            </p>
                          ) : null}
                        </td>

                        <td className="clinical-value whitespace-nowrap px-3.5 py-3 text-[10.5px] text-slate-500">
                          {observation.refDisplay}
                        </td>

                        <td className="px-3.5 py-3">
                          <Badge
                            variant={FLAG_BADGE_VARIANT[observation.flag]}
                            dot
                          >
                            {observation.flag}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface-subtle/60 px-4 py-5 text-center">
              <p className="text-xs leading-5 text-ink-muted">
                No structured lab values were extracted from this document.
              </p>
            </div>
          )}
        </section>

        {/* Medications */}
        {medications.length > 0 ? (
          <section aria-label="Extracted medications">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                <Pill className="size-3.5 text-primary" aria-hidden="true" />
                Extracted medications
              </h3>
              <span className="clinical-value rounded-md border border-line bg-surface-subtle px-2 py-0.5 text-[9.5px] font-semibold text-ink-muted">
                {medications.length}
              </span>
            </div>

            <ul className="space-y-2.5">
              {medications.map((medication) => (
                <li
                  key={medication.id}
                  className="rounded-2xl border border-line bg-surface-subtle/45 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold tracking-[-0.01em] text-ink">
                        {medication.drugName}
                      </p>
                      {medication.genericSalt ? (
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {medication.genericSalt}
                        </p>
                      ) : null}
                    </div>
                    <Badge
                      variant={medication.active ? "normal" : "default"}
                      dot
                    >
                      {medication.active ? "Active" : "Completed"}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {medication.dosage ? (
                      <span className="clinical-value rounded-md border border-line bg-white px-2 py-1 text-[10px] font-medium text-ink-secondary">
                        {medication.dosage}
                      </span>
                    ) : null}
                    {medication.frequency ? (
                      <span className="clinical-value rounded-md border border-teal-100 bg-primary-soft px-2 py-1 text-[10px] font-medium text-primary">
                        {medication.frequency}
                      </span>
                    ) : null}
                    {medication.durationDays !== undefined ? (
                      <span className="clinical-value rounded-md border border-line bg-white px-2 py-1 text-[10px] font-medium text-ink-secondary">
                        {formatClinicalNumber(medication.durationDays)}{" "}
                        {medication.durationDays === 1 ? "day" : "days"}
                      </span>
                    ) : null}
                  </div>

                  {medication.notes ? (
                    <p className="mt-2.5 text-pretty text-[11px] leading-5 text-ink-muted">
                      {medication.notes}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Delete record */}
        <section
          aria-label="Delete record"
          className="border-t border-line/80 pt-5"
        >
          {!confirmOpen ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Remove this record from your timeline
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">
                  Its {sortedObservations.length} reading
                  {sortedObservations.length === 1 ? "" : "s"} and{" "}
                  {medications.length} medication
                  {medications.length === 1 ? "" : "s"} will be removed and
                  vitals recomputed.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setConfirmOpen(true)}
                className="shrink-0 rounded-xl border-rose-200 bg-white text-high hover:border-rose-300 hover:bg-high-soft hover:text-high"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Delete Record
              </Button>
            </div>
          ) : (
            <div
              role="alertdialog"
              aria-label="Confirm record deletion"
              className="rounded-2xl border border-rose-200 bg-high-soft p-4"
            >
              <div className="flex items-start gap-2.5">
                <CircleAlert
                  className="mt-0.5 size-4 shrink-0 text-high"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-bold text-high">
                    Delete this record permanently?
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-ink-secondary">
                    “{document.title}” ({document.reportDate}) will be removed
                    from your local vault. Vitals will automatically fall back
                    to the next-latest report where available.
                  </p>
                </div>
              </div>

              {deleteError ? (
                <p className="mt-2.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-[11px] font-medium text-high">
                  {deleteError}
                </p>
              ) : null}

              <div className="mt-3.5 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete()}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <LoaderCircle
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  )}
                  {isDeleting ? "Deleting…" : "Yes, delete record"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setConfirmOpen(false);
                    setDeleteError(null);
                  }}
                  disabled={isDeleting}
                  className="bg-white"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
