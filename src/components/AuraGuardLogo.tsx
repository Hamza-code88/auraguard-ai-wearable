import { APP_NAME } from "@/lib/config";

export function AuraGuardWatchMark({
  className = "h-8 w-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Top & bottom sky-blue watch strap tabs */}
      <path
        d="M22.5 5.5C23.1 4.1 24.4 3.5 26.2 3.5H37.8C39.6 3.5 40.9 4.1 41.5 5.5L44 14H20L22.5 5.5Z"
        fill="#2DB7F5"
      />
      <path
        d="M20 50H44L41.5 58.5C40.9 59.9 39.6 60.5 37.8 60.5H26.2C24.4 60.5 23.1 59.9 22.5 58.5L20 50Z"
        fill="#2DB7F5"
      />

      {/* Watch-frame G outline */}
      <path
        d="M47 24.2V21C47 17.4 44.1 14.5 40.5 14.5H23.5C19.9 14.5 17 17.4 17 21V43C17 46.6 19.9 49.5 23.5 49.5H40.5C44.1 49.5 47 46.6 47 43V32.5H38"
        stroke="#0E172A"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sky-blue protection shield */}
      <path
        d="M32 20.5L40 23.4V31.2C40 36.2 36.6 40.4 32 42.2C27.4 40.4 24 36.2 24 31.2V23.4L32 20.5Z"
        fill="#2DB7F5"
      />

      {/* Child silhouette with arms raised */}
      <circle cx="32" cy="25.6" r="1.9" fill="#0E172A" />
      <path
        d="M27.6 26.4L30.5 29.3H33.5L36.4 26.4"
        stroke="#0E172A"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 29.2V34.2M32 34L29.6 38.2M32 34L34.4 38.2"
        stroke="#0E172A"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AuraGuardWordmark({
  heightClass = "h-9",
}: {
  heightClass?: string;
}) {
  const isDefaultBrand = APP_NAME.trim().toUpperCase() === "AURAGUARD";

  if (!isDefaultBrand) {
    return (
      <span className="inline-flex items-center gap-2">
        <AuraGuardWatchMark className={heightClass} />
        <span className="text-[16px] font-bold tracking-[-0.02em] text-[#0E172A] uppercase">
          {APP_NAME}
        </span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center select-none"
      aria-label={APP_NAME}
    >
      <span className="text-[17px] leading-none font-extrabold tracking-[0.04em] text-[#0E172A]">
        AURA
      </span>
      <AuraGuardWatchMark className={`${heightClass} -mx-0.5 w-auto`} />
      <span className="text-[17px] leading-none font-extrabold tracking-[0.04em] text-[#0E172A]">
        UARD
      </span>
    </span>
  );
}
