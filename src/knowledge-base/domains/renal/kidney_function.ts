import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/renal/kidney_function.ts";

const PANEL = "Kidney Function Panel (RFT)";

export const kidneyFunctionTopics: ClinicalTopicEntry[] = [
  {
    id: "creatinine",
    kind: "biomarker",
    domain: "renal",
    panelId: "kidney",
    panelDisplayName: PANEL,
    displayName: "Serum Creatinine",
    sourceFile: SOURCE_FILE,
    aliases: ["creatinine", "serum creatinine", "s. creatinine", "creat"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "umol/l": { factor: 0.01131 },
    },
    referenceRanges: {
      male: { min: 0.7, max: 1.3 },
      female: { min: 0.6, max: 1.1 },
      default: { min: 0.6, max: 1.3 },
      displayLabel: "Adult reference range (sex-specific)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low serum creatinine can reflect low muscle mass, pregnancy, malnutrition, or overhydration. It is usually interpreted with eGFR, urine output, and clinical context rather than treated on its own.",
        commonSymptoms: [
          "Often no symptoms",
          "Fatigue or weakness if malnutrition or chronic illness is present",
        ],
        dietSuggestions: [
          "Ensure adequate protein and calories from eggs, dairy, legumes, fish, or lean meat",
          "Eat regular balanced meals and avoid crash diets",
          "Hydrate according to thirst unless your clinician has set a fluid target",
        ],
        lifestyleSuggestions: [
          "Include gentle resistance exercise if appropriate to preserve muscle mass",
          "Review weight changes and muscle mass with your clinician",
        ],
        avoidList: [
          "Crash diets or severe calorie restriction",
          "Drinking excessive water beyond thirst without medical advice",
        ],
        recommendedFollowUpTests: [
          "Repeat Serum Creatinine with eGFR",
          "Urine Albumin-Creatinine Ratio",
          "Complete Blood Count (CBC)",
          "Electrolytes (sodium, potassium, bicarbonate)",
        ],
      },
      whenHigh: {
        summary:
          "High creatinine may reflect reduced kidney filtration, dehydration, urinary obstruction, a high-protein diet, creatine supplements, or certain medicines. An acute rise needs timely medical review to protect kidney function.",
        commonSymptoms: [
          "Reduced urine output or foamy urine",
          "Swelling of the legs, ankles, or face",
          "Fatigue and weakness",
          "Nausea, poor appetite, or metallic taste",
          "Shortness of breath or fluid weight gain",
          "Confusion or drowsiness in severe cases",
        ],
        dietSuggestions: [
          "Stay adequately hydrated unless your clinician has restricted fluids",
          "Limit excess salt, pickles, papad, packaged snacks, and processed foods",
          "Avoid high-protein fad diets and protein overload; ask about an individualized protein target if you have kidney disease",
          "If chronic kidney disease is present, follow clinician/dietitian advice on potassium and phosphate-rich foods",
        ],
        lifestyleSuggestions: [
          "Monitor blood pressure and blood glucose and keep them in target range",
          "Review all medicines, including NSAIDs, herbal products, and creatine supplements, with your clinician",
          "Repeat testing while well hydrated to distinguish dehydration from persistent kidney dysfunction",
          "Maintain regular moderate activity and avoid smoking",
        ],
        avoidList: [
          "Dehydration and prolonged fasting",
          "NSAIDs such as ibuprofen, naproxen, and diclofenac unless specifically prescribed",
          "Unverified kidney-detox remedies and herbal supplements",
          "High-salt processed foods and crash high-protein diets",
        ],
        recommendedFollowUpTests: [
          "Repeat Serum Creatinine with eGFR",
          "Urine Albumin-Creatinine Ratio (UACR)",
          "Urine Routine and Microscopy",
          "Electrolytes and Bicarbonate",
          "Kidney Ultrasound if obstruction or structural disease is suspected",
          "HbA1c and Blood Pressure if diabetes or hypertension is present",
        ],
      },
      general: {
        summary:
          "Creatinine is a muscle breakdown product cleared by the kidneys. It is used with age and sex to estimate eGFR, and is interpreted alongside urine albumin, blood pressure, and glucose.",
        commonSymptoms: [],
        dietSuggestions: [
          "Stay hydrated and limit excess salt and processed foods",
          "Choose balanced protein intake rather than very high-protein diets",
        ],
        lifestyleSuggestions: [
          "Avoid NSAIDs and nephrotoxic supplements unless prescribed",
          "Repeat kidney function tests if you were dehydrated or unwell",
        ],
        avoidList: ["Dehydration", "Self-medicating with NSAIDs", "Unverified detox products"],
        recommendedFollowUpTests: ["Serum Creatinine with eGFR", "Urine Albumin-Creatinine Ratio", "Blood pressure"],
      },
    },
    insightRules: [
      {
        id: "elevated_creatinine_kidney_review",
        title: "Elevated Creatinine — Kidney Function Review",
        severity: "warning",
        checkupFrequency: "Repeat kidney function tests within 1–2 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "creatinine", status: ["High"] } }],
        prediction:
          "Creatinine above the sex-specific reference range may signal reduced kidney filtration, dehydration, urinary obstruction, or a medicine/supplement effect. A rising trend over serial tests is more concerning than a single borderline value.",
        actionPlan:
          "Hydrate appropriately, avoid NSAIDs and unverified supplements, and repeat creatinine with eGFR, urine albumin-creatinine ratio, electrolytes, and urinalysis. Review blood pressure, glucose, and all medicines with your clinician; seek urgent care for reduced urine output, breathlessness, or swelling.",
        evidenceLabels: ["Creatinine High", "Kidney function review"],
      },
      {
        id: "low_creatinine_muscle_volume_context",
        title: "Low Creatinine — Muscle Mass or Hydration Context",
        severity: "preventive",
        checkupFrequency: "Repeat with eGFR only if persistent or symptomatic",
        matchMode: "all",
        clauses: [{ biomarker: { id: "creatinine", status: ["Low"] } }],
        prediction:
          "Low creatinine often reflects lower muscle mass, pregnancy, overhydration, or poor protein intake rather than kidney disease, and eGFR estimates can be less reliable at very low creatinine levels.",
        actionPlan:
          "Review protein intake, weight changes, and hydration with your clinician. If there is fatigue, swelling, or unintended weight loss, check eGFR, urine albumin, CBC, and electrolytes.",
        evidenceLabels: ["Creatinine Low", "Muscle/volume context"],
      },
      {
        id: "diabetes_elevated_creatinine_kidney_protection",
        title: "Diabetes with Elevated Creatinine — Kidney Protection Review",
        severity: "warning",
        checkupFrequency: "Review eGFR and urine albumin every 3–6 months",
        targetAgeNote: "Adults with diabetes and reduced kidney function",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "creatinine", status: ["High"] } },
          { profileCondition: "diabetes" },
        ],
        prediction:
          "Diabetes is a leading cause of chronic kidney disease. Elevated creatinine in a person with diabetes suggests kidney involvement and signals the need for tighter blood pressure, glucose, and albuminuria management to slow progression.",
        actionPlan:
          "Ask your clinician about eGFR, urine albumin-creatinine ratio, blood pressure targets, and kidney-protective diabetes therapy. Avoid NSAIDs, keep well hydrated, limit excess salt, and review all medicines and supplements for kidney safety.",
        evidenceLabels: ["Creatinine High", "Diabetes profile", "Diabetic kidney protection"],
      },
    ],
    tags: ["creatinine", "kidney", "renal", "egfr", "dehydration", "diabetes", "nephrology"],
  },
  {
    id: "urea",
    kind: "biomarker",
    domain: "renal",
    panelId: "kidney",
    panelDisplayName: PANEL,
    displayName: "Blood Urea",
    sourceFile: SOURCE_FILE,
    aliases: ["urea", "blood urea", "serum urea"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 6.006 },
    },
    referenceRanges: {
      default: { min: 15, max: 40 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "Low blood urea may reflect low protein intake, malnutrition, liver disease, overhydration, or pregnancy. It is interpreted with creatinine, liver function, and nutritional status.",
        commonSymptoms: [
          "Often no symptoms",
          "Fatigue or weakness if malnutrition or liver disease is present",
          "Swelling or abdominal fullness if liver disease is present",
        ],
        dietSuggestions: [
          "Ensure adequate protein and calories if intake has been poor",
          "Eat balanced meals with legumes, eggs, dairy, fish, or lean meat as tolerated",
          "Avoid excess alcohol",
        ],
        lifestyleSuggestions: [
          "Review diet, alcohol intake, and liver health with your clinician",
          "Avoid drinking excessive water beyond thirst without medical advice",
        ],
        avoidList: ["Crash diets", "Alcohol excess", "Unsupervised protein restriction"],
        recommendedFollowUpTests: [
          "Repeat Blood Urea with Serum Creatinine and eGFR",
          "Liver Function Tests",
          "Electrolytes",
          "Nutritional assessment if indicated",
        ],
      },
      whenHigh: {
        summary:
          "High blood urea can result from dehydration, a high-protein diet, gastrointestinal bleeding, infection, or reduced kidney function. Comparing urea with creatinine and the clinical picture helps identify whether the cause is pre-renal, renal, or post-renal.",
        commonSymptoms: [
          "Thirst and dry mouth",
          "Reduced urine output",
          "Fatigue and weakness",
          "Nausea or poor appetite",
          "Confusion or drowsiness in severe cases",
        ],
        dietSuggestions: [
          "Stay well hydrated unless your clinician has restricted fluids",
          "Limit excess salt and processed foods",
          "Avoid protein overload and crash high-protein diets; ask about an individualized protein target if you have kidney disease",
          "Eat regular, balanced meals rather than large protein-heavy meals",
        ],
        lifestyleSuggestions: [
          "Monitor blood pressure and blood glucose",
          "Avoid dehydration during heat, fever, vomiting, or diarrhea",
          "Review NSAIDs, diuretics, and supplements with your clinician",
        ],
        avoidList: [
          "Dehydration",
          "NSAIDs unless specifically prescribed",
          "High-protein supplements and fad diets",
          "Unverified kidney detox products",
        ],
        recommendedFollowUpTests: [
          "Repeat Blood Urea with Serum Creatinine and eGFR",
          "Electrolytes",
          "Urine Routine and Microscopy",
          "Complete Blood Count (CBC) if bleeding is suspected",
          "Kidney Ultrasound if obstruction is suspected",
        ],
      },
      general: {
        summary:
          "Blood urea is a nitrogen-containing waste product formed in the liver and excreted by the kidneys. It is interpreted with creatinine, hydration status, protein intake, and liver function.",
        commonSymptoms: [],
        dietSuggestions: ["Stay hydrated and avoid excess salt and protein overload"],
        lifestyleSuggestions: ["Repeat testing while well hydrated if the value is borderline"],
        avoidList: ["Dehydration", "Unverified detox supplements"],
        recommendedFollowUpTests: ["Blood Urea with Creatinine and eGFR", "Electrolytes"],
      },
    },
    insightRules: [
      {
        id: "elevated_urea_prerenal_kidney_review",
        title: "Elevated Blood Urea — Hydration & Kidney Review",
        severity: "warning",
        checkupFrequency: "Repeat urea, creatinine, and electrolytes in 1–2 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "urea", status: ["High"] } }],
        prediction:
          "High blood urea can follow dehydration, fever, gastrointestinal bleeding, a high-protein diet, or reduced kidney function. When urea rises disproportionately to creatinine, pre-renal causes such as dehydration or bleeding are more likely.",
        actionPlan:
          "Hydrate appropriately, avoid NSAIDs and high-protein supplements, and repeat urea with creatinine, eGFR, and electrolytes. Seek prompt care for vomiting, diarrhea, reduced urine output, or black stools.",
        evidenceLabels: ["Blood Urea High", "Hydration/kidney review"],
      },
      {
        id: "low_urea_nutrition_liver_context",
        title: "Low Blood Urea — Nutrition or Liver Context",
        severity: "preventive",
        checkupFrequency: "Repeat with liver function and creatinine only if persistent",
        matchMode: "all",
        clauses: [{ biomarker: { id: "urea", status: ["Low"] } }],
        prediction:
          "Low blood urea is often due to low protein intake, overhydration, pregnancy, or liver disease rather than kidney disease.",
        actionPlan:
          "Review protein intake, hydration, and liver health with your clinician. If fatigue, swelling, or poor intake is present, check liver function tests, creatinine/eGFR, and electrolytes.",
        evidenceLabels: ["Blood Urea Low", "Nutrition/liver context"],
      },
    ],
    tags: ["urea", "blood urea", "kidney", "renal", "hydration", "liver", "protein"],
  },
  {
    id: "uric_acid",
    kind: "biomarker",
    domain: "renal",
    panelId: "kidney",
    panelDisplayName: PANEL,
    displayName: "Serum Uric Acid",
    sourceFile: SOURCE_FILE,
    aliases: ["uric acid", "serum uric acid", "s. uric acid", "urate"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "umol/l": { factor: 0.01681 },
    },
    referenceRanges: {
      male: { min: 3.5, max: 7.2 },
      female: { min: 2.6, max: 6.0 },
      default: { min: 3.5, max: 7.2 },
      displayLabel: "Adult reference range (sex-specific)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low uric acid is usually not concerning and may follow a low-purine diet, certain medicines, or SIADH. Rarely it reflects liver or kidney tubular disorders, so it is interpreted with the clinical picture.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: [
          "Maintain balanced protein intake without unnecessary purine restriction",
          "Eat regular meals with vegetables, whole grains, and adequate fluids",
        ],
        lifestyleSuggestions: [
          "Review medicines and supplements with your clinician",
          "Repeat testing only if persistent or if symptoms are present",
        ],
        avoidList: ["Unnecessary self-supplements", "Excess alcohol"],
        recommendedFollowUpTests: [
          "Repeat Serum Uric Acid if persistent",
          "Kidney and Liver Function Tests if clinically indicated",
        ],
      },
      whenHigh: {
        summary:
          "High uric acid (hyperuricemia) increases the risk of gout and uric acid kidney stones and is associated with metabolic syndrome, kidney disease, high-purine diets, alcohol, and sugary drinks.",
        commonSymptoms: [
          "Often no symptoms",
          "Sudden severe pain, redness, and swelling of the big toe or other joints (gout)",
          "Flank pain, blood in urine, or gravel-like stones (kidney stones)",
          "Firm bumps around joints in chronic gout (tophi)",
        ],
        dietSuggestions: [
          "Drink 2–3 liters of water daily unless your clinician has restricted fluids",
          "Limit purine-rich organ meats, red meat, shellfish, sardines, and anchovies",
          "Avoid alcohol, especially beer, and sugar-sweetened drinks/fructose-rich juices",
          "Choose low-fat dairy, vegetables, whole grains, and cherries; coffee in moderation may be suitable",
        ],
        lifestyleSuggestions: [
          "Work toward gradual weight management and avoid crash fasting",
          "Exercise regularly at moderate intensity and stay hydrated",
          "Control blood pressure, glucose, and lipids",
          "Review diuretics and other medicines that raise uric acid with your clinician",
        ],
        avoidList: [
          "Organ meats, excessive red meat, and shellfish",
          "Beer, spirits, and sugary/fructose-sweetened drinks",
          "Dehydration and crash fasting",
          "Self-starting uric-acid-lowering medicines without medical advice",
        ],
        recommendedFollowUpTests: [
          "Repeat Serum Uric Acid",
          "Kidney Function (creatinine/eGFR)",
          "Urine Routine and Microscopy",
          "Blood Pressure, HbA1c, and Lipid Profile",
          "Joint fluid analysis if acute gout is suspected",
        ],
      },
      general: {
        summary:
          "Uric acid is a waste product of purine metabolism excreted by the kidneys. Levels are influenced by genetics, diet, alcohol, kidney function, and medicines; most people with a high value never develop gout.",
        commonSymptoms: [],
        dietSuggestions: ["Stay hydrated and limit beer, sugary drinks, and purine-heavy meats"],
        lifestyleSuggestions: ["Maintain a healthy weight and avoid dehydration or crash diets"],
        avoidList: ["Dehydration", "Beer and sugary drinks"],
        recommendedFollowUpTests: ["Repeat uric acid", "Kidney function", "Blood pressure and metabolic panel"],
      },
    },
    insightRules: [
      {
        id: "hyperuricemia_gout_stone_risk",
        title: "High Uric Acid — Gout & Kidney Stone Risk",
        severity: "warning",
        checkupFrequency: "Repeat uric acid and kidney function in 3 months or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "uric_acid", status: ["High"] } }],
        prediction:
          "Uric acid above the sex-specific reference range increases the risk of gout flares and uric acid kidney stones, especially with dehydration, alcohol, high-purine foods, or reduced kidney function.",
        actionPlan:
          "Hydrate well, limit organ meats, shellfish, beer, and sugary drinks, and avoid crash fasting. Review kidney function and medicines with your clinician, and seek prompt care for a hot swollen joint or flank pain with blood in urine.",
        evidenceLabels: ["Uric Acid High", "Gout/stones risk"],
      },
      {
        id: "hyperuricemia_overweight_metabolic_risk",
        title: "High Uric Acid with Overweight — Metabolic Overlap",
        severity: "warning",
        checkupFrequency: "Review weight, blood pressure, HbA1c, and lipids every 3–6 months",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "uric_acid", status: ["High"] } },
          { bmiMin: 25 },
        ],
        prediction:
          "High uric acid combined with overweight or obesity frequently clusters with insulin resistance, fatty liver, hypertension, and dyslipidemia, raising combined cardiometabolic and gout risk.",
        actionPlan:
          "Pursue gradual weight reduction through portion balance and regular walking, cut sugary drinks and alcohol, hydrate well, and ask your clinician to check HbA1c, lipid profile, blood pressure, and liver function.",
        evidenceLabels: ["Uric Acid High", "BMI ≥ 25", "Metabolic overlap"],
      },
    ],
    tags: ["uric acid", "urate", "gout", "kidney stones", "purine", "metabolic", "renal"],
  },
];
