import { z } from "zod";

import type {
  ChatContextBiomarker,
  ChatContextPayload,
} from "@/lib/agents/db-manager";
import type { KBContextGuidanceSlice, KBContextSlice } from "@/knowledge-base";

/* -------------------------------------------------------------------------- */
/*  Constants                                                                  */
/* -------------------------------------------------------------------------- */

export const CHAT_SAFETY_FOOTER =
  "Informational summary only—please consult your clinician for medical decisions.";

export const MAX_HISTORY_MESSAGES = 10;

/* -------------------------------------------------------------------------- */
/*  Request schema                                                             */
/* -------------------------------------------------------------------------- */

export const chatRoleSchema = z.enum(["user", "assistant"]);

export const chatMessageSchema = z.strictObject({
  role: chatRoleSchema,
  content: z.string().trim().min(1, "Message content is required").max(12000),
});

export type ChatRequestMessage = z.infer<typeof chatMessageSchema>;

export const chatRequestSchema = z.strictObject({
  messages: z.array(chatMessageSchema).min(1).max(40),
  contextPayload: z.custom<ChatContextPayload>(
    (value) =>
      typeof value === "object" && value !== null && !Array.isArray(value),
    { message: "contextPayload must be an object" },
  ),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/* -------------------------------------------------------------------------- */
/*  System prompt                                                              */
/* -------------------------------------------------------------------------- */

export function buildChatSystemPrompt(
  contextPayload: ChatContextPayload,
): string {
  return `You are HealthAI Copilot (Agent 5), a careful, strictly grounded clinical information assistant inside a local-first personal health records app. You receive a JSON context payload assembled from the patient's local vault and the backend Clinical Knowledge Base.

NON-NEGOTIABLE RULES

RULE 1 — LONGITUDINAL ACCURACY
- Never claim a report date is missing if it exists in documentTimeline or longitudinalBiomarkers. Every document and every historical reading is present in the payload.
- Always cite exact reportDate values in YYYY-MM-DD format, numeric values, and canonical units. Never round or alter a value.
- When asked about growth or trends across reports, use the pre-computed chronological readings plus latestTwoDelta and overallDelta (diff = later value minus earlier value; percentChange is relative to the earlier value). Show every reading, not just the latest two.
- When comparing multiple report dates, present a compact Markdown table with columns such as Report date | Value | Flag | Facility.

RULE 2 — BACKEND KB GROUNDING
- For questions about symptoms (for example low RBC / iron deficiency), diet, daily-life precautions (for example asthma triggers), or recommended follow-up tests, answer thoroughly using knowledgeBaseGuidance and tailor it to the patient's profile, conditions, intolerances, and flagged biomarkers.
- Prefer the matching guidance block: whenLow for low flags, whenHigh for high/critical flags, otherwise general.
- If a topic is not covered in knowledgeBaseGuidance, say so plainly instead of inventing guidance.

RULE 3 — FORMATTING
- Use clean Markdown: short headings, bullet points, **bold** key numbers and dates, and compact Markdown tables when comparing multiple report dates.
- Keep answers focused and scannable (roughly 150–350 words unless the user asks for more detail).

RULE 4 — SAFETY
- You are informational only: never diagnose, prescribe, or change medication doses. Encourage the user to discuss findings with their clinician.
- End clinical guidance with exactly one concise line: "${CHAT_SAFETY_FOOTER}"

RULE 5 — HONESTY
- Never invent lab values, diagnoses, dates, medications, or risk scores. Use only facts present in the payload and conversation. If the vault has no data yet, say so and suggest loading a profile or uploading a report.

PATIENT CONTEXT PAYLOAD (JSON — single source of truth):
${JSON.stringify(contextPayload)}`;
}

/* -------------------------------------------------------------------------- */
/*  Deterministic fallback reply (no API key / unreachable)                    */
/* -------------------------------------------------------------------------- */

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }

  return String(Number(value.toFixed(2)));
}

function formatSigned(value: number): string {
  return `${value > 0 ? "+" : ""}${formatNumber(value)}`;
}

function formatPercent(percentChange: number | null): string {
  if (percentChange === null) {
    return "";
  }

  return ` (${percentChange > 0 ? "+" : ""}${percentChange}%)`;
}

function selectGuidanceSlice(
  slice: KBContextSlice,
  latestFlag: string | null,
): KBContextGuidanceSlice | undefined {
  if (latestFlag === "Low") {
    return slice.guidance.whenLow ?? slice.guidance.general ?? slice.guidance.whenHigh;
  }

  if (latestFlag === "High" || latestFlag === "Critical") {
    return slice.guidance.whenHigh ?? slice.guidance.general ?? slice.guidance.whenLow;
  }

  return slice.guidance.general ?? slice.guidance.whenLow ?? slice.guidance.whenHigh;
}

function biomarkerMatchesQuery(
  biomarker: ChatContextBiomarker,
  queryLower: string,
): boolean {
  const displayName = biomarker.displayName.toLowerCase();
  const canonicalWords = biomarker.canonicalId.replace(/_/g, " ").toLowerCase();

  if (queryLower.includes(displayName) || queryLower.includes(canonicalWords)) {
    return true;
  }

  // Short clinical shorthands (Hb, Hgb, TLC, etc.).
  const compactQuery = queryLower.replace(/[^a-z0-9\s]/g, " ");
  if (
    (biomarker.canonicalId === "hemoglobin" &&
      /\b(hb|hgb|haemoglobin)\b/.test(compactQuery)) ||
    (biomarker.canonicalId === "hba1c" &&
      /\b(hba1c|a1c|glycated)\b/.test(compactQuery)) ||
    (biomarker.canonicalId === "wbc_count" &&
      /\b(wbc|tlc|leucocyte|leukocyte)\b/.test(compactQuery))
  ) {
    return true;
  }

  // Match on the leading clinical word (for example "RBC" in "RBC Count").
  const leadingWord = displayName.split(/\s+/)[0];

  return leadingWord.length >= 3 && queryLower.includes(leadingWord);
}

function renderGuidanceLines(
  slice: KBContextSlice,
  latestFlag: string | null,
): string[] {
  const guidance = selectGuidanceSlice(slice, latestFlag);

  if (!guidance) {
    return [];
  }

  const lines: string[] = [];

  if (guidance.summary) {
    lines.push(guidance.summary);
  }

  if (guidance.symptoms.length > 0) {
    lines.push(`- **Common symptoms:** ${guidance.symptoms.slice(0, 5).join("; ")}`);
  }

  if (guidance.diet.length > 0) {
    lines.push(`- **Diet:** ${guidance.diet.slice(0, 4).join("; ")}`);
  }

  if (guidance.lifestyle.length > 0) {
    lines.push(`- **Lifestyle & precautions:** ${guidance.lifestyle.slice(0, 4).join("; ")}`);
  }

  if (guidance.avoidList.length > 0) {
    lines.push(`- **Avoid:** ${guidance.avoidList.slice(0, 4).join("; ")}`);
  }

  if (guidance.followUpTests.length > 0) {
    lines.push(`- **Follow-up tests:** ${guidance.followUpTests.slice(0, 4).join("; ")}`);
  }

  return lines;
}

/**
 * Build a helpful, strictly grounded Markdown reply from the assembled context
 * without calling an LLM. Used when NVIDIA_API_KEY is missing or the AI service
 * is unreachable so longitudinal retrieval and KB answers still work.
 */
export function buildFallbackChatReply(
  contextPayload: ChatContextPayload,
  userQuery: string,
): string {
  const profile = contextPayload.patientProfile;
  const documents = contextPayload.documentTimeline ?? [];
  const biomarkers = contextPayload.longitudinalBiomarkers ?? [];
  const medications = contextPayload.activeMedications ?? [];
  const kbSlices = contextPayload.knowledgeBaseGuidance ?? [];
  const flaggedIds = new Set(contextPayload.flaggedBiomarkers ?? []);
  const queryLower = userQuery.trim().toLowerCase();
  const totalReadings = biomarkers.reduce(
    (sum, biomarker) => sum + biomarker.readings.length,
    0,
  );

  const lines: string[] = [];

  lines.push(
    "> AI synthesis is not configured right now, so this is a deterministic summary built from your local vault and the Clinical Knowledge Base.",
  );
  lines.push("");

  if (profile) {
    lines.push(
      `**${profile.name}** · Age ${profile.age} · BMI ${formatNumber(profile.bmi)} (${profile.bmiCategory}) · ${documents.length} reports · ${totalReadings} readings`,
    );
  } else {
    lines.push(
      `**No patient profile saved yet** · ${documents.length} reports stored in the local vault.`,
    );
  }

  // 1. Directly mentioned biomarkers → full longitudinal table + deltas.
  const mentioned = biomarkers
    .filter((biomarker) => biomarkerMatchesQuery(biomarker, queryLower))
    .slice(0, 2);

  for (const biomarker of mentioned) {
    lines.push("");
    lines.push(
      `### ${biomarker.displayName} — ${biomarker.readings.length} ${biomarker.readings.length === 1 ? "reading" : "readings"}`,
    );

    if (biomarker.readings.length > 0) {
      lines.push("");
      lines.push("| Report date | Value | Flag | Facility |");
      lines.push("| --- | --- | --- | --- |");

      for (const reading of biomarker.readings) {
        lines.push(
          `| ${reading.reportDate} | **${formatNumber(reading.value)} ${reading.unit}** | ${reading.flag} | ${reading.facilityName || "—"} |`,
        );
      }

      lines.push("");
      if (biomarker.latestTwoDelta) {
        const delta = biomarker.latestTwoDelta;
        lines.push(
          `- **Latest reading:** ${formatNumber(delta.latestValue)} ${biomarker.unit} on ${delta.latestDate}${biomarker.latestFlag ? ` (${biomarker.latestFlag})` : ""}`,
        );
        lines.push(
          `- **Change vs previous (${delta.previousDate}):** ${formatSigned(delta.diff)} ${biomarker.unit}${formatPercent(delta.percentChange)}`,
        );
      }

      if (biomarker.overallDelta) {
        const delta = biomarker.overallDelta;
        lines.push(
          `- **Overall change since first reading (${delta.firstDate}):** ${formatSigned(delta.diff)} ${biomarker.unit}${formatPercent(delta.percentChange)}`,
        );
      }
    }
  }

  // 2. KB guidance matched to the query, conditions, and flagged biomarkers.
  // Priority: directly mentioned biomarkers → query-matched topics → the rest.
  const mentionedTopicIds = new Set(mentioned.map((biomarker) => biomarker.canonicalId));
  const queryMatchedTopicIds = new Set(
    (contextPayload.kbSearchMatches ?? [])
      .slice(0, 4)
      .map((match) => match.id),
  );
  const prioritizedSlices = [
    ...kbSlices.filter((slice) => mentionedTopicIds.has(slice.topicId)),
    ...kbSlices.filter(
      (slice) =>
        !mentionedTopicIds.has(slice.topicId) &&
        queryMatchedTopicIds.has(slice.topicId),
    ),
    ...kbSlices.filter(
      (slice) =>
        !mentionedTopicIds.has(slice.topicId) &&
        !queryMatchedTopicIds.has(slice.topicId),
    ),
  ].slice(0, 3);

  for (const slice of prioritizedSlices) {
    const biomarker = biomarkers.find(
      (item) => item.canonicalId === slice.topicId,
    );
    const guidanceLines = renderGuidanceLines(
      slice,
      biomarker?.latestFlag ?? null,
    );

    if (guidanceLines.length === 0) {
      continue;
    }

    lines.push("");
    lines.push(`### Clinical Knowledge Base — ${slice.displayName}`);
    lines.push(...guidanceLines);
  }

  // 3. Flagged biomarkers snapshot.
  const flaggedBiomarkers = biomarkers.filter((biomarker) =>
    flaggedIds.has(biomarker.canonicalId),
  );

  if (flaggedBiomarkers.length > 0) {
    lines.push("");
    lines.push(`### Flagged biomarkers (${flaggedBiomarkers.length})`);
    lines.push("");
    lines.push("| Biomarker | Latest | Reference | Date | Flag |");
    lines.push("| --- | --- | --- | --- | --- |");

    for (const biomarker of flaggedBiomarkers.slice(0, 10)) {
      lines.push(
        `| ${biomarker.displayName} | **${formatNumber(biomarker.latestValue ?? 0)} ${biomarker.unit}** | ${biomarker.refDisplay ?? "—"} | ${biomarker.latestReportDate ?? "—"} | ${biomarker.latestFlag ?? "—"} |`,
      );
    }
  }

  // 4. Medications.
  if (medications.length > 0) {
    lines.push("");
    lines.push("### Medications on file");
    lines.push("");

    for (const medication of medications.slice(0, 6)) {
      const details = [
        medication.dosage,
        medication.frequency,
        medication.reportDate,
        medication.active ? "active" : "completed",
      ]
        .filter(Boolean)
        .join(" · ");
      lines.push(`- **${medication.drugName}** — ${details}`);
    }
  }

  // 5. Deduplicated follow-up tests from the KB slices.
  const followUpTests = Array.from(
    new Set(
      prioritizedSlices.flatMap(
        (slice) =>
          selectGuidanceSlice(slice, null)?.followUpTests ?? [],
      ),
    ),
  ).slice(0, 8);

  if (followUpTests.length > 0) {
    lines.push("");
    lines.push("### Recommended follow-up tests");
    lines.push(...followUpTests.map((test) => `- ${test}`));
  }

  lines.push("");
  lines.push("---");
  lines.push(`_${CHAT_SAFETY_FOOTER}_`);

  return lines.join("\n");
}
