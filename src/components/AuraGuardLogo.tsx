import { APP_NAME } from "@/lib/config";

export function AuraGuardWatchMark({
  className = "h-[32px] w-auto",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="9 2 46 60"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Top & bottom sky-blue watch strap tabs */}
      <path
        d="M21 5.5C21.6 4.1 23 3.5 25 3.5H39C41 3.5 42.4 4.1 43 5.5L46 13H18L21 5.5Z"
        fill="#2DB7F5"
      />
      <path
        d="M18 51H46L43 58.5C42.4 59.9 41 60.5 39 60.5H25C23 60.5 21.6 59.9 21 58.5L18 51Z"
        fill="#2DB7F5"
      />

      {/* Enlarged, bold Watch-frame G outline matching wordmark cap weight */}
      <path
        d="M52 22.8V20.5C52 16.4 48.6 13 44.5 13H19.5C15.4 13 12 16.4 12 20.5V43.5C12 47.6 15.4 51 19.5 51H44.5C48.6 51 52 47.6 52 43.5V32.5H35.5"
        stroke="#0E172A"
        strokeWidth="6.4"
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
  heightClass = "h-[32px]",
  textClassName = "text-[21px]",
}: {
  heightClass?: string;
  textClassName?: string;
}) {
  const isDefaultBrand = APP_NAME.trim().toUpperCase() === "AURAGUARD";

  if (!isDefaultBrand) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <AuraGuardWatchMark className={heightClass} />
        <span className="text-[17px] font-bold tracking-[-0.02em] text-[#0E172A] uppercase">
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
      <span
        className={`${textClassName} mr-[6px] leading-[0.82] font-extrabold tracking-[0.02em] text-[#0E172A]`}
      >
        AURA
      </span>
      <AuraGuardWatchMark className={`${heightClass} w-auto shrink-0`} />
      <span
        className={`${textClassName} ml-[2px] leading-[0.82] font-extrabold tracking-[0.02em] text-[#0E172A]`}
      >
        UARD
      </span>
    </span>
  );
}
