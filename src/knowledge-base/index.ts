import { asthmaSinusTopics } from "./domains/respiratory/asthma_sinus";
import { glaucomaMyopiaTopics } from "./domains/ophthalmology/glaucoma_myopia";
import { glucoseHba1cTopics } from "./domains/metabolic/glucose_hba1c";
import { hemoglobinRbcTopics } from "./domains/hematology/hemoglobin_rbc";
import { kidneyFunctionTopics } from "./domains/renal/kidney_function";
import { lipidProfileTopics } from "./domains/metabolic/lipid_profile";
import { liverFunctionTopics } from "./domains/hepatic/liver_function";
import { bmiLifestyleTopics } from "./domains/metabolic/bmi_lifestyle";
import { plateletIndicesTopics } from "./domains/hematology/platelets_indices";
import { wbcDifferentialTopics } from "./domains/hematology/wbc_differential";
import {
  BIOMARKER_PANEL_IDS,
  CLINICAL_DOMAINS,
  clinicalTopicEntrySchema,
  type BiomarkerPanelId,
  type BiomarkerStatus,
  type ClinicalDomain,
  type ClinicalTopicEntry,
  type GuidanceBlock,
  type InsightRule,
  type RuleConditionClause,
  type TopicGuidance,
  type TopicKind,
} from "./schema";

export * from "./schema";

/* -------------------------------------------------------------------------- */
/*  Parsed knowledge base + module-load integrity checks                       */
/* -------------------------------------------------------------------------- */

const RAW_KB_TOPICS: ClinicalTopicEntry[] = [
  ...hemoglobinRbcTopics,
  ...wbcDifferentialTopics,
  ...plateletIndicesTopics,
  ...glucoseHba1cTopics,
  ...lipidProfileTopics,
  ...bmiLifestyleTopics,
  ...glaucomaMyopiaTopics,
  ...asthmaSinusTopics,
  ...kidneyFunctionTopics,
  ...liverFunctionTopics,
];

/**
 * Every topic is parsed through Zod when this module is imported, so an invalid
 * edit in any domain module fails fast instead of leaking bad clinical data.
 */
export const ALL_KB_TOPICS: ClinicalTopicEntry[] =
  clinicalTopicEntrySchema.array().parse(RAW_KB_TOPICS);

export const KB_BY_ID: Record<string, ClinicalTopicEntry> = Object.fromEntries(
  ALL_KB_TOPICS.map((topic) => [topic.id, topic]),
);

export const PANEL_ORDER: readonly BiomarkerPanelId[] = Object.freeze([
  ...BIOMARKER_PANEL_IDS,
]);

export const DOMAIN_ORDER: readonly ClinicalDomain[] = Object.freeze([
  ...CLINICAL_DOMAINS,
]);

export const DOMAIN_LABELS: Record<ClinicalDomain, string> = {
  hematology: "Hematology",
  metabolic: "Metabolic",
  ophthalmology: "Ophthalmology",
  respiratory: "Respiratory",
  renal: "Renal",
  hepatic: "Hepatic",
};

export const PANEL_LABELS: Record<BiomarkerPanelId, string> = {
  cbc: "Complete Blood Count (CBC)",
  metabolic: "Metabolic & Glycemic Panel",
  lipid: "Fasting Lipid Profile",
  kidney: "Kidney Function Panel (RFT)",
  liver: "Liver Function Tests (LFT)",
  none: "Condition Protocol",
};

/* -------------------------------------------------------------------------- */
/*  Text & unit normalization helpers                                          */
/* -------------------------------------------------------------------------- */

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
};

function stripBracketedContent(value: string): string {
  let current = value;
  let previous = "";

  while (current !== previous) {
    previous = current;
    current = current
      .replace(/\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\{[^}]*\}/g, " ");
  }

  return current;
}

/**
 * Normalize a lab name or alias: trim, lowercase, remove bracketed qualifiers,
 * strip punctuation, and collapse whitespace.
 */
export function normalizeAlias(raw: string): string {
  return stripBracketedContent(raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Normalize a unit for lookup: "g / L" → "g/l", "10^9 / L" → "10^9/l", "µmol/L" → "umol/l". */
export function normalizeUnit(rawUnit: string): string {
  return rawUnit
    .trim()
    .toLowerCase()
    .replace(/[µμ]/g, "u")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (digit) => SUPERSCRIPT_DIGITS[digit] ?? digit)
    .replace(/[×*]/g, "")
    .replace(/^x(?=10)/, "")
    .replace(/\s+/g, "");
}

function normalizeProfileCondition(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

/** Search-oriented normalization: lowercase, strip diacritics and punctuation, collapse spaces. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function foldSpelling(value: string): string {
  return value.replace(/ae/g, "e").replace(/oe/g, "e");
}

function tokenizeForMatch(normalized: string): string[] {
  return normalized
    .split(" ")
    .filter(Boolean)
    .map((token) =>
      token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token,
    );
}

function roundForPrecision(value: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return value;
  }

  return Number(value.toPrecision(12));
}

/* -------------------------------------------------------------------------- */
/*  Module-load validation                                                     */
/* -------------------------------------------------------------------------- */

function validateClauses(
  clauses: RuleConditionClause[],
  byId: Record<string, ClinicalTopicEntry>,
  context: string,
): void {
  for (const clause of clauses) {
    if (clause.biomarker) {
      const target = byId[clause.biomarker.id];

      if (!target) {
        throw new Error(
          `Insight rule "${context}" references unknown biomarker "${clause.biomarker.id}"`,
        );
      }

      if (target.kind !== "biomarker") {
        throw new Error(
          `Insight rule "${context}" references "${clause.biomarker.id}", which is not a biomarker topic`,
        );
      }
    }

    if (clause.anyOf) {
      validateClauses(clause.anyOf, byId, context);
    }
  }
}

function validateKnowledgeBase(topics: ClinicalTopicEntry[]): void {
  const byId: Record<string, ClinicalTopicEntry> = {};
  const ruleIds = new Set<string>();
  const aliasOwners = new Map<string, string>();

  for (const topic of topics) {
    if (byId[topic.id]) {
      throw new Error(`Duplicate knowledge base topic id: "${topic.id}"`);
    }

    byId[topic.id] = topic;
  }

  for (const topic of topics) {
    const aliasKeys = new Set(
      [topic.id, topic.displayName, ...topic.aliases]
        .map((value) => normalizeAlias(value))
        .filter(Boolean),
    );

    for (const key of aliasKeys) {
      const owner = aliasOwners.get(key);

      if (owner && owner !== topic.id) {
        throw new Error(
          `Knowledge base alias collision: "${key}" is claimed by both "${owner}" and "${topic.id}"`,
        );
      }

      aliasOwners.set(key, topic.id);
    }

    const seenUnits = new Set<string>();

    for (const rawKey of Object.keys(topic.unitConversions ?? {})) {
      const normalizedKey = normalizeUnit(rawKey);

      if (seenUnits.has(normalizedKey)) {
        throw new Error(
          `Topic "${topic.id}" defines duplicate unit conversion key "${rawKey}"`,
        );
      }

      seenUnits.add(normalizedKey);
    }

    for (const rule of topic.insightRules) {
      if (ruleIds.has(rule.id)) {
        throw new Error(`Duplicate insight rule id: "${rule.id}"`);
      }

      ruleIds.add(rule.id);
      validateClauses(rule.clauses, byId, `${topic.id}.${rule.id}`);
    }
  }
}

validateKnowledgeBase(ALL_KB_TOPICS);

/* -------------------------------------------------------------------------- */
/*  Statistics & panel helpers                                                 */
/* -------------------------------------------------------------------------- */

export const KB_STATS = Object.freeze({
  totalTopics: ALL_KB_TOPICS.length,
  biomarkers: ALL_KB_TOPICS.filter((topic) => topic.kind === "biomarker").length,
  conditionProtocols: ALL_KB_TOPICS.filter(
    (topic) => topic.kind === "condition_protocol",
  ).length,
  insightRules: ALL_KB_TOPICS.reduce(
    (total, topic) => total + topic.insightRules.length,
    0,
  ),
});

export function getTopicsForPanel(
  panelId: BiomarkerPanelId,
): ClinicalTopicEntry[] {
  return ALL_KB_TOPICS.filter((topic) => topic.panelId === panelId);
}

/* -------------------------------------------------------------------------- */
/*  Alias resolution                                                           */
/* -------------------------------------------------------------------------- */

interface AliasFallbackEntry {
  topic: ClinicalTopicEntry;
  order: number;
  aliasKeys: string[];
  aliasTokenLists: string[][];
}

const aliasExactMap = new Map<string, ClinicalTopicEntry>();
const aliasFoldedMap = new Map<string, ClinicalTopicEntry>();
const aliasFallbackEntries: AliasFallbackEntry[] = [];

for (const [order, topic] of ALL_KB_TOPICS.entries()) {
  const uniqueKeys = Array.from(
    new Set(
      [topic.id, topic.displayName, ...topic.aliases]
        .map((value) => normalizeAlias(value))
        .filter(Boolean),
    ),
  );

  for (const key of uniqueKeys) {
    if (!aliasExactMap.has(key)) {
      aliasExactMap.set(key, topic);
    }

    const folded = foldSpelling(key);
    if (!aliasFoldedMap.has(folded)) {
      aliasFoldedMap.set(folded, topic);
    }
  }

  aliasFallbackEntries.push({
    topic,
    order,
    aliasKeys: uniqueKeys,
    aliasTokenLists: uniqueKeys.map((key) =>
      tokenizeForMatch(foldSpelling(key)),
    ),
  });
}

/**
 * Resolve a raw lab name or user query to a knowledge base topic.
 * Exact id/displayName/alias matches win first, followed by a spelling-folded
 * exact pass and finally a longest token-phrase fallback (e.g. "Haemoglobin
 * (Cyanmethemoglobin)" or "LDL Cholesterol, Direct").
 */
export function resolveBiomarkerAlias(
  rawName: string,
): ClinicalTopicEntry | null {
  const normalized = normalizeAlias(rawName);
  if (!normalized) {
    return null;
  }

  const exact = aliasExactMap.get(normalized);
  if (exact) {
    return exact;
  }

  const folded = foldSpelling(normalized);
  const foldedExact = aliasFoldedMap.get(folded);
  if (foldedExact) {
    return foldedExact;
  }

  const rawTokens = tokenizeForMatch(folded);
  if (rawTokens.length === 0) {
    return null;
  }

  const paddedRaw = ` ${rawTokens.join(" ")} `;
  let best: { topic: ClinicalTopicEntry; score: number; order: number } | null =
    null;

  for (const entry of aliasFallbackEntries) {
    for (let index = 0; index < entry.aliasTokenLists.length; index += 1) {
      const aliasTokens = entry.aliasTokenLists[index];
      if (aliasTokens.length === 0) {
        continue;
      }

      const paddedAlias = ` ${aliasTokens.join(" ")} `;
      if (!paddedRaw.includes(paddedAlias)) {
        continue;
      }

      const score =
        aliasTokens.length * 100 + entry.aliasKeys[index].length;

      if (
        !best ||
        score > best.score ||
        (score === best.score && entry.order < best.order)
      ) {
        best = { topic: entry.topic, score, order: entry.order };
      }
    }
  }

  return best?.topic ?? null;
}

/* -------------------------------------------------------------------------- */
/*  Unit conversion                                                            */
/* -------------------------------------------------------------------------- */

export interface UnitConversionResult {
  value: number;
  unit: string;
  converted: boolean;
  originalValue: number;
  originalUnit: string;
  unitWarning?: string;
}

function getTopicOrThrow(topicId: string): ClinicalTopicEntry {
  const topic = KB_BY_ID[topicId];

  if (!topic) {
    throw new Error(`Unknown knowledge base topic: "${topicId}"`);
  }

  return topic;
}

/**
 * Convert a raw lab value to the topic's canonical unit using the topic's
 * declarative conversion table. Returns the original value with a warning when
 * the unit is missing from the table instead of guessing.
 */
export function convertToCanonicalUnit(
  topicId: string,
  rawValue: number,
  rawUnit?: string,
): UnitConversionResult {
  if (!Number.isFinite(rawValue)) {
    throw new RangeError("rawValue must be a finite number");
  }

  const topic = getTopicOrThrow(topicId);
  const trimmedUnit = rawUnit?.trim() ?? "";
  const canonicalUnit = topic.canonicalUnit;

  if (!canonicalUnit) {
    return {
      value: rawValue,
      unit: trimmedUnit,
      converted: false,
      originalValue: rawValue,
      originalUnit: trimmedUnit,
      unitWarning: `Topic "${topic.id}" does not define a canonical lab unit`,
    };
  }

  if (!trimmedUnit) {
    return {
      value: rawValue,
      unit: canonicalUnit,
      converted: false,
      originalValue: rawValue,
      originalUnit: "",
    };
  }

  const normalizedRawUnit = normalizeUnit(trimmedUnit);
  const normalizedCanonicalUnit = normalizeUnit(canonicalUnit);

  if (normalizedRawUnit === normalizedCanonicalUnit) {
    return {
      value: rawValue,
      unit: canonicalUnit,
      converted: false,
      originalValue: rawValue,
      originalUnit: trimmedUnit,
    };
  }

  const conversions = topic.unitConversions ?? {};
  const matchedEntry = Object.entries(conversions).find(
    ([unitKey]) => normalizeUnit(unitKey) === normalizedRawUnit,
  );

  if (!matchedEntry) {
    const acceptedUnits = [
      canonicalUnit,
      ...Object.keys(conversions),
    ].join(", ");

    return {
      value: rawValue,
      unit: canonicalUnit,
      converted: false,
      originalValue: rawValue,
      originalUnit: trimmedUnit,
      unitWarning: `Unrecognized unit "${trimmedUnit}" for ${topic.displayName}; expected one of: ${acceptedUnits}`,
    };
  }

  const [, rule] = matchedEntry;
  const convertedValue = roundForPrecision(
    rawValue * rule.factor + (rule.offset ?? 0),
  );

  return {
    value: convertedValue,
    unit: rule.canonicalUnitDisplay ?? canonicalUnit,
    converted: true,
    originalValue: rawValue,
    originalUnit: trimmedUnit,
  };
}

/* -------------------------------------------------------------------------- */
/*  Deterministic reference range evaluation                                   */
/* -------------------------------------------------------------------------- */

export type BiomarkerSex = "M" | "F" | "Other";

export interface BiomarkerFlagResult {
  flag: BiomarkerStatus;
  refMin: number;
  refMax: number;
  refDisplay: string;
}

function formatNumber(value: number): string {
  return String(Number(value.toFixed(6)));
}

function formatReferenceDisplay(
  min: number,
  max: number,
  unit?: string,
): string {
  const base = `${formatNumber(min)}–${formatNumber(max)}`;
  return unit ? `${base} ${unit}` : base;
}

/**
 * Deterministically flag a value against the sex-appropriate KB reference range.
 *
 * - Custom bounds (both `customMin` and `customMax`) take precedence when given.
 * - Critical thresholds are inclusive: `value <= criticalLow` or
 *   `value >= criticalHigh` → "Critical".
 * - Values below `min` → "Low"; above `max` → "High"; otherwise "Normal".
 */
export function evaluateBiomarkerFlag(
  topicId: string,
  value: number,
  sex?: BiomarkerSex,
  customMin?: number,
  customMax?: number,
): BiomarkerFlagResult {
  if (!Number.isFinite(value)) {
    throw new RangeError("value must be a finite number");
  }

  const topic = getTopicOrThrow(topicId);

  let min: number;
  let max: number;
  let criticalLow: number | undefined;
  let criticalHigh: number | undefined;

  const hasCustomMin = customMin !== undefined;
  const hasCustomMax = customMax !== undefined;

  if (hasCustomMin || hasCustomMax) {
    if (!hasCustomMin || !hasCustomMax) {
      throw new Error(
        `Both customMin and customMax are required when supplying a custom range for "${topicId}"`,
      );
    }

    if (!Number.isFinite(customMin) || !Number.isFinite(customMax)) {
      throw new RangeError("customMin and customMax must be finite numbers");
    }

    if (customMin > customMax) {
      throw new Error(
        `customMin (${customMin}) cannot exceed customMax (${customMax})`,
      );
    }

    min = customMin;
    max = customMax;
  } else {
    const ranges = topic.referenceRanges;

    if (!ranges) {
      throw new Error(
        `No reference range is defined for topic "${topicId}"; supply customMin and customMax`,
      );
    }

    const selectedRange =
      sex === "M"
        ? (ranges.male ?? ranges.default)
        : sex === "F"
          ? (ranges.female ?? ranges.default)
          : ranges.default;

    min = selectedRange.min;
    max = selectedRange.max;
    criticalLow = selectedRange.criticalLow;
    criticalHigh = selectedRange.criticalHigh;
  }

  let flag: BiomarkerStatus = "Normal";

  if (criticalLow !== undefined && value <= criticalLow) {
    flag = "Critical";
  } else if (criticalHigh !== undefined && value >= criticalHigh) {
    flag = "Critical";
  } else if (value < min) {
    flag = "Low";
  } else if (value > max) {
    flag = "High";
  }

  return {
    flag,
    refMin: min,
    refMax: max,
    refDisplay: formatReferenceDisplay(min, max, topic.canonicalUnit),
  };
}

/* -------------------------------------------------------------------------- */
/*  Search                                                                     */
/* -------------------------------------------------------------------------- */

interface SearchDocument {
  topic: ClinicalTopicEntry;
  order: number;
  nameText: string;
  exactKeys: Set<string>;
  allText: string;
}

function collectGuidanceText(guidance: TopicGuidance): string {
  const blocks: Array<GuidanceBlock | undefined> = [
    guidance.whenLow,
    guidance.whenHigh,
    guidance.general,
  ];

  return blocks
    .filter((block): block is GuidanceBlock => Boolean(block))
    .flatMap((block) => [
      block.summary ?? "",
      ...block.commonSymptoms,
      ...block.dietSuggestions,
      ...block.lifestyleSuggestions,
      ...block.avoidList,
      ...block.recommendedFollowUpTests,
    ])
    .join(" ");
}

function collectRuleText(rules: InsightRule[]): string {
  return rules
    .flatMap((rule) => [
      rule.title,
      rule.prediction,
      rule.actionPlan,
      rule.targetAgeNote ?? "",
      rule.checkupFrequency ?? "",
      ...rule.evidenceLabels,
    ])
    .join(" ");
}

const searchDocuments: SearchDocument[] = ALL_KB_TOPICS.map((topic, order) => {
  const exactKeys = new Set(
    [topic.id, topic.displayName, ...topic.aliases]
      .map((value) => normalizeSearchText(value))
      .filter(Boolean),
  );

  const nameText = normalizeSearchText(
    [
      topic.id,
      topic.displayName,
      ...topic.aliases,
      ...topic.tags,
      DOMAIN_LABELS[topic.domain],
      topic.panelDisplayName ?? "",
      ...(topic.relatedProfileConditions ?? []),
    ].join(" "),
  );

  const allText = normalizeSearchText(
    [
      nameText,
      collectGuidanceText(topic.guidance),
      collectRuleText(topic.insightRules),
    ].join(" "),
  );

  return { topic, order, nameText, exactKeys, allText };
});

function scoreSearchDocument(
  document: SearchDocument,
  query: string,
  tokens: string[],
  requireAllTokens: boolean,
): number {
  const tokenMatches = tokens.map((token) => document.allText.includes(token));

  if (requireAllTokens && !tokenMatches.every(Boolean)) {
    return -1;
  }

  if (!requireAllTokens && !tokenMatches.some(Boolean)) {
    return -1;
  }

  let score = 0;

  if (document.exactKeys.has(query)) {
    score += 150;
  }

  if (document.nameText.includes(query)) {
    score += 90;
  } else if (document.allText.includes(query)) {
    score += 55;
  }

  for (const token of tokens) {
    if (document.nameText.includes(token)) {
      score += 14;
    } else if (document.allText.includes(token)) {
      score += 5;
    }
  }

  score += tokens.length * 2;
  return score;
}

/**
 * Instant, deterministic search across names, aliases, tags, symptoms, diet
 * tips, lifestyle guidance, avoid lists, follow-up tests, and insight rules.
 * All query tokens are required when possible; partial matches are used only
 * as a fallback.
 */
export function searchKnowledgeBase(
  query: string,
  domainFilter: ClinicalDomain | "all" = "all",
): ClinicalTopicEntry[] {
  const candidates = searchDocuments.filter(
    (document) =>
      domainFilter === "all" || document.topic.domain === domainFilter,
  );

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return candidates.map((document) => document.topic);
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);

  const collectRanked = (requireAllTokens: boolean) =>
    candidates
      .map((document) => ({
        document,
        score: scoreSearchDocument(
          document,
          normalizedQuery,
          tokens,
          requireAllTokens,
        ),
      }))
      .filter((entry) => entry.score >= 0)
      .sort(
        (left, right) =>
          right.score - left.score ||
          left.document.order - right.document.order,
      );

  const allTokenResults = collectRanked(true);
  if (allTokenResults.length > 0) {
    // For multi-word queries, prefer topics that contain the full phrase (for
    // example "cold drinks" should surface the asthma/sinus protocol first
    // rather than every topic that mentions "cold" and "drinks" separately).
    if (tokens.length > 1) {
      const phraseMatches = allTokenResults.filter(
        ({ document }) =>
          document.nameText.includes(normalizedQuery) ||
          document.allText.includes(normalizedQuery),
      );

      if (phraseMatches.length > 0) {
        return phraseMatches.map((entry) => entry.document.topic);
      }
    }

    return allTokenResults.map((entry) => entry.document.topic);
  }

  return collectRanked(false).map((entry) => entry.document.topic);
}

/* -------------------------------------------------------------------------- */
/*  Compact prompt context for future Chat & Insights agents                   */
/* -------------------------------------------------------------------------- */

export interface KBContextGuidanceSlice {
  summary?: string;
  symptoms: string[];
  diet: string[];
  lifestyle: string[];
  avoidList: string[];
  followUpTests: string[];
}

export type KBContextRule = Pick<
  InsightRule,
  | "id"
  | "title"
  | "severity"
  | "targetAgeNote"
  | "checkupFrequency"
  | "matchMode"
  | "clauses"
  | "prediction"
  | "actionPlan"
  | "evidenceLabels"
>;

export interface KBContextSlice {
  topicId: string;
  displayName: string;
  kind: TopicKind;
  domain: ClinicalDomain;
  sourceFile: string;
  canonicalUnit?: string;
  guidance: {
    whenLow?: KBContextGuidanceSlice;
    whenHigh?: KBContextGuidanceSlice;
    general?: KBContextGuidanceSlice;
  };
  insightRules: KBContextRule[];
}

function toGuidanceSlice(block: GuidanceBlock): KBContextGuidanceSlice {
  return {
    ...(block.summary ? { summary: block.summary } : {}),
    symptoms: [...block.commonSymptoms],
    diet: [...block.dietSuggestions],
    lifestyle: [...block.lifestyleSuggestions],
    avoidList: [...block.avoidList],
    followUpTests: [...block.recommendedFollowUpTests],
  };
}

/**
 * Build compact guidance slices for requested topic IDs plus any condition
 * protocols whose `relatedProfileConditions` match the supplied profile.
 * Duplicate topics are removed while preserving order.
 */
export function getKBContextForPrompt(
  topicIds: string[],
  profileConditions: string[],
): KBContextSlice[] {
  const normalizedConditions = new Set(
    profileConditions.map(normalizeProfileCondition).filter(Boolean),
  );

  const selected: ClinicalTopicEntry[] = [];
  const seen = new Set<string>();

  for (const rawId of topicIds) {
    const id = rawId.trim();
    const topic = KB_BY_ID[id];

    if (topic && !seen.has(topic.id)) {
      selected.push(topic);
      seen.add(topic.id);
    }
  }

  for (const topic of ALL_KB_TOPICS) {
    if (seen.has(topic.id)) {
      continue;
    }

    const matchesProfile = (topic.relatedProfileConditions ?? []).some(
      (condition) => normalizedConditions.has(normalizeProfileCondition(condition)),
    );

    if (matchesProfile) {
      selected.push(topic);
      seen.add(topic.id);
    }
  }

  return selected.map((topic) => {
    const guidance: KBContextSlice["guidance"] = {};

    if (topic.guidance.whenLow) {
      guidance.whenLow = toGuidanceSlice(topic.guidance.whenLow);
    }

    if (topic.guidance.whenHigh) {
      guidance.whenHigh = toGuidanceSlice(topic.guidance.whenHigh);
    }

    if (topic.guidance.general) {
      guidance.general = toGuidanceSlice(topic.guidance.general);
    }

    return {
      topicId: topic.id,
      displayName: topic.displayName,
      kind: topic.kind,
      domain: topic.domain,
      sourceFile: topic.sourceFile,
      ...(topic.canonicalUnit ? { canonicalUnit: topic.canonicalUnit } : {}),
      guidance,
      insightRules: topic.insightRules.map((rule) => ({
        id: rule.id,
        title: rule.title,
        severity: rule.severity,
        ...(rule.targetAgeNote ? { targetAgeNote: rule.targetAgeNote } : {}),
        ...(rule.checkupFrequency
          ? { checkupFrequency: rule.checkupFrequency }
          : {}),
        matchMode: rule.matchMode,
        clauses: rule.clauses,
        prediction: rule.prediction,
        actionPlan: rule.actionPlan,
        evidenceLabels: [...rule.evidenceLabels],
      })),
    };
  });
}
