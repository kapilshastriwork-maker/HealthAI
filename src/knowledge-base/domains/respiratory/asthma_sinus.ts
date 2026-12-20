import type { ClinicalTopicEntry } from "../../schema";

const SOURCE_FILE =
  "src/knowledge-base/domains/respiratory/asthma_sinus.ts";

export const asthmaSinusTopics: ClinicalTopicEntry[] = [
  {
    id: "asthma_sinus_protocol",
    kind: "condition_protocol",
    domain: "respiratory",
    panelId: "none",
    panelDisplayName: "Respiratory Care Protocol",
    displayName: "Asthma & Sinusitis Care Protocol",
    sourceFile: SOURCE_FILE,
    relatedProfileConditions: ["asthma", "sinusitis"],
    aliases: [
      "asthma",
      "bronchial asthma",
      "sinusitis",
      "sinus infection",
      "rhinosinusitis",
      "wheezing",
      "asthma sinus protocol",
      "rescue inhaler",
      "allergic airway",
    ],
    guidance: {
      general: {
        summary:
          "Asthma is a chronic airway inflammation disorder with variable airflow obstruction; sinusitis is inflammation of the paranasal sinuses. They often coexist — allergic rhinitis and viral infections can trigger both — so one action plan should cover airway protection, trigger control, and early flare management.",
        commonSymptoms: [
          "Wheezing, chest tightness, or shortness of breath",
          "Cough, especially at night or early morning",
          "Exercise- or cold-air-induced breathlessness",
          "Nasal congestion, facial pressure, or headache",
          "Thick nasal discharge, post-nasal drip, or sore throat",
          "Reduced sense of smell during sinus flares",
          "Fever with facial pain suggesting acute sinus infection",
        ],
        dietSuggestions: [
          "Warm fluids such as water, clear soups, and herbal tea keep airways and sinuses hydrated",
          "Choose anti-inflammatory foods: colorful vegetables, fruits, whole grains, ginger, turmeric, and omega-3 sources",
          "Keep protein and fluid intake adequate during flares; eat small frequent meals if breathless",
          "Track food triggers only if you notice a consistent reaction, and avoid unnecessary elimination diets",
        ],
        lifestyleSuggestions: [
          "Wear an N95 or well-fitting protective mask outdoors on high-pollution or pollen days, and during cleaning or dusty work",
          "Keep the rescue bronchodilator inhaler accessible at all times and check the dose counter and expiry date",
          "Follow your written asthma action plan and take controller inhalers as prescribed, using a spacer correctly",
          "Elevate the head of the bed slightly during sinus flares to improve drainage",
          "Use warm steam inhalation or saline nasal rinses with distilled or sterile water for sinus congestion",
          "Keep windows closed during high pollen, dust storms, or outdoor burning; use a clean HEPA filter indoors if available",
          "Discuss influenza and other recommended vaccines with your clinician",
        ],
        avoidList: [
          "Dust, smoke, pollen, strong fragrances, and construction dust",
          "Cold drinks and ice water at night, especially if they trigger cough or wheeze",
          "Smoking and secondhand smoke",
          "Burning incense, mosquito coils, or firewood indoors",
          "Dry sweeping or dusty cleaning — damp-dust or vacuum instead",
          "Stopping controller inhalers when feeling better without medical advice",
          "Frequent rescue inhaler use (more than two days per week needs clinical review)",
        ],
        recommendedFollowUpTests: [
          "Spirometry / Pulmonary Function Test (PFT)",
          "Peak Expiratory Flow (PEF) monitoring",
          "Serum IgE and allergy testing if triggers are unclear",
          "Fractional Exhaled Nitric Oxide (FeNO) if available",
          "Chest X-ray if symptoms are atypical or persistent",
          "CT of paranasal sinuses if chronic or recurrent sinusitis is suspected",
        ],
      },
    },
    insightRules: [
      {
        id: "active_asthma_airway_protection",
        title: "Active Asthma — Airway Protection & Action Plan",
        severity: "warning",
        targetAgeNote: "Children and adults with persistent or seasonal asthma symptoms",
        checkupFrequency: "Review every 3–6 months or after any flare",
        matchMode: "all",
        clauses: [{ profileCondition: "asthma" }],
        prediction:
          "Active asthma can flare with allergens, cold air, respiratory infections, smoke, or poor controller adherence. Uncontrolled symptoms and frequent rescue-inhaler use raise the risk of a severe exacerbation.",
        actionPlan:
          "Keep the rescue bronchodilator inhaler accessible, follow the written asthma action plan, use a spacer with inhaled medicines, wear an N95 mask in dusty or smoky environments, avoid cold drinks at night if they trigger symptoms, and review inhaler technique and controller therapy with your clinician.",
        evidenceLabels: ["Asthma profile", "Airway hyperresponsiveness", "Rescue inhaler"],
      },
      {
        id: "active_sinusitis_drainage_control",
        title: "Active Sinusitis — Drainage & Trigger Control",
        severity: "warning",
        targetAgeNote: "Adults with acute, recurrent, or chronic sinus symptoms",
        checkupFrequency: "Review after 2–4 weeks if symptoms persist; seek urgent care for eye swelling or severe headache",
        matchMode: "all",
        clauses: [{ profileCondition: "sinusitis" }],
        prediction:
          "Sinus inflammation worsens with dry air, dust, smoke, allergies, and cold exposure at night, leading to facial pressure, post-nasal drip, poor sleep, and sometimes secondary infection.",
        actionPlan:
          "Hydrate with warm fluids, elevate the head of the bed slightly, use warm steam or saline nasal rinses with sterile water, avoid cold drinks and ice water at night, and reduce dust, smoke, and pollen exposure. Seek review for fever, worsening facial swelling, or symptoms lasting beyond 10 days.",
        evidenceLabels: ["Sinusitis profile", "Mucosal inflammation", "Drainage care"],
      },
      {
        id: "asthma_sinus_overlap_flare_prevention",
        title: "Asthma + Sinusitis Overlap — Combined Flare Prevention",
        severity: "warning",
        targetAgeNote: "Adults with coexisting airway and sinus symptoms",
        checkupFrequency: "Every 3–6 months or during seasonal flares",
        matchMode: "all",
        clauses: [
          { profileCondition: "asthma" },
          { profileCondition: "sinusitis" },
        ],
        prediction:
          "Coexisting asthma and sinusitis often share allergic and infectious triggers. Untreated sinus inflammation can worsen asthma control, and seasonal flares frequently affect both the nose and the chest together.",
        actionPlan:
          "Treat nose and sinus inflammation alongside asthma, keep the rescue inhaler accessible, use saline rinses and mask/trigger precautions, and ask your clinician about allergy evaluation (Serum IgE) plus spirometry/PFT monitoring. Seek urgent care for severe breathlessness, blue lips, or inability to speak in full sentences.",
        evidenceLabels: ["Asthma profile", "Sinusitis profile", "United airway disease"],
      },
    ],
    tags: [
      "asthma",
      "sinusitis",
      "inhaler",
      "spirometry",
      "ige",
      "mask",
      "dust",
      "smoke",
      "pollen",
      "cold drinks",
      "steam",
      "saline rinse",
      "respiratory",
    ],
  },
];
