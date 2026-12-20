import type { Metadata } from "next";
import { UserCog } from "lucide-react";

import { ProfileVaultManager } from "@/components/profile/ProfileVaultManager";
import { PageHeading } from "@/components/shared/PageHeading";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Health Profile",
};

export default function ProfilePage() {
  return (
    <div>
      <PageHeading
        eyebrow="Onboarding & Local Data"
        title="Health Profile & Onboarding"
        description="Set up your health context in three short steps, load a complete demo patient, and manage JSON backups — all stored locally in your browser vault."
        icon={UserCog}
        actions={
          <Badge
            variant="normal"
            dot
            className="hidden h-9 px-3.5 text-[11px] sm:inline-flex"
          >
            Local-first
          </Badge>
        }
      />

      <ProfileVaultManager />
    </div>
  );
}
