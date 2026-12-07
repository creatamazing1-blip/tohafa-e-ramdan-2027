export function IslamicStarIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M16 2L19.8 12.2L30 16L19.8 19.8L16 30L12.2 19.8L2 16L12.2 12.2L16 2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="8.5"
        y="8.5"
        width="15"
        height="15"
        transform="rotate(45 16 16)"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.65"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function IslamicArchDivider() {
  return (
    <div className="flex items-center gap-4 my-2" aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C59B27]/50 to-[#C59B27]/70" />
      <IslamicStarIcon className="w-4 h-4 text-[#B45309]" />
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C59B27]/50 to-[#C59B27]/70" />
    </div>
  );
}
