import type { Metadata } from "next";
import {
  FileUp,
  FlaskConical,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { CopilotWorkspace } from "@/components/home/CopilotWorkspace";
import { HomeOnboardingBanner } from "@/components/home/HomeOnboardingBanner";
import { HomeSnapshotCard } from "@/components/home/HomeSnapshotCard";
import { DocumentUploadZone } from "@/components/records/DocumentUploadZone";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Home",
};

const workflowSteps = [
  {
    step: "01",
    title: "Capture",
    description:
      "Bring lab reports, prescriptions, and medicine lists into one calm, chronological timeline.",
    icon: FileUp,
  },
  {
    step: "02",
    title: "Structure",
    description:
      "Biomarkers are extracted, SI-normalized, and plotted automatically as new reports arrive.",
    icon: FlaskConical,
  },
  {
    step: "03",
    title: "Anticipate",
    description:
      "Longitudinal patterns surface as explainable risks, preventive actions, and screening reminders.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-6">
      <HomeOnboardingBanner />

      {/* Copilot + upload command center */}
      <section
        aria-label="HealthAI Copilot workspace"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <CopilotWorkspace className="xl:col-span-8" />

        <div className="flex flex-col gap-5 xl:col-span-4">
          <DocumentUploadZone variant="home" />

          <HomeSnapshotCard />

          {/* Privacy note */}
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-normal">
                <ShieldCheck className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                    Privacy by architecture
                  </h3>
                  <Badge variant="normal">Local-first</Badge>
                </div>
                <p className="mt-1.5 text-xs leading-5 text-ink-muted">
                  Records live in browser IndexedDB. AI calls are stateless and
                  only carry the context needed to answer your question.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* How the platform fits together */}
      <section aria-label="How HealthAI works">
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              The clinical loop
            </p>
            <h2 className="mt-1 text-base font-bold tracking-[-0.02em] text-ink sm:text-lg">
              From paperwork to preventive care
            </h2>
          </div>
          <span className="clinical-value hidden text-[10px] uppercase tracking-[0.12em] text-ink-muted sm:block">
            Local vault · Stateless AI
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {workflowSteps.map(({ step, title, description, icon: Icon }) => (
            <Card
              key={step}
              className="group relative overflow-hidden p-5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-card-hover"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-teal-100 bg-primary-soft text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="clinical-value text-[11px] font-semibold tracking-[0.12em] text-ink-muted/70">
                  {step}
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-bold tracking-[-0.015em] text-ink">
                {title}
              </h3>
              <p className="mt-1.5 text-pretty text-[13px] leading-5 text-ink-muted">
                {description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
