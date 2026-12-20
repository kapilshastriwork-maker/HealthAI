import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Upload } from "lucide-react";

import { RecordsWorkspace } from "@/components/records/RecordsWorkspace";
import { PageHeading } from "@/components/shared/PageHeading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Records",
};

interface RecordsPageProps {
  searchParams: Promise<{
    upload?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function RecordsPage({ searchParams }: RecordsPageProps) {
  const params = await searchParams;
  const autoExpandUpload = firstParam(params.upload) === "1";

  return (
    <div>
      <PageHeading
        eyebrow="Medical Timeline"
        title="Medical Records Timeline"
        description="Every lab report, prescription, and medicine — organized chronologically, extracted by a verified multi-agent pipeline, and kept in your private local vault."
        icon={FileText}
        actions={
          <>
            <Badge
              variant="normal"
              dot
              className="hidden h-9 px-3.5 text-[11px] sm:inline-flex"
            >
              Local vault
            </Badge>
            <Link
              href="/records?upload=1"
              className={buttonVariants({ size: "md" })}
            >
              <Upload className="size-4" aria-hidden="true" />
              Upload record
            </Link>
          </>
        }
      />

      <RecordsWorkspace autoExpandUpload={autoExpandUpload} />
    </div>
  );
}
