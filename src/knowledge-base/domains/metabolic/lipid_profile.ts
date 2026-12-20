import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/metabolic/lipid_profile.ts";

const PANEL = "Fasting Lipid Profile";

export const lipidProfileTopics: ClinicalTopicEntry[] = [
  {
    id: "total_cholesterol",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "lipid",
    panelDisplayName: PANEL,
    displayName: "Total Cholesterol",
    sourceFile: SOURCE_FILE,
    aliases: ["total cholesterol", "cholesterol total", "serum cholesterol", "cholesterol", "tc"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 38.67 },
    },
    referenceRanges: {
      default: { min: 0, max: 199 },
      displayLabel: "Desirable: below 200 mg/dL",
    },
    guidance: {
      whenLow: {
        summary:
          "Total cholesterol below the desirable range is uncommon and often reflects a low-fat diet, hyperthyroidism, liver disease, malabsorption, or malnutrition. It is interpreted with LDL, HDL, triglycerides, and overall nutrition.",
        commonSymptoms: [
          "Often no symptoms",
          "Unintended weight loss or fatigue if malnutrition or hyperthyroidism is present",
        ],
        dietSuggestions: [
          "Include balanced healthy fats such as nuts, seeds, olive oil, and avocado",
          "Ensure adequate protein, calories, and micronutrients",
          "Eat regular meals and avoid overly restrictive low-fat diets",
        ],
        lifestyleSuggestions: [
          "Review thyroid and liver health with your clinician if the value is persistently low",
          "Track unintended weight loss or bowel changes",
        ],
        avoidList: [
          "Very low-fat restrictive diets without dietitian guidance",
          "Skipping meals",
          "Unsupervised appetite suppressants",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Lipid Profile",
          "Thyroid Function Test (TSH)",
          "Liver Function Tests",
          "Complete Blood Count (CBC) if malabsorption is suspected",
        ],
      },
      whenHigh: {
        summary:
          "High total cholesterol can contribute to atherosclerotic plaque buildup, especially when LDL is high or HDL is low. Diet, genetics, thyroid function, kidney and liver health, and activity all influence the value.",
        commonSymptoms: [
          "Usually no symptoms",
          "Xanthomas (fatty deposits around tendons or eyelids) or corneal arcus in inherited severe forms",
        ],
        dietSuggestions: [
          "Reduce saturated fats: limit butter, ghee, full-fat dairy, fatty red meat, and coconut oil",
          "Avoid trans fats and repeatedly reheated deep-fried oils",
          "Increase soluble fiber: oats, barley, psyllium, beans, lentils, apples, and citrus",
          "Add nuts, seeds, soy, and plenty of vegetables",
        ],
        lifestyleSuggestions: [
          "Aim for at least 150 minutes of moderate aerobic activity per week",
          "Work toward gradual weight management and a smaller waist circumference",
          "Stop smoking and limit alcohol",
          "Take lipid-lowering medicines as prescribed if recommended by your clinician",
        ],
        avoidList: [
          "Deep-fried and ultra-processed foods",
          "Processed meats and excessive butter/ghee",
          "Sugar-sweetened drinks and refined sweets",
          "Smoking",
        ],
        recommendedFollowUpTests: [
          "Fasting Lipid Profile (LDL, HDL, triglycerides)",
          "HbA1c and Fasting Glucose",
          "Thyroid Function Test (TSH)",
          "Liver and Kidney Function Tests",
          "10-year cardiovascular risk assessment",
        ],
      },
      general: {
        summary:
          "Total cholesterol is the sum of cholesterol carried in LDL, HDL, and other lipoproteins. It is interpreted alongside LDL, HDL, triglycerides, and your overall cardiovascular risk rather than in isolation.",
        commonSymptoms: [],
        dietSuggestions: [
          "Prefer vegetables, whole grains, legumes, nuts, and unsaturated oils",
          "Limit deep-fried and processed foods",
        ],
        lifestyleSuggestions: [
          "Fast for 9–12 hours before a lipid profile unless your clinician advises otherwise",
          "Repeat testing after 8–12 weeks of lifestyle changes or as advised",
        ],
        avoidList: ["Smoking", "Excess alcohol"],
        recommendedFollowUpTests: ["Fasting Lipid Profile", "HbA1c", "Blood pressure"],
      },
    },
    insightRules: [
      {
        id: "hypercholesterolemia_cardiometabolic_risk",
        title: "High Total Cholesterol — Cardiometabolic Risk Review",
        severity: "warning",
        checkupFrequency: "Repeat fasting lipid profile in 3 months or as advised",
        targetAgeNote: "Adults 20+ for routine screening; earlier with family history or metabolic risk",
        matchMode: "all",
        clauses: [{ biomarker: { id: "total_cholesterol", status: ["High"] } }],
        prediction:
          "Total cholesterol at or above 200 mg/dL contributes to atherosclerotic plaque buildup, particularly when LDL is elevated or HDL is low, and raises long-term heart and stroke risk.",
        actionPlan:
          "Repeat a full fasting lipid profile and review LDL, HDL, triglycerides, blood pressure, HbA1c, and 10-year cardiovascular risk with your clinician. Reduce saturated and trans fats, add soluble fiber, and aim for 150 minutes/week of moderate activity.",
        evidenceLabels: ["Total Cholesterol High", "Cardiometabolic risk"],
      },
    ],
    tags: ["cholesterol", "total cholesterol", "lipid", "cardiovascular", "heart", "metabolic"],
  },
  {
    id: "ldl_cholesterol",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "lipid",
    panelDisplayName: PANEL,
    displayName: "LDL Cholesterol",
    sourceFile: SOURCE_FILE,
    aliases: [
      "ldl",
      "ldl cholesterol",
      "ldl-c",
      "low density lipoprotein",
      "low-density lipoprotein cholesterol",
      "bad cholesterol",
    ],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 38.67 },
    },
    referenceRanges: {
      default: { min: 0, max: 99 },
      displayLabel: "Optimal: below 100 mg/dL (targets vary by risk)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low LDL is usually the intended effect of lipid-lowering therapy or an active, plant-forward diet. Less commonly it accompanies hyperthyroidism, malabsorption, or rare inherited disorders, and is usually not concerning unless malnutrition is present.",
        commonSymptoms: [
          "Usually no symptoms",
          "Fatigue or weight loss if an underlying thyroid or malabsorption disorder is present",
        ],
        dietSuggestions: [
          "Maintain balanced healthy fats, protein, and calories",
          "Continue vegetables, whole grains, legumes, and nuts",
        ],
        lifestyleSuggestions: [
          "Do not stop a prescribed statin or other lipid-lowering medicine without discussing it with your clinician",
          "Review thyroid and liver health if the value is unexpectedly low",
        ],
        avoidList: [
          "Stopping lipid-lowering therapy on your own",
          "Extreme fat restriction without dietitian guidance",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Lipid Profile",
          "Thyroid Function Test (TSH)",
          "Liver Function Tests if unexplained",
        ],
      },
      whenHigh: {
        summary:
          "LDL cholesterol is causally linked to atherosclerotic cardiovascular disease. Risk depends on the LDL level together with age, blood pressure, diabetes, smoking, chronic kidney disease, and family history, so targets are personalized.",
        commonSymptoms: [
          "Usually no symptoms",
          "Xanthomas or corneal arcus in inherited severe hypercholesterolemia",
        ],
        dietSuggestions: [
          "Reduce saturated fat: limit butter, ghee, full-fat dairy, fatty meats, and coconut oil",
          "Eliminate trans fats and repeated deep-fried foods",
          "Increase soluble fiber: oats, barley, psyllium, beans, lentils, apples, and citrus",
          "Add nuts, seeds, soy, and plant sterol-fortified foods where suitable",
        ],
        lifestyleSuggestions: [
          "Aim for 150 minutes/week of moderate aerobic exercise plus 2 days of strength work",
          "Work toward gradual weight loss if overweight and reduce waist circumference",
          "Stop smoking and limit alcohol",
          "Discuss lipid-lowering therapy and personalized LDL targets with your clinician",
        ],
        avoidList: [
          "Deep-fried foods and trans fats",
          "Processed meats and excessive butter/ghee",
          "Smoking",
          "Ignoring persistently high LDL because you feel well",
        ],
        recommendedFollowUpTests: [
          "Fasting Lipid Profile repeat",
          "Lipoprotein(a) once in a lifetime",
          "HbA1c and Fasting Glucose",
          "Thyroid Function Test (TSH)",
          "Kidney and Liver Function Tests",
          "Cardiovascular risk assessment",
        ],
      },
      general: {
        summary:
          "LDL cholesterol carries cholesterol to tissues and is a key driver of arterial plaque. Optimal levels are generally below 100 mg/dL for average-risk adults, with lower targets for people with diabetes or established heart disease.",
        commonSymptoms: [],
        dietSuggestions: [
          "Replace saturated fats with unsaturated fats and add soluble fiber",
          "Eat vegetables, legumes, whole grains, nuts, and seeds",
        ],
        lifestyleSuggestions: [
          "Repeat the lipid profile after 8–12 weeks of consistent diet and exercise changes",
          "Discuss your personal LDL goal with your clinician",
        ],
        avoidList: ["Trans fats", "Smoking", "Sedentary lifestyle"],
        recommendedFollowUpTests: ["Fasting Lipid Profile", "HbA1c", "Blood pressure", "Lipoprotein(a)"],
      },
    },
    insightRules: [
      {
        id: "elevated_ldl_atherogenic_risk",
        title: "Elevated LDL Cholesterol — Atherogenic Risk",
        severity: "warning",
        checkupFrequency: "Repeat fasting lipid profile in 3 months or as advised",
        targetAgeNote: "Adults with elevated LDL, diabetes, hypertension, or premature cardiovascular family history",
        matchMode: "all",
        clauses: [{ biomarker: { id: "ldl_cholesterol", status: ["High"] } }],
        prediction:
          "LDL cholesterol at or above 100 mg/dL promotes atherosclerotic plaque formation over time. The higher the LDL and the more additional risk factors (diabetes, hypertension, smoking, kidney disease), the greater the risk of heart attack and stroke.",
        actionPlan:
          "Repeat a fasting lipid profile and discuss your personalized LDL target and cardiovascular risk with your clinician. Reduce saturated and trans fats, add soluble fiber and nuts, exercise 150 minutes/week, stop smoking, and take lipid-lowering therapy if prescribed.",
        evidenceLabels: ["LDL Cholesterol High", "Atherogenic risk", "LDL target review"],
      },
    ],
    tags: ["ldl", "bad cholesterol", "lipid", "atherosclerosis", "cardiovascular", "heart", "metabolic"],
  },
  {
    id: "hdl_cholesterol",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "lipid",
    panelDisplayName: PANEL,
    displayName: "HDL Cholesterol",
    sourceFile: SOURCE_FILE,
    aliases: [
      "hdl",
      "hdl cholesterol",
      "hdl-c",
      "high density lipoprotein",
      "high-density lipoprotein cholesterol",
      "good cholesterol",
    ],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 38.67 },
    },
    referenceRanges: {
      default: { min: 40, max: 60 },
      displayLabel: "Cardioprotective: 40–60 mg/dL (higher is often favorable)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low HDL cholesterol is associated with increased cardiovascular risk, especially when combined with high triglycerides, central obesity, insulin resistance, or smoking. It is a risk marker rather than a primary treatment target on its own.",
        commonSymptoms: [
          "Usually no symptoms",
          "Features of metabolic syndrome such as increased waist circumference or high blood pressure may coexist",
        ],
        dietSuggestions: [
          "Choose unsaturated fats: olive oil, nuts, seeds, and avocado in moderation",
          "Increase soluble fiber with oats, beans, lentils, and vegetables",
          "Limit refined carbohydrates and sugary drinks, which can lower HDL and raise triglycerides",
        ],
        lifestyleSuggestions: [
          "Aim for regular aerobic exercise — brisk walking, cycling, or swimming — most days of the week",
          "Stop smoking; smoking lowers HDL cholesterol",
          "Work toward gradual weight loss and a smaller waist circumference",
          "Limit alcohol; do not start drinking to raise HDL",
        ],
        avoidList: [
          "Smoking",
          "Refined sugars and sugary drinks",
          "Sedentary lifestyle",
          "Trans fats",
        ],
        recommendedFollowUpTests: [
          "Fasting Lipid Profile repeat",
          "HbA1c and Fasting Glucose",
          "Blood Pressure",
          "Thyroid Function Test (TSH)",
          "Liver Function Tests if metabolic fatty liver is suspected",
        ],
      },
      whenHigh: {
        summary:
          "HDL above 60 mg/dL is generally considered favorable and is associated with lower cardiovascular risk in observational studies. Very high levels (above about 90 mg/dL) are less clearly protective and can be reviewed with your clinician, especially if there is a family pattern.",
        commonSymptoms: ["Usually no symptoms"],
        dietSuggestions: [
          "Maintain a balanced, plant-forward diet with healthy fats",
          "Do not add alcohol in an attempt to raise HDL",
        ],
        lifestyleSuggestions: [
          "Continue regular aerobic exercise and avoid smoking",
          "Repeat the lipid profile if the value is very high or discordant with other results",
        ],
        avoidList: [
          "Using alcohol or unproven supplements to raise HDL",
          "Smoking",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Lipid Profile if very high or discordant",
          "Review family history of early heart disease",
        ],
      },
      general: {
        summary:
          "HDL cholesterol helps carry cholesterol away from arteries for processing by the liver. Higher levels are generally favorable, but HDL is interpreted with LDL, triglycerides, glucose, blood pressure, and lifestyle factors.",
        commonSymptoms: [],
        dietSuggestions: ["Choose unsaturated fats and fiber-rich whole foods"],
        lifestyleSuggestions: ["Regular aerobic exercise and smoking cessation are the most reliable ways to support HDL"],
        avoidList: ["Smoking", "Excess alcohol"],
        recommendedFollowUpTests: ["Fasting Lipid Profile", "HbA1c", "Blood pressure"],
      },
    },
    insightRules: [
      {
        id: "low_hdl_cardiometabolic_signal",
        title: "Low HDL Cholesterol — Cardiometabolic Signal",
        severity: "warning",
        checkupFrequency: "Repeat fasting lipid profile in 3 months or as advised",
        matchMode: "all",
        clauses: [{ biomarker: { id: "hdl_cholesterol", status: ["Low"] } }],
        prediction:
          "HDL cholesterol below 40 mg/dL is associated with higher cardiovascular risk, particularly when triglycerides are high, waist circumference is increased, or glucose is elevated. It often clusters with insulin resistance and metabolic syndrome.",
        actionPlan:
          "Review the full lipid profile, HbA1c, blood pressure, and waist circumference with your clinician. Prioritize regular aerobic exercise, smoking cessation, gradual weight management, and replacing refined carbohydrates with whole foods; do not start alcohol to raise HDL.",
        evidenceLabels: ["HDL Cholesterol Low", "Cardiometabolic signal"],
      },
    ],
    tags: ["hdl", "good cholesterol", "lipid", "cardiovascular", "metabolic syndrome", "exercise", "metabolic"],
  },
  {
    id: "triglycerides",
    kind: "biomarker",
    domain: "metabolic",
    panelId: "lipid",
    panelDisplayName: PANEL,
    displayName: "Triglycerides",
    sourceFile: SOURCE_FILE,
    aliases: ["triglycerides", "tg", "triglyceride", "serum triglycerides"],
    canonicalUnit: "mg/dL",
    unitConversions: {
      "mmol/l": { factor: 88.57 },
    },
    referenceRanges: {
      default: { min: 0, max: 149 },
      displayLabel: "Normal: below 150 mg/dL (fasting)",
    },
    guidance: {
      whenLow: {
        summary:
          "Low triglycerides are usually not concerning and may reflect a low-fat diet, hyperthyroidism, or malabsorption. They are interpreted with overall nutrition and other lipid values.",
        commonSymptoms: [
          "Usually no symptoms",
          "Weight loss or fatigue if hyperthyroidism or malabsorption is present",
        ],
        dietSuggestions: [
          "Maintain balanced meals with healthy fats, protein, and complex carbohydrates",
          "Ensure adequate calorie and nutrient intake",
        ],
        lifestyleSuggestions: [
          "Review thyroid health if persistently low with symptoms",
          "Avoid unnecessary dietary restriction",
        ],
        avoidList: ["Very low-fat crash diets", "Skipping meals"],
        recommendedFollowUpTests: [
          "Repeat Fasting Lipid Profile",
          "Thyroid Function Test (TSH) if unexplained",
        ],
      },
      whenHigh: {
        summary:
          "High triglycerides are associated with insulin resistance, metabolic syndrome, fatty liver, excess alcohol, and high refined-carbohydrate intake. Very high levels (above 500 mg/dL) increase the risk of pancreatitis and need prompt medical review.",
        commonSymptoms: [
          "Usually no symptoms",
          "Eruptive xanthomas (small yellowish bumps) or abdominal pain with very high levels",
        ],
        dietSuggestions: [
          "Cut back on sugary drinks, fruit juices, sweets, and refined carbohydrates",
          "Limit or avoid alcohol",
          "Choose omega-3-rich fish (salmon, mackerel, sardines) if suitable, plus walnuts, flaxseed, and chia",
          "Fill meals with vegetables, legumes, whole grains, and lean protein",
          "Avoid deep-fried and high-fat processed foods",
        ],
        lifestyleSuggestions: [
          "Aim for 150 minutes/week of moderate aerobic exercise",
          "Work toward gradual weight loss and better glycemic control",
          "Take prescribed medicines consistently and review medicines that raise triglycerides",
          "Repeat the test after 8–12 weeks of consistent changes",
        ],
        avoidList: [
          "Alcohol, especially beer and sweet cocktails",
          "Sugar-sweetened drinks and refined sweets",
          "Deep-fried and ultra-processed foods",
          "Uncontrolled diabetes and sedentary habits",
        ],
        recommendedFollowUpTests: [
          "Repeat Fasting Lipid Profile",
          "HbA1c and Fasting Glucose",
          "Liver Function Tests",
          "Thyroid Function Test (TSH)",
          "Kidney Function Tests",
          "Review of medicines (steroids, estrogen, retinoids)",
        ],
      },
      general: {
        summary:
          "Triglycerides are a form of fat carried in the blood. Levels are best checked after a 9–12 hour fast and are strongly influenced by alcohol, sugars, refined carbohydrates, weight, and glucose control.",
        commonSymptoms: [],
        dietSuggestions: ["Limit sugary drinks and alcohol; choose whole, fiber-rich foods"],
        lifestyleSuggestions: ["Exercise regularly and repeat testing after 8–12 weeks of changes"],
        avoidList: ["Alcohol excess", "Sugary drinks"],
        recommendedFollowUpTests: ["Fasting Lipid Profile", "HbA1c", "Liver function"],
      },
    },
    insightRules: [
      {
        id: "hypertriglyceridemia_metabolic_risk",
        title: "High Triglycerides — Metabolic & Pancreatitis Risk Review",
        severity: "warning",
        checkupFrequency: "Repeat fasting lipid profile in 3 months or sooner if markedly elevated",
        matchMode: "all",
        clauses: [{ biomarker: { id: "triglycerides", status: ["High"] } }],
        prediction:
          "Triglycerides at or above 150 mg/dL cluster with insulin resistance, fatty liver, and cardiovascular risk. Levels above 500 mg/dL can cause pancreatitis, especially with alcohol use or uncontrolled diabetes.",
        actionPlan:
          "Repeat a fasting lipid profile and review HbA1c, liver function, alcohol intake, and medicines with your clinician. Cut sugary drinks and alcohol, reduce refined carbohydrates, add omega-3-rich foods, and exercise regularly. Seek urgent care for severe abdominal pain with very high triglycerides.",
        evidenceLabels: ["Triglycerides High", "Metabolic risk", "Pancreatitis precaution"],
      },
    ],
    tags: ["triglycerides", "tg", "lipid", "fatty liver", "pancreatitis", "metabolic syndrome", "metabolic"],
  },
];
