import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/hepatic/liver_function.ts";

const PANEL = "Liver Function Tests (LFT)";

export const liverFunctionTopics: ClinicalTopicEntry[] = [
  {
    id: "sgpt_alt",
    kind: "biomarker",
    domain: "hepatic",
    panelId: "liver",
    panelDisplayName: PANEL,
    displayName: "SGPT (ALT)",
    sourceFile: SOURCE_FILE,
    aliases: [
      "sgpt",
      "alt",
      "sgpt (alt)",
      "alanine aminotransferase",
      "alanine transaminase",
      "alt (sgpt)",
    ],
    canonicalUnit: "U/L",
    referenceRanges: {
      default: { min: 10, max: 40 },
      displayLabel: "Typical adult range; laboratory limits may vary",
    },
    guidance: {
      whenLow: {
        summary:
          "Low ALT is usually not clinically significant and can occur with normal variation or vitamin B6 deficiency. An isolated low value generally needs no treatment.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: [
          "Eat a balanced diet with vitamin B6 sources such as poultry, fish, chickpeas, potatoes, and bananas",
          "Maintain adequate protein and regular meals",
        ],
        lifestyleSuggestions: [
          "Repeat liver function tests only if persistent or if other liver markers are abnormal",
          "Limit alcohol",
        ],
        avoidList: ["Excess alcohol", "Unverified liver detox supplements"],
        recommendedFollowUpTests: [
          "Repeat Liver Function Tests if persistent or clinically indicated",
        ],
      },
      whenHigh: {
        summary:
          "ALT (SGPT) is a liver enzyme that rises when liver cells are stressed or injured. Common causes include metabolic fatty liver, alcohol use, viral hepatitis, medicines or supplements, and less often autoimmune or inherited liver disease. The degree and trend matter more than a single value.",
        commonSymptoms: [
          "Often no symptoms",
          "Fatigue or mild nausea",
          "Discomfort in the upper right abdomen",
          "Dark urine or yellowing of eyes/skin (jaundice — seek medical review)",
          "Poor appetite or unexplained weight loss",
        ],
        dietSuggestions: [
          "Limit or avoid alcohol completely until liver tests normalize",
          "Cut back on sugary drinks, fried foods, and ultra-processed snacks",
          "Follow a Mediterranean-style plate: vegetables, legumes, whole grains, nuts, olive oil, and lean protein",
          "Unsweetened coffee in moderation may be suitable if not contraindicated",
          "Work toward gradual 5–10% weight loss if overweight, avoiding crash diets",
        ],
        lifestyleSuggestions: [
          "Aim for 150 minutes/week of moderate activity and 2 days of strength work",
          "Review all prescription medicines, painkillers, herbal products, and bodybuilding supplements with your clinician",
          "Repeat liver tests after 4–12 weeks of consistent changes or as advised",
          "Ensure adequate sleep and manage stress",
        ],
        avoidList: [
          "Alcohol, including beer and cocktails",
          "High doses or frequent use of paracetamol without medical advice",
          "Anabolic steroids and unverified bodybuilding or 'liver detox' supplements",
          "Raw or undercooked shellfish",
          "Crash diets and prolonged fasting",
        ],
        recommendedFollowUpTests: [
          "Repeat Liver Function Tests (ALT, AST, ALP, bilirubin, albumin)",
          "Hepatitis B and Hepatitis C screening",
          "Abdominal Ultrasound if fatty liver is suspected",
          "HbA1c and Fasting Lipid Profile",
          "PT/INR if severe liver injury is suspected",
        ],
      },
      general: {
        summary:
          "ALT (SGPT) is one of the most liver-specific enzymes measured in a liver panel. It is interpreted alongside AST, ALP, bilirubin, albumin, and your medicines, alcohol use, and metabolic risk factors.",
        commonSymptoms: [],
        dietSuggestions: [
          "Limit alcohol, sugary drinks, and deep-fried foods",
          "Choose vegetables, whole grains, legumes, and lean protein",
        ],
        lifestyleSuggestions: [
          "Avoid unnecessary medicines and herbal supplements before repeat testing",
          "Share previous reports so the trend can be assessed",
        ],
        avoidList: ["Alcohol excess", "Unverified liver tonics"],
        recommendedFollowUpTests: ["Liver Function Tests", "Hepatitis B/C screening if elevated"],
      },
    },
    insightRules: [
      {
        id: "elevated_alt_liver_review",
        title: "Elevated ALT (SGPT) — Liver Cell Stress Review",
        severity: "warning",
        checkupFrequency: "Repeat Liver Function Tests in 4–12 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "sgpt_alt", status: ["High"] } }],
        prediction:
          "ALT above the reference range indicates liver-cell stress and may reflect fatty liver, alcohol, viral hepatitis, medicines, or supplements. Persistently rising values or values more than twice the upper limit deserve timely evaluation.",
        actionPlan:
          "Stop alcohol and unnecessary supplements, review all medicines with your clinician, and repeat a full liver panel with hepatitis B/C screening. Ask about abdominal ultrasound, HbA1c, and lipids if fatty liver is suspected; seek prompt care for jaundice, dark urine, or severe abdominal pain.",
        evidenceLabels: ["ALT (SGPT) High", "Hepatocellular stress"],
      },
      {
        id: "elevated_alt_overweight_fatty_liver_screen",
        title: "Elevated ALT with Overweight — Fatty Liver Screening",
        severity: "warning",
        checkupFrequency: "Review liver tests, weight, and waist circumference every 3–6 months",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "sgpt_alt", status: ["High"] } },
          { bmiMin: 25 },
        ],
        prediction:
          "Elevated ALT in a person with overweight or obesity commonly reflects metabolic dysfunction-associated fatty liver disease, which is linked to insulin resistance, dyslipidemia, and cardiovascular risk.",
        actionPlan:
          "Discuss abdominal ultrasound, HbA1c, and lipid profile with your clinician. Aim for gradual 5–10% weight loss through portion balance and regular walking, cut sugary drinks and alcohol, and recheck liver enzymes after 3 months.",
        evidenceLabels: ["ALT High", "BMI ≥ 25", "Fatty liver screening"],
      },
    ],
    tags: ["sgpt", "alt", "liver", "fatty liver", "hepatitis", "alcohol", "liver function"],
  },
  {
    id: "sgot_ast",
    kind: "biomarker",
    domain: "hepatic",
    panelId: "liver",
    panelDisplayName: PANEL,
    displayName: "SGOT (AST)",
    sourceFile: SOURCE_FILE,
    aliases: [
      "sgot",
      "ast",
      "sgot (ast)",
      "aspartate aminotransferase",
      "aspartate transaminase",
      "ast (sgot)",
    ],
    canonicalUnit: "U/L",
    referenceRanges: {
      default: { min: 10, max: 40 },
      displayLabel: "Typical adult range; laboratory limits may vary",
    },
    guidance: {
      whenLow: {
        summary:
          "Low AST is usually not clinically significant and may occur with normal variation or vitamin B6 deficiency. No specific treatment is needed for an isolated low value.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: [
          "Eat a balanced diet with vitamin B6 sources such as poultry, fish, chickpeas, potatoes, and bananas",
          "Maintain adequate protein and regular meals",
        ],
        lifestyleSuggestions: [
          "Repeat liver function tests only if persistent or if other liver markers are abnormal",
          "Limit alcohol",
        ],
        avoidList: ["Excess alcohol", "Unverified liver detox supplements"],
        recommendedFollowUpTests: [
          "Repeat Liver Function Tests if persistent or clinically indicated",
        ],
      },
      whenHigh: {
        summary:
          "AST (SGOT) is found in the liver, skeletal muscle, heart, and red blood cells. A high level can therefore come from liver injury, strenuous exercise or muscle injury, or hemolysis, and is interpreted with ALT, GGT, bilirubin, and creatine kinase (CK).",
        commonSymptoms: [
          "Often no symptoms",
          "Fatigue, nausea, or upper right abdominal discomfort if liver-related",
          "Yellow eyes or dark urine (jaundice — seek medical review)",
          "Muscle pain, weakness, or dark urine after intense exercise if muscle-related",
        ],
        dietSuggestions: [
          "Limit or avoid alcohol until liver tests normalize",
          "Reduce sugary drinks, deep-fried foods, and processed snacks",
          "Choose a Mediterranean-style plate with vegetables, legumes, whole grains, and lean protein",
          "Stay well hydrated",
        ],
        lifestyleSuggestions: [
          "Avoid strenuous or unaccustomed exercise for 48–72 hours before a repeat test",
          "Review statins, painkillers, herbal products, and bodybuilding supplements with your clinician",
          "Work toward gradual weight management if overweight",
          "Repeat liver tests after 4–12 weeks of consistent changes or as advised",
        ],
        avoidList: [
          "Alcohol",
          "Unverified bodybuilding or liver detox supplements",
          "Strenuous exercise immediately before repeat testing",
          "High-dose paracetamol without medical advice",
        ],
        recommendedFollowUpTests: [
          "Repeat Liver Function Tests with ALT, GGT, ALP, and bilirubin",
          "Creatine Kinase (CK) if muscle injury is suspected",
          "Hepatitis B and C screening",
          "Abdominal Ultrasound if liver disease is suspected",
        ],
      },
      general: {
        summary:
          "AST (SGOT) is an enzyme present in the liver and other tissues. Because it is less liver-specific than ALT, the AST/ALT ratio and additional tests help distinguish liver, muscle, and blood-related causes.",
        commonSymptoms: [],
        dietSuggestions: ["Limit alcohol and ultra-processed foods; eat a balanced, plant-forward diet"],
        lifestyleSuggestions: ["Avoid intense exercise before testing and review medicines with your clinician"],
        avoidList: ["Alcohol excess", "Unverified supplements"],
        recommendedFollowUpTests: ["Liver Function Tests", "Creatine Kinase if muscle source suspected"],
      },
    },
    insightRules: [
      {
        id: "elevated_ast_liver_muscle_review",
        title: "Elevated AST (SGOT) — Liver or Muscle Source Review",
        severity: "warning",
        checkupFrequency: "Repeat Liver Function Tests in 4–12 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "sgot_ast", status: ["High"] } }],
        prediction:
          "AST above the reference range can come from liver stress, alcohol, viral hepatitis, medicines, or muscle injury/hemolysis. The pattern alongside ALT, GGT, and CK helps identify the source.",
        actionPlan:
          "Avoid alcohol and strenuous exercise before repeating a full liver panel with ALT, GGT, ALP, and bilirubin; add CK if muscle injury is suspected. Review medicines and supplements with your clinician and seek prompt care for jaundice or severe abdominal pain.",
        evidenceLabels: ["AST (SGOT) High", "Liver/muscle review"],
      },
    ],
    tags: ["sgot", "ast", "liver", "muscle", "alcohol", "hepatitis", "liver function"],
  },
  {
    id: "total_bilirubin",
    kind: "biomarker",
    domain: "hepatic",
    panelId: "liver",
    panelDisplayName: PANEL,
    displayName: "Total Bilirubin",
    sourceFile: SOURCE_FILE,
    aliases: ["total bilirubin", "bilirubin total", "serum bilirubin", "bilirubin"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "umol/l": { factor: 0.05848 },
    },
    referenceRanges: {
      default: { min: 0.2, max: 1.2 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "Low total bilirubin is generally not clinically significant and needs no treatment in isolation. It is interpreted with other liver tests and the clinical picture.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: ["Eat a normal balanced diet with adequate protein and vegetables"],
        lifestyleSuggestions: ["No specific restriction is needed for an isolated low value"],
        avoidList: ["Unnecessary supplements"],
        recommendedFollowUpTests: [
          "No repeat needed unless other liver tests are abnormal",
        ],
      },
      whenHigh: {
        summary:
          "High bilirubin can be unconjugated (for example hemolysis or Gilbert syndrome) or conjugated (liver or bile-duct disease). New jaundice, dark urine, pale stools, fever, or abdominal pain needs prompt medical review.",
        commonSymptoms: [
          "Yellowing of the eyes or skin (jaundice)",
          "Dark, tea-colored urine",
          "Pale or clay-colored stools",
          "Itching",
          "Fatigue and nausea",
          "Pain or tenderness in the upper right abdomen",
          "Fever with jaundice (seek urgent care)",
        ],
        dietSuggestions: [
          "Stay well hydrated with water",
          "Eat small, frequent balanced meals rather than prolonged fasting, which can worsen Gilbert syndrome",
          "Avoid alcohol and fatty deep-fried meals",
          "Choose vegetables, whole grains, lean protein, and adequate calories",
        ],
        lifestyleSuggestions: [
          "Rest and avoid alcohol until evaluated",
          "Review all medicines, herbal products, and supplements with your clinician",
          "Seek urgent care for fever with jaundice, confusion, severe abdominal pain, or vomiting",
          "Repeat liver tests as advised rather than waiting for symptoms to worsen",
        ],
        avoidList: [
          "Alcohol",
          "Fatty fried and ultra-processed meals",
          "Unverified herbal liver tonics",
          "Prolonged fasting or crash diets",
        ],
        recommendedFollowUpTests: [
          "Repeat bilirubin (total and direct), ALT, AST, ALP, and GGT",
          "Complete Blood Count with reticulocyte count and LDH if hemolysis is suspected",
          "Hepatitis B and C serology",
          "Abdominal Ultrasound if conjugated hyperbilirubinemia or biliary obstruction is suspected",
        ],
      },
      general: {
        summary:
          "Bilirubin is a yellow pigment produced when red blood cells break down and cleared by the liver. Total bilirubin is interpreted with direct/conjugated bilirubin and other liver tests.",
        commonSymptoms: [],
        dietSuggestions: ["Eat regular balanced meals and avoid alcohol"],
        lifestyleSuggestions: ["Review medicines and supplements with your clinician if elevated"],
        avoidList: ["Alcohol excess", "Unverified liver detox products"],
        recommendedFollowUpTests: ["Fractionated bilirubin and full Liver Function Tests"],
      },
    },
    insightRules: [
      {
        id: "elevated_bilirubin_jaundice_evaluation",
        title: "Elevated Bilirubin — Jaundice Evaluation",
        severity: "warning",
        checkupFrequency: "Repeat fractionated bilirubin and liver panel within 1–2 weeks or sooner as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "total_bilirubin", status: ["High"] } }],
        prediction:
          "Bilirubin above the reference range can reflect increased red-cell breakdown, impaired liver processing (including Gilbert syndrome), or bile-duct obstruction. New jaundice with dark urine, pale stools, fever, or pain needs prompt assessment.",
        actionPlan:
          "Ask your clinician for fractionated bilirubin, ALT, AST, ALP, GGT, and a CBC with reticulocyte count. Avoid alcohol and fasting, review medicines/supplements, and seek urgent care for fever with jaundice, confusion, or severe abdominal pain.",
        evidenceLabels: ["Total Bilirubin High", "Jaundice evaluation"],
      },
      {
        id: "elevated_bilirubin_with_alt_high",
        title: "High Bilirubin with High ALT — Mixed Liver Pattern",
        severity: "warning",
        checkupFrequency: "Repeat Liver Function Tests in 1–2 weeks or as advised",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "total_bilirubin", status: ["High"] } },
          { biomarker: { id: "sgpt_alt", status: ["High"] } },
        ],
        prediction:
          "Raised bilirubin together with raised ALT suggests combined hepatocellular stress and impaired bilirubin handling, which can occur with viral hepatitis, alcohol-related liver injury, medicines, or metabolic fatty liver disease.",
        actionPlan:
          "Avoid alcohol and unnecessary medicines/supplements, and arrange prompt review with a full liver panel including PT/INR and hepatitis B/C screening. Seek urgent care for jaundice with confusion, bleeding, fever, or severe abdominal pain.",
        evidenceLabels: ["Total Bilirubin High", "ALT High", "Mixed liver pattern"],
      },
    ],
    tags: ["bilirubin", "jaundice", "liver", "gilbert", "hemolysis", "bile duct", "liver function"],
  },
  {
    id: "albumin",
    kind: "biomarker",
    domain: "hepatic",
    panelId: "liver",
    panelDisplayName: PANEL,
    displayName: "Serum Albumin",
    sourceFile: SOURCE_FILE,
    aliases: ["albumin", "serum albumin", "s. albumin"],
    canonicalUnit: "g/dL",
    unitConversions: {
      "g/l": { factor: 0.1 },
    },
    referenceRanges: {
      default: { min: 3.5, max: 5.2 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "Albumin is the main protein made by the liver and helps hold fluid inside blood vessels. Low albumin can reflect malnutrition, chronic inflammation, liver disease, kidney protein loss, or malabsorption, and is interpreted with liver and kidney tests.",
        commonSymptoms: [
          "Swelling of the legs, ankles, face, or abdomen",
          "Fatigue and muscle wasting",
          "Poor wound healing",
          "Frequent infections",
          "Reduced appetite or unintended weight loss",
        ],
        dietSuggestions: [
          "Ensure adequate protein from eggs, dairy, legumes, fish, or lean meat as tolerated",
          "Take small, frequent, calorie-adequate meals if appetite is poor",
          "Ask about a dietitian plan if liver or kidney disease is present",
          "Limit excess salt if swelling is present",
        ],
        lifestyleSuggestions: [
          "Monitor weight and leg/abdominal swelling daily or weekly",
          "Avoid crash diets and prolonged fasting",
          "Review all medicines and supplements with your clinician",
        ],
        avoidList: [
          "Severe protein restriction without dietitian supervision",
          "Alcohol",
          "Unverified protein powders or liver detox products",
          "High-salt processed foods when swelling is present",
        ],
        recommendedFollowUpTests: [
          "Repeat Serum Albumin with Total Protein",
          "Liver Function Tests",
          "Kidney Function and Urine Albumin/Protein",
          "C-Reactive Protein (CRP)",
          "Iron studies and nutritional assessment",
        ],
      },
      whenHigh: {
        summary:
          "High albumin is usually caused by dehydration or hemoconcentration and rarely indicates disease. Repeating the test after normal hydration helps confirm a normal level.",
        commonSymptoms: [
          "Thirst or dry mouth",
          "Reduced urine output if dehydrated",
          "Often no symptoms",
        ],
        dietSuggestions: [
          "Drink water regularly unless your clinician has restricted fluids",
          "Limit alcohol",
        ],
        lifestyleSuggestions: [
          "Hydrate well and repeat the test if asymptomatic",
          "Review fluid intake during heat or illness",
        ],
        avoidList: ["Dehydration", "Excess alcohol"],
        recommendedFollowUpTests: [
          "Repeat Serum Albumin and Total Protein after hydration",
          "Complete Blood Count if polycythemia is suspected",
        ],
      },
      general: {
        summary:
          "Albumin is produced by the liver and maintains oncotic pressure in the bloodstream. It is a general marker of nutrition and inflammation and is interpreted with total protein, liver tests, kidney function, and urine protein.",
        commonSymptoms: [],
        dietSuggestions: ["Eat adequate protein and calories; limit excess salt"],
        lifestyleSuggestions: ["Review swelling, weight changes, and urine changes with your clinician"],
        avoidList: ["Alcohol excess", "Unverified protein supplements"],
        recommendedFollowUpTests: ["Serum Albumin with Total Protein", "Liver and Kidney Function Tests"],
      },
    },
    insightRules: [
      {
        id: "low_albumin_nutrition_inflammation_review",
        title: "Low Albumin — Nutrition, Liver & Inflammation Review",
        severity: "warning",
        checkupFrequency: "Repeat albumin, liver, and kidney tests in 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "albumin", status: ["Low"] } }],
        prediction:
          "Low albumin can reflect poor protein intake, chronic inflammation, liver synthetic dysfunction, or protein loss through the kidneys or gut. It is associated with swelling, poorer wound healing, and higher complication risk when persistent.",
        actionPlan:
          "Ask your clinician for total protein, liver function tests, kidney function, urine albumin/protein, and CRP. Ensure adequate protein and calories, limit excess salt if swelling is present, avoid alcohol, and seek review for increasing abdominal swelling or breathlessness.",
        evidenceLabels: ["Albumin Low", "Nutrition/inflammation review"],
      },
      {
        id: "high_albumin_dehydration_context",
        title: "High Albumin — Hydration Context",
        severity: "preventive",
        checkupFrequency: "Repeat albumin after normal hydration",
        matchMode: "all",
        clauses: [{ biomarker: { id: "albumin", status: ["High"] } }],
        prediction:
          "High albumin most often reflects dehydration or hemoconcentration rather than a primary disease, and usually normalizes with adequate fluid intake.",
        actionPlan:
          "Hydrate with water unless fluids are restricted and repeat the test. If it remains high, discuss fluid status and a CBC with your clinician.",
        evidenceLabels: ["Albumin High", "Hydration context"],
      },
    ],
    tags: ["albumin", "protein", "liver", "nutrition", "inflammation", "swelling", "liver function"],
  },
];
