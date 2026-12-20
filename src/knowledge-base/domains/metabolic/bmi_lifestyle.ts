import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/metabolic/bmi_lifestyle.ts";

export const bmiLifestyleTopics: ClinicalTopicEntry[] = [
  {
    id: "bmi_cardiac_metabolic",
    kind: "condition_protocol",
    domain: "metabolic",
    panelId: "none",
    panelDisplayName: "Lifestyle & Cardiometabolic Risk Protocol",
    displayName: "BMI & Cardiac-Metabolic Risk Protocol",
    sourceFile: SOURCE_FILE,
    relatedProfileConditions: [
      "overweight",
      "obesity",
      "central_obesity",
      "prediabetes",
      "diabetes",
      "hypertension",
      "metabolic_syndrome",
    ],
    aliases: [
      "bmi",
      "body mass index",
      "weight management",
      "weight loss",
      "overweight",
      "obesity",
      "cardiac metabolic risk",
      "cardiometabolic risk",
      "metabolic syndrome",
    ],
    guidance: {
      general: {
        summary:
          "BMI (body mass index) is a screening measure of weight relative to height. It does not distinguish muscle from fat, so it is interpreted alongside waist circumference, blood pressure, lipids, and glucose. Small, sustainable changes in daily steps and portion balance meaningfully lower cardiac and Type 2 diabetes risk.",
        commonSymptoms: [
          "Often no symptoms",
          "Breathlessness or reduced stamina with exertion",
          "Snoring or daytime sleepiness (possible sleep apnea)",
          "Joint aches in the knees or lower back",
          "Fatigue and low energy",
        ],
        dietSuggestions: [
          "Fill half the plate with non-starchy vegetables and a quarter with lean protein",
          "Choose whole grains and millets over refined flour and sugary cereals",
          "Limit sweetened drinks, fruit juices, deep-fried snacks, and late-night eating",
          "Practice portion balance: smaller plates, slower eating, and structured meal times",
          "Keep a simple food and hunger log for two weeks to spot patterns",
        ],
        lifestyleSuggestions: [
          "Start with a consistent 1,000 steps/day walk and gradually progress toward 10,000 steps/day",
          "Add two days per week of light resistance exercise (bodyweight squats, wall push-ups, bands) as mobility allows",
          "Break up long sitting periods with 3–5 minutes of walking every hour",
          "Target 7–9 hours of sleep with consistent sleep and wake times",
          "Track waist circumference and weight weekly rather than daily",
        ],
        avoidList: [
          "Sugar-sweetened beverages and packaged fruit juices",
          "Skipping breakfast and then overeating late at night",
          "Crash diets, detox teas, or rapid weight-loss pills",
          "Smoking and excess alcohol",
          "Screen time longer than two hours without a movement break",
        ],
        recommendedFollowUpTests: [
          "HbA1c",
          "Fasting Lipid Profile",
          "Resting Blood Pressure (and home BP log)",
          "Fasting Glucose",
          "Waist Circumference and Waist-to-Height Ratio",
          "Liver Function Tests if fatty liver is suspected",
          "Thyroid Function (TSH) if weight gain is unexplained",
        ],
      },
    },
    insightRules: [
      {
        id: "bmi_overweight_walking_progression",
        title: "Overweight — Start Walking, Build to 10,000 Steps",
        severity: "preventive",
        targetAgeNote: "Adults with a BMI of 25–29.9 and additional metabolic risk factors",
        checkupFrequency: "Reassess BMI, waist circumference, and blood pressure every 3–6 months",
        matchMode: "all",
        clauses: [{ bmiMin: 25, bmiMax: 29.9 }],
        prediction:
          "A BMI in the overweight range (25–29.9) raises the risk of high blood pressure, dyslipidemia, fatty liver, and Type 2 diabetes, especially when fat is concentrated around the waist. Even modest weight reduction of 5–7% lowers these risks.",
        actionPlan:
          "Start with a consistent 1,000 steps/day walk and gradually progress toward 10,000 steps/day alongside portion balance to reduce weight and prevent cardiac and Type 2 diabetes complications.",
        evidenceLabels: ["BMI 25–29.9 (Overweight)", "Weight management", "Cardiometabolic prevention"],
      },
      {
        id: "bmi_obese_walking_progression",
        title: "Obesity — Gradual Walking & Cardiometabolic Protection",
        severity: "warning",
        targetAgeNote: "Adults with a BMI of 30 or higher; screen for sleep apnea and fatty liver",
        checkupFrequency: "Review weight, waist circumference, BP, HbA1c, and lipids every 3 months until stable",
        matchMode: "all",
        clauses: [{ bmiMin: 30 }],
        prediction:
          "A BMI of 30 or higher increases the risk of Type 2 diabetes, hypertension, dyslipidemia, sleep apnea, fatty liver, and joint disease. Modest, sustained weight loss (5–10%) improves blood pressure, glucose, and lipid profiles even before reaching a goal weight.",
        actionPlan:
          "Start with a consistent 1,000 steps/day walk and gradually progress toward 10,000 steps/day alongside portion balance to reduce weight and prevent cardiac and Type 2 diabetes complications.",
        evidenceLabels: ["BMI ≥ 30 (Obesity)", "Weight management", "Cardiometabolic risk"],
      },
    ],
    tags: [
      "bmi",
      "body mass index",
      "weight",
      "overweight",
      "obesity",
      "walking",
      "steps",
      "cardiac",
      "diabetes",
      "lifestyle",
      "metabolic",
    ],
  },
];
