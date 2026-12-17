/** Avatar of the Mesto team: the Mesto mark with a "verified" check. */
export function TeamAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-8" : "size-11";
  const mark = size === "sm" ? "w-5" : "w-7";
  const check = size === "sm" ? "size-3.5 text-[8px]" : "size-4.5 text-[10px]";
  return (
    <span aria-hidden="true" className={`relative inline-flex ${box} shrink-0`}>
      <span className="flex size-full items-center justify-center rounded-full bg-primary text-primary-foreground">
        <svg viewBox="0 0 96 64" className={mark} fill="currentColor">
          <path d="M49 8a29 29 0 0 1 45 24v27a1 1 0 0 1-1 1H77a1 1 0 0 1-1-1V32a11 11 0 0 0-16-9A33 33 0 0 0 49 8Z" />
          <path d="M2 59V31a29 29 0 0 1 58 0v28a1 1 0 0 1-1 1H43a1 1 0 0 1-1-1V31a11 11 0 0 0-22 0v28a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z" />
        </svg>
      </span>
      <span
        className={`absolute -bottom-0.5 -end-0.5 flex ${check} items-center justify-center rounded-full bg-emerald-600 font-bold leading-none text-white ring-2 ring-surface`}
      >
        ✓
      </span>
    </span>
  );
}
