import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Sparkles } from "lucide-react";

import { InsightsDashboard } from "@/components/insights/InsightsDashboard";
import { PageHeading } from "@/components/shared/PageHeading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Insights",
};

export default function InsightsPage() {
  return (
    <div>
      <PageHeading
        eyebrow="Predictive Clinical Intelligence"
        title="Insights Engine"
        description="Deterministic clinical rules and longitudinal trends, synthesized by Nemotron into a clear, explainable prevention plan — grounded in your local vault."
        icon={Sparkles}
        actions={
          <>
            <Badge
              variant="teal"
              dot
              className="hidden h-9 px-3.5 text-[11px] sm:inline-flex"
            >
              Agent 4 · Explainable
            </Badge>
            <Link
              href="/records"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <FileText className="size-4" aria-hidden="true" />
              Review records
            </Link>
          </>
        }
      />

      <InsightsDashboard />
    </div>
  );
}
