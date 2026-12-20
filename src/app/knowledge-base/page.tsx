import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, MessageSquareHeart } from "lucide-react";

import { KnowledgeBaseExplorer } from "@/components/knowledge-base/KnowledgeBaseExplorer";
import { PageHeading } from "@/components/shared/PageHeading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Knowledge Base",
};

export default function KnowledgeBasePage() {
  return (
    <div>
      <PageHeading
        eyebrow="Clinical Reference"
        title="Clinical Knowledge Base Explorer"
        description="Explore self-contained, versioned clinical modules — aliases, SI conversions, sex-specific ranges, practical guidance, and predictive rules live together in one editable file per topic."
        icon={BookOpenCheck}
        actions={
          <>
            <Badge
              variant="teal"
              dot
              className="hidden h-9 px-3.5 text-[11px] sm:inline-flex"
            >
              In-repo library
            </Badge>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <MessageSquareHeart className="size-4" aria-hidden="true" />
              Ask Copilot
            </Link>
          </>
        }
      />

      <KnowledgeBaseExplorer />
    </div>
  );
}
