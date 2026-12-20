import type { Metadata } from "next";
import Link from "next/link";
import { Activity, FileText } from "lucide-react";

import { PageHeading } from "@/components/shared/PageHeading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { VitalsDashboard } from "@/components/vitals/VitalsDashboard";

export const metadata: Metadata = {
  title: "Vitals",
};

export default function VitalsPage() {
  return (
    <div>
      <PageHeading
        eyebrow="Lab Panels & Trends"
        title="Vitals Dashboard"
        description="Latest values update automatically from your reports and are normalized to SI units — while every historical reading stays in your longitudinal series for trend analysis."
        icon={Activity}
        actions={
          <>
            <Badge
              variant="teal"
              dot
              className="hidden h-9 px-3.5 text-[11px] sm:inline-flex"
            >
              SI-normalized
            </Badge>
            <Link
              href="/records"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <FileText className="size-4" aria-hidden="true" />
              View records
            </Link>
          </>
        }
      />

      <VitalsDashboard />
    </div>
  );
}
