import { z } from "zod";

/* -------------------------------------------------------------------------- */
/*  Primitive vocabularies                                                     */
/* -------------------------------------------------------------------------- */

export const CLINICAL_DOMAINS = [
  "hematology",
  "metabolic",
  "ophthalmology",
  "respiratory",
  "renal",
  "hepatic",
] as const;

export const BIOMARKER_PANEL_IDS = [
  "cbc",
  "metabolic",
  "lipid",
  "kidney",
  "liver",
  "none",
] as const;

export const BIOMARKER_STATUSES = [
  "Low",
  "High",
  "Critical",
  "Normal",
] as const;

export const INSIGHT_SEVERITIES = [
  "critical",
  "warning",
  "preventive",
] as const;

export const RULE_MATCH_MODES = ["all", "any"] as const;

export const TOPIC_KINDS = ["biomarker", "condition_protocol"] as const;

export const clinicalDomainSchema = z.enum(CLINICAL_DOMAINS);
export const biomarkerPanelIdSchema = z.enum(BIOMARKER_PANEL_IDS);
export const biomarkerStatusSchema = z.enum(BIOMARKER_STATUSES);
export const insightSeveritySchema = z.enum(INSIGHT_SEVERITIES);
export const ruleMatchModeSchema = z.enum(RULE_MATCH_MODES);
export const topicKindSchema = z.enum(TOPIC_KINDS);

export type ClinicalDomain = z.infer<typeof clinicalDomainSchema>;
export type BiomarkerPanelId = z.infer<typeof biomarkerPanelIdSchema>;
export type BiomarkerStatus = z.infer<typeof biomarkerStatusSchema>;
export type InsightSeverity = z.infer<typeof insightSeveritySchema>;
export type RuleMatchMode = z.infer<typeof ruleMatchModeSchema>;
export type TopicKind = z.infer<typeof topicKindSchema>;

/* -------------------------------------------------------------------------- */
/*  Shared field validators                                                    */
/* -------------------------------------------------------------------------- */

const snakeCaseIdSchema = z
  .string()
  .trim()
  .min(1, "ID is required")
  .regex(
    /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/,
    "Use canonical lowercase snake_case (for example: hemoglobin or glaucoma_myopia_risk)",
  );

const profileConditionSchema = z
  .string()
  .trim()
  .min(1, "Profile condition is required")
  .regex(
    /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/,
    "Profile conditions must use lowercase snake_case (for example: high_myopia)",
  );

const nonEmptyTextSchema = z.string().trim().min(1, "Text cannot be empty");
const textListSchema = z.array(nonEmptyTextSchema);

/* -------------------------------------------------------------------------- */
/*  Units & reference ranges                                                   */
/* -------------------------------------------------------------------------- */

export const unitConversionRuleSchema = z.strictObject({
  factor: z.number().finite().positive("Conversion factor must be positive"),
  offset: z.number().finite().optional(),
  canonicalUnitDisplay: nonEmptyTextSchema.optional(),
});

export type UnitConversionRule = z.infer<typeof unitConversionRuleSchema>;

export const referenceRangeSchema = z
  .strictObject({
    min: z.number().finite(),
    max: z.number().finite(),
    criticalLow: z.number().finite().optional(),
    criticalHigh: z.number().finite().optional(),
  })
  .superRefine((range, ctx) => {
    if (range.min > range.max) {
      ctx.addIssue({
        code: "custom",
        message: `Reference range min (${range.min}) cannot exceed max (${range.max})`,
        path: ["min"],
      });
    }

    if (range.criticalLow !== undefined && range.criticalLow >= range.min) {
      ctx.addIssue({
        code: "custom",
        message: "criticalLow must be strictly below the normal minimum",
        path: ["criticalLow"],
      });
    }

    if (range.criticalHigh !== undefined && range.criticalHigh <= range.max) {
      ctx.addIssue({
        code: "custom",
        message: "criticalHigh must be strictly above the normal maximum",
        path: ["criticalHigh"],
      });
    }
  });

export type ReferenceRange = z.infer<typeof referenceRangeSchema>;

export const referenceRangesSchema = z.strictObject({
  male: referenceRangeSchema.optional(),
  female: referenceRangeSchema.optional(),
  default: referenceRangeSchema,
  displayLabel: nonEmptyTextSchema.optional(),
});

export type ReferenceRanges = z.infer<typeof referenceRangesSchema>;

/* -------------------------------------------------------------------------- */
/*  Clinical guidance                                                          */
/* -------------------------------------------------------------------------- */

export const guidanceBlockSchema = z.strictObject({
  summary: nonEmptyTextSchema.optional(),
  commonSymptoms: textListSchema,
  dietSuggestions: textListSchema,
  lifestyleSuggestions: textListSchema,
  avoidList: textListSchema,
  recommendedFollowUpTests: textListSchema,
});

export type GuidanceBlock = z.infer<typeof guidanceBlockSchema>;

export const topicGuidanceSchema = z
  .strictObject({
    whenLow: guidanceBlockSchema.optional(),
    whenHigh: guidanceBlockSchema.optional(),
    general: guidanceBlockSchema.optional(),
  })
  .superRefine((guidance, ctx) => {
    if (!guidance.whenLow && !guidance.whenHigh && !guidance.general) {
      ctx.addIssue({
        code: "custom",
        message:
          "At least one guidance block (whenLow, whenHigh, or general) is required",
        path: [],
      });
    }
  });

export type TopicGuidance = z.infer<typeof topicGuidanceSchema>;

/* -------------------------------------------------------------------------- */
/*  Predictive insight rules                                                   */
/* -------------------------------------------------------------------------- */

export const biomarkerConditionSchema = z.strictObject({
  id: snakeCaseIdSchema,
  status: z
    .array(biomarkerStatusSchema)
    .min(1, "At least one biomarker status is required"),
});

export type BiomarkerCondition = z.infer<typeof biomarkerConditionSchema>;

export interface RuleConditionClause {
  biomarker?: BiomarkerCondition;
  profileCondition?: string;
  ageMin?: number;
  ageMax?: number;
  bmiMin?: number;
  bmiMax?: number;
  /** Matches when the recorded myopia (in diopters) is at or below this value, e.g. -4.0. */
  myopiaDioptersMax?: number;
  /**
   * Optional nested OR-group. A clause matches when any nested clause matches;
   * its parent clause's own fields (if present) are still AND-ed. This lets a
   * rule express logic such as (high myopia OR hypermetropia) AND diabetes.
   */
  anyOf?: RuleConditionClause[];
}

export const ruleConditionClauseSchema: z.ZodType<RuleConditionClause> = z.lazy(
  () =>
    z
      .strictObject({
        biomarker: biomarkerConditionSchema.optional(),
        profileCondition: profileConditionSchema.optional(),
        ageMin: z.number().finite().min(0).max(130).optional(),
        ageMax: z.number().finite().min(0).max(130).optional(),
        bmiMin: z.number().finite().min(0).optional(),
        bmiMax: z.number().finite().min(0).optional(),
        myopiaDioptersMax: z.number().finite().max(0).optional(),
        anyOf: z.array(ruleConditionClauseSchema).min(1).optional(),
      })
      .superRefine((clause, ctx) => {
        const hasAnyCondition =
          clause.biomarker !== undefined ||
          clause.profileCondition !== undefined ||
          clause.ageMin !== undefined ||
          clause.ageMax !== undefined ||
          clause.bmiMin !== undefined ||
          clause.bmiMax !== undefined ||
          clause.myopiaDioptersMax !== undefined ||
          (clause.anyOf !== undefined && clause.anyOf.length > 0);

        if (!hasAnyCondition) {
          ctx.addIssue({
            code: "custom",
            message: "A rule clause must declare at least one condition",
            path: [],
          });
        }

        if (
          clause.ageMin !== undefined &&
          clause.ageMax !== undefined &&
          clause.ageMin > clause.ageMax
        ) {
          ctx.addIssue({
            code: "custom",
            message: "ageMin cannot exceed ageMax",
            path: ["ageMin"],
          });
        }

        if (
          clause.bmiMin !== undefined &&
          clause.bmiMax !== undefined &&
          clause.bmiMin > clause.bmiMax
        ) {
          ctx.addIssue({
            code: "custom",
            message: "bmiMin cannot exceed bmiMax",
            path: ["bmiMin"],
          });
        }
      }),
);

export const insightRuleSchema = z.strictObject({
  id: snakeCaseIdSchema,
  title: nonEmptyTextSchema,
  severity: insightSeveritySchema,
  targetAgeNote: nonEmptyTextSchema.optional(),
  checkupFrequency: nonEmptyTextSchema.optional(),
  matchMode: ruleMatchModeSchema,
  clauses: z
    .array(ruleConditionClauseSchema)
    .min(1, "An insight rule needs at least one trigger clause"),
  prediction: nonEmptyTextSchema,
  actionPlan: nonEmptyTextSchema,
  evidenceLabels: textListSchema,
});

export type InsightRule = z.infer<typeof insightRuleSchema>;

/* -------------------------------------------------------------------------- */
/*  Clinical topic entry                                                       */
/* -------------------------------------------------------------------------- */

const sourceFileSchema = z
  .string()
  .trim()
  .min(1)
  .regex(
    /^src\/knowledge-base\/domains\/[a-z0-9_]+\/[a-z0-9_]+\.ts$/,
    "sourceFile must be a relative path like src/knowledge-base/domains/hematology/hemoglobin_rbc.ts",
  );

export const clinicalTopicEntrySchema = z
  .strictObject({
    id: snakeCaseIdSchema,
    kind: topicKindSchema,
    domain: clinicalDomainSchema,
    panelId: biomarkerPanelIdSchema,
    panelDisplayName: nonEmptyTextSchema.optional(),
    displayName: nonEmptyTextSchema,
    sourceFile: sourceFileSchema,
    relatedProfileConditions: z.array(profileConditionSchema).min(1).optional(),
    aliases: z
      .array(nonEmptyTextSchema)
      .min(1, "At least one search/lab alias is required"),
    canonicalUnit: nonEmptyTextSchema.optional(),
    unitConversions: z
      .record(nonEmptyTextSchema, unitConversionRuleSchema)
      .optional(),
    referenceRanges: referenceRangesSchema.optional(),
    guidance: topicGuidanceSchema,
    insightRules: z.array(insightRuleSchema),
    tags: z.array(nonEmptyTextSchema).min(1, "At least one tag is required"),
  })
  .superRefine((topic, ctx) => {
    if (
      topic.unitConversions &&
      Object.keys(topic.unitConversions).length > 0 &&
      !topic.canonicalUnit
    ) {
      ctx.addIssue({
        code: "custom",
        message: "unitConversions require a canonicalUnit",
        path: ["canonicalUnit"],
      });
    }

    if (topic.kind === "biomarker" && !topic.canonicalUnit) {
      ctx.addIssue({
        code: "custom",
        message: "Biomarker topics must declare a canonicalUnit",
        path: ["canonicalUnit"],
      });
    }
  });

export type ClinicalTopicEntry = z.infer<typeof clinicalTopicEntrySchema>;

/** Input type accepted by `clinicalTopicEntrySchema.parse` (useful for authoring modules). */
export type ClinicalTopicEntryInput = z.input<typeof clinicalTopicEntrySchema>;
