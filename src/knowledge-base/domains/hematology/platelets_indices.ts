import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/hematology/platelets_indices.ts";

const PANEL = "Complete Blood Count (CBC)";

export const plateletIndicesTopics: ClinicalTopicEntry[] = [
  {
    id: "platelet_count",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Platelet Count",
    sourceFile: SOURCE_FILE,
    aliases: ["platelets", "platelet count", "plt", "thrombocyte count"],
    canonicalUnit: "/uL",
    unitConversions: {
      "10^9/l": { factor: 1000, canonicalUnitDisplay: "/uL" },
      "10^3/ul": { factor: 1000 },
      "lakhs/cumm": { factor: 100000 },
      "lacs/cumm": { factor: 100000 },
      "/cumm": { factor: 1 },
    },
    referenceRanges: {
      default: { min: 150000, max: 410000 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "A low platelet count (thrombocytopenia) reduces the blood's clotting capacity. Causes include viral infections such as dengue, certain medicines, liver disease, autoimmune conditions, heavy alcohol use, and bone-marrow disorders. In dengue, platelets may fall during the critical phase and recover gradually.",
        commonSymptoms: [
          "Easy bruising or tiny red/purple spots (petechiae) on the skin",
          "Nosebleeds or bleeding gums",
          "Prolonged bleeding from minor cuts",
          "Heavy or prolonged menstrual bleeding",
          "Blood in urine or stool, or black tarry stools",
          "Severe headache, persistent vomiting, or severe abdominal pain in dengue — seek urgent care",
          "Fatigue or weakness",
        ],
        dietSuggestions: [
          "Stay well hydrated with water, oral rehydration solution, and fresh coconut water if advised",
          "Eat soft, easily digestible foods such as dal, khichdi, porridge, and well-cooked vegetables",
          "Include vitamin-rich fruits such as papaya, pomegranate, kiwi, and citrus unless restricted by your clinician",
          "Take small frequent meals and maintain adequate protein with lentils, eggs, or lean meat",
        ],
        lifestyleSuggestions: [
          "Use a soft toothbrush and avoid contact sports or activities with injury risk",
          "Watch for bleeding gums, petechiae, black stools, or heavy bleeding and report them promptly",
          "In dengue-endemic areas, use mosquito repellents and eliminate standing water around the home",
          "Follow your clinician's advice on platelet monitoring intervals during dengue or other viral illness",
        ],
        avoidList: [
          "Aspirin, ibuprofen, naproxen, and other NSAIDs unless specifically prescribed",
          "Alcohol, which can worsen liver-related platelet problems",
          "Hard or sharp foods that may injure the mouth or gums when counts are very low",
          "Self-medicating with platelet-boosting tonics or unverified remedies",
          "Strenuous exercise or contact sports when platelets are low",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with platelet count repeat",
          "Peripheral Blood Smear",
          "Dengue NS1 Antigen / IgM-IgG if fever is present",
          "Liver Function Tests (LFT)",
          "Coagulation Profile (PT/INR, aPTT) if bleeding",
          "Vitamin B12 and Folate if chronic",
        ],
      },
      whenHigh: {
        summary:
          "A high platelet count (thrombocytosis) is often reactive — from infection, inflammation, iron deficiency, surgery, or stress — and less commonly a primary bone-marrow disorder. Persistent counts above 450,000/µL deserve review.",
        commonSymptoms: [
          "Often asymptomatic",
          "Headache or dizziness",
          "Tingling, burning, or redness in the hands and feet",
          "Easy bruising or bleeding in some cases",
          "Visual changes or chest discomfort (seek urgent care)",
        ],
        dietSuggestions: [
          "Stay well hydrated with water",
          "Choose anti-inflammatory whole foods: vegetables, fruits, whole grains, and lean protein",
          "Limit alcohol and sugary drinks",
          "Include iron-rich foods only if iron deficiency has been confirmed",
        ],
        lifestyleSuggestions: [
          "Stop smoking and avoid secondhand smoke",
          "Stay physically active at a moderate level as advised",
          "Repeat the CBC after any acute infection or inflammation resolves",
          "Report persistent headache, visual symptoms, or chest discomfort promptly",
        ],
        avoidList: [
          "Smoking",
          "Dehydration",
          "Iron supplements without confirming deficiency",
          "Aspirin or NSAIDs unless prescribed by your clinician",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with platelet count repeat",
          "C-Reactive Protein (CRP) and ESR",
          "Iron studies (serum ferritin)",
          "Peripheral Blood Smear",
          "JAK2 / MPL / CALR testing if elevation persists or primary thrombocytosis is suspected",
        ],
      },
      general: {
        summary:
          "Platelets are cell fragments that help blood clot. Counts are interpreted with fever, bleeding symptoms, medicines, liver health, and previous trends. In dengue-endemic regions, a falling platelet count with warning signs needs urgent medical review.",
        commonSymptoms: [
          "Bleeding or bruising when platelets are low",
          "Tingling or clotting symptoms when platelets are markedly high",
        ],
        dietSuggestions: [
          "Stay hydrated and eat balanced, nutrient-rich meals",
          "Use soft, fresh foods if gums are bleeding",
        ],
        lifestyleSuggestions: [
          "Avoid NSAIDs when platelets are low unless prescribed",
          "Use mosquito precautions during dengue season",
          "Share previous reports so the trend can be assessed",
        ],
        avoidList: ["Self-medicating with aspirin or NSAIDs", "Alcohol during recovery"],
        recommendedFollowUpTests: [
          "CBC with platelet count",
          "Peripheral smear if abnormal",
        ],
      },
    },
    insightRules: [
      {
        id: "low_platelets_bleeding_dengue_watch",
        title: "Low Platelets — Bleeding Precautions & Dengue Watch",
        severity: "warning",
        checkupFrequency: "Repeat CBC every 2–3 days during dengue or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "platelet_count", status: ["Low"] } }],
        prediction:
          "A low platelet count reduces clotting capacity and may increase bruising or bleeding, especially after viral illnesses such as dengue. Warning signs can appear even when the count is only moderately low, and the trend matters more than a single value.",
        actionPlan:
          "Avoid aspirin, ibuprofen, and contact sports; hydrate well with water or ORS; and watch for bleeding gums, petechiae, black stools, severe headache, persistent vomiting, or abdominal pain. Repeat the CBC as advised and seek urgent care for active bleeding or warning signs.",
        evidenceLabels: ["Platelet Count Low", "Bleeding precaution", "Dengue warning signs"],
      },
      {
        id: "high_platelets_thrombocytosis_review",
        title: "High Platelets — Reactive vs Primary Thrombocytosis",
        severity: "warning",
        checkupFrequency: "Repeat CBC with platelet count in 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "platelet_count", status: ["High"] } }],
        prediction:
          "Thrombocytosis is most often reactive to infection, inflammation, iron deficiency, or surgery, but persistent marked elevation can reflect a primary bone-marrow disorder and may affect clotting or bleeding risk.",
        actionPlan:
          "Repeat the CBC after any acute illness resolves and review iron studies, CRP/ESR, and a peripheral smear with your clinician. Ask whether JAK2/MPL/CALR testing is needed if the count remains persistently elevated.",
        evidenceLabels: ["Platelet Count High", "Thrombocytosis review"],
      },
    ],
    tags: ["platelets", "plt", "thrombocytopenia", "dengue", "bleeding", "clotting", "cbc"],
  },
  {
    id: "hematocrit",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Hematocrit (PCV)",
    sourceFile: SOURCE_FILE,
    aliases: ["pcv", "hematocrit", "hematocrit (pcv)", "packed cell volume", "hct"],
    canonicalUnit: "%",
    referenceRanges: {
      male: { min: 40, max: 50 },
      female: { min: 36, max: 46 },
      default: { min: 36, max: 50 },
      displayLabel: "Adult reference range (sex-specific)",
    },
    guidance: {
      whenLow: {
        summary:
          "Hematocrit (packed cell volume) is the share of blood volume occupied by red blood cells. A low value usually mirrors anemia from iron, vitamin B12, or folate deficiency, blood loss, chronic disease, or overhydration.",
        commonSymptoms: [
          "Fatigue and weakness",
          "Pale skin, lips, or nail beds",
          "Shortness of breath on exertion",
          "Dizziness or light-headedness",
          "Headaches and palpitations",
        ],
        dietSuggestions: [
          "Eat iron-rich foods such as leafy greens, beetroot, lentils, beans, and lean meat",
          "Pair plant iron with vitamin C sources like lemon, amla, or orange",
          "Include vitamin B12 and folate foods such as eggs, dairy, and green vegetables",
          "Maintain adequate protein and avoid skipping meals",
        ],
        lifestyleSuggestions: [
          "Rest and avoid overexertion while symptomatic",
          "Stand up slowly to reduce dizziness",
          "Track heavy periods or dark stools that may indicate blood loss",
          "Stay adequately hydrated without overdrinking beyond thirst",
        ],
        avoidList: [
          "Tea or coffee within an hour of iron-rich meals",
          "Self-starting iron supplements without testing",
          "Extreme fluid loading or crash diets",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with indices",
          "Reticulocyte Count",
          "Serum Ferritin and Serum Iron & TIBC",
          "Peripheral Blood Smear",
        ],
      },
      whenHigh: {
        summary:
          "A high hematocrit can reflect dehydration (hemoconcentration), smoking, sleep apnea, chronic lung disease, high altitude, or polycythemia. Repeat testing while well hydrated helps clarify the cause.",
        commonSymptoms: [
          "Headache or head fullness",
          "Flushed complexion",
          "Blurred vision or dizziness",
          "Fatigue",
          "Nosebleeds or easy bruising",
        ],
        dietSuggestions: [
          "Stay well hydrated with water unless fluids are restricted",
          "Limit alcohol and sugary drinks",
          "Avoid iron supplements and excess red meat unless deficiency is confirmed",
          "Choose vegetables, whole grains, and plant proteins",
        ],
        lifestyleSuggestions: [
          "Stop smoking and avoid secondhand smoke",
          "Ask about sleep apnea screening if you snore or feel unrefreshed",
          "Avoid dehydration during heat or intense exercise",
          "Discuss regular moderate aerobic activity with your clinician",
        ],
        avoidList: [
          "Smoking",
          "Dehydration",
          "Testosterone or erythropoietin without medical supervision",
          "Iron supplements without documented deficiency",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) repeat after hydration",
          "Serum Erythropoietin",
          "Peripheral Blood Smear",
          "Sleep Study if sleep apnea is suspected",
        ],
      },
      general: {
        summary:
          "Hematocrit (PCV) reflects the proportion of blood made up of red blood cells. It moves in parallel with hemoglobin and is affected by both red-cell mass and plasma volume (hydration status).",
        commonSymptoms: [],
        dietSuggestions: ["Stay hydrated and eat a balanced, iron- and protein-adequate diet"],
        lifestyleSuggestions: ["Repeat testing when well hydrated for a reliable trend"],
        avoidList: ["Smoking", "Unsupervised supplements"],
        recommendedFollowUpTests: ["CBC with indices", "Reticulocyte count if abnormal"],
      },
    },
    insightRules: [
      {
        id: "low_hematocrit_anemia_signal",
        title: "Low Hematocrit — Anemia Signal",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hematocrit", status: ["Low"] } }],
        prediction:
          "Low hematocrit usually parallels low hemoglobin and signals reduced oxygen-carrying capacity, often from anemia or blood loss; overhydration can also dilute the reading.",
        actionPlan:
          "Interpret with hemoglobin, MCV, and reticulocyte count. Discuss iron studies, vitamin B12/folate, and a peripheral smear with your clinician, and avoid starting iron before testing.",
        evidenceLabels: ["Hematocrit Low", "Anemia signal"],
      },
      {
        id: "high_hematocrit_hemoconcentration_signal",
        title: "High Hematocrit — Hydration & Erythrocytosis Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks while well hydrated",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hematocrit", status: ["High"] } }],
        prediction:
          "High hematocrit may reflect dehydration, smoking, sleep apnea, chronic hypoxemia, or polycythemia; persistent elevation increases blood viscosity and clotting risk.",
        actionPlan:
          "Hydrate well and repeat the CBC. Review smoking, snoring, altitude exposure, and relevant medicines with your clinician, and ask whether erythropoietin testing is needed if the elevation persists.",
        evidenceLabels: ["Hematocrit High", "Hemoconcentration review"],
      },
    ],
    tags: ["hematocrit", "pcv", "packed cell volume", "anemia", "hydration", "cbc"],
  },
  {
    id: "mcv",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "MCV",
    sourceFile: SOURCE_FILE,
    aliases: ["mcv", "mean corpuscular volume"],
    canonicalUnit: "fL",
    referenceRanges: {
      default: { min: 83, max: 101 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "A low MCV means red blood cells are smaller than normal (microcytosis). The most common causes are iron deficiency and thalassemia trait; less common causes include chronic inflammation, lead exposure, and certain anemias.",
        commonSymptoms: [
          "Fatigue and weakness",
          "Pale skin",
          "Shortness of breath on exertion",
          "Dizziness",
          "Unusual cravings for non-food items such as ice or clay (pica) in iron deficiency",
        ],
        dietSuggestions: [
          "Eat iron-rich foods such as leafy greens, lentils, beans, jaggery, dates, and lean meat",
          "Pair plant iron with vitamin C sources like lemon, amla, or orange",
          "Keep tea, coffee, and calcium supplements away from main iron-rich meals",
          "Avoid excessive bran or raw fiber with iron-rich meals, which can reduce absorption",
        ],
        lifestyleSuggestions: [
          "Track heavy menstrual bleeding or gastrointestinal blood loss",
          "Rest when fatigued and avoid overexertion",
          "Repeat testing after treating the underlying cause rather than self-supplementing",
        ],
        avoidList: [
          "Self-starting high-dose iron without ferritin testing",
          "Tea or coffee with meals",
          "Smoking",
          "Untreated chronic blood loss",
        ],
        recommendedFollowUpTests: [
          "Serum Ferritin",
          "Serum Iron & TIBC",
          "Peripheral Blood Smear",
          "Hemoglobin Electrophoresis if ferritin is normal",
          "C-Reactive Protein (CRP) if inflammation is suspected",
        ],
      },
      whenHigh: {
        summary:
          "A high MCV means red blood cells are larger than normal (macrocytosis). Common causes include vitamin B12 or folate deficiency, alcohol use, thyroid disease, liver disease, and certain medicines such as methotrexate or hydroxyurea.",
        commonSymptoms: [
          "Fatigue and weakness",
          "Tingling or numbness in the hands and feet",
          "Sore or smooth tongue",
          "Memory difficulty or poor concentration",
          "Mild jaundice or pale skin",
          "Unsteady gait in advanced B12 deficiency",
        ],
        dietSuggestions: [
          "Include vitamin B12 foods: eggs, dairy, fish, lean meat, and fortified cereals",
          "Include folate-rich foods: leafy greens, legumes, citrus fruits, and fortified grains",
          "Limit alcohol, which can raise MCV and impair folate absorption",
          "Maintain adequate protein and overall nutrition",
        ],
        lifestyleSuggestions: [
          "Review alcohol intake and all prescription, over-the-counter, and herbal medicines with your clinician",
          "Report new tingling, numbness, or balance problems promptly",
          "Repeat the CBC after treating any deficiency or stopping an offending medicine",
        ],
        avoidList: [
          "Alcohol",
          "Taking folic acid alone when vitamin B12 deficiency has not been ruled out",
          "Self-injecting vitamin B12 without testing",
          "Ignoring neurological symptoms",
        ],
        recommendedFollowUpTests: [
          "Vitamin B12",
          "Folate",
          "Thyroid Function Test (TSH)",
          "Liver Function Tests",
          "Reticulocyte Count",
          "Peripheral Blood Smear",
        ],
      },
      general: {
        summary:
          "MCV measures the average size of red blood cells and is the main index used to classify anemia as microcytic, normocytic, or macrocytic. It is interpreted with hemoglobin, MCH, and the peripheral smear.",
        commonSymptoms: [],
        dietSuggestions: ["Eat a varied diet with adequate iron, vitamin B12, and folate"],
        lifestyleSuggestions: ["Share prior CBC reports so a shift in MCV can be recognized"],
        avoidList: ["Alcohol excess", "Self-supplementing without lab tests"],
        recommendedFollowUpTests: ["CBC with indices", "Peripheral smear if abnormal"],
      },
    },
    insightRules: [
      {
        id: "low_mcv_iron_or_thalassemia_pattern",
        title: "Low MCV — Iron Deficiency or Thalassemia Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC with iron studies after 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mcv", status: ["Low"] } }],
        prediction:
          "Small red blood cells most often reflect iron deficiency or thalassemia trait. Distinguishing them matters because iron therapy helps deficiency but can cause iron overload in thalassemia without deficiency.",
        actionPlan:
          "Ask your clinician for serum ferritin, serum iron and TIBC, and a peripheral blood smear. Hemoglobin electrophoresis is considered when ferritin is normal or thalassemia is suspected.",
        evidenceLabels: ["MCV Low", "Microcytosis"],
      },
      {
        id: "high_mcv_b12_folate_review",
        title: "High MCV — B12, Folate & Metabolic Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC and B12/folate after 6–8 weeks of treatment or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mcv", status: ["High"] } }],
        prediction:
          "Large red blood cells can result from vitamin B12 or folate deficiency, alcohol use, thyroid disease, liver disease, or medicines. Untreated B12 deficiency can cause reversible nerve symptoms, so early recognition matters.",
        actionPlan:
          "Review vitamin B12, folate, TSH, and liver function with your clinician, and discuss alcohol intake and medicines that affect red-cell size. Do not take folic acid alone until B12 deficiency is excluded.",
        evidenceLabels: ["MCV High", "Macrocytosis"],
      },
    ],
    tags: ["mcv", "mean corpuscular volume", "microcytosis", "macrocytosis", "b12", "folate", "iron", "cbc"],
  },
  {
    id: "mch",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "MCH",
    sourceFile: SOURCE_FILE,
    aliases: ["mch", "mean corpuscular hemoglobin", "mean corpuscular haemoglobin"],
    canonicalUnit: "pg",
    referenceRanges: {
      default: { min: 27, max: 32 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "MCH measures the average amount of hemoglobin inside each red blood cell. A low MCH usually accompanies small red cells (low MCV) from iron deficiency or thalassemia trait, and less often chronic inflammation.",
        commonSymptoms: [
          "Fatigue and weakness",
          "Pale skin, lips, or nail beds",
          "Shortness of breath on exertion",
          "Dizziness or headache",
        ],
        dietSuggestions: [
          "Eat iron-rich foods such as spinach, lentils, beans, dates, and lean meat",
          "Pair plant iron with vitamin C sources like lemon, amla, or orange",
          "Avoid tea or coffee with meals",
        ],
        lifestyleSuggestions: [
          "Rest when symptomatic",
          "Track heavy periods or dark stools that may indicate blood loss",
          "Repeat testing after treatment rather than self-supplementing",
        ],
        avoidList: [
          "Self-starting iron without ferritin testing",
          "Tea or coffee with iron-rich meals",
          "Untreated chronic blood loss",
        ],
        recommendedFollowUpTests: [
          "Serum Ferritin",
          "Serum Iron & TIBC",
          "Peripheral Blood Smear",
          "Hemoglobin Electrophoresis if ferritin is normal",
        ],
      },
      whenHigh: {
        summary:
          "A high MCH often parallels a high MCV and may reflect vitamin B12 or folate deficiency, alcohol use, liver disease, or thyroid disorders. It is interpreted with MCV and the peripheral smear.",
        commonSymptoms: [
          "Fatigue",
          "Tingling or numbness in hands and feet",
          "Sore tongue",
          "Mild jaundice or pale skin",
        ],
        dietSuggestions: [
          "Include vitamin B12 foods: eggs, dairy, fish, lean meat, and fortified cereals",
          "Include folate-rich leafy greens, legumes, and citrus fruits",
          "Limit alcohol",
        ],
        lifestyleSuggestions: [
          "Review alcohol intake and medicines with your clinician",
          "Report new neurological symptoms promptly",
        ],
        avoidList: [
          "Alcohol",
          "Folic acid alone without ruling out B12 deficiency",
          "Self-injecting B12 without testing",
        ],
        recommendedFollowUpTests: [
          "Vitamin B12",
          "Folate",
          "Thyroid Function Test (TSH)",
          "Liver Function Tests",
          "Peripheral Blood Smear",
        ],
      },
      general: {
        summary:
          "MCH (mean corpuscular hemoglobin) reflects the average hemoglobin content per red blood cell and moves with MCV. It helps classify anemia and is interpreted with hemoglobin, MCV, and MCHC.",
        commonSymptoms: [],
        dietSuggestions: ["Eat a varied diet with adequate iron, vitamin B12, and folate"],
        lifestyleSuggestions: ["Compare MCH with MCV across prior reports"],
        avoidList: ["Alcohol excess", "Unsupervised supplements"],
        recommendedFollowUpTests: ["CBC with indices", "Peripheral smear if abnormal"],
      },
    },
    insightRules: [
      {
        id: "low_mch_microcytic_pattern",
        title: "Low MCH — Hypochromic Microcytic Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC with iron studies after 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mch", status: ["Low"] } }],
        prediction:
          "Low MCH indicates less hemoglobin per red blood cell and commonly accompanies iron deficiency or thalassemia trait, especially when MCV is also low.",
        actionPlan:
          "Review serum ferritin, iron/TIBC, and a peripheral blood smear with your clinician. Hemoglobin electrophoresis is added if iron stores are normal or thalassemia is suspected.",
        evidenceLabels: ["MCH Low", "Hypochromia"],
      },
      {
        id: "high_mch_macrocytic_pattern",
        title: "High MCH — Macrocytic Pattern Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC and B12/folate after treatment or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mch", status: ["High"] } }],
        prediction:
          "High MCH usually parallels high MCV and may point to vitamin B12 or folate deficiency, alcohol use, liver disease, or thyroid dysfunction.",
        actionPlan:
          "Discuss vitamin B12, folate, TSH, and liver function tests with your clinician and review alcohol and medicines. Avoid folic acid alone until B12 deficiency is ruled out.",
        evidenceLabels: ["MCH High", "Macrocytic pattern"],
      },
    ],
    tags: ["mch", "mean corpuscular hemoglobin", "hemoglobin", "microcytic", "macrocytic", "iron", "cbc"],
  },
  {
    id: "mchc",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "MCHC",
    sourceFile: SOURCE_FILE,
    aliases: ["mchc", "mean corpuscular hemoglobin concentration"],
    canonicalUnit: "g/dL",
    unitConversions: {
      "g/l": { factor: 0.1 },
    },
    referenceRanges: {
      default: { min: 31.5, max: 34.5 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "Low MCHC means hemoglobin is less concentrated within each red blood cell (hypochromia). It most often accompanies iron deficiency or thalassemia trait and is interpreted with MCV, MCH, and ferritin.",
        commonSymptoms: [
          "Fatigue and weakness",
          "Pale skin",
          "Shortness of breath on exertion",
          "Dizziness",
        ],
        dietSuggestions: [
          "Eat iron-rich foods such as leafy greens, lentils, beans, dates, and lean meat",
          "Pair plant iron with vitamin C sources like lemon, amla, or orange",
          "Keep tea and coffee away from main meals",
        ],
        lifestyleSuggestions: [
          "Rest when symptomatic",
          "Track any source of chronic blood loss",
          "Repeat testing after treatment rather than self-supplementing",
        ],
        avoidList: [
          "Self-starting iron without ferritin testing",
          "Tea or coffee with meals",
          "Untreated chronic blood loss",
        ],
        recommendedFollowUpTests: [
          "Serum Ferritin",
          "Serum Iron & TIBC",
          "Peripheral Blood Smear",
          "Hemoglobin Electrophoresis if ferritin is normal",
        ],
      },
      whenHigh: {
        summary:
          "A high MCHC is less common and may reflect spherocytosis, severe dehydration, or laboratory artifact (such as lipemia or cold agglutinins). Repeating the CBC in a well-hydrated state is usually the first step.",
        commonSymptoms: [
          "Often no symptoms",
          "Jaundice, dark urine, or fatigue if hemolysis is present",
          "Abdominal discomfort or gallstone symptoms in chronic hemolysis",
        ],
        dietSuggestions: [
          "Stay well hydrated with water",
          "Eat a balanced diet with adequate folate-rich vegetables and fruits",
          "Limit alcohol",
        ],
        lifestyleSuggestions: [
          "Repeat the CBC while well hydrated to exclude artifact or dehydration",
          "Report jaundice, dark urine, or unexplained fatigue promptly",
          "Share any family history of anemia or gallstones with your clinician",
        ],
        avoidList: ["Dehydration", "Self-starting supplements", "Smoking"],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) repeat",
          "Peripheral Blood Smear",
          "Reticulocyte Count",
          "Bilirubin, LDH, and Haptoglobin if hemolysis is suspected",
        ],
      },
      general: {
        summary:
          "MCHC measures the concentration of hemoglobin inside red blood cells. It helps classify anemia as hypochromic or normochromic and is interpreted with MCV, MCH, and the blood smear.",
        commonSymptoms: [],
        dietSuggestions: ["Eat a balanced diet with adequate iron and protein"],
        lifestyleSuggestions: ["Repeat the CBC when well hydrated if MCHC is high"],
        avoidList: ["Unsupervised iron or supplement use"],
        recommendedFollowUpTests: ["CBC with indices", "Peripheral smear if abnormal"],
      },
    },
    insightRules: [
      {
        id: "low_mchc_hypochromia_pattern",
        title: "Low MCHC — Hypochromic Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC with iron studies after 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mchc", status: ["Low"] } }],
        prediction:
          "Low MCHC indicates hypochromia and commonly accompanies iron deficiency or thalassemia trait, especially when MCV and MCH are also low.",
        actionPlan:
          "Ask your clinician about serum ferritin, iron/TIBC, and a peripheral blood smear. Hemoglobin electrophoresis is considered if iron stores are normal or thalassemia is suspected.",
        evidenceLabels: ["MCHC Low", "Hypochromia"],
      },
      {
        id: "high_mchc_repeat_smear_review",
        title: "High MCHC — Repeat Test & Smear Review",
        severity: "preventive",
        checkupFrequency: "Repeat CBC in 1–2 weeks while well hydrated",
        matchMode: "all",
        clauses: [{ biomarker: { id: "mchc", status: ["High"] } }],
        prediction:
          "High MCHC can be caused by dehydration, laboratory artifact, or spherocytosis; repeating the test and reviewing a peripheral smear separates transient or technical causes from hemolytic disorders.",
        actionPlan:
          "Hydrate well and repeat the CBC with a peripheral smear. If hemolysis is suspected, discuss reticulocyte count, bilirubin, LDH, and haptoglobin with your clinician.",
        evidenceLabels: ["MCHC High", "Repeat & smear review"],
      },
    ],
    tags: ["mchc", "hypochromia", "spherocytosis", "iron", "hemolysis", "cbc"],
  },
];
