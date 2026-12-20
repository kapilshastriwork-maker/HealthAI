import { z } from "zod";

import type { RawLabEntry } from "@/lib/agents/vitals-organizer";
import type { DocumentType } from "@/lib/db/dexie";

export const DOCUMENT_TYPES = [
  "LAB_REPORT",
  "PRESCRIPTION",
  "MEDICINE_PACKAGING",
  "CLINICAL_NOTE",
] as const;

export type ExtractedMedication = {
  drugName: string;
  genericSalt?: string;
  dosage?: string;
  frequency?: string;
  durationDays?: number;
  notes?: string;
};

export type VerifiedExtraction =
  | {
      isMedicalDocument: false;
      rejectionReason: string;
    }
  | {
      isMedicalDocument: true;
      docType: DocumentType;
      title: string;
      facilityName: string;
      reportDate: string;
      dateEstimated: boolean;
      labEntries: RawLabEntry[];
      medications: ExtractedMedication[];
      summary: string;
    };

export class ExtractionParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractionParseError";
  }
}

/* -------------------------------------------------------------------------- */
/*  Request validation                                                         */
/* -------------------------------------------------------------------------- */

export const EXTRACTION_MODES = ["auto", "text_only", "vision_only"] as const;

export type ExtractionMode = (typeof EXTRACTION_MODES)[number];

/** Which model path produced a verified extraction. */
export type ExtractionEngine = "text_llm" | "vision_llm";

export const verifyExtractRequestSchema = z
  .object({
    images: z
      .array(z.string().trim().min(1, "Image data URL cannot be empty"))
      .min(1, "At least one image is required")
      .max(4, "A maximum of 4 images (pages) is supported")
      .optional(),
    extractedText: z
      .string()
      .trim()
      .min(1, "extractedText cannot be empty")
      .max(60000, "extractedText is too large")
      .optional(),
    fileName: z.string().trim().min(1, "fileName is required").max(255),
    mode: z.enum(EXTRACTION_MODES).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.images && !value.extractedText) {
      ctx.addIssue({
        code: "custom",
        path: ["images"],
        message: "Provide images, extractedText, or both.",
      });
    }

    if (
      value.mode === "vision_only" &&
      (!value.images || value.images.length === 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["images"],
        message: "mode 'vision_only' requires at least one image.",
      });
    }

    if (value.mode === "text_only" && !value.extractedText) {
      ctx.addIssue({
        code: "custom",
        path: ["extractedText"],
        message: "mode 'text_only' requires extractedText.",
      });
    }
  });

export type VerifyExtractRequest = z.infer<typeof verifyExtractRequestSchema>;

/* -------------------------------------------------------------------------- */
/*  Thinking-tag + JSON extraction                                             */
/* -------------------------------------------------------------------------- */

/** Remove reasoning/thinking blocks emitted before the final JSON answer. */
export function stripThinkingTags(text: string): string {
  let cleaned = text.replace(
    /<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi,
    "",
  );
  // Handle a stray closing tag or an unclosed opening tag.
  cleaned = cleaned.replace(/^[\s\S]*?<\/think>/i, "");
  cleaned = cleaned.replace(/<think(?:ing)?>[\s\S]*$/i, "");
  return cleaned.trim();
}

function sliceBalancedJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const character = text[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
    } else if (character === "{") {
      depth += 1;
    } else if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }

  return null;
}

/** Extract and parse the first valid JSON object from model text. */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();

  if (!trimmed) {
    throw new ExtractionParseError(
      "The vision model returned an empty response.",
    );
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), trimmed].filter(
    (candidate): candidate is string => Boolean(candidate),
  );

  for (const candidate of candidates) {
    const sliced = sliceBalancedJsonObject(candidate);
    if (!sliced) {
      continue;
    }

    try {
      return JSON.parse(sliced) as unknown;
    } catch {
      // Try the next candidate before failing.
    }
  }

  throw new ExtractionParseError(
    "Could not locate a valid JSON object in the vision model response.",
  );
}

/* -------------------------------------------------------------------------- */
/*  Zod validation of model output                                             */
/* -------------------------------------------------------------------------- */

const lenientText = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return value;
}, z.string());

const optionalFiniteNumber = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (!cleaned || cleaned === "-" || cleaned.toLowerCase() === "null") {
      return undefined;
    }

    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : value;
  }

  return value;
}, z.number().finite().optional());

const rawValueSchema = z.union([
  z.number().finite(),
  z.string().trim().min(1, "rawValue cannot be empty"),
]);

const rawLabEntrySchema = z
  .object({
    rawName: lenientText,
    rawValue: rawValueSchema,
    rawUnit: lenientText,
    rawRefMin: optionalFiniteNumber,
    rawRefMax: optionalFiniteNumber,
  })
  .superRefine((entry, ctx) => {
    if (!entry.rawName) {
      ctx.addIssue({
        code: "custom",
        path: ["rawName"],
        message: "Lab row rawName cannot be empty",
      });
    }
  });

const extractedMedicationSchema = z
  .object({
    drugName: lenientText,
    genericSalt: lenientText,
    dosage: lenientText,
    frequency: lenientText,
    durationDays: optionalFiniteNumber,
    notes: lenientText,
  })
  .superRefine((medication, ctx) => {
    if (!medication.drugName) {
      ctx.addIssue({
        code: "custom",
        path: ["drugName"],
        message: "Medication drugName cannot be empty",
      });
    }
  });

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!isoDatePattern.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const extractionObjectSchema = z
  .object({
    isMedicalDocument: z.boolean(),
    rejectionReason: lenientText,
    docType: z.enum(DOCUMENT_TYPES).optional(),
    title: lenientText,
    facilityName: lenientText,
    reportDate: lenientText,
    dateEstimated: z.boolean().optional().default(false),
    labEntries: z.array(rawLabEntrySchema).optional().default([]),
    medications: z.array(extractedMedicationSchema).optional().default([]),
    summary: lenientText,
  })
  .superRefine((value, ctx) => {
    if (!value.isMedicalDocument) {
      if (!value.rejectionReason) {
        ctx.addIssue({
          code: "custom",
          path: ["rejectionReason"],
          message:
            "rejectionReason is required when isMedicalDocument is false",
        });
      }
      return;
    }

    if (!value.docType) {
      ctx.addIssue({
        code: "custom",
        path: ["docType"],
        message: "docType is required for a medical document",
      });
    }

    if (!value.title) {
      ctx.addIssue({
        code: "custom",
        path: ["title"],
        message: "title is required for a medical document",
      });
    }

    if (!isValidIsoDate(value.reportDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["reportDate"],
        message: "reportDate must be a valid YYYY-MM-DD date",
      });
    }

    if (!value.summary) {
      ctx.addIssue({
        code: "custom",
        path: ["summary"],
        message: "summary is required for a medical document",
      });
    }
  });

/**
 * Strip thinking tags, locate the JSON block, validate it with Zod, and return
 * a clean discriminated union ready for the upload pipeline.
 */
export function parseExtractionResponse(rawContent: string): VerifiedExtraction {
  const cleaned = stripThinkingTags(rawContent);
  const parsed = extractJsonObject(cleaned);
  const result = extractionObjectSchema.safeParse(parsed);

  if (!result.success) {
    const details = result.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "response"}: ${issue.message}`)
      .join("; ");

    throw new ExtractionParseError(
      `The vision model response did not match the expected extraction schema — ${details}`,
    );
  }

  const data = result.data;

  if (!data.isMedicalDocument) {
    return {
      isMedicalDocument: false,
      rejectionReason: data.rejectionReason,
    };
  }

  const labEntries: RawLabEntry[] = data.labEntries.map((entry) => ({
    rawName: entry.rawName,
    rawValue: entry.rawValue,
    rawUnit: entry.rawUnit,
    ...(entry.rawRefMin !== undefined ? { rawRefMin: entry.rawRefMin } : {}),
    ...(entry.rawRefMax !== undefined ? { rawRefMax: entry.rawRefMax } : {}),
  }));

  const medications: ExtractedMedication[] = data.medications.map(
    (medication) => ({
      drugName: medication.drugName,
      ...(medication.genericSalt
        ? { genericSalt: medication.genericSalt }
        : {}),
      ...(medication.dosage ? { dosage: medication.dosage } : {}),
      ...(medication.frequency ? { frequency: medication.frequency } : {}),
      ...(medication.durationDays !== undefined
        ? { durationDays: medication.durationDays }
        : {}),
      ...(medication.notes ? { notes: medication.notes } : {}),
    }),
  );

  return {
    isMedicalDocument: true,
    docType: data.docType as DocumentType,
    title: data.title,
    facilityName: data.facilityName,
    reportDate: data.reportDate,
    dateEstimated: data.dateEstimated,
    labEntries,
    medications,
    summary: data.summary,
  };
}

/* -------------------------------------------------------------------------- */
/*  Extraction prompt                                                          */
/* -------------------------------------------------------------------------- */

function buildExtractionCorePrompt(
  todayIso: string,
  variant: "vision" | "text",
): string {
  const isVision = variant === "vision";
  const sourceNoun = isVision ? "image(s)" : "extracted text";
  const rejectionExample = isVision
    ? "The image appears to be a shopping receipt, not a medical document."
    : "The text appears to be a shopping invoice, not a medical document.";

  return `You are Agent 1 (Document Verification & Extraction) for HealthAI, a privacy-first personal medical records system.

TODAY'S DATE: ${todayIso}

${
  isVision
    ? "You will receive one or more images of the same uploaded document (for example, pages 1–4 of a PDF). Read all of them together and return ONE strict JSON object only. No markdown, no code fences, no commentary, no reasoning text."
    : "You will receive the raw text extracted from an uploaded document (a typed PDF text layer or local browser OCR of scanned pages). Read all of it carefully and return ONE strict JSON object only. No markdown, no code fences, no commentary, no reasoning text."
}

STEP 1 — GATEKEEPER CHECK
Decide whether the ${sourceNoun} ${isVision ? "are" : "come from"} a genuine medical or health-related document (lab report, blood test report, prescription, medicine packaging/label, discharge summary, consultation note, or similar clinical record).
${
  isVision
    ? "If the image(s) are NOT a medical document — for example a selfie, random receipt, shopping invoice, bank statement, scenery photo, screenshot of a chat, blank page, or unrelated form — return isMedicalDocument: false with a short, clear rejectionReason explaining what you saw instead. Do not invent medical data for non-medical images."
    : "If the extracted text is NOT from a medical document — for example a shopping invoice, bank statement, chat transcript, random form, blank page, or garbled unrelated text — return isMedicalDocument: false with a short, clear rejectionReason explaining what the text appears to be instead. Do not invent medical data for non-medical text."
}

STEP 2 — CLASSIFY THE DOCUMENT
Set docType to exactly one of:
- "LAB_REPORT" (blood tests, pathology, radiology reports, checkup panels)
- "PRESCRIPTION" (doctor prescription, consultation Rx)
- "MEDICINE_PACKAGING" (medicine box, strip, bottle label, or packaging photo)
- "CLINICAL_NOTE" (discharge summary, consultation note, clinical letter)

STEP 3 — METADATA
- title: a concise document title such as "Complete Blood Count", "Metabolic & Sugar Panel", or "Eye Consultation Prescription".
- facilityName: the hospital, laboratory, clinic, or pharmacy name as printed. Use "" if not visible.
- reportDate: the date the report/prescription was issued, in strict YYYY-MM-DD format. Indian reports commonly print DD/MM/YYYY or DD-MM-YYYY — convert them correctly (for example 14/09/2026 → 2026-09-14). If no date appears anywhere in the document, use TODAY'S DATE and set dateEstimated to true. If a date is visible, set dateEstimated to false.

STEP 4 — RAW LAB EXTRACTION (labEntries)
Extract every printed test row faithfully into labEntries. Each item must have:
{"rawName": string, "rawValue": number or string, "rawUnit": string, "rawRefMin": number or null, "rawRefMax": number or null}
Rules:
- rawName: the test name exactly as printed (for example "Haemoglobin", "Total Leukocyte Count (TLC)", "PCV", "SGPT (ALT)").
- rawValue: the exact printed result. Preserve numbers as numbers when clean; keep placeholders like "Pending" or "-" as strings. Never invent, round, or alter a value.
- rawUnit: the unit exactly as printed (for example "g/dL", "g/L", "10^9/L", "lakhs/cumm", "%"). Use "" if no unit is printed.
- rawRefMin / rawRefMax: the printed reference interval bounds as numbers if present, otherwise null. Do not calculate flags and do not add flag/status fields — a deterministic downstream engine computes all flags.
- Do not include patient demographics, headers, or non-result lines as lab rows. If the document has no lab values (for example a prescription), return an empty array [].

STEP 5 — MEDICATIONS (medications)
For prescriptions, medicine packaging, or documents with an Rx section, extract each medicine into:
{"drugName": string, "genericSalt": string, "dosage": string, "frequency": string, "durationDays": number or null, "notes": string}
Rules:
- drugName: brand or generic name as printed.
- genericSalt: active salt/composition if printed, else "".
- dosage: strength/amount such as "100mg", "200mcg", "1 tablet", else "".
- frequency: dosing schedule such as "OD", "BD", "SOS/BD", "1-0-1 after food", else "".
- durationDays: numeric number of days if stated (for example "60 days" → 60), else null.
- notes: any additional instructions (before/after food, inhaler technique, etc.), else "".
- If no medicines are present, return [].

STEP 6 — SUMMARY
Write 1–2 concise, neutral sentences describing what the document shows (for example "Complete blood count from Sankara Eye Centre dated 2026-09-14 with 10 reported parameters."). Do not diagnose and do not restate every value.

REQUIRED JSON SHAPE (all keys must be present):
{
  "isMedicalDocument": true,
  "rejectionReason": "",
  "docType": "LAB_REPORT",
  "title": "Complete Blood Count",
  "facilityName": "Example Diagnostics",
  "reportDate": "2026-09-14",
  "dateEstimated": false,
  "labEntries": [
    { "rawName": "Haemoglobin", "rawValue": 12.2, "rawUnit": "g/dL", "rawRefMin": 12.0, "rawRefMax": 15.5 }
  ],
  "medications": [],
  "summary": "Complete blood count from Example Diagnostics dated 2026-09-14."
}

For a rejected non-medical document use:
{
  "isMedicalDocument": false,
  "rejectionReason": "${rejectionExample}",
  "docType": "CLINICAL_NOTE",
  "title": "",
  "facilityName": "",
  "reportDate": "${todayIso}",
  "dateEstimated": true,
  "labEntries": [],
  "medications": [],
  "summary": ""
}

Return the JSON object only.`;
}

/** Prompt for Vision models receiving rendered page images. */
export function buildExtractionPrompt(todayIso: string): string {
  return buildExtractionCorePrompt(todayIso, "vision");
}

/**
 * Prompt for Text models receiving extracted document text (typed PDF text
 * layer or local browser OCR). Applies the same gatekeeper + extraction schema.
 */
export function buildTextExtractionPrompt(
  todayIso: string,
  documentText: string,
): string {
  const trimmedText = documentText.trim().slice(0, 45000);
  const instructions = buildExtractionCorePrompt(todayIso, "text")
    .replace(/\n*Return the JSON object only\.\s*$/, "")
    .trimEnd();

  return `${instructions}

DOCUMENT TEXT TO VERIFY AND EXTRACT (between the markers):
<<<DOCUMENT_TEXT
${trimmedText}
DOCUMENT_TEXT>>>

Return the JSON object only.`;
}
