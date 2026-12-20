import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/hematology/hemoglobin_rbc.ts";

export const hemoglobinRbcTopics: ClinicalTopicEntry[] = [
  {
    id: "hemoglobin",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: "Complete Blood Count (CBC)",
    displayName: "Hemoglobin",
    sourceFile: SOURCE_FILE,
    aliases: ["hb", "haemoglobin", "hgb", "hemoglobin (hb)"],
    canonicalUnit: "g/dL",
    unitConversions: {
      "g/l": { factor: 0.1 },
      "mmol/l": { factor: 1.611 },
    },
    referenceRanges: {
      male: { min: 13.0, max: 17.0 },
      female: { min: 12.0, max: 15.5 },
      default: { min: 12.0, max: 17.0 },
      displayLabel: "Adult reference range (sex-specific)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low hemoglobin reduces the blood's oxygen-carrying capacity. Common causes include iron deficiency, blood loss (including heavy periods or gastrointestinal bleeding), vitamin B12 or folate deficiency, chronic inflammation, and pregnancy-related dilution.",
        commonSymptoms: [
          "Persistent fatigue or restlessness throughout the day",
          "Lack of restful sleep or waking unrefreshed",
          "Dizziness or light-headedness, especially on standing",
          "Shortness of breath on exertion or when climbing stairs",
          "Pale skin, lips, or nail beds",
          "Frequent headaches or reduced concentration",
          "Cold hands and feet",
          "Noticeable heart palpitations",
        ],
        dietSuggestions: [
          "Include iron-rich foods such as spinach, beetroot, lentils, beans, and lean meat",
          "Pomegranate, dates, and a small amount of jaggery or molasses can support iron intake",
          "Pair plant iron with vitamin C sources like lemon, amla, orange, or bell pepper to improve absorption",
          "Add vitamin B12 and folate sources such as eggs, dairy, fortified cereals, and leafy greens",
        ],
        lifestyleSuggestions: [
          "Plan rest breaks and avoid overexertion until levels improve",
          "Keep a symptom diary of fatigue, dizziness, and breathlessness to share with your clinician",
          "Stand up slowly to reduce light-headedness",
          "Avoid strenuous high-intensity exercise while symptomatic",
        ],
        avoidList: [
          "Tea or coffee within one hour of iron-rich meals — tannins reduce iron absorption",
          "Calcium supplements or antacids taken at the same time as iron-rich meals",
          "Self-starting high-dose iron supplements without a ferritin test or medical advice",
          "Skipping meals or fad diets that limit protein and micronutrients",
        ],
        recommendedFollowUpTests: [
          "Serum Ferritin",
          "Serum Iron & TIBC",
          "Vitamin B12",
          "Reticulocyte Count",
          "Peripheral Blood Smear (if indicated)",
        ],
      },
      whenHigh: {
        summary:
          "High hemoglobin can result from dehydration, smoking, chronic lung disease, sleep apnea, high altitude, or less commonly polycythemia vera. Repeat testing in a hydrated state helps separate transient rises from persistent elevations.",
        commonSymptoms: [
          "Headache or a feeling of fullness in the head",
          "Blurred vision or dizziness",
          "Ruddy or flushed complexion",
          "Fatigue and weakness",
          "Easy bruising or nosebleeds",
          "Shortness of breath or chest discomfort",
        ],
        dietSuggestions: [
          "Stay well hydrated with water throughout the day unless your clinician has restricted fluids",
          "Limit alcohol and sugary drinks that worsen dehydration",
          "Choose iron-light meals if iron stores are also high",
          "Eat plenty of vegetables and whole grains and avoid excess red meat",
        ],
        lifestyleSuggestions: [
          "Avoid smoking and secondhand smoke",
          "Screen for obstructive sleep apnea if you snore loudly or feel unrefreshed",
          "Avoid unnecessary high-altitude travel until reviewed",
          "Discuss regular moderate aerobic activity with your clinician",
        ],
        avoidList: [
          "Smoking and tobacco products",
          "Dehydration during hot weather or intense exercise",
          "Iron supplements unless a clinician confirms deficiency",
          "Testosterone or erythropoietin products without medical supervision",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) repeat",
          "Serum Erythropoietin",
          "Peripheral Blood Smear",
          "Pulse Oximetry / Sleep Apnea Screening",
          "JAK2 mutation testing (if polycythemia is suspected)",
        ],
      },
      general: {
        summary:
          "Hemoglobin is the iron-containing protein inside red blood cells that carries oxygen from the lungs to the body's tissues. It is interpreted alongside RBC count, MCV, and iron studies rather than as a single isolated number.",
        commonSymptoms: [],
        dietSuggestions: [
          "Eat a balanced, iron- and protein-rich diet with seasonal vegetables and fruit",
          "Stay hydrated and keep tea or coffee away from main meals",
        ],
        lifestyleSuggestions: [
          "Repeat testing if you were dehydrated or unwell on the day of the sample",
          "Share previous reports so trends can be compared over time",
        ],
        avoidList: ["Smoking", "Unsupervised supplement stacks"],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with indices",
          "Iron studies if hemoglobin is outside the reference range",
        ],
      },
    },
    insightRules: [
      {
        id: "low_hemoglobin_anemia_workup",
        title: "Low Hemoglobin — Anemia Evaluation",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks or as advised",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "hemoglobin", status: ["Low"] } },
        ],
        prediction:
          "Hemoglobin below the sex-specific reference range means a reduced oxygen-carrying capacity and is the defining lab feature of anemia. Fatigue, breathlessness, and dizziness may follow, and the cause can range from iron deficiency to blood loss or chronic disease.",
        actionPlan:
          "Ask your clinician for iron studies (serum ferritin, serum iron, TIBC), vitamin B12, and a reticulocyte count. Pair iron-rich foods with vitamin C, keep tea and coffee away from meals, and avoid starting high-dose iron before the cause is confirmed.",
        evidenceLabels: ["Hemoglobin Low", "Anemia screening"],
      },
      {
        id: "microcytic_anemia_pattern",
        title: "Microcytic Iron-Deficiency Pattern",
        severity: "warning",
        checkupFrequency: "Repeat CBC and iron studies after 4–6 weeks or as advised",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "hemoglobin", status: ["Low"] } },
          { biomarker: { id: "mcv", status: ["Low"] } },
        ],
        prediction:
          "Low hemoglobin together with a low MCV (small red cells) suggests a microcytic anemia pattern, most commonly iron deficiency. Thalassemia trait and other causes of microcytosis should also be considered, especially if iron stores are normal.",
        actionPlan:
          "Discuss serum ferritin, serum iron and TIBC, and a peripheral blood smear with your clinician. Hemoglobin electrophoresis is added when ferritin is normal or thalassemia is suspected. Do not start high-dose iron before confirming deficiency.",
        evidenceLabels: ["Hemoglobin Low", "MCV Low", "Microcytic pattern"],
      },
      {
        id: "high_hemoglobin_erythrocytosis_review",
        title: "High Hemoglobin — Hydration & Secondary Causes",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks while well hydrated",
        matchMode: "all",
        clauses: [
          { biomarker: { id: "hemoglobin", status: ["High"] } },
        ],
        prediction:
          "Hemoglobin above the reference range may be relative (dehydration) or driven by smoking, sleep apnea, chronic lung disease, high altitude, or less commonly polycythemia vera. Persistent elevation can increase blood viscosity and thrombotic risk.",
        actionPlan:
          "Hydrate well and repeat the CBC. Review smoking, snoring, sleep quality, altitude exposure, and any testosterone or erythropoietin use with your clinician; ask whether erythropoietin or JAK2 testing is warranted if the elevation persists.",
        evidenceLabels: ["Hemoglobin High", "Erythrocytosis review"],
      },
    ],
    tags: ["hemoglobin", "hb", "anemia", "iron", "oxygen", "cbc", "hematology"],
  },
  {
    id: "rbc_count",
    kind: "biomarker",
    domain: "hematology",
    panelId: "cbc",
    panelDisplayName: "Complete Blood Count (CBC)",
    displayName: "RBC Count",
    sourceFile: SOURCE_FILE,
    aliases: [
      "rbc",
      "red blood cell count",
      "red blood cells",
      "total rbc",
      "erythrocyte count",
    ],
    canonicalUnit: "million/uL",
    unitConversions: {
      "10^12/l": { factor: 1, canonicalUnitDisplay: "million/uL" },
      "10^6/ul": { factor: 1 },
      "mill/cumm": { factor: 1 },
      "cells/ul": { factor: 0.000001 },
    },
    referenceRanges: {
      male: { min: 4.5, max: 5.5 },
      female: { min: 3.8, max: 4.8 },
      default: { min: 3.8, max: 5.5 },
      displayLabel: "Adult reference range (million cells per µL)",
    },
    guidance: {
      whenLow: {
        summary:
          "A low RBC count means fewer oxygen-carrying cells are circulating. It can accompany anemia from iron, vitamin B12, or folate deficiency, blood loss, chronic inflammation, kidney disease, or bone-marrow suppression.",
        commonSymptoms: [
          "Persistent fatigue and weakness",
          "Pale skin, lips, or nail beds",
          "Shortness of breath on exertion",
          "Dizziness or light-headedness",
          "Noticeable heart palpitations",
          "Frequent headaches or poor concentration",
          "Cold hands and feet",
        ],
        dietSuggestions: [
          "Include iron-rich foods such as leafy greens, lentils, beans, dates, and lean meat",
          "Pair plant iron with vitamin C sources like lemon, amla, or orange",
          "Include vitamin B12 and folate foods such as eggs, dairy, fortified cereals, and green vegetables",
          "Avoid excess alcohol, which can impair red-cell production and folate absorption",
        ],
        lifestyleSuggestions: [
          "Rest when symptomatic and avoid sudden strenuous exertion",
          "Track heavy menstrual bleeding or dark stools, which can point to blood loss",
          "Stand up slowly if you feel light-headed",
          "Keep prior CBC reports for comparison",
        ],
        avoidList: [
          "Tea or coffee close to iron-rich meals",
          "Self-prescribed iron or vitamin injections without testing",
          "Smoking",
          "Extreme calorie restriction or fad diets",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with indices",
          "Reticulocyte Count",
          "Serum Ferritin and Serum Iron & TIBC",
          "Vitamin B12 and Folate",
          "Peripheral Blood Smear",
        ],
      },
      whenHigh: {
        summary:
          "A high RBC count may be relative (dehydration, stress, high altitude) or absolute (smoking, sleep apnea, chronic lung or heart disease, or polycythemia). Persistent elevations need a repeat test and clinical review.",
        commonSymptoms: [
          "Headache or fullness in the head",
          "Dizziness or blurred vision",
          "Flushed or ruddy complexion",
          "Fatigue and weakness",
          "Nosebleeds or easy bruising",
          "Chest discomfort or breathlessness",
        ],
        dietSuggestions: [
          "Stay well hydrated with water unless fluids are restricted",
          "Limit alcohol and sugary drinks",
          "Avoid iron supplements and excess red meat unless deficiency is confirmed",
          "Choose a plant-forward plate with vegetables and whole grains",
        ],
        lifestyleSuggestions: [
          "Stop smoking and avoid secondhand smoke",
          "Ask about sleep apnea screening if you snore or wake unrefreshed",
          "Avoid dehydration during heat or intense exercise",
          "Keep regular moderate activity as advised by your clinician",
        ],
        avoidList: [
          "Smoking and tobacco use",
          "Dehydration",
          "Iron supplements without documented deficiency",
          "Testosterone or erythropoietin without medical supervision",
        ],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) repeat",
          "Hematocrit and Hemoglobin",
          "Reticulocyte Count",
          "Serum Erythropoietin",
          "Sleep Study (if sleep apnea is suspected)",
        ],
      },
      general: {
        summary:
          "The RBC count measures the number of red blood cells per microliter of blood. It is always read together with hemoglobin, hematocrit, and red-cell indices (MCV, MCH, MCHC).",
        commonSymptoms: [],
        dietSuggestions: [
          "Eat a balanced diet with adequate protein, iron, folate, and vitamin B12",
          "Stay hydrated, especially before repeat blood tests",
        ],
        lifestyleSuggestions: [
          "Compare trends across reports rather than one isolated value",
          "Mention any recent blood loss, pregnancy, or altitude travel to your clinician",
        ],
        avoidList: ["Smoking", "Self-supplementing without lab confirmation"],
        recommendedFollowUpTests: [
          "Complete Blood Count (CBC) with indices",
          "Reticulocyte Count if abnormal",
        ],
      },
    },
    insightRules: [
      {
        id: "low_rbc_anemia_workup",
        title: "Low RBC Count — Anemia Evaluation",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "rbc_count", status: ["Low"] } }],
        prediction:
          "A low red blood cell count reduces oxygen-carrying capacity and may be the first clue to anemia, blood loss, nutritional deficiency, or a bone-marrow problem.",
        actionPlan:
          "Correlate with hemoglobin, MCV, and reticulocyte count. Ask your clinician about iron studies, vitamin B12 and folate, and a peripheral blood smear, and avoid self-starting supplements before testing.",
        evidenceLabels: ["RBC Count Low", "Anemia workup"],
      },
      {
        id: "high_rbc_erythrocytosis_review",
        title: "High RBC Count — Secondary Causes First",
        severity: "warning",
        checkupFrequency: "Repeat CBC in 2–4 weeks after hydration",
        matchMode: "all",
        clauses: [{ biomarker: { id: "rbc_count", status: ["High"] } }],
        prediction:
          "An elevated RBC count can be driven by dehydration, smoking, sleep apnea, or high altitude, and less often by polycythemia vera. Persistent elevation increases blood viscosity and clotting risk.",
        actionPlan:
          "Hydrate well and repeat the CBC. Review smoking, sleep quality, snoring, and altitude exposure with your clinician, and ask whether erythropoietin or JAK2 testing is needed if the elevation persists.",
        evidenceLabels: ["RBC Count High", "Erythrocytosis review"],
      },
    ],
    tags: ["rbc", "red blood cells", "erythrocytes", "anemia", "cbc", "hematology"],
  },
];
