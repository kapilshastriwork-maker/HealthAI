import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/metabolic/glucose_hba1c.ts";

export const glucoseHba1cTopics: ClinicalTopicEntry[] = [
  {
    id: "fasting_glucose",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "metabolic",
    panelDisplayName: "Metabolic & Glycemic Panel",
    displayName: "Fasting Blood Glucose",
    sourceFile: SOURCE_FILE,
    aliases: [
      "fasting blood sugar",
      "fbs",
      "fasting glucose",
      "blood glucose fasting",
      "glucose fasting",
    ],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 18.0182 },
    },
    referenceRanges: {
      default: { min: 70, max: 99 },
      displayLabel: "Fasting (8–12 hours without calories)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low fasting glucose (hypoglycemia) may follow prolonged fasting, diabetes medicines such as insulin or sulfonylureas, alcohol without food, or less commonly adrenal, pituitary, or liver disease.",
        commonSymptoms: [
          "Shakiness or tremors",
          "Cold sweats",
          "Palpitations",
          "Sudden hunger",
          "Dizziness or light-headedness",
          "Irritability or confusion",
          "Blurred vision",
          "Fainting or seizure in severe cases",
        ],
        dietSuggestions: [
          "If you take glucose-lowering medicines, carry a fast-acting carbohydrate such as glucose tablets or fruit juice for symptoms",
          "Eat regular balanced meals with complex carbohydrates, protein, and fiber",
          "Avoid skipping meals and avoid alcohol on an empty stomach",
          "Follow your clinician's or dietitian's individualized meal plan",
        ],
        lifestyleSuggestions: [
          "Monitor blood glucose if you use insulin or sulfonylureas",
          "Review medicine timing and doses with your clinician",
          "Avoid intense exercise without adequate fuel, especially if on glucose-lowering therapy",
          "Wear a medical ID if you have recurrent hypoglycemia",
        ],
        avoidList: [
          "Skipping meals or prolonged fasting without medical supervision",
          "Alcohol without food",
          "Self-adjusting insulin or sulfonylurea doses",
          "Driving or operating machinery while symptomatic",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Glucose",
          "HbA1c",
          "Review of diabetes medicines",
          "Liver and Kidney Function Tests",
          "Cortisol / Insulin assessment if unexplained and recurrent",
        ],
      },
      whenHigh: {
        summary:
          "High fasting glucose may indicate prediabetes or diabetes, or transiently reflect stress, infection, steroid use, or poor sleep. A single value is not a diagnosis — confirmation with a repeat test or HbA1c is needed.",
        commonSymptoms: [
          "Increased thirst",
          "Frequent urination, especially at night",
          "Fatigue and low energy",
          "Blurred vision",
          "Slow-healing wounds",
          "Unexplained weight loss",
          "Recurrent infections",
        ],
        dietSuggestions: [
          "Cut back on sugary drinks, fruit juices, sweets, and refined flour snacks",
          "Choose whole grains, millets, legumes, and fiber-rich vegetables",
          "Use the plate method: half non-starchy vegetables, a quarter lean protein, a quarter whole grains",
          "Include healthy fats such as nuts, seeds, and olive oil in moderation",
          "Limit late-night heavy meals and keep regular meal timing",
        ],
        lifestyleSuggestions: [
          "Take a 15-minute brisk walk after meals, especially dinner",
          "Aim for at least 150 minutes of moderate activity per week plus 2 days of strength work",
          "Target 7–9 hours of sleep and manage stress",
          "Work toward gradual weight loss of 5–7% if overweight",
        ],
        avoidList: [
          "Sugar-sweetened beverages and packaged fruit juices",
          "Deep-fried and ultra-processed snacks",
          "Late-night heavy meals",
          "Smoking and sedentary days without movement breaks",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Glucose",
          "HbA1c",
          "2-hour Oral Glucose Tolerance Test (OGTT) if indicated",
          "Fasting Lipid Profile",
          "Blood Pressure and waist circumference",
          "Kidney and Liver Function Tests",
        ],
      },
      general: {
        summary:
          "Fasting glucose measures blood sugar after at least 8 hours without calories. It is interpreted alongside HbA1c, symptoms, medicines, and previous results to assess prediabetes or diabetes risk.",
        commonSymptoms: [],
        dietSuggestions: [
          "Choose high-fiber carbohydrates and avoid sugary drinks",
          "Take a short walk after meals",
        ],
        lifestyleSuggestions: [
          "Ensure an 8–12 hour fast before testing unless your clinician advises otherwise",
          "Repeat an abnormal result before making a diagnosis",
        ],
        avoidList: ["Smoking", "Late-night heavy eating"],
        recommendedFollowUpTests: ["HbA1c", "Repeat fasting glucose", "Lipid profile"],
      },
    },
    insightRules: [
      {
        id: "high_fasting_glucose_glycemic_confirm",
        title: "High Fasting Glucose — Confirm & Act Early",
        severity: "warning",
        checkupFrequency: "Repeat fasting glucose or HbA1c in 2–4 weeks; then every 3–6 months",
        targetAgeNote: "Adults 35+ or with family history, central obesity, or gestational diabetes history",
        matchMode: "all",
        clauses: [{ biomarker: { id: "fasting_glucose", status: ["High"] } }],
        prediction:
          "A fasting glucose above the normal range may represent prediabetes or diabetes, and even mild elevation raises long-term risk of Type 2 diabetes and cardiovascular disease. Acute stress, infection, steroids, or poor sleep can also raise a single reading.",
        actionPlan:
          "Confirm with a repeat fasting glucose or HbA1c. Cut back on sugary drinks and refined carbohydrates, take a 15-minute walk after meals, work toward gradual weight management, and seek timely review if values are markedly elevated or you have excessive thirst, urination, or weight loss.",
        evidenceLabels: ["Fasting Glucose High", "Glycemic screening", "Prediabetes/diabetes risk"],
      },
      {
        id: "low_fasting_glucose_hypoglycemia_precaution",
        title: "Low Fasting Glucose — Hypoglycemia Precaution",
        severity: "warning",
        checkupFrequency: "Review medicines and repeat fasting glucose within 1–2 weeks",
        matchMode: "all",
        clauses: [{ biomarker: { id: "fasting_glucose", status: ["Low"] } }],
        prediction:
          "Low fasting glucose can cause shakiness, sweating, confusion, or fainting, and may reflect prolonged fasting, alcohol, or glucose-lowering medicines that need dose review.",
        actionPlan:
          "If symptomatic, take fast-acting glucose and recheck; do not drive while symptomatic. Review insulin or sulfonylurea timing and doses with your clinician, avoid skipping meals or drinking alcohol without food, and repeat fasting glucose with HbA1c.",
        evidenceLabels: ["Fasting Glucose Low", "Hypoglycemia precaution"],
      },
    ],
    tags: ["fasting glucose", "fbs", "blood sugar", "prediabetes", "diabetes", "glycemic", "metabolic"],
  },
  {
    id: "hba1c",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "metabolic",
    panelDisplayName: "Metabolic & Glycemic Panel",
    displayName: "HbA1c (Glycated Hemoglobin)",
    sourceFile: SOURCE_FILE,
    aliases: [
      "hba1c",
      "glycated hemoglobin",
      "glycosylated hemoglobin",
      "glycated haemoglobin",
      "glycosylated haemoglobin",
      "hemoglobin a1c",
      "haemoglobin a1c",
      "a1c",
    ],
    canonicalUnit: "%",
    referenceRanges: {
      default: { min: 4.0, max: 5.6, criticalHigh: 6.5 },
      displayLabel: "NGSP % · 5.7–6.4% prediabetes range · ≥ 6.5% diabetes range (confirm)",
    },
    guidance: {
      whenLow: {
        summary:
          "A low HbA1c can reflect a genuinely low average glucose, or conditions that shorten red-cell survival or alter hemoglobin (hemolysis, recent blood loss or transfusion, pregnancy, some hemoglobin variants). Interpret with fasting glucose and CBC.",
        commonSymptoms: [
          "Often no symptoms",
          "Shakiness, sweating, or hunger if true hypoglycemia is present",
          "Fatigue or breathlessness if anemia coexists",
        ],
        dietSuggestions: [
          "Eat regular balanced meals; do not skip meals if you take glucose-lowering medicines",
          "Include complex carbohydrates, protein, and fiber",
          "Include iron-rich foods if anemia is also present",
        ],
        lifestyleSuggestions: [
          "Review diabetes medicines with your clinician if you are treated for diabetes",
          "Avoid alcohol on an empty stomach",
          "Repeat testing after recent illness, transfusion, or pregnancy",
        ],
        avoidList: [
          "Self-changing diabetes medicine doses",
          "Skipping meals",
          "Alcohol without food",
        ],
        recommendedFollowUpTests: [
          "Repeat HbA1c",
          "Fasting Glucose",
          "Complete Blood Count (CBC) with indices",
          "Reticulocyte Count",
          "Hemoglobin variant evaluation if results are discordant",
        ],
      },
      whenHigh: {
        summary:
          "HbA1c reflects average blood glucose over the previous 2–3 months. Values from 5.7–6.4% fall in the prediabetes range, and values of 6.5% or higher are in the diabetes range and require confirmation. Higher values mean greater exposure to glucose-related complications.",
        commonSymptoms: [
          "Increased thirst",
          "Frequent urination, especially at night",
          "Persistent fatigue",
          "Blurred vision",
          "Slow-healing wounds",
          "Unexplained weight loss",
          "Recurrent infections",
          "Many people with prediabetes or early diabetes have no symptoms",
        ],
        dietSuggestions: [
          "Reduce sugary drinks, fruit juices, sweets, and refined-flour foods",
          "Use the plate method: half non-starchy vegetables, a quarter lean protein, a quarter whole grains or millets",
          "Choose high-fiber foods: legumes, whole grains, vegetables, nuts, and seeds",
          "Limit deep-fried and ultra-processed foods; prefer grilling, steaming, and sauteing",
          "Keep regular meal timing and avoid large late-night meals",
        ],
        lifestyleSuggestions: [
          "Take a 15-minute brisk walk after meals, especially after dinner, to blunt post-meal glucose spikes",
          "Aim for at least 150 minutes of moderate aerobic activity per week and 2 days of resistance training",
          "Target gradual weight loss of 5–7% if overweight, focusing on waist circumference as well as weight",
          "Sleep 7–9 hours and manage stress; poor sleep worsens insulin resistance",
          "Take prescribed glucose-lowering medicines consistently and monitor as advised",
        ],
        avoidList: [
          "Sugar-sweetened beverages and packaged fruit juices",
          "Sweets, pastries, and refined carbohydrates eaten alone",
          "Late-night heavy meals and prolonged sitting",
          "Deep-fried and highly processed foods",
          "Smoking",
        ],
        recommendedFollowUpTests: [
          "Repeat HbA1c every 3 months (quarterly) until at goal, then every 6 months",
          "Fasting Glucose",
          "Fasting Lipid Profile",
          "Blood Pressure and waist circumference",
          "Kidney Function (creatinine/eGFR, urine albumin-creatinine ratio)",
          "Dilated eye examination and foot examination",
        ],
      },
      general: {
        summary:
          "HbA1c measures the percentage of hemoglobin coated with glucose and reflects average blood sugar over 2–3 months. It does not replace daily glucose monitoring in people on insulin and can be misleading in anemia or hemoglobin variants.",
        commonSymptoms: [],
        dietSuggestions: [
          "Choose low-glycemic, fiber-rich carbohydrates and avoid sugary drinks",
          "Take a 15-minute walk after meals",
        ],
        lifestyleSuggestions: [
          "Repeat testing every 3–6 months depending on your risk",
          "Review results with your clinician alongside fasting glucose",
        ],
        avoidList: ["Smoking", "Sedentary lifestyle"],
        recommendedFollowUpTests: ["Fasting glucose", "Lipid profile", "Kidney function", "Eye examination"],
      },
    },
    insightRules: [
      {
        id: "hba1c_elevated_quarterly_retest",
        title: "Elevated HbA1c — Quarterly Retest & Glycemic Action",
        severity: "warning",
        checkupFrequency: "Every 3 months (quarterly) until at goal, then every 6 months",
        targetAgeNote: "Adults with prediabetes, diabetes, or metabolic risk factors",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hba1c", status: ["High", "Critical"] } }],
        prediction:
          "HbA1c above 5.6% reflects higher average blood glucose over the previous 2–3 months. Values from 5.7–6.4% indicate prediabetes and values of 6.5% or higher are in the diabetes range, increasing the long-term risk of eye, kidney, nerve, and heart complications.",
        actionPlan:
          "Follow a low-glycemic, fiber-rich plate; take a 15-minute walk after meals, especially dinner; cut back on sugary drinks and refined carbohydrates; and repeat HbA1c every 3 months (quarterly) until at goal. Discuss confirmation and a personalized treatment plan with your clinician.",
        evidenceLabels: ["HbA1c High", "Average glucose elevated", "Quarterly retest"],
      },
      {
        id: "hba1c_diabetes_range_prompt_review",
        title: "HbA1c in Diabetes Range — Prompt Confirmation",
        severity: "critical",
        checkupFrequency: "Repeat HbA1c or fasting glucose within 2–4 weeks for confirmation",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hba1c", status: ["Critical"] } }],
        prediction:
          "An HbA1c of 6.5% or higher is in the diabetes range and strongly predicts glucose-related complications if left unmanaged. Very high values with dehydration, vomiting, or confusion need urgent assessment.",
        actionPlan:
          "Arrange prompt medical review for confirmatory testing, blood pressure and lipid assessment, kidney and eye screening, and a treatment plan. Seek urgent care for persistent vomiting, confusion, rapid breathing, severe thirst, or dehydration.",
        evidenceLabels: ["HbA1c ≥ 6.5%", "Diabetes range", "Prompt confirmation"],
      },
      {
        id: "low_hba1c_discordance_review",
        title: "Low HbA1c — Check for Discordance or Altered Red Cells",
        severity: "preventive",
        checkupFrequency: "Repeat HbA1c with CBC and fasting glucose as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hba1c", status: ["Low"] } }],
        prediction:
          "Low HbA1c may simply reflect a low average glucose, or it may be falsely lowered by hemolysis, recent blood loss, pregnancy, or hemoglobin variants.",
        actionPlan:
          "Repeat HbA1c with fasting glucose and a CBC. If you take glucose-lowering medicines, review doses with your clinician to avoid hypoglycemia.",
        evidenceLabels: ["HbA1c Low", "Discordance review"],
      },
    ],
    tags: ["hba1c", "a1c", "glycated hemoglobin", "diabetes", "prediabetes", "glycemic", "metabolic"],
  },
];
