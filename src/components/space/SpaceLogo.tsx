export function SpaceLogo({ className = "h-10" }: { className?: string }) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white px-2 py-0.5 shadow-[0_0_24px_oklch(0.62_0.2_255/35%)] ring-1 ring-white/80 ${className}`}
    >
      <img src="/space-logo.png" alt="Space Group Logo" className="h-full w-auto object-contain" />
    </div>
  );
}
