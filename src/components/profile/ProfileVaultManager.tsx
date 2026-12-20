"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Cigarette,
  CircleAlert,
  CircleCheck,
  Database,
  Download,
  Eye,
  FileJson,
  FileText,
  FlaskConical,
  Glasses,
  HeartPulse,
  Info,
  LoaderCircle,
  Moon,
  Pill,
  Plus,
  Save,
  Scale,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  calculateBMI,
  clearAllVaultData,
  exportVaultJson,
  getBMICategory,
  importVaultJson,
  saveUserProfile,
  type BMICategory,
  type UserProfileInput,
} from "@/lib/agents/db-manager";
import {
  db,
  type ActivityLevel,
  type BiologicalSex,
  type UserProfile,
} from "@/lib/db/dexie";
import { loadDemoPatient } from "@/lib/db/demo-patient";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Constants & form model                                                     */
/* -------------------------------------------------------------------------- */

const LOADING = "loading" as const;
const TOTAL_STEPS = 3;

const STEP_META: Array<{
  number: number;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    number: 1,
    label: "Personal & Body",
    shortLabel: "Profile",
    description: "Basics & live BMI",
    icon: UserRound,
  },
  {
    number: 2,
    label: "Conditions & Vision",
    shortLabel: "Health",
    description: "Context & lifestyle",
    icon: HeartPulse,
  },
  {
    number: 3,
    label: "Vault Controls",
    shortLabel: "Vault",
    description: "Demo, backup & reset",
    icon: Database,
  },
];

const SEX_OPTIONS: Array<{ value: BiologicalSex; label: string }> = [
  { value: "F", label: "Female" },
  { value: "M", label: "Male" },
  { value: "Other", label: "Other" },
];

const CONDITION_OPTIONS = [
  { value: "diabetes", label: "Diabetes" },
  { value: "hypertension", label: "High BP" },
  { value: "asthma", label: "Asthma" },
  { value: "sinusitis", label: "Sinus Issues" },
  { value: "thyroid", label: "Thyroid" },
  { value: "cardiac_history", label: "Cardiac History" },
] as const;

const PRESET_INTOLERANCES = [
  { value: "lactose", label: "Lactose" },
  { value: "gluten", label: "Gluten" },
] as const;

const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; label: string }> = [
  { value: "sedentary", label: "Sedentary" },
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "active", label: "Active" },
];

const BMI_TONE: Record<
  BMICategory,
  { badge: BadgeVariant; description: string }
> = {
  Underweight: {
    badge: "info",
    description:
      "Below the healthy range — a clinician can help assess underlying causes.",
  },
  Normal: {
    badge: "normal",
    description: "Healthy range for most adults. Keep up your current habits.",
  },
  Overweight: {
    badge: "low",
    description:
      "Above the healthy range — small, consistent daily changes make a difference.",
  },
  Obese: {
    badge: "high",
    description:
      "Elevated cardiometabolic risk — structured nutrition and activity support helps.",
  },
};

interface ProfileFormState {
  name: string;
  age: string;
  sex: BiologicalSex;
  heightCm: string;
  weightKg: string;
  conditions: string[];
  intolerances: string[];
  vision: {
    hasMyopia: boolean;
    myopiaDiopters: string;
    hasHypermetropia: boolean;
    hypermetropiaDiopters: string;
  };
  lifestyle: {
    activityLevel: ActivityLevel;
    sleepHours: string;
    smoker: boolean;
  };
}

type BannerTone = "success" | "error" | "info";
type BusyAction = "save" | "demo" | "export" | "import" | "reset" | null;

interface BannerState {
  tone: BannerTone;
  message: string;
}

function createDefaultForm(): ProfileFormState {
  return {
    name: "",
    age: "25",
    sex: "Other",
    heightCm: "165",
    weightKg: "65",
    conditions: [],
    intolerances: [],
    vision: {
      hasMyopia: false,
      myopiaDiopters: "-1.00",
      hasHypermetropia: false,
      hypermetropiaDiopters: "1.00",
    },
    lifestyle: {
      activityLevel: "light",
      sleepHours: "7",
      smoker: false,
    },
  };
}

function profileToForm(profile: UserProfile): ProfileFormState {
  return {
    name: profile.name,
    age: String(profile.age),
    sex: profile.sex,
    heightCm: String(profile.heightCm),
    weightKg: String(profile.weightKg),
    conditions: [...profile.conditions],
    intolerances: [...profile.intolerances],
    vision: {
      hasMyopia: profile.vision.hasMyopia,
      myopiaDiopters:
        profile.vision.myopiaDiopters !== undefined
          ? String(profile.vision.myopiaDiopters)
          : "-1.00",
      hasHypermetropia: profile.vision.hasHypermetropia,
      hypermetropiaDiopters:
        profile.vision.hypermetropiaDiopters !== undefined
          ? String(profile.vision.hypermetropiaDiopters)
          : "1.00",
    },
    lifestyle: {
      activityLevel: profile.lifestyle.activityLevel,
      sleepHours: String(profile.lifestyle.sleepHours),
      smoker: profile.lifestyle.smoker,
    },
  };
}

function normalizeTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

function humanizeTag(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) =>
      part.length <= 3
        ? part.toUpperCase()
        : `${part.charAt(0).toUpperCase()}${part.slice(1)}`,
    )
    .join(" ");
}

function formToProfileInput(form: ProfileFormState): UserProfileInput {
  const myopiaValue = Number(form.vision.myopiaDiopters);
  const hypermetropiaValue = Number(form.vision.hypermetropiaDiopters);

  return {
    name: form.name.trim(),
    age: Number(form.age),
    sex: form.sex,
    heightCm: Number(form.heightCm),
    weightKg: Number(form.weightKg),
    conditions: [...form.conditions],
    intolerances: [...form.intolerances],
    vision: {
      hasMyopia: form.vision.hasMyopia,
      ...(form.vision.hasMyopia && Number.isFinite(myopiaValue)
        ? { myopiaDiopters: -Math.abs(myopiaValue) }
        : {}),
      hasHypermetropia: form.vision.hasHypermetropia,
      ...(form.vision.hasHypermetropia && Number.isFinite(hypermetropiaValue)
        ? { hypermetropiaDiopters: Math.abs(hypermetropiaValue) }
        : {}),
    },
    lifestyle: {
      activityLevel: form.lifestyle.activityLevel,
      sleepHours: Number(form.lifestyle.sleepHours),
      smoker: form.lifestyle.smoker,
    },
    onboardingCompleted: true,
  };
}

function validatePersonal(form: ProfileFormState): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!form.name.trim()) {
    errors.name = "Please enter a name for your profile.";
  }

  const age = Number(form.age);
  if (!form.age.trim() || !Number.isFinite(age) || age <= 0 || age > 130) {
    errors.age = "Enter an age between 1 and 130.";
  }

  const height = Number(form.heightCm);
  if (
    !form.heightCm.trim() ||
    !Number.isFinite(height) ||
    height < 50 ||
    height > 250
  ) {
    errors.heightCm = "Enter height in cm (50–250).";
  }

  const weight = Number(form.weightKg);
  if (
    !form.weightKg.trim() ||
    !Number.isFinite(weight) ||
    weight < 10 ||
    weight > 400
  ) {
    errors.weightKg = "Enter weight in kg (10–400).";
  }

  return errors;
}

function validateHealth(form: ProfileFormState): Record<string, string> {
  const errors: Record<string, string> = {};

  if (form.vision.hasMyopia) {
    const value = Number(form.vision.myopiaDiopters);
    if (
      !form.vision.myopiaDiopters.trim() ||
      !Number.isFinite(value) ||
      Math.abs(value) <= 0 ||
      Math.abs(value) > 30
    ) {
      errors.myopiaDiopters = "Enter myopia between -0.25 and -30.00 D.";
    }
  }

  if (form.vision.hasHypermetropia) {
    const value = Number(form.vision.hypermetropiaDiopters);
    if (
      !form.vision.hypermetropiaDiopters.trim() ||
      !Number.isFinite(value) ||
      Math.abs(value) <= 0 ||
      Math.abs(value) > 30
    ) {
      errors.hypermetropiaDiopters =
        "Enter hypermetropia between +0.25 and +30.00 D.";
    }
  }

  const sleep = Number(form.lifestyle.sleepHours);
  if (
    !form.lifestyle.sleepHours.trim() ||
    !Number.isFinite(sleep) ||
    sleep < 0 ||
    sleep > 24
  ) {
    errors.sleepHours = "Enter sleep hours between 0 and 24.";
  }

  return errors;
}

/* -------------------------------------------------------------------------- */
/*  Presentational helpers                                                     */
/* -------------------------------------------------------------------------- */

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-primary bg-primary"
          : "border-line-strong bg-slate-200",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block size-4 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)] transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-[3px]",
        )}
      />
    </button>
  );
}

function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-ink-secondary"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium leading-4 text-high">{error}</p>
      ) : hint ? (
        <p className="text-[11px] leading-4 text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function SectionPanel({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface-subtle/45 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold tracking-[-0.01em] text-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function BmiCard({
  bmi,
  category,
  heightCm,
  weightKg,
}: {
  bmi: number | null;
  category: BMICategory | null;
  heightCm: number | null;
  weightKg: number | null;
}) {
  const tone = category ? BMI_TONE[category] : null;
  const markerPercent =
    bmi !== null
      ? Math.min(100, Math.max(0, ((bmi - 15) / 25) * 100))
      : 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-teal-100 bg-linear-to-br from-primary-soft via-white to-white p-5 shadow-card sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-14 size-40 rounded-full bg-primary-accent/10 blur-2xl"
      />

      <div className="relative flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
          <Scale className="size-4 text-primary" aria-hidden="true" />
          Live BMI
        </span>
        {category ? (
          <Badge variant={tone?.badge ?? "default"} dot>
            {category}
          </Badge>
        ) : (
          <Badge variant="default">Awaiting height &amp; weight</Badge>
        )}
      </div>

      <div className="relative mt-4 flex items-end gap-2">
        <span
          key={bmi ?? "empty"}
          className="clinical-value text-[46px] font-semibold leading-none tracking-[-0.05em] text-ink transition-colors duration-300 sm:text-[52px]"
        >
          {bmi !== null ? bmi.toFixed(1) : "—"}
        </span>
        <span className="mb-1.5 text-xs font-medium text-ink-muted">kg/m²</span>
      </div>

      <p className="relative mt-2 min-h-10 text-pretty text-xs leading-5 text-ink-muted">
        {tone?.description ??
          "Enter a valid height and weight to calculate BMI instantly."}
      </p>

      <div className="relative mt-4">
        <div className="relative h-6">
          <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface-muted">
            <span className="absolute inset-y-0 left-0 w-[14%] bg-blue-400/75" />
            <span className="absolute inset-y-0 left-[14%] w-[26%] bg-emerald-400/85" />
            <span className="absolute inset-y-0 left-[40%] w-[20%] bg-amber-400/85" />
            <span className="absolute inset-y-0 left-[60%] right-0 bg-rose-400/80" />
          </div>
          {bmi !== null ? (
            <span
              aria-hidden="true"
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-ink shadow-[0_2px_8px_rgba(15,23,42,0.35)] transition-[left] duration-500 ease-out"
              style={{ left: `${markerPercent}%` }}
            />
          ) : null}
        </div>
        <div className="mt-1.5 flex justify-between text-[9px] font-semibold tracking-[0.04em] text-ink-muted">
          <span>15</span>
          <span>18.5</span>
          <span>25</span>
          <span>30</span>
          <span>40+</span>
        </div>
      </div>

      <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-line/70 pt-3.5">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Height
          </p>
          <p className="clinical-value mt-1 text-[11px] font-semibold text-ink">
            {heightCm !== null ? `${heightCm} cm` : "—"}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Weight
          </p>
          <p className="clinical-value mt-1 text-[11px] font-semibold text-ink">
            {weightKg !== null ? `${weightKg} kg` : "—"}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Category
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink">
            {category ?? "—"}
          </p>
        </div>
      </div>
    </div>
  );
}

function VaultStatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-subtle/55 p-3.5 sm:p-4">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl border",
          tone,
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="clinical-value text-xl font-semibold leading-none tracking-[-0.04em] text-ink">
          {value}
        </p>
        <p className="mt-1.5 text-[9.5px] font-bold uppercase leading-4 tracking-[0.11em] text-ink-muted">
          {label}
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main component                                                             */
/* -------------------------------------------------------------------------- */

export function ProfileVaultManager() {
  const [form, setForm] = useState<ProfileFormState>(() => createDefaultForm());
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [customIntolerance, setCustomIntolerance] = useState("");
  const [demoConfirm, setDemoConfirm] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const syncedProfileStampRef = useRef<string | null>(null);

  const profileState = useLiveQuery<UserProfile | null, typeof LOADING>(
    async () => (await db.userProfile.get("active")) ?? null,
    [],
    LOADING,
  );

  const vaultStats = useLiveQuery(
    async () => {
      const [documents, readings, vitals, medications] = await Promise.all([
        db.documents.count(),
        db.biomarkerObservations.count(),
        db.vitalsSnapshot.count(),
        db.medications.count(),
      ]);
      return { documents, readings, vitals, medications };
    },
    [],
    { documents: 0, readings: 0, vitals: 0, medications: 0 },
  );

  const profile = profileState === LOADING ? null : profileState;

  // Keep the form in sync when the profile is saved, imported, demo-loaded, or cleared.
  useEffect(() => {
    if (profileState === LOADING) {
      return;
    }

    if (profileState === null) {
      if (syncedProfileStampRef.current !== "__none__") {
        syncedProfileStampRef.current = "__none__";
        setForm(createDefaultForm());
      }
      return;
    }

    if (syncedProfileStampRef.current !== profileState.updatedAt) {
      syncedProfileStampRef.current = profileState.updatedAt;
      setForm(profileToForm(profileState));
    }
  }, [profileState]);

  const numericHeight = Number(form.heightCm);
  const numericWeight = Number(form.weightKg);
  const heightValid =
    Boolean(form.heightCm.trim()) &&
    Number.isFinite(numericHeight) &&
    numericHeight > 0;
  const weightValid =
    Boolean(form.weightKg.trim()) &&
    Number.isFinite(numericWeight) &&
    numericWeight > 0;
  const bmiValue =
    heightValid && weightValid
      ? calculateBMI(numericHeight, numericWeight)
      : null;
  const bmiCategory = bmiValue !== null ? getBMICategory(bmiValue) : null;

  const hasVaultData =
    Boolean(profile) ||
    vaultStats.documents > 0 ||
    vaultStats.readings > 0 ||
    vaultStats.medications > 0;

  const extraConditions = form.conditions.filter(
    (condition) =>
      !CONDITION_OPTIONS.some((option) => option.value === condition),
  );
  const customIntolerances = form.intolerances.filter(
    (intolerance) =>
      !PRESET_INTOLERANCES.some((option) => option.value === intolerance),
  );
  const isBusy = busyAction !== null;

  function clearErrors() {
    if (Object.keys(errors).length > 0) {
      setErrors({});
    }
  }

  function updateForm(updater: (previous: ProfileFormState) => ProfileFormState) {
    setForm(updater);
    clearErrors();
  }

  function applyPendingIntolerance(
    base: ProfileFormState,
  ): ProfileFormState {
    const tag = normalizeTag(customIntolerance);
    if (!tag) {
      return base;
    }

    return {
      ...base,
      intolerances: Array.from(new Set([...base.intolerances, tag])),
    };
  }

  function toggleCondition(value: string) {
    updateForm((previous) => ({
      ...previous,
      conditions: previous.conditions.includes(value)
        ? previous.conditions.filter((condition) => condition !== value)
        : [...previous.conditions, value],
    }));
  }

  function removeCondition(value: string) {
    updateForm((previous) => ({
      ...previous,
      conditions: previous.conditions.filter((condition) => condition !== value),
    }));
  }

  function toggleIntolerance(value: string) {
    updateForm((previous) => ({
      ...previous,
      intolerances: previous.intolerances.includes(value)
        ? previous.intolerances.filter((item) => item !== value)
        : [...previous.intolerances, value],
    }));
  }

  function removeIntolerance(value: string) {
    updateForm((previous) => ({
      ...previous,
      intolerances: previous.intolerances.filter((item) => item !== value),
    }));
  }

  function addCustomIntolerance() {
    const tag = normalizeTag(customIntolerance);
    if (!tag) {
      return;
    }

    updateForm((previous) => ({
      ...previous,
      intolerances: Array.from(new Set([...previous.intolerances, tag])),
    }));
    setCustomIntolerance("");
  }

  function handleContinue() {
    if (step === 1) {
      const nextErrors = validatePersonal(form);
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }

      setErrors({});
      setStep(2);
      return;
    }

    if (step === 2) {
      const effective = applyPendingIntolerance(form);
      if (effective !== form) {
        setForm(effective);
        setCustomIntolerance("");
      }

      const nextErrors = validateHealth(effective);
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }

      setErrors({});
      setStep(3);
    }
  }

  function handleBack() {
    if (isBusy) {
      return;
    }

    setErrors({});
    setStep((previous) => Math.max(1, previous - 1));
  }

  function goToStep(target: number) {
    if (isBusy || target === step) {
      return;
    }

    // Stepper jumps are intentionally unrestricted so Vault Controls (demo,
    // import, export) remain reachable even before steps 1–2 are complete.
    setErrors({});
    setStep(target);
  }

  async function handleSaveProfile() {
    if (isBusy) {
      return;
    }

    const personalErrors = validatePersonal(form);
    if (Object.keys(personalErrors).length > 0) {
      setErrors(personalErrors);
      setStep(1);
      return;
    }

    const effective = applyPendingIntolerance(form);
    if (effective !== form) {
      setForm(effective);
      setCustomIntolerance("");
    }

    const healthErrors = validateHealth(effective);
    if (Object.keys(healthErrors).length > 0) {
      setErrors(healthErrors);
      setStep(2);
      return;
    }

    setErrors({});
    setBusyAction("save");

    try {
      const saved = await saveUserProfile(formToProfileInput(effective));
      syncedProfileStampRef.current = saved.updatedAt;
      setForm(profileToForm(saved));
      setStep(3);
      setBanner({
        tone: "success",
        message: `Profile saved locally for ${saved.name}. BMI ${saved.bmi.toFixed(1)} · ${getBMICategory(saved.bmi)}.`,
      });
    } catch (saveError) {
      setBanner({
        tone: "error",
        message:
          saveError instanceof Error
            ? saveError.message
            : "Unable to save your profile. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function executeDemoLoad() {
    setDemoConfirm(false);
    setResetConfirm(false);
    setBusyAction("demo");
    setBanner(null);

    try {
      const result = await loadDemoPatient();
      syncedProfileStampRef.current = result.profile.updatedAt;
      setForm(profileToForm(result.profile));
      setCustomIntolerance("");
      setErrors({});
      setStep(3);

      const mapped = result.receipts.reduce(
        (total, receipt) => total + receipt.totalMapped,
        0,
      );
      const preserved = result.receipts.reduce(
        (total, receipt) =>
          total + receipt.vitalsPreservedBecauseOlder.length,
        0,
      );
      const medications = result.receipts.reduce(
        (total, receipt) => total + receipt.medicationsAdded,
        0,
      );
      const trackedVitals = new Set(
        result.receipts.flatMap((receipt) => [
          ...receipt.vitalsUpdated,
          ...receipt.vitalsPreservedBecauseOlder,
        ]),
      ).size;

      setBanner({
        tone: "success",
        message: `Demo patient Jyoti loaded: ${result.documentIds.length} documents, ${mapped} readings, ${trackedVitals} tracked vitals, ${medications} medications. ${preserved} older-report readings preserved newer values.`,
      });
    } catch (demoError) {
      setBanner({
        tone: "error",
        message:
          demoError instanceof Error
            ? demoError.message
            : "Unable to load the demo patient. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  function handleDemoClick() {
    if (isBusy) {
      return;
    }

    if (hasVaultData) {
      setResetConfirm(false);
      setDemoConfirm(true);
      return;
    }

    void executeDemoLoad();
  }

  async function executeReset() {
    setResetConfirm(false);
    setDemoConfirm(false);
    setBusyAction("reset");
    setBanner(null);

    try {
      await clearAllVaultData();
      syncedProfileStampRef.current = "__none__";
      setForm(createDefaultForm());
      setCustomIntolerance("");
      setErrors({});
      setStep(1);
      setBanner({
        tone: "success",
        message:
          "Local vault cleared. You can start fresh or load the demo patient.",
      });
    } catch (resetError) {
      setBanner({
        tone: "error",
        message:
          resetError instanceof Error
            ? resetError.message
            : "Unable to reset the vault. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExport() {
    if (isBusy) {
      return;
    }

    setBusyAction("export");
    setBanner(null);

    try {
      const json = await exportVaultJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `healthai-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setBanner({
        tone: "success",
        message:
          "Vault exported as JSON. Keep the backup file somewhere safe.",
      });
    } catch (exportError) {
      setBanner({
        tone: "error",
        message:
          exportError instanceof Error
            ? exportError.message
            : "Unable to export the vault. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setBusyAction("import");
    setBanner(null);

    try {
      const text = await file.text();
      const summary = await importVaultJson(text);
      setDemoConfirm(false);
      setResetConfirm(false);
      setStep(3);
      setBanner({
        tone: "success",
        message: `Vault restored: ${summary.documents} documents, ${summary.biomarkerObservations} readings, ${summary.trackedVitals} tracked vitals, ${summary.medications} medications${summary.userProfile > 0 ? ", profile restored" : ""}.`,
      });
    } catch (importError) {
      setBanner({
        tone: "error",
        message:
          importError instanceof Error
            ? importError.message
            : "Unable to import this backup file.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const bannerToneClasses: Record<BannerTone, string> = {
    success: "border-emerald-100 bg-normal-soft text-normal",
    error: "border-rose-100 bg-high-soft text-high",
    info: "border-teal-100 bg-primary-soft text-primary",
  };
  const BannerIcon =
    banner?.tone === "error"
      ? CircleAlert
      : banner?.tone === "info"
        ? Info
        : CircleCheck;

  return (
    <div className="mt-6 space-y-4">
      {banner ? (
        <div
          role={banner.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
            bannerToneClasses[banner.tone],
          )}
        >
          <div className="flex items-start gap-2.5">
            <BannerIcon
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs font-medium leading-5">{banner.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        {/* Header + stepper */}
        <div className="border-b border-line/80 bg-linear-to-r from-primary-soft/55 via-white to-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[0_10px_22px_-12px_rgba(15,118,110,0.9)]">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-[-0.02em] text-ink">
                  Onboarding &amp; Profile Manager
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Three short steps. Everything stays in this browser.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Badge variant={profile ? "normal" : "default"} dot>
                {profile ? "Profile saved locally" : "Not saved yet"}
              </Badge>
              <span className="clinical-value text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                Step {step} / {TOTAL_STEPS}
              </span>
            </div>
          </div>

          <ol
            aria-label="Onboarding steps"
            className="mt-5 grid grid-cols-3 gap-2"
          >
            {STEP_META.map((meta) => {
              const active = step === meta.number;
              const complete = step > meta.number;
              const Icon = meta.icon;

              return (
                <li key={meta.number}>
                  <button
                    type="button"
                    onClick={() => goToStep(meta.number)}
                    aria-label={`Step ${meta.number}: ${meta.label}`}
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex h-full w-full items-center gap-2 rounded-xl border p-2 text-left transition-[background-color,border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:gap-2.5 sm:p-3",
                      active
                        ? "border-teal-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_24px_-18px_rgba(15,118,110,0.5)]"
                        : "border-line/80 bg-white/55 hover:border-primary/20 hover:bg-white",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold transition-colors sm:size-8",
                        active
                          ? "border-primary bg-primary text-white"
                          : complete
                            ? "border-emerald-100 bg-normal-soft text-normal"
                            : "border-line bg-white text-ink-muted",
                      )}
                    >
                      {complete ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Icon className="size-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block truncate text-[10.5px] font-semibold leading-4 sm:text-xs",
                          active ? "text-ink" : "text-ink-secondary",
                        )}
                      >
                        <span className="sm:hidden">{meta.shortLabel}</span>
                        <span className="hidden sm:inline">{meta.label}</span>
                      </span>
                      <span className="mt-0.5 hidden truncate text-[10px] leading-4 text-ink-muted sm:block">
                        {meta.description}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Step content */}
        <div className="p-5 sm:p-6">
          {step === 1 ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
              <div>
                <div className="mb-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                    Step 01 · Personal &amp; Anthropometrics
                  </p>
                  <h3 className="mt-1.5 text-xl font-bold tracking-[-0.025em] text-ink">
                    Tell us about you
                  </h3>
                  <p className="mt-1 text-pretty text-sm leading-6 text-ink-muted">
                    Age, sex, height, and weight help interpret reference ranges
                    and cardiometabolic risk accurately.
                  </p>
                </div>

                <div className="space-y-4">
                  <FormField
                    label="Name"
                    htmlFor="profile-name"
                    error={errors.name}
                  >
                    <Input
                      id="profile-name"
                      value={form.name}
                      onChange={(event) =>
                        updateForm((previous) => ({
                          ...previous,
                          name: event.target.value,
                        }))
                      }
                      placeholder="e.g. Jyoti"
                      autoComplete="name"
                      aria-invalid={Boolean(errors.name)}
                      className={cn(
                        errors.name && "border-rose-300 focus:border-rose-400",
                      )}
                    />
                  </FormField>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      label="Age (years)"
                      htmlFor="profile-age"
                      error={errors.age}
                    >
                      <Input
                        id="profile-age"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={130}
                        value={form.age}
                        onChange={(event) =>
                          updateForm((previous) => ({
                            ...previous,
                            age: event.target.value,
                          }))
                        }
                        aria-invalid={Boolean(errors.age)}
                        className={cn(
                          errors.age &&
                            "border-rose-300 focus:border-rose-400",
                        )}
                      />
                    </FormField>

                    <FormField
                      label="Sex"
                      htmlFor="profile-sex-group"
                      hint="Used for sex-specific lab reference ranges."
                    >
                      <div
                        id="profile-sex-group"
                        role="group"
                        aria-label="Sex"
                        className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface-subtle p-1"
                      >
                        {SEX_OPTIONS.map((option) => {
                          const active = form.sex === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateForm((previous) => ({
                                  ...previous,
                                  sex: option.value,
                                }))
                              }
                              className={cn(
                                "h-8 rounded-lg text-xs font-semibold transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                                active
                                  ? "bg-white text-primary shadow-[0_1px_3px_rgba(15,23,42,0.1)]"
                                  : "text-ink-secondary hover:text-ink",
                              )}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </FormField>

                    <FormField
                      label="Height (cm)"
                      htmlFor="profile-height"
                      error={errors.heightCm}
                    >
                      <Input
                        id="profile-height"
                        type="number"
                        inputMode="decimal"
                        min={50}
                        max={250}
                        step="0.1"
                        value={form.heightCm}
                        onChange={(event) =>
                          updateForm((previous) => ({
                            ...previous,
                            heightCm: event.target.value,
                          }))
                        }
                        aria-invalid={Boolean(errors.heightCm)}
                        className={cn(
                          errors.heightCm &&
                            "border-rose-300 focus:border-rose-400",
                        )}
                      />
                    </FormField>

                    <FormField
                      label="Weight (kg)"
                      htmlFor="profile-weight"
                      error={errors.weightKg}
                    >
                      <Input
                        id="profile-weight"
                        type="number"
                        inputMode="decimal"
                        min={10}
                        max={400}
                        step="0.1"
                        value={form.weightKg}
                        onChange={(event) =>
                          updateForm((previous) => ({
                            ...previous,
                            weightKg: event.target.value,
                          }))
                        }
                        aria-invalid={Boolean(errors.weightKg)}
                        className={cn(
                          errors.weightKg &&
                            "border-rose-300 focus:border-rose-400",
                        )}
                      />
                    </FormField>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] leading-5 text-ink-muted">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0 text-primary/70"
                      aria-hidden="true"
                    />
                    <p>
                      Your profile is stored only in this browser&apos;s local
                      IndexedDB vault. Nothing is uploaded to a server.
                    </p>
                  </div>
                </div>
              </div>

              <BmiCard
                bmi={bmiValue}
                category={bmiCategory}
                heightCm={heightValid ? numericHeight : null}
                weightKg={weightValid ? numericWeight : null}
              />
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Step 02 · Conditions, Vision &amp; Sensitivities
                </p>
                <h3 className="mt-1.5 text-xl font-bold tracking-[-0.025em] text-ink">
                  Add the context that personalizes guidance
                </h3>
                <p className="mt-1 text-pretty text-sm leading-6 text-ink-muted">
                  Select what applies to you. HealthAI uses this context to
                  match clinical protocols, insight rules, and follow-up
                  suggestions.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <SectionPanel
                  icon={Stethoscope}
                  title="Health Conditions"
                  description="Select all that apply. Tap again to remove."
                >
                  <div className="flex flex-wrap gap-2">
                    {CONDITION_OPTIONS.map((option) => {
                      const selected = form.conditions.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleCondition(option.value)}
                          className={cn(
                            "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                            selected
                              ? "border-primary bg-primary text-white shadow-[0_8px_18px_-10px_rgba(15,118,110,0.9)]"
                              : "border-line bg-white text-ink-secondary hover:border-primary/25 hover:text-primary",
                          )}
                        >
                          {selected ? (
                            <Check className="size-3.5" aria-hidden="true" />
                          ) : null}
                          {option.label}
                        </button>
                      );
                    })}

                    {extraConditions.map((condition) => (
                      <button
                        key={condition}
                        type="button"
                        onClick={() => removeCondition(condition)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary bg-primary-soft px-3.5 text-xs font-semibold text-primary transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                      >
                        {humanizeTag(condition)}
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </SectionPanel>

                <SectionPanel
                  icon={Eye}
                  title="Vision & Eye Health"
                  description="Refractive error details refine glaucoma and retinal risk protocols."
                >
                  <div className="space-y-3.5">
                    <div className="rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-lg border border-teal-100 bg-primary-soft text-primary">
                            <Glasses className="size-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-ink">
                              Myopia (nearsightedness)
                            </p>
                            <p className="text-[10.5px] text-ink-muted">
                              Use negative diopters, e.g. -5.50
                            </p>
                          </div>
                        </div>
                        <ToggleSwitch
                          checked={form.vision.hasMyopia}
                          onChange={(next) =>
                            updateForm((previous) => ({
                              ...previous,
                              vision: {
                                ...previous.vision,
                                hasMyopia: next,
                              },
                            }))
                          }
                          label="Myopia enabled"
                        />
                      </div>

                      {form.vision.hasMyopia ? (
                        <div className="mt-3">
                          <FormField
                            label="Myopia prescription (D)"
                            htmlFor="profile-myopia"
                            error={errors.myopiaDiopters}
                            hint="Values at or worse than -4.00 D are treated as high myopia."
                          >
                            <Input
                              id="profile-myopia"
                              type="number"
                              inputMode="decimal"
                              step="0.25"
                              max={0}
                              value={form.vision.myopiaDiopters}
                              onChange={(event) =>
                                updateForm((previous) => ({
                                  ...previous,
                                  vision: {
                                    ...previous.vision,
                                    myopiaDiopters: event.target.value,
                                  },
                                }))
                              }
                              aria-invalid={Boolean(errors.myopiaDiopters)}
                              className={cn(
                                "clinical-value h-10",
                                errors.myopiaDiopters &&
                                  "border-rose-300 focus:border-rose-400",
                              )}
                            />
                          </FormField>
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-lg border border-blue-100 bg-info-soft text-info">
                            <Eye className="size-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-ink">
                              Hypermetropia (farsightedness)
                            </p>
                            <p className="text-[10.5px] text-ink-muted">
                              Use positive diopters, e.g. +2.00
                            </p>
                          </div>
                        </div>
                        <ToggleSwitch
                          checked={form.vision.hasHypermetropia}
                          onChange={(next) =>
                            updateForm((previous) => ({
                              ...previous,
                              vision: {
                                ...previous.vision,
                                hasHypermetropia: next,
                              },
                            }))
                          }
                          label="Hypermetropia enabled"
                        />
                      </div>

                      {form.vision.hasHypermetropia ? (
                        <div className="mt-3">
                          <FormField
                            label="Hypermetropia prescription (D)"
                            htmlFor="profile-hypermetropia"
                            error={errors.hypermetropiaDiopters}
                          >
                            <Input
                              id="profile-hypermetropia"
                              type="number"
                              inputMode="decimal"
                              step="0.25"
                              value={form.vision.hypermetropiaDiopters}
                              onChange={(event) =>
                                updateForm((previous) => ({
                                  ...previous,
                                  vision: {
                                    ...previous.vision,
                                    hypermetropiaDiopters: event.target.value,
                                  },
                                }))
                              }
                              aria-invalid={Boolean(
                                errors.hypermetropiaDiopters,
                              )}
                              className={cn(
                                "clinical-value h-10",
                                errors.hypermetropiaDiopters &&
                                  "border-rose-300 focus:border-rose-400",
                              )}
                            />
                          </FormField>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </SectionPanel>

                <SectionPanel
                  icon={Ban}
                  title="Intolerances & Sensitivities"
                  description="Food intolerances inform diet suggestions. Add custom tags as needed."
                >
                  <div className="flex flex-wrap gap-2">
                    {PRESET_INTOLERANCES.map((option) => {
                      const selected = form.intolerances.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleIntolerance(option.value)}
                          className={cn(
                            "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                            selected
                              ? "border-primary bg-primary text-white"
                              : "border-line bg-white text-ink-secondary hover:border-primary/25 hover:text-primary",
                          )}
                        >
                          {selected ? (
                            <Check className="size-3.5" aria-hidden="true" />
                          ) : null}
                          {option.label}
                        </button>
                      );
                    })}

                    {customIntolerances.map((intolerance) => (
                      <button
                        key={intolerance}
                        type="button"
                        onClick={() => removeIntolerance(intolerance)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary bg-primary-soft px-3.5 text-xs font-semibold text-primary transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                      >
                        {humanizeTag(intolerance)}
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    ))}
                  </div>

                  <div className="mt-3.5 flex gap-2">
                    <Input
                      id="profile-custom-intolerance"
                      value={customIntolerance}
                      onChange={(event) => setCustomIntolerance(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addCustomIntolerance();
                        }
                      }}
                      placeholder="Add custom, e.g. nuts"
                      aria-label="Add custom intolerance"
                      className="h-10 flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={addCustomIntolerance}
                      disabled={!customIntolerance.trim()}
                      className="h-10 shrink-0 bg-white px-3.5"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add
                    </Button>
                  </div>
                </SectionPanel>

                <SectionPanel
                  icon={Activity}
                  title="Lifestyle"
                  description="Daily habits shape metabolic, cardiac, and sleep-related insights."
                >
                  <div className="space-y-4">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-ink-secondary">
                        Activity level
                      </p>
                      <div
                        role="group"
                        aria-label="Activity level"
                        className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-subtle p-1 sm:grid-cols-4"
                      >
                        {ACTIVITY_OPTIONS.map((option) => {
                          const active =
                            form.lifestyle.activityLevel === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateForm((previous) => ({
                                  ...previous,
                                  lifestyle: {
                                    ...previous.lifestyle,
                                    activityLevel: option.value,
                                  },
                                }))
                              }
                              className={cn(
                                "h-8 rounded-lg text-[11px] font-semibold transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                                active
                                  ? "bg-white text-primary shadow-[0_1px_3px_rgba(15,23,42,0.1)]"
                                  : "text-ink-secondary hover:text-ink",
                              )}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <FormField
                        label="Sleep (hours / night)"
                        htmlFor="profile-sleep"
                        error={errors.sleepHours}
                      >
                        <div className="relative">
                          <Moon
                            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                            aria-hidden="true"
                          />
                          <Input
                            id="profile-sleep"
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={24}
                            step="0.5"
                            value={form.lifestyle.sleepHours}
                            onChange={(event) =>
                              updateForm((previous) => ({
                                ...previous,
                                lifestyle: {
                                  ...previous.lifestyle,
                                  sleepHours: event.target.value,
                                },
                              }))
                            }
                            aria-invalid={Boolean(errors.sleepHours)}
                            className={cn(
                              "clinical-value h-10 pl-9",
                              errors.sleepHours &&
                                "border-rose-300 focus:border-rose-400",
                            )}
                          />
                        </div>
                      </FormField>

                      <div>
                        <p className="mb-1.5 block text-xs font-semibold text-ink-secondary">
                          Smoking status
                        </p>
                        <div className="flex h-10 items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5">
                          <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
                            <Cigarette
                              className="size-4 text-ink-muted"
                              aria-hidden="true"
                            />
                            {form.lifestyle.smoker
                              ? "Current smoker"
                              : "Non-smoker"}
                          </span>
                          <ToggleSwitch
                            checked={form.lifestyle.smoker}
                            onChange={(next) =>
                              updateForm((previous) => ({
                                ...previous,
                                lifestyle: {
                                  ...previous.lifestyle,
                                  smoker: next,
                                },
                              }))
                            }
                            label="Smoker"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </SectionPanel>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div>
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Step 03 · Local Health Vault Controls
                </p>
                <h3 className="mt-1.5 text-xl font-bold tracking-[-0.025em] text-ink">
                  Your vault, under your control
                </h3>
                <p className="mt-1 text-pretty text-sm leading-6 text-ink-muted">
                  Load a complete demo patient, export a portable backup, restore
                  an existing vault, or start over — all without a server
                  database.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <VaultStatCard
                  icon={FileText}
                  label="Documents"
                  value={vaultStats.documents}
                  tone="border-teal-100 bg-primary-soft text-primary"
                />
                <VaultStatCard
                  icon={FlaskConical}
                  label="Biomarker Readings"
                  value={vaultStats.readings}
                  tone="border-blue-100 bg-info-soft text-info"
                />
                <VaultStatCard
                  icon={Activity}
                  label="Tracked Vitals"
                  value={vaultStats.vitals}
                  tone="border-emerald-100 bg-normal-soft text-normal"
                />
                <VaultStatCard
                  icon={Pill}
                  label="Medications"
                  value={vaultStats.medications}
                  tone="border-amber-100 bg-low-soft text-low"
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Demo patient */}
                <div className="xl:col-span-7">
                  <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-primary/20 bg-linear-to-br from-primary-soft via-white to-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-16 -top-16 size-44 rounded-full bg-primary-accent/10 blur-2xl"
                    />

                    <div className="relative flex items-start justify-between gap-3">
                      <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_12px_24px_-12px_rgba(15,118,110,0.9)]">
                        <Sparkles className="size-5" aria-hidden="true" />
                      </span>
                      <Badge variant="teal" dot>
                        Demo patient
                      </Badge>
                    </div>

                    <h4 className="relative mt-4 text-balance text-lg font-bold tracking-[-0.02em] text-ink">
                      Load Demo Patient (Jyoti · 2025–2026)
                    </h4>
                    <p className="relative mt-1.5 max-w-xl text-pretty text-sm leading-6 text-ink-muted">
                      Populate a realistic 25-year-old female profile with high
                      myopia, asthma, and four reports spanning 2025–2026. The
                      loader runs the full profile → normalization → snapshot
                      pipeline, including older reports that must not overwrite
                      newer vitals.
                    </p>

                    <div className="relative mt-4 flex flex-wrap gap-1.5">
                      {[
                        "4 documents",
                        "24 readings",
                        "14 tracked vitals",
                        "2 medications",
                        "Mixed upload order",
                      ].map((item) => (
                        <span
                          key={item}
                          className="rounded-md border border-line bg-white/80 px-2 py-1 text-[10px] font-medium leading-4 text-ink-secondary"
                        >
                          {item}
                        </span>
                      ))}
                    </div>

                    {demoConfirm ? (
                      <div className="relative mt-5 rounded-xl border border-amber-200 bg-low-soft p-3.5">
                        <p className="text-xs font-semibold text-low">
                          Replace your current local vault?
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-ink-secondary">
                          Loading Jyoti replaces the current profile, documents,
                          readings, vitals, and medications in this browser.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void executeDemoLoad()}
                            disabled={isBusy}
                          >
                            {busyAction === "demo" ? (
                              <LoaderCircle
                                className="size-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : null}
                            Replace &amp; load demo
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDemoConfirm(false)}
                            disabled={isBusy}
                            className="bg-white"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    <div className="relative mt-auto pt-5">
                      <Button
                        type="button"
                        size="md"
                        onClick={handleDemoClick}
                        disabled={isBusy}
                        className="w-full sm:w-auto"
                      >
                        {busyAction === "demo" ? (
                          <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles className="size-4" aria-hidden="true" />
                        )}
                        {busyAction === "demo"
                          ? "Loading Jyoti…"
                          : "Load Demo Patient (Jyoti · 2025–2026)"}
                      </Button>
                      <p className="mt-2.5 text-[11px] leading-5 text-ink-muted">
                        Tip: the two 2026-09-14 reports load first, then older
                        reports. Older values are preserved in the receipt
                        instead of overwriting newer vitals.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Backup & restore */}
                <div className="xl:col-span-5">
                  <div className="flex h-full flex-col rounded-2xl border border-line bg-surface-subtle/45 p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                          <FileJson className="size-5" aria-hidden="true" />
                        </span>
                        <div>
                          <h4 className="text-base text-[15px] font-bold tracking-[-0.015em] text-ink">
                            JSON Backup &amp; Restore
                          </h4>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            Portable vault file, validated on import.
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-pretty text-xs leading-5 text-ink-muted">
                      Export every table — profile, documents, readings,
                      medications, vitals, and chat history — as one JSON file.
                      Import validates the file with Zod before replacing the
                      vault atomically.
                    </p>

                    <div className="mt-4 space-y-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => void handleExport()}
                        disabled={isBusy}
                        className="w-full justify-start rounded-xl bg-white"
                      >
                        {busyAction === "export" ? (
                          <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Download className="size-4" aria-hidden="true" />
                        )}
                        Export Vault JSON
                      </Button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json,.json"
                        className="sr-only"
                        onChange={(event) => void handleImportFile(event)}
                        aria-label="Import vault JSON file"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isBusy}
                        className="w-full justify-start rounded-xl bg-white"
                      >
                        {busyAction === "import" ? (
                          <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Upload className="size-4" aria-hidden="true" />
                        )}
                        Import Vault JSON
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => {
                          setDemoConfirm(false);
                          setResetConfirm(true);
                        }}
                        disabled={isBusy || !hasVaultData}
                        className="w-full justify-start rounded-xl border-rose-200 bg-white text-high hover:border-rose-300 hover:bg-high-soft hover:text-high"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        Reset Vault
                      </Button>
                    </div>

                    {resetConfirm ? (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-high-soft p-3.5">
                        <p className="text-xs font-semibold text-high">
                          Clear all local vault data?
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-ink-secondary">
                          This permanently removes the profile, documents,
                          readings, vitals, medications, and chat messages from
                          this browser. Export a backup first if unsure.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => void executeReset()}
                            disabled={isBusy}
                          >
                            {busyAction === "reset" ? (
                              <LoaderCircle
                                className="size-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            )}
                            Yes, reset vault
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setResetConfirm(false)}
                            disabled={isBusy}
                            className="bg-white"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-auto pt-4">
                      <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-muted">
                        <ShieldCheck
                          className="mt-0.5 size-3.5 shrink-0 text-primary/70"
                          aria-hidden="true"
                        />
                        No cloud database is involved. Files only leave this
                        browser when you export or import them yourself.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {profile ? (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-line/80 bg-surface-subtle/60 px-3.5 py-3 text-[11px] text-ink-muted">
                  <Badge variant="normal" dot>
                    Saved profile
                  </Badge>
                  <span>
                    <span className="font-semibold text-ink-secondary">
                      {profile.name}
                    </span>{" "}
                    · {profile.age} y · {profile.sex} · BMI{" "}
                    <span className="clinical-value font-semibold text-ink-secondary">
                      {profile.bmi.toFixed(1)}
                    </span>{" "}
                    ({getBMICategory(profile.bmi)})
                  </span>
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] leading-5 text-ink-muted">
                  No profile is saved yet. You can load the demo patient above,
                  import a backup, or use{" "}
                  <span className="font-semibold text-ink-secondary">
                    Save Health Profile
                  </span>{" "}
                  below to store the details from steps 1 and 2.
                </p>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer navigation */}
        <div className="flex flex-col-reverse gap-3 border-t border-line/80 bg-surface-subtle/55 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-1.5 text-[11px] leading-5 text-ink-muted">
            <ShieldCheck
              className="size-3.5 shrink-0 text-primary/70"
              aria-hidden="true"
            />
            {step === 1
              ? "Your data stays in this browser."
              : step === 2
                ? "You can update these details at any time."
                : "Profile changes are saved to your local vault."}
          </p>

          <div className="flex shrink-0 items-center gap-2">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleBack}
                disabled={isBusy}
                className="bg-white"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>
            ) : null}

            {step < 3 ? (
              <Button
                type="button"
                size="md"
                onClick={handleContinue}
                disabled={isBusy}
              >
                Continue
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                size="md"
                onClick={() => void handleSaveProfile()}
                disabled={isBusy}
              >
                {busyAction === "save" ? (
                  <LoaderCircle
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                Save Health Profile
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
