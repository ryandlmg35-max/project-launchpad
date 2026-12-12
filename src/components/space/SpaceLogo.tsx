export function SpaceLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="oklch(0.18 0.035 250)" />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="9.25"
        stroke="oklch(0.76 0.155 196 / 40%)"
        strokeWidth="1.5"
      />
      <ellipse
        cx="20"
        cy="20"
        rx="13.5"
        ry="5.5"
        transform="rotate(-24 20 20)"
        stroke="oklch(0.76 0.155 196)"
        strokeWidth="1.8"
      />
      <circle cx="20" cy="20" r="5.5" fill="oklch(0.83 0.155 84)" />
      <circle cx="29.5" cy="14.5" r="2.1" fill="oklch(0.74 0.175 156)" />
    </svg>
  );
}
