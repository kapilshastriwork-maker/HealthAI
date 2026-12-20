import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/ophthalmology/glaucoma_myopia.ts";

export const glaucomaMyopiaTopics: ClinicalTopicEntry[] = [
  {
    id: "glaucoma_myopia_risk",
    kind: "condition_protocol",
    domain: "ophthalmology",
    panelId: "none",
    panelDisplayName: "Ophthalmic Risk Protocol",
    displayName: "Glaucoma & High Myopia Risk",
    sourceFile: SOURCE_FILE,
    relatedProfileConditions: [
      "myopia",
      "high_myopia",
      "hypermetropia",
      "diabetes",
    ],
    aliases: [
      "glaucoma",
      "glaucoma risk",
      "myopia",
      "high myopia",
      "short sightedness",
      "nearsightedness",
      "hypermetropia",
      "far sightedness",
      "eye pressure",
      "iop",
      "retinal screening",
    ],
    guidance: {
      general: {
        summary:
          "People with refractive errors — especially high myopia or hypermetropia — and elevated blood sugar may have a higher long-term risk of glaucoma and other eye complications. Glaucoma is often silent until vision loss is advanced, so scheduled pressure, optic nerve, and retinal screening matters.",
        commonSymptoms: [
          "Often no symptoms in early glaucoma",
          "Gradual loss of side (peripheral) vision",
          "Tunnel vision in advanced disease",
          "Eye pain, redness, or halos around lights (acute angle-closure — seek urgent care)",
          "Blurred or fluctuating vision",
          "Frequent changes in eyeglass prescription",
          "Night-vision difficulty",
        ],
        dietSuggestions: [
          "Eat dark leafy greens, colorful vegetables, and berries rich in antioxidants (lutein, zeaxanthin, vitamin C)",
          "Choose omega-3-rich foods such as walnuts, flaxseed, and fish if suitable",
          "Limit sugary drinks and refined carbohydrates, especially with diabetes or prediabetes",
          "Maintain steady hydration and limit excess caffeine if you are sensitive",
        ],
        lifestyleSuggestions: [
          "Schedule a comprehensive dilated eye exam with IOP tonometry and optic nerve/OCT assessment every 6 months when risk factors are present",
          "Keep blood glucose, HbA1c, and blood pressure in target ranges",
          "Use UV-protective sunglasses outdoors and take regular breaks from screens",
          "Sleep with the head slightly elevated if advised, and avoid prolonged inverted postures (headstands, certain yoga inversions)",
          "Know your family eye history and share it with your ophthalmologist",
        ],
        avoidList: [
          "Rubbing eyes vigorously, especially with high myopia",
          "Smoking and tobacco use",
          "Uncontrolled blood sugar and blood pressure",
          "Skipping eye exams because vision seems normal",
          "Steroid eye drops or oral steroids without medical supervision",
          "Heavy weightlifting or inverted postures with uncontrolled eye pressure unless cleared by your eye doctor",
        ],
        recommendedFollowUpTests: [
          "Comprehensive Dilated Eye Exam",
          "Intraocular Pressure (IOP) Tonometry",
          "Dilated Optic Nerve Exam & OCT Scan",
          "Visual Field Perimetry",
          "Corneal Pachymetry (if indicated)",
          "Fundus Exam for Diabetic Retinopathy",
          "HbA1c and Fasting Glucose",
        ],
      },
    },
    insightRules: [
      {
        id: "early_glaucoma_risk_alert",
        title: "Early Glaucoma Risk Alert",
        severity: "warning",
        targetAgeNote: "Risk peaks around age 40",
        checkupFrequency: "Every 6 months",
        matchMode: "all",
        clauses: [
          {
            anyOf: [
              { profileCondition: "myopia", myopiaDioptersMax: -4.0 },
              { profileCondition: "high_myopia" },
              { profileCondition: "hypermetropia" },
            ],
          },
          {
            anyOf: [
              { profileCondition: "diabetes" },
              { biomarker: { id: "fasting_glucose", status: ["High"] } },
              { biomarker: { id: "hba1c", status: ["High", "Critical"] } },
            ],
          },
          { ageMin: 20 },
        ],
        prediction:
          "Combined refractive error and elevated blood sugar significantly increase risk of developing Glaucoma around age 40.",
        actionPlan:
          "Schedule a comprehensive eye exam (Intraocular Pressure / IOP tonometry + dilated optic nerve & OCT scan) every 6 months to detect pressure shifts before vision loss occurs.",
        evidenceLabels: [
          "Refractive error: myopia ≤ -4.0 D, high myopia, or hypermetropia",
          "Elevated glucose: diabetes, high fasting glucose, or high HbA1c",
          "Age 20 or older",
        ],
      },
      {
        id: "diabetic_retinopathy_screening",
        title: "Diabetes — Annual Dilated Retinal Screening",
        severity: "preventive",
        targetAgeNote: "Adults with Type 1 or Type 2 diabetes",
        checkupFrequency: "Annually, or more often if retinopathy is present",
        matchMode: "all",
        clauses: [{ profileCondition: "diabetes" }],
        prediction:
          "Diabetes can damage retinal blood vessels even before vision changes. Annual dilated eye exams detect treatable retinopathy early, and combining glycemic and blood-pressure control lowers the risk of vision loss.",
        actionPlan:
          "Book a dilated fundus examination annually (or as advised by an ophthalmologist) and keep HbA1c, blood pressure, and lipids in target range. Seek prompt eye review for sudden floaters, flashes, or vision loss.",
        evidenceLabels: ["Diabetes profile", "Preventive eye screening"],
      },
    ],
    tags: [
      "glaucoma",
      "myopia",
      "high myopia",
      "hypermetropia",
      "diabetes",
      "eye exam",
      "iop",
      "oct",
      "vision",
      "screening",
      "ophthalmology",
    ],
  },
];
