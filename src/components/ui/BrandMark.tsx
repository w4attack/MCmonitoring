import { cn } from "@/lib/cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("size-9 shrink-0", className)}
    >
      <path
        d="M16 2.5 28 9.4v13.2L16 29.5 4 22.6V9.4L16 2.5Z"
        fill="var(--color-background)"
        stroke="var(--color-primary)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M4.8 9.8 16 16.4l11.2-6.6M16 16.4v11.6"
        fill="none"
        stroke="var(--color-border)"
        strokeWidth="1.5"
      />
      <path
        d="M16 6.8 23 10.8v4.4l-7 4.1-7-4.1v-4.4l7-4Z"
        fill="var(--color-primary)"
        fillOpacity="0.2"
        stroke="var(--color-secondary)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <rect x="15" y="11.4" width="2" height="2" fill="var(--color-primary)" />
    </svg>
  );
}
