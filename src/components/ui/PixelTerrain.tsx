import { cn } from "@/lib/cn";

export function PixelTerrain({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 120"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-20 w-full", className)}
    >
      <path
        d="M0 108h64V88h48v20h80V72h64v36h96V84h80v24h96V64h64v44h112V88h80v20h80V56h64v52h96V76h72v32h96V92h48v16H0Z"
        fill="var(--color-border)"
        fillOpacity="0.28"
      />
      <path
        d="M0 120v-12h96V96h64v12h96V84h80v24h96v12h80v12h128v-12h64v12h128V92h80v28H0Z"
        fill="var(--color-border)"
        fillOpacity="0.5"
      />
      <path d="M0 120v-4h1200v4H0Z" fill="var(--color-primary)" fillOpacity="0.35" />
    </svg>
  );
}
