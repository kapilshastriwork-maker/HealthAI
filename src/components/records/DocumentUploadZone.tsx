"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  Database,
  Eye,
  FileText,
  FolderOpen,
  History,
  LoaderCircle,
  LockKeyhole,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UploadCloud,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type {
  ExtractedMedication,
  VerifiedExtraction,
} from "@/lib/agents/document-extraction";
import type { ExtractionImpactReceipt } from "@/lib/agents/db-manager";
import type { RawLabEntry } from "@/lib/agents/vitals-organizer";
import type { DocumentType } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Types & pipeline metadata                                                  */
/* -------------------------------------------------------------------------- */

type PipelineStage =
  | "idle"
  | "preparing"
  | "extracting"
  | "committing"
  | "success"
  | "rejected"
  | "error";

type StepKey = "preparing" | "extracting" | "committing";
type StepStatus = "pending" | "active" | "done" | "error" | "skipped";

/** Which engine path Agent 1 used (drives the step 02 label). */
type ExtractionRoute =
  | "vision_llm"
  | "text_llm"
  | "local_ocr_text_llm"
  | null;

interface PipelineStepDefinition {
  key: StepKey;
  number: string;
  title: string;
  detail: string;
  icon: LucideIcon;
}

const PIPELINE_STEPS: PipelineStepDefinition[] = [
  {
    key: "preparing",
    number: "01",
    title: "Preparing file",
    detail: "Rendering pages & optimizing images for vision",
    icon: FileText,
  },
  {
    key: "extracting",
    number: "02",
    title: "Agent 1 · Nemotron Vision",
    detail: "Verifying medical authenticity & extracting data",
    icon: Eye,
  },
  {
    key: "committing",
    number: "03",
    title: "Agents 2 & 3 · Vitals Organizer + DB Manager",
    detail: "Normalizing SI units, computing flags & saving locally",
    icon: Database,
  },
];

const STAGE_ORDER: Array<"preparing" | "extracting" | "committing"> = [
  "preparing",
  "extracting",
  "committing",
];

function getStepDisplay(
  step: PipelineStepDefinition,
  status: StepStatus,
  route: ExtractionRoute,
  ocrProgress: number | null,
): { title: string; detail: string } {
  if (step.key !== "extracting" || status === "error") {
    return { title: step.title, detail: step.detail };
  }

  if (route === "local_ocr_text_llm") {
    if (ocrProgress !== null && ocrProgress < 100) {
      return {
        title:
          "Vision screening busy — running local browser OCR + Nemotron Text...",
        detail:
          ocrProgress > 0
            ? `Local OCR ${ocrProgress}% · then Nemotron Text verification & extraction`
            : "Starting local OCR engine · then Nemotron Text verification & extraction",
      };
    }

    return {
      title: "Extracted via Nemotron Text + Local OCR",
      detail:
        "Vision screening was unavailable — local OCR text verified and structured by Nemotron Text",
    };
  }

  if (route === "text_llm") {
    return {
      title: "Agent 1 · Nemotron Text",
      detail: "Verifying medical authenticity & extracting from the document text",
    };
  }

  return { title: step.title, detail: step.detail };
}

const ACCEPTED_DOC_TYPES: DocumentType[] = [
  "LAB_REPORT",
  "PRESCRIPTION",
  "MEDICINE_PACKAGING",
  "CLINICAL_NOTE",
];

type AcceptedExtraction = Extract<
  VerifiedExtraction,
  { isMedicalDocument: true }
>;

interface DocumentUploadZoneProps {
  variant?: "home" | "records";
  collapsible?: boolean;
  defaultExpanded?: boolean;
  /** When true, expands the records panel (used for /records?upload=1). */
  autoExpand?: boolean;
  className?: string;
  onComplete?: (receipt: ExtractionImpactReceipt) => void;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseExtractionPayload(payload: unknown): VerifiedExtraction {
  if (!isRecord(payload) || typeof payload.isMedicalDocument !== "boolean") {
    throw new Error("The extraction service returned an invalid response.");
  }

  if (!payload.isMedicalDocument) {
    return {
      isMedicalDocument: false,
      rejectionReason:
        typeof payload.rejectionReason === "string" &&
        payload.rejectionReason.trim()
          ? payload.rejectionReason.trim()
          : "This image does not appear to be a medical document.",
    };
  }

  if (
    typeof payload.docType !== "string" ||
    !ACCEPTED_DOC_TYPES.includes(payload.docType as DocumentType) ||
    typeof payload.title !== "string" ||
    !payload.title.trim() ||
    typeof payload.reportDate !== "string" ||
    !payload.reportDate.trim() ||
    typeof payload.summary !== "string"
  ) {
    throw new Error(
      "The extraction service returned an incomplete document payload.",
    );
  }

  return {
    isMedicalDocument: true,
    docType: payload.docType as DocumentType,
    title: payload.title.trim(),
    facilityName:
      typeof payload.facilityName === "string" ? payload.facilityName.trim() : "",
    reportDate: payload.reportDate.trim(),
    dateEstimated: payload.dateEstimated === true,
    labEntries: Array.isArray(payload.labEntries)
      ? (payload.labEntries as RawLabEntry[])
      : [],
    medications: Array.isArray(payload.medications)
      ? (payload.medications as ExtractedMedication[])
      : [],
    summary: payload.summary.trim(),
  };
}

function getStepStatus(
  stepKey: StepKey,
  stage: PipelineStage,
  failedStep: StepKey | null,
): StepStatus {
  if (stage === "idle") {
    return "pending";
  }

  if (stage === "success") {
    return "done";
  }

  if (stage === "rejected") {
    return stepKey === "committing" ? "skipped" : "done";
  }

  if (stage === "error") {
    const failedIndex = failedStep
      ? STAGE_ORDER.indexOf(failedStep)
      : STAGE_ORDER.length - 1;
    const index = STAGE_ORDER.indexOf(stepKey);

    if (index < failedIndex) {
      return "done";
    }

    if (index === failedIndex) {
      return "error";
    }

    return "pending";
  }

  const activeIndex = STAGE_ORDER.indexOf(stage);
  const index = STAGE_ORDER.indexOf(stepKey);

  if (index < activeIndex) {
    return "done";
  }

  if (index === activeIndex) {
    return "active";
  }

  return "pending";
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Reusable drag-and-drop uploader running the full three-step pipeline:
 * prepare → Agent 1 (Vision gatekeeper/extractor) → Agents 2 & 3 (normalize,
 * flag, date-precedence, IndexedDB commit). Used on Home and Records.
 */
export function DocumentUploadZone({
  variant = "home",
  collapsible = variant === "records",
  defaultExpanded = !collapsible,
  autoExpand = false,
  className,
  onComplete,
}: DocumentUploadZoneProps) {
  const contentId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const [expanded, setExpanded] = useState<boolean>(
    collapsible ? Boolean(defaultExpanded || autoExpand) : true,
  );
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [failedStep, setFailedStep] = useState<StepKey | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeFileName, setActiveFileName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ExtractionImpactReceipt | null>(null);
  const [extraction, setExtraction] = useState<AcceptedExtraction | null>(
    null,
  );
  const [extractionRoute, setExtractionRoute] =
    useState<ExtractionRoute>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);

  const isBusy =
    stage === "preparing" || stage === "extracting" || stage === "committing";

  useEffect(() => {
    if (autoExpand) {
      setExpanded(true);
    }
  }, [autoExpand]);

  function resetPipeline() {
    setStage("idle");
    setFailedStep(null);
    setErrorMessage(null);
    setRejectionReason(null);
    setReceipt(null);
    setExtraction(null);
    setExtractionRoute(null);
    setOcrProgress(null);
    setActiveFileName("");
  }

  async function processFile(file: File) {
    if (isBusy) {
      return;
    }

    let currentStep: StepKey = "preparing";

    setExpanded(true);
    setActiveFileName(file.name);
    setErrorMessage(null);
    setRejectionReason(null);
    setReceipt(null);
    setExtraction(null);
    setExtractionRoute(null);
    setOcrProgress(null);
    setFailedStep(null);

    let localOcrFallbackUsed = false;
    let usedPdfTextFastPath = false;
    let extractionEngine: string | null = null;

    try {
      // Step 1 — render pages / resize images and keep payload under budget.
      setStage("preparing");
      const { prepareDocumentForVision, extractTextWithTesseract } =
        await import("@/lib/pdf/prepare-document");
      const prepared = await prepareDocumentForVision(file);

      // Step 2 — Agent 1 gatekeeper + extraction.
      currentStep = "extracting";
      setStage("extracting");

      async function requestExtraction(body: Record<string, unknown>) {
        const response = await fetch("/api/agents/verify-extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        let payload: unknown = null;
        try {
          payload = (await response.json()) as unknown;
        } catch {
          payload = null;
        }

        return { response, payload };
      }

      // Digital PDFs with a real text layer skip the hosted image screening
      // entirely and go straight to Nemotron Text.
      const pdfText = prepared.pdfText?.trim() ?? "";
      const pdfNonWhitespaceChars = pdfText.replace(/\s+/g, "").length;
      usedPdfTextFastPath = pdfNonWhitespaceChars >= 80;

      if (usedPdfTextFastPath) {
        setExtractionRoute("text_llm");
      }

      let { response, payload } = await requestExtraction(
        usedPdfTextFastPath
          ? { extractedText: pdfText, fileName: file.name }
          : { images: prepared.images, fileName: file.name },
      );

      const isMissingApiKey =
        response.status === 503 &&
        isRecord(payload) &&
        payload.code === "MISSING_API_KEY";
      // Any Vision failure (422/500/502/503/504/timeout) triggers local OCR +
      // Nemotron Text fallback. A missing API key is a configuration error, so
      // fail fast instead of running pointless OCR.
      const shouldFallbackToOcr =
        !usedPdfTextFastPath && !isMissingApiKey && !response.ok;

      if (shouldFallbackToOcr) {
        const visionFailureDetail =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : `HTTP ${response.status}`;

        // Vision failed: OCR locally in the browser, then retry Agent 1 with
        // Nemotron Text in text_only mode.
        localOcrFallbackUsed = true;
        setExtractionRoute("local_ocr_text_llm");
        setOcrProgress(0);

        const ocrText = await extractTextWithTesseract(
          prepared.images,
          (pct) => setOcrProgress(pct),
        );
        setOcrProgress(100);

        if (ocrText.trim().length < 20) {
          throw new Error(
            `Vision extraction failed (${visionFailureDetail}), and local OCR could not read enough text from this document. Please upload a clearer photo or a digital PDF.`,
          );
        }

        ({ response, payload } = await requestExtraction({
          extractedText: ocrText,
          fileName: file.name,
          mode: "text_only",
        }));
      }

      if (!response.ok) {
        const message =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : `Extraction failed with status ${response.status}. Please try again.`;
        throw new Error(message);
      }

      const verified = parseExtractionPayload(payload);
      extractionEngine =
        isRecord(payload) && typeof payload.extractionEngine === "string"
          ? payload.extractionEngine
          : null;

      if (localOcrFallbackUsed || extractionEngine === "text_llm") {
        setExtractionRoute(
          localOcrFallbackUsed ? "local_ocr_text_llm" : "text_llm",
        );
        if (localOcrFallbackUsed) {
          setOcrProgress(100);
        }
      } else if (extractionEngine === "vision_llm") {
        setExtractionRoute("vision_llm");
      }

      if (!verified.isMedicalDocument) {
        setRejectionReason(verified.rejectionReason);
        setStage("rejected");
        return;
      }

      // Step 3 — Agents 2 & 3 normalize, flag, check date precedence, and save.
      currentStep = "committing";
      setStage("committing");

      const { commitVerifiedDocument } = await import(
        "@/lib/agents/db-manager"
      );

      const impactReceipt = await commitVerifiedDocument({
        title: verified.title,
        docType: verified.docType,
        facilityName: verified.facilityName,
        reportDate: verified.reportDate,
        uploadedAt: new Date().toISOString(),
        fileDataUrl: prepared.previewDataUrl,
        mimeType: prepared.mimeType,
        summary: verified.summary,
        rawExtractionJson: JSON.stringify({
          extraction: verified,
          extractionEngine,
          prepared: {
            fileName: file.name,
            pageCount: prepared.pageCount,
            mimeType: prepared.mimeType,
            usedPdfTextFastPath,
            usedLocalOcrFallback: localOcrFallbackUsed,
          },
        }),
        labEntries: verified.labEntries,
        medications: verified.medications,
      });

      setExtraction(verified);
      setReceipt(impactReceipt);
      setStage("success");
      onComplete?.(impactReceipt);
    } catch (error) {
      setOcrProgress(null);
      setFailedStep(currentStep);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while processing this document. Please try again.",
      );
      setStage("error");
    }
  }

  function openFilePicker() {
    if (!isBusy) {
      inputRef.current?.click();
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file) {
      void processFile(file);
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (isBusy) {
      return;
    }

    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (!isBusy) {
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);

    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    if (isBusy) {
      return;
    }

    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function renderDropzone(compact = false) {
    return (
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 text-center transition-[border-color,background-color,box-shadow] duration-200",
          compact ? "py-5" : "py-6 sm:py-7",
          isDragging
            ? "border-primary bg-primary-soft/80 ring-4 ring-primary/10"
            : "border-line-strong bg-white/75 hover:border-primary/35 hover:bg-primary-soft/30",
          isBusy && "pointer-events-none opacity-75",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={handleInputChange}
          aria-label="Choose a medical document to upload"
        />

        <span
          className={cn(
            "flex size-11 items-center justify-center rounded-2xl border transition-colors duration-200",
            isDragging
              ? "border-primary bg-primary text-white"
              : "border-teal-100 bg-primary-soft text-primary",
          )}
        >
          {isBusy ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <UploadCloud className="size-5" aria-hidden="true" />
          )}
        </span>

        <p className="mt-3 text-sm font-semibold text-ink">
          {isDragging
            ? "Drop to analyze this document"
            : isBusy
              ? "Processing document…"
              : "Drop files here"}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-ink-muted">
          PDF, JPG, PNG, or WebP · max 20 MB · PDFs use up to 4 pages
        </p>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={openFilePicker}
          disabled={isBusy}
          className="mt-3.5 bg-white"
        >
          <FolderOpen className="size-4" aria-hidden="true" />
          Choose file
        </Button>

        {activeFileName ? (
          <p className="mt-2 max-w-full truncate text-[10.5px] text-ink-muted">
            Selected:{" "}
            <span className="font-medium text-ink-secondary">
              {activeFileName}
            </span>
          </p>
        ) : null}
      </div>
    );
  }

  function renderPipeline() {
    if (stage === "idle") {
      return null;
    }

    return (
      <div className="mt-4 space-y-3" aria-live="polite">
        <div className="rounded-2xl border border-line bg-surface-subtle/55 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Live extraction pipeline
            </p>
            <span className="clinical-value min-w-0 truncate text-[10px] text-ink-muted">
              {activeFileName}
            </span>
          </div>

          <ol className="mt-3 space-y-2.5">
            {PIPELINE_STEPS.map((step) => {
              const status = getStepStatus(step.key, stage, failedStep);
              const display = getStepDisplay(
                step,
                status,
                extractionRoute,
                ocrProgress,
              );
              const Icon = step.icon;

              return (
                <li
                  key={step.key}
                  aria-current={status === "active" ? "step" : undefined}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-[background-color,border-color] duration-200",
                    status === "active"
                      ? "border-teal-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                      : status === "error"
                        ? "border-rose-200 bg-high-soft/70"
                        : status === "done"
                          ? "border-emerald-100 bg-normal-soft/45"
                          : "border-line/70 bg-white/45",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold",
                      status === "done"
                        ? "border-emerald-100 bg-white text-normal"
                        : status === "active"
                          ? "border-primary bg-primary text-white"
                          : status === "error"
                            ? "border-rose-200 bg-white text-high"
                            : "border-line bg-white text-ink-muted",
                    )}
                  >
                    {status === "done" ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : status === "active" ? (
                      <LoaderCircle
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : status === "error" ? (
                      <CircleAlert className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Icon className="size-3.5" aria-hidden="true" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-xs font-semibold leading-5",
                        status === "pending" || status === "skipped"
                          ? "text-ink-muted"
                          : "text-ink",
                      )}
                    >
                      {display.title}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] leading-4 text-ink-muted">
                      {display.detail}
                    </span>
                  </span>

                  <span
                    className={cn(
                      "clinical-value mt-0.5 shrink-0 text-[9px] font-semibold uppercase tracking-[0.08em]",
                      status === "active"
                        ? "text-primary"
                        : status === "done"
                          ? "text-normal"
                          : status === "error"
                            ? "text-high"
                            : "text-ink-muted/70",
                    )}
                  >
                    {status === "active"
                      ? "Working"
                      : status === "done"
                        ? "Done"
                        : status === "error"
                          ? "Failed"
                          : status === "skipped"
                            ? "Skipped"
                            : "Queued"}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {stage === "rejected" && rejectionReason ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-200 bg-linear-to-br from-low-soft via-white to-white p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-white text-low">
                <ShieldAlert className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-[-0.01em] text-ink">
                  Not a medical document
                </p>
                <p className="mt-1 text-pretty text-xs leading-5 text-ink-secondary">
                  {rejectionReason}
                </p>
                <p className="mt-2 text-[11px] font-medium text-low">
                  Nothing was saved to your vault.
                </p>
              </div>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetPipeline}
                className="bg-white"
              >
                Dismiss
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  resetPipeline();
                  window.setTimeout(() => inputRef.current?.click(), 0);
                }}
              >
                Try another file
              </Button>
            </div>
          </div>
        ) : null}

        {stage === "error" && errorMessage ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-linear-to-br from-high-soft via-white to-white p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-white text-high">
                <CircleAlert className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-[-0.01em] text-ink">
                  Could not process this document
                </p>
                <p className="mt-1 text-pretty text-xs leading-5 text-ink-secondary">
                  {errorMessage}
                </p>
              </div>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetPipeline}
                className="bg-white"
              >
                Dismiss
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  resetPipeline();
                  window.setTimeout(() => inputRef.current?.click(), 0);
                }}
              >
                Choose another file
              </Button>
            </div>
          </div>
        ) : null}

        {stage === "success" && receipt && extraction ? (
          <div
            role="status"
            className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-linear-to-br from-normal-soft via-white to-white p-4 sm:p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-emerald-300/15 blur-2xl"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-[0_8px_18px_-10px_rgba(5,150,105,0.9)]">
                  <CircleCheck className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-normal">
                    Extraction impact receipt
                  </p>
                  <h4 className="mt-1 text-balance text-sm font-bold tracking-[-0.015em] text-ink">
                    {extraction.title}
                  </h4>
                  <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
                    {extraction.facilityName || "Facility not stated"} ·{" "}
                    <span className="clinical-value">
                      {extraction.reportDate}
                    </span>
                    {extraction.dateEstimated ? " (date estimated)" : ""}
                  </p>
                </div>
              </div>
              <Badge variant="normal" dot className="shrink-0">
                Saved locally
              </Badge>
            </div>

            <div className="relative mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line bg-white/80 px-3 py-2.5">
                <p className="clinical-value text-lg font-semibold leading-none text-ink">
                  {receipt.totalMapped}
                </p>
                <p className="mt-1.5 text-[9px] font-bold uppercase leading-4 tracking-[0.1em] text-ink-muted">
                  Mapped biomarkers
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white/80 px-3 py-2.5">
                <p className="clinical-value text-lg font-semibold leading-none text-ink">
                  {receipt.flaggedCount}
                </p>
                <p className="mt-1.5 text-[9px] font-bold uppercase leading-4 tracking-[0.1em] text-ink-muted">
                  Flagged abnormalities
                </p>
              </div>
              <div className="rounded-xl border border-line bg-white/80 px-3 py-2.5">
                <p className="clinical-value text-lg font-semibold leading-none text-ink">
                  {receipt.medicationsAdded}
                </p>
                <p className="mt-1.5 text-[9px] font-bold uppercase leading-4 tracking-[0.1em] text-ink-muted">
                  Medications
                </p>
              </div>
            </div>

            <div className="relative mt-3 space-y-2">
              {receipt.vitalsUpdated.length > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-teal-100 bg-primary-soft/75 px-3 py-2.5 text-[11px] font-medium leading-5 text-primary">
                  <TrendingUp
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    Updated Vitals Dashboard with{" "}
                    <span className="clinical-value font-semibold">
                      {receipt.vitalsUpdated.length}
                    </span>{" "}
                    latest parameters from{" "}
                    <span className="clinical-value font-semibold">
                      {receipt.reportDate}
                    </span>
                    .
                  </p>
                </div>
              ) : null}

              {receipt.vitalsPreservedBecauseOlder.length > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-low-soft px-3 py-2.5 text-[11px] font-medium leading-5 text-low">
                  <History
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    Added older report (
                    <span className="clinical-value font-semibold">
                      {receipt.reportDate}
                    </span>
                    ) to Timeline &amp; Longitudinal History — Vitals kept newer
                    values.
                  </p>
                </div>
              ) : null}

              {receipt.totalMapped === 0 && receipt.medicationsAdded > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-line bg-white/80 px-3 py-2.5 text-[11px] font-medium leading-5 text-ink-secondary">
                  <BadgeCheck
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p>
                    Medication record saved to your timeline. No lab values were
                    present on this document.
                  </p>
                </div>
              ) : null}
            </div>

            <div className="relative mt-3.5 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetPipeline}
                className="bg-white"
              >
                Upload another
              </Button>
              <Link
                href="/records"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                View timeline
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/vitals"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Open Vitals
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (variant === "home") {
    return (
      <Card
        className={cn(
          "relative flex flex-col overflow-hidden border-dashed border-primary/30 bg-linear-to-b from-primary-soft/80 via-white to-white p-5 sm:p-6",
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-primary-accent/10 blur-2xl"
        />

        <div className="relative flex items-start justify-between gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_12px_24px_-12px_rgba(15,118,110,0.9)]">
            <UploadCloud className="size-5" aria-hidden="true" />
          </span>
          <Badge variant="teal" dot>
            Multi-agent upload
          </Badge>
        </div>

        <h3 className="relative mt-5 text-balance text-lg font-bold tracking-[-0.025em] text-ink">
          Drop a lab report or prescription
        </h3>
        <p className="relative mt-2 text-pretty text-sm leading-6 text-ink-muted">
          Upload a PDF or photo. Agent 1 verifies it is a medical document and
          extracts the data; Agents 2 &amp; 3 normalize units and save it to
          your private vault.
        </p>

        <div className="relative mt-4">{renderDropzone(true)}</div>

        <p className="relative mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-muted">
          <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
          Stored in your browser — never sold or shared.
        </p>

        <div className="relative">{renderPipeline()}</div>
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[0_10px_22px_-12px_rgba(15,118,110,0.9)]">
            <UploadCloud className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-bold tracking-[-0.015em] text-ink">
              Add a medical record
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Multi-agent pipeline: prepare → verify &amp; extract → normalize
              &amp; save locally.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant="teal" dot className="hidden sm:inline-flex">
            3-step pipeline
          </Badge>
          {collapsible ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExpanded((previous) => !previous)}
              disabled={isBusy}
              aria-expanded={expanded}
              aria-controls={contentId}
              className="bg-white"
            >
              {expanded ? (
                <ChevronUp className="size-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-4" aria-hidden="true" />
              )}
              {expanded ? "Collapse uploader" : "Expand uploader"}
            </Button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div
          id={contentId}
          className="border-t border-line/80 bg-surface-subtle/25 p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">{renderDropzone(false)}</div>

            <div className="flex flex-col justify-center gap-2.5 rounded-2xl border border-line bg-white/80 p-4 lg:col-span-5">
              <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-secondary">
                <ShieldAlert
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-semibold text-ink">
                    Gatekeeper check.
                  </span>{" "}
                  Selfies, receipts, and random invoices are rejected before
                  anything touches your vault.
                </span>
              </p>
              <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-secondary">
                <Sparkles
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-semibold text-ink">
                    Deterministic flagging.
                  </span>{" "}
                  Units are converted to canonical SI and flags come from the
                  clinical knowledge base, never from the model.
                </span>
              </p>
              <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-secondary">
                <LockKeyhole
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-semibold text-ink">
                    Local-only storage.
                  </span>{" "}
                  Extracted data is saved to IndexedDB; only page images are
                  sent for extraction.
                </span>
              </p>
            </div>
          </div>

          {renderPipeline()}
        </div>
      ) : null}
    </Card>
  );
}
