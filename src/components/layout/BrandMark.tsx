"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * HealthAI brand mark: a rounded clinical teal tile with a medical cross and a
 * subtle pulse trace. Gradient ids are unique per instance so the mark can be
 * rendered in both the desktop sidebar and the mobile drawer.
 */
export function BrandMark({ className }: { className?: string }) {
  const gradientId = `healthai-mark-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="HealthAI"
      className={cn("size-10 shrink-0", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="4"
          y1="2"
          x2="36"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#14B8A6" />
          <stop offset="0.55" stopColor="#0F766E" />
          <stop offset="1" stopColor="#115E59" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="12" fill={`url(#${gradientId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="11.5"
        stroke="white"
        strokeOpacity="0.18"
      />
      <rect x="17.25" y="8.5" width="5.5" height="23" rx="2.75" fill="white" />
      <rect x="8.5" y="17.25" width="23" height="5.5" rx="2.75" fill="white" />
      <path
        d="M7.5 26h5.9l1.8-3.4 2.6 5.9 2-4.3 1.3 1.8h11.4"
        stroke="#99F6E4"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
