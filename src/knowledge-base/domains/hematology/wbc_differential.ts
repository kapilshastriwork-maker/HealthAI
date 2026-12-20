import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/hematology/wbc_differential.ts";

const PANEL = "Complete Blood Count (CBC)";

export const wbcDifferentialTopics: ClinicalTopicEntry[] = [
  {
    id: "wbc_count",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "WBC Count",
    sourceFile: SOURCE_FILE,
    aliases: [
      "wbc",
      "wbc count",
      "total leukocyte count",
      "tlc",
      "total wbc",
      "white blood cell count",
      "leucocyte count",
      "leukocyte count",
    ],
    canonicalUnit: "/uL",
    unitConversions: {
      "10^9/l": { factor: 1000, canonicalUnitDisplay: "/uL" },
      "10^3/ul": { factor: 1000 },
      "k/ul": { factor: 1000 },
      "cells/cumm": { factor: 1 },
      "/cumm": { factor: 1 },
    },
    referenceRanges: {
      default: { min: 4000, max: 11000 },
      displayLabel: "Typical adult reference range",
    },
    guidance: {
      whenLow: {
        summary:
          "A low WBC count (leukopenia) can follow viral infections, certain medicines, autoimmune disease, or bone-marrow suppression. The differential count — especially neutrophils and lymphocytes — matters as much as the total.",
        commonSymptoms: [
          "Recurrent or unusually severe infections",
          "Fever, chills, or night sweats",
          "Mouth ulcers or sore throat",
          "Slow-healing wounds",
          "Persistent fatigue",
        ],
        dietSuggestions: [
          "Choose well-cooked, protein-rich foods such as lentils, beans, eggs, fish, and lean meat",
          "Wash fruits and vegetables thoroughly; prefer cooked vegetables when counts are very low",
          "Include citrus fruits, amla, and nuts/seeds for vitamin C, zinc, and energy",
          "Stay well hydrated with safe, clean water",
        ],
        lifestyleSuggestions: [
          "Wash hands frequently and avoid close contact with people who are unwell",
          "Monitor your temperature and report fever promptly to your clinician",
          "Prioritize sleep and pace activities to manage fatigue",
          "Discuss recommended vaccines with your clinician",
        ],
        avoidList: [
          "Raw or undercooked meat, eggs, and seafood",
          "Unpasteurized dairy products and raw sprouts",
          "Starting antibiotics without medical advice",
          "Crowded, smoky environments when counts are very low",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "Peripheral Blood Smear",
          "Vitamin B12 and Folate",
          "HIV and Hepatitis B/C screening if risk factors are present",
          "Flow cytometry if lymphopenia or leukopenia persists",
        ],
      },
      whenHigh: {
        summary:
          "A high WBC count (leukocytosis) commonly reflects infection, inflammation, physical stress, smoking, or steroid use. Marked or persistent elevations need a differential count and clinical review.",
        commonSymptoms: [
          "Fever or chills",
          "Cough, sore throat, or nasal congestion",
          "Burning or frequent urination",
          "Localized pain, redness, or swelling",
          "Fatigue and body aches",
        ],
        dietSuggestions: [
          "Drink plenty of water to stay hydrated during infection or fever",
          "Choose anti-inflammatory whole foods: vegetables, fruits, whole grains, and lean protein",
          "Limit alcohol and sugar-sweetened drinks",
          "Eat light, easily digestible meals if appetite is low",
        ],
        lifestyleSuggestions: [
          "Rest during acute illness and monitor your temperature",
          "Stop smoking and avoid secondhand smoke",
          "Practice stress-reducing routines and gradual return to activity",
          "Complete any prescribed antibiotic course exactly as directed",
        ],
        avoidList: [
          "Smoking and tobacco use",
          "Excess alcohol",
          "Unnecessary antibiotics or self-medication",
          "Ignoring persistent fever or rapidly rising counts",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "C-Reactive Protein (CRP) and ESR",
          "Blood cultures if febrile",
          "Peripheral Blood Smear if elevation persists",
          "Targeted imaging or cultures based on symptoms",
        ],
      },
      general: {
        summary:
          "The WBC count measures total white blood cells — the immune system's main circulating cells. It is interpreted with the differential (neutrophils, lymphocytes, monocytes, eosinophils, basophils) and your symptoms.",
        commonSymptoms: [],
        dietSuggestions: [
          "Eat a colorful, protein-adequate diet with safe food handling",
          "Stay hydrated and limit excess alcohol",
        ],
        lifestyleSuggestions: [
          "Repeat the test after an acute infection resolves to confirm the trend",
          "Share any new medicines, steroids, or smoking history with your clinician",
        ],
        avoidList: ["Smoking", "Self-starting antibiotics or steroids"],
        recommendedFollowUpTests: [
          "CBC with differential",
          "Peripheral smear if values remain abnormal",
        ],
      },
    },
    insightRules: [
      {
        id: "leukocytosis_neutrophilia_pattern",
        title: "High WBC with Neutrophilia — Infection or Inflammation Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential after treatment or in 1–2 weeks",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "wbc_count", status: ["High"] } },
          { biomarker: { id: "neutrophils", status: ["High"] } },
        ],
        prediction:
          "A high total WBC count with a high neutrophil percentage most often reflects acute bacterial infection, inflammation, tissue injury, or physiologic stress. Corticosteroid use and smoking can also raise both values.",
        actionPlan:
          "Correlate with fever and localizing symptoms, and repeat the CBC with differential after recovery. Seek timely care for high fever, breathlessness, confusion, or a rapidly rising count.",
        evidenceLabels: ["WBC Count High", "Neutrophils High", "Leukocytosis"],
      },
      {
        id: "leukopenia_neutropenia_precaution",
        title: "Low WBC with Neutropenia — Infection Precaution",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential in 1–2 weeks or as advised",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "wbc_count", status: ["Low"] } },
          { biomarker: { id: "neutrophils", status: ["Low"] } },
        ],
        prediction:
          "Low total WBC with low neutrophils reduces the body's first-line defense against bacterial and fungal infections, especially when the absolute neutrophil count is markedly low.",
        actionPlan:
          "Practice careful hand hygiene, avoid sick contacts and raw/undercooked foods, and report fever promptly. Review recent medicines and viral illness with your clinician and repeat the CBC with differential.",
        evidenceLabels: ["WBC Count Low", "Neutrophils Low", "Leukopenia"],
      },
    ],
    tags: ["wbc", "tlc", "leukocytes", "infection", "immunity", "cbc", "hematology"],
  },
  {
    id: "neutrophils",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Neutrophils",
    sourceFile: SOURCE_FILE,
    aliases: ["neutrophils", "neutrophil %", "polymorphs", "neutrophils %"],
    canonicalUnit: "%",
    referenceRanges: {
      default: { min: 40, max: 70 },
      displayLabel: "Differential leukocyte count (%)",
    },
    guidance: {
      whenLow: {
        summary:
          "Neutrophils are the immune system's rapid-response cells against bacteria and fungi. A low percentage (neutropenia) can follow viral infections, certain medicines, autoimmune disease, or bone-marrow suppression.",
        commonSymptoms: [
          "Fever or chills",
          "Sore throat or mouth ulcers",
          "Recurrent or severe infections",
          "Fatigue",
          "Skin infections or slow-healing wounds",
        ],
        dietSuggestions: [
          "Choose well-cooked protein sources: lentils, beans, eggs, fish, and lean meat",
          "Wash and peel fruits and vegetables; avoid raw sprouts and unpasteurized dairy",
          "Include citrus fruits, amla, and nuts/seeds for vitamin C and zinc",
          "Stay hydrated with clean water",
        ],
        lifestyleSuggestions: [
          "Wash hands often and avoid crowded places when counts are very low",
          "Track your temperature and report fever promptly",
          "Review all prescription and over-the-counter medicines with your clinician",
          "Get adequate sleep and rest during recovery",
        ],
        avoidList: [
          "Raw or undercooked meat, eggs, and seafood",
          "Unpasteurized milk or cheese",
          "Sharing utensils or close contact with people who are unwell",
          "Self-medicating with antibiotics",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "Absolute Neutrophil Count (ANC) trend",
          "Peripheral Blood Smear",
          "Review of causative medicines",
          "Bone marrow evaluation if persistent or severe",
        ],
      },
      whenHigh: {
        summary:
          "A high neutrophil percentage (neutrophilia) often accompanies bacterial infection, inflammation, tissue injury, physical or emotional stress, or corticosteroid use.",
        commonSymptoms: [
          "Fever or chills",
          "Throat, chest, urinary, or skin infection symptoms",
          "Fatigue and body aches",
          "Localized pain or swelling",
        ],
        dietSuggestions: [
          "Stay well hydrated with water",
          "Eat whole, minimally processed foods with plenty of vegetables",
          "Include lean protein and limit alcohol and sugary drinks",
          "Use light, easily digestible meals during acute illness",
        ],
        lifestyleSuggestions: [
          "Rest during infection and monitor your temperature",
          "Stop smoking and avoid smoke exposure",
          "Complete prescribed antibiotics exactly as directed",
          "Repeat the test after recovery to confirm normalization",
        ],
        avoidList: [
          "Smoking",
          "Excess alcohol",
          "Overexertion during acute illness",
          "Ignoring persistent fever or worsening local symptoms",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "C-Reactive Protein (CRP) and ESR",
          "Blood or urine cultures if febrile",
          "Review of recent steroid or stress triggers",
        ],
      },
      general: {
        summary:
          "Neutrophils are the most abundant white blood cells and form the first line of defense against bacterial and fungal infection. The percentage is interpreted alongside the total WBC count and absolute neutrophil count.",
        commonSymptoms: [],
        dietSuggestions: ["Follow safe food-handling practices and eat a balanced diet"],
        lifestyleSuggestions: ["Repeat the differential after an acute illness resolves"],
        avoidList: ["Smoking", "Unsupervised immune supplements"],
        recommendedFollowUpTests: ["CBC with differential", "Absolute neutrophil count if abnormal"],
      },
    },
    insightRules: [
      {
        id: "neutrophilia_infection_inflammation_signal",
        title: "High Neutrophils — Infection or Inflammation Signal",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential after recovery",
        matchMode: "all",
        clauses: [{ biomarker: { id: "neutrophils", status: ["High"] } }],
        prediction:
          "A high neutrophil percentage often reflects acute bacterial infection, inflammation, tissue injury, or stress. Steroid medicines and smoking can also shift neutrophils upward.",
        actionPlan:
          "Interpret alongside total WBC and symptoms. Repeat the CBC with differential after recovery, and seek timely care for persistent fever, breathlessness, or confusion.",
        evidenceLabels: ["Neutrophils High", "Inflammatory shift"],
      },
      {
        id: "neutropenia_infection_precaution",
        title: "Low Neutrophils — Infection Precaution",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential in 1–2 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "neutrophils", status: ["Low"] } }],
        prediction:
          "Low neutrophils reduce defense against bacterial and fungal infections. The risk rises as the absolute neutrophil count falls, particularly with fever or mucosal symptoms.",
        actionPlan:
          "Practice hand hygiene, avoid raw or undercooked foods and sick contacts, and report fever promptly. Review recent viral illness and medicines with your clinician and repeat the differential with an absolute neutrophil count.",
        evidenceLabels: ["Neutrophils Low", "Neutropenia precaution"],
      },
    ],
    tags: ["neutrophils", "polymorphs", "neutropenia", "infection", "immunity", "cbc"],
  },
  {
    id: "lymphocytes",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Lymphocytes",
    sourceFile: SOURCE_FILE,
    aliases: ["lymphocytes", "lymphocyte %", "lymphocytes %"],
    canonicalUnit: "%",
    referenceRanges: {
      default: { min: 20, max: 40 },
      displayLabel: "Differential leukocyte count (%)",
    },
    guidance: {
      whenLow: {
        summary:
          "Lymphocytes coordinate viral defense and immune memory. A low percentage (lymphopenia) can follow viral illness, steroid use, stress, autoimmune disease, or immunodeficiency.",
        commonSymptoms: [
          "Recurrent or prolonged viral infections",
          "Persistent fatigue",
          "Mouth ulcers",
          "Slow recovery from illness",
        ],
        dietSuggestions: [
          "Eat adequate protein from eggs, dairy, legumes, fish, or lean meat",
          "Include colorful fruits and vegetables rich in vitamin C and zinc",
          "Choose nuts, seeds, and whole grains for micronutrients",
          "Stay hydrated and limit alcohol",
        ],
        lifestyleSuggestions: [
          "Prioritize 7–9 hours of sleep and regular rest",
          "Wash hands frequently and avoid close contact with unwell people",
          "Manage stress with gentle activity, breathing, or yoga",
          "Review medicines, especially steroids, with your clinician",
        ],
        avoidList: [
          "Smoking",
          "Excess alcohol",
          "Unproven immune-boosting supplements",
          "Ignoring recurrent or severe infections",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "Lymphocyte subsets if lymphopenia persists",
          "Review of medicines and recent viral illness",
          "HIV and Hepatitis B/C testing if risk factors are present",
        ],
      },
      whenHigh: {
        summary:
          "A high lymphocyte percentage (lymphocytosis) commonly reflects viral infection, chronic inflammation, or stress. Persistent marked elevations need a repeat count and blood-film review.",
        commonSymptoms: [
          "Fever or low-grade temperature",
          "Sore throat",
          "Swollen lymph nodes",
          "Fatigue",
          "Cough or runny nose",
        ],
        dietSuggestions: [
          "Stay hydrated with water and warm fluids",
          "Choose easily digestible, nutrient-rich foods during illness",
          "Include fruits, vegetables, and lean protein",
          "Limit alcohol and sugary drinks",
        ],
        lifestyleSuggestions: [
          "Rest during the acute illness and monitor symptoms",
          "Note any persistent lymph-node swelling or unexplained weight loss",
          "Repeat the CBC with differential after recovery",
          "Stop smoking and maintain good sleep",
        ],
        avoidList: [
          "Smoking",
          "Excess alcohol",
          "Ignoring persistent lymph-node swelling or night sweats",
          "Self-starting steroids or antibiotics",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "Peripheral Blood Smear",
          "Viral serologies guided by symptoms",
          "Flow cytometry if marked lymphocytosis persists",
        ],
      },
      general: {
        summary:
          "Lymphocytes (T cells, B cells, and natural killer cells) coordinate antiviral defense and immune memory. The percentage is interpreted with the total WBC count and absolute lymphocyte count.",
        commonSymptoms: [],
        dietSuggestions: ["Eat a balanced diet with adequate protein and colorful produce"],
        lifestyleSuggestions: ["Repeat the differential after an acute viral illness resolves"],
        avoidList: ["Smoking", "Unverified immune tonics"],
        recommendedFollowUpTests: ["CBC with differential", "Peripheral smear if persistent"],
      },
    },
    insightRules: [
      {
        id: "lymphocytosis_viral_immune_pattern",
        title: "High Lymphocytes — Viral or Persistent Immune Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential in 2–4 weeks",
        matchMode: "all",
        clauses: [{ biomarker: { id: "lymphocytes", status: ["High"] } }],
        prediction:
          "A high lymphocyte percentage often accompanies viral infections, chronic inflammatory states, or physiologic stress. Persistent marked elevation with swollen lymph nodes or constitutional symptoms needs further evaluation.",
        actionPlan:
          "Repeat the CBC with differential after recovery and review persistent lymph-node swelling, fever, night sweats, or weight loss with your clinician. A peripheral blood smear is added if the elevation persists.",
        evidenceLabels: ["Lymphocytes High", "Viral/immune shift"],
      },
      {
        id: "lymphopenia_immune_review",
        title: "Low Lymphocytes — Immune Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential in 2–4 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "lymphocytes", status: ["Low"] } }],
        prediction:
          "Low lymphocytes can follow viral illness, corticosteroid use, stress, autoimmune disease, or immunodeficiency, and may increase susceptibility to infections when persistent.",
        actionPlan:
          "Repeat the CBC with differential, review recent viral illness and medicines with your clinician, and discuss lymphocyte subsets or HIV/hepatitis screening if lymphopenia persists.",
        evidenceLabels: ["Lymphocytes Low", "Immune review"],
      },
    ],
    tags: ["lymphocytes", "immunity", "viral infection", "lymphocytosis", "lymphopenia", "cbc"],
  },
  {
    id: "monocytes",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Monocytes",
    sourceFile: SOURCE_FILE,
    aliases: ["monocytes", "monocyte %"],
    canonicalUnit: "%",
    referenceRanges: {
      default: { min: 2, max: 10 },
      displayLabel: "Differential leukocyte count (%)",
    },
    guidance: {
      whenLow: {
        summary:
          "A low monocyte percentage is often transient and rarely significant in isolation. It can follow acute stress, corticosteroid use, or an acute infection, and is best interpreted with the absolute monocyte count and total WBC.",
        commonSymptoms: [
          "Usually no specific symptoms",
          "Fatigue if associated with an acute illness",
        ],
        dietSuggestions: [
          "Eat a balanced diet with fruits, vegetables, whole grains, and adequate protein",
          "Stay hydrated and limit alcohol",
        ],
        lifestyleSuggestions: [
          "Repeat the CBC with differential after recovery from acute illness",
          "Prioritize sleep and stress management",
          "Review recent medicines with your clinician",
        ],
        avoidList: ["Smoking", "Unverified supplements marketed for immunity"],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "Absolute monocyte count",
        ],
      },
      whenHigh: {
        summary:
          "High monocytes (monocytosis) can accompany recovery from infection, chronic inflammation, autoimmune disease, or less commonly a bone-marrow disorder. Persistent elevation with symptoms deserves review.",
        commonSymptoms: [
          "Fever or low-grade temperature",
          "Fatigue",
          "Unexplained weight loss or night sweats if chronic",
          "Recurrent infections",
        ],
        dietSuggestions: [
          "Choose anti-inflammatory whole foods: vegetables, fruits, whole grains, and lean protein",
          "Limit alcohol, sugary drinks, and highly processed foods",
          "Stay well hydrated",
        ],
        lifestyleSuggestions: [
          "Track persistent fever, weight loss, or night sweats for your clinician",
          "Stop smoking and maintain regular sleep",
          "Repeat the CBC with differential after recovery from acute infection",
        ],
        avoidList: [
          "Smoking",
          "Excess alcohol",
          "Ignoring persistent fever, weight loss, or night sweats",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential repeat",
          "C-Reactive Protein (CRP) and ESR",
          "Peripheral Blood Smear if persistent",
          "Targeted evaluation for chronic infection or inflammation",
        ],
      },
      general: {
        summary:
          "Monocytes are white blood cells that patrol tissues, clear debris, and help coordinate immune responses. The percentage is interpreted with the absolute monocyte count and total WBC.",
        commonSymptoms: [],
        dietSuggestions: ["Follow a balanced, minimally processed diet"],
        lifestyleSuggestions: ["Repeat the test after an acute illness resolves"],
        avoidList: ["Smoking", "Unsupervised immune supplements"],
        recommendedFollowUpTests: ["CBC with differential", "Peripheral smear if persistent"],
      },
    },
    insightRules: [
      {
        id: "monocytosis_persistent_inflammation_review",
        title: "High Monocytes — Persistent Inflammation Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential in 2–4 weeks",
        matchMode: "all",
        clauses: [{ biomarker: { id: "monocytes", status: ["High"] } }],
        prediction:
          "Monocytosis can be a temporary response to infection or a marker of chronic inflammation, autoimmune disease, or marrow disorders when persistent.",
        actionPlan:
          "Repeat the CBC with differential and review persistent fever, weight loss, or night sweats with your clinician. CRP/ESR and a peripheral smear help clarify the cause if the elevation persists.",
        evidenceLabels: ["Monocytes High", "Inflammatory review"],
      },
      {
        id: "monocytopenia_isolated_low_context",
        title: "Low Monocytes — Usually Transient in Isolation",
        severity: "preventive",
        checkupFrequency: "Repeat CBC with differential only if persistent or symptomatic",
        matchMode: "all",
        clauses: [{ biomarker: { id: "monocytes", status: ["Low"] } }],
        prediction:
          "An isolated low monocyte percentage is usually transient and follows stress, steroids, or an acute infection; persistent low counts with recurrent infections are less common and need review.",
        actionPlan:
          "Repeat the CBC with differential after recovery and correlate with the absolute monocyte count. Discuss persistent values or recurrent infections with your clinician.",
        evidenceLabels: ["Monocytes Low", "Isolated finding"],
      },
    ],
    tags: ["monocytes", "inflammation", "immunity", "infection recovery", "cbc"],
  },
  {
    id: "eosinophils",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: PANEL,
    displayName: "Eosinophils",
    sourceFile: SOURCE_FILE,
    aliases: ["eosinophils", "eosinophil %"],
    canonicalUnit: "%",
    referenceRanges: {
      default: { min: 1, max: 6 },
      displayLabel: "Differential leukocyte count (%)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low eosinophils are usually not clinically significant and may follow acute stress, corticosteroid use, or acute infection. No treatment is needed for an isolated low value.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: [
          "Maintain a balanced diet with adequate protein and micronutrients",
          "Stay hydrated",
        ],
        lifestyleSuggestions: [
          "Repeat the CBC with differential if you are recovering from an acute illness",
          "Review steroid medicines with your clinician",
        ],
        avoidList: ["Smoking", "Unnecessary supplements"],
        recommendedFollowUpTests: [
          "Repeat CBC with differential only if persistent or clinically indicated",
        ],
      },
      whenHigh: {
        summary:
          "High eosinophils (eosinophilia) may reflect allergy, asthma, drug reactions, parasitic infections, or less commonly hypereosinophilic disorders. The absolute eosinophil count and symptoms guide the evaluation.",
        commonSymptoms: [
          "Wheezing or shortness of breath",
          "Skin rash, hives, or itching",
          "Nasal congestion or sneezing",
          "Abdominal discomfort or diarrhea",
          "Facial swelling or trouble breathing (seek urgent care)",
        ],
        dietSuggestions: [
          "Eat a balanced diet and keep a food-symptom diary rather than eliminating many foods on your own",
          "Ensure meat, fish, and vegetables are well cooked if a parasitic infection is being evaluated",
          "Stay hydrated and limit alcohol",
        ],
        lifestyleSuggestions: [
          "Avoid known allergens such as dust mites, pollen, or pet dander where possible",
          "Follow your asthma action plan and keep rescue inhaler accessible if you have asthma",
          "Review all new medicines, supplements, and herbal products with your clinician",
          "Note when symptoms began relative to new exposures or travel",
        ],
        avoidList: [
          "Self-eliminating multiple food groups without allergy guidance",
          "Unprescribed steroids or antihistamine overuse",
          "Ignoring wheezing, facial swelling, or difficulty breathing",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with differential and absolute eosinophil count",
          "Allergy testing (skin prick or specific IgE)",
          "Stool ova and parasite examination if indicated",
          "Review of medicines and supplements",
          "Serum IgE and spirometry if asthma is suspected",
        ],
      },
      general: {
        summary:
          "Eosinophils are white blood cells involved in allergic responses and defense against parasites. The percentage is interpreted with the absolute eosinophil count, symptoms, and exposures.",
        commonSymptoms: [],
        dietSuggestions: ["Keep a food and symptom diary only if reactions are consistent"],
        lifestyleSuggestions: ["Reduce known allergen exposure and review new medicines"],
        avoidList: ["Unsupervised elimination diets", "Smoking"],
        recommendedFollowUpTests: ["CBC with differential", "Absolute eosinophil count if elevated"],
      },
    },
    insightRules: [
      {
        id: "eosinophilia_allergy_parasite_review",
        title: "High Eosinophils — Allergy, Medicine, or Parasite Review",
        severity: "warning",
        checkupFrequency: "Repeat CBC with differential and absolute eosinophil count in 2–4 weeks",
        matchMode: "all",
        clauses: [{ biomarker: { id: "eosinophils", status: ["High"] } }],
        prediction:
          "Eosinophilia commonly accompanies allergic rhinitis, asthma, eczema, drug reactions, or parasitic infections. Persistent marked elevation needs evaluation for less common causes.",
        actionPlan:
          "Review new medicines, allergy symptoms, and travel/exposure history with your clinician. Repeat the CBC with differential and absolute eosinophil count, and consider allergy testing or stool parasite examination if indicated. Seek urgent care for facial swelling or breathing difficulty.",
        evidenceLabels: ["Eosinophils High", "Allergic/parasitic review"],
      },
      {
        id: "eosinophilia_asthma_airway_pattern",
        title: "Asthma with High Eosinophils — Airway Inflammation Pattern",
        severity: "warning",
        checkupFrequency: "Review asthma control and eosinophil count every 3–6 months",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "eosinophils", status: ["High"] } },
          { profileCondition: "asthma" },
        ],
        prediction:
          "Eosinophilic airway inflammation is a common pattern in asthma and can signal higher risk of flares when inhaled controller therapy is irregular or triggers are not controlled.",
        actionPlan:
          "Keep the rescue bronchodilator accessible, follow your written asthma action plan, reduce dust/smoke/pollen exposure, and discuss eosinophil-guided controller review and spirometry with your clinician.",
        evidenceLabels: ["Eosinophils High", "Asthma profile", "Type 2 airway inflammation"],
      },
    ],
    tags: ["eosinophils", "allergy", "asthma", "parasites", "drug reaction", "cbc"],
  },
];
