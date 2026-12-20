import {
  Activity,
  BookOpenCheck,
  FileText,
  MessageSquareHeart,
  Sparkles,
  UserCog,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
}

export const primaryNavigation: NavItem[] = [
  {
    label: "Home",
    description: "Ask HealthAI Copilot",
    href: "/",
    icon: MessageSquareHeart,
  },
  {
    label: "Records",
    description: "Medical Timeline",
    href: "/records",
    icon: FileText,
  },
  {
    label: "Vitals",
    description: "Lab Panels & Trends",
    href: "/vitals",
    icon: Activity,
  },
  {
    label: "Insights",
    description: "Predictive Risk Radar",
    href: "/insights",
    icon: Sparkles,
  },
  {
    label: "Knowledge Base",
    description: "Clinical Reference",
    href: "/knowledge-base",
    icon: BookOpenCheck,
  },
];

export const profileNavigation: NavItem = {
  label: "Health Profile",
  description: "Onboarding & local data controls",
  href: "/profile",
  icon: UserCog,
};

export interface RouteMeta {
  title: string;
  subtitle: string;
}

const routeMeta: Record<string, RouteMeta> = {
  "/": { title: "Home", subtitle: "Ask HealthAI Copilot" },
  "/records": { title: "Records", subtitle: "Medical timeline & documents" },
  "/vitals": { title: "Vitals", subtitle: "Lab panels & longitudinal trends" },
  "/insights": { title: "Insights", subtitle: "Predictive risk radar" },
  "/knowledge-base": {
    title: "Knowledge Base",
    subtitle: "Clinical reference library",
  },
  "/profile": {
    title: "Health Profile",
    subtitle: "Onboarding & local data controls",
  },
};

export function getRouteMeta(pathname: string): RouteMeta {
  return (
    routeMeta[pathname] ?? {
      title: "HealthAI",
      subtitle: "Personal Clinical Intelligence",
    }
  );
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
