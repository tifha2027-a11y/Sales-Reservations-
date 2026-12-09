export function BookingsSunVector() {
  return (
    <svg
      viewBox="0 0 130 88"
      className="w-28 h-20 select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Sun rays matching the clean flat vector graphic in the sky-blue card */}
      <g stroke="#FBBF24" strokeWidth="4" strokeLinecap="round">
        <line x1="78" y1="10" x2="78" y2="18" />
        <line x1="101" y1="19" x2="95" y2="25" />
        <line x1="110" y1="42" x2="102" y2="42" />
        <line x1="55" y1="19" x2="61" y2="25" />
        <line x1="96" y1="62" x2="102" y2="68" />
      </g>
      <circle cx="78" cy="42" r="18" fill="#FBBF24" />
      {/* Clean white cloud / booking card silhouette */}
      <path
        d="M28 76h53c8.284 0 15-6.716 15-15 0-7.798-5.95-14.208-13.562-14.929C79.423 36.12 70.184 29 59.2 29c-13.255 0-24 10.745-24 24 0 .677.028 1.347.083 2.009C28.458 55.98 23 61.874 23 69c0 3.866 2.239 7 5 7z"
        fill="#FFFFFF"
      />
      {/* Subtle hospitality check badge */}
      <circle cx="60" cy="56" r="10" fill="#4BB8E8" />
      <path
        d="M55.5 56.2l3 3 6-6"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FollowUpHeadsetVector() {
  return (
    <svg
      viewBox="0 0 112 88"
      className="w-24 h-20 select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Headband matching the lavender card graphic */}
      <path
        d="M24 58V44C24 26.327 38.327 12 56 12s32 14.327 32 32v14"
        fill="none"
        stroke="#5B4BC4"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* Left earcup */}
      <rect x="16" y="48" width="15" height="28" rx="7.5" fill="#5B4BC4" />
      <rect x="27" y="52" width="5" height="20" rx="2.5" fill="#43389F" />
      {/* Right earcup */}
      <rect x="81" y="48" width="15" height="28" rx="7.5" fill="#5B4BC4" />
      <rect x="80" y="52" width="5" height="20" rx="2.5" fill="#43389F" />
      {/* Call mic boom */}
      <path
        d="M84 74c-4 8-14 10-24 10"
        fill="none"
        stroke="#43389F"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="57" cy="84" r="3.5" fill="#43389F" />
    </svg>
  );
}

export function SalesGrowthVector() {
  return (
    <svg
      viewBox="0 0 176 112"
      className="w-40 h-26 select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Clean target / analytics backdrop card */}
      <rect x="22" y="26" width="84" height="62" rx="14" fill="#2F8E41" opacity="0.45" />
      {/* Rising revenue bars */}
      <rect x="34" y="62" width="11" height="18" rx="3" fill="#DCFCE7" />
      <rect x="51" y="52" width="11" height="28" rx="3" fill="#BBF7D0" />
      <rect x="68" y="40" width="11" height="40" rx="3" fill="#FFFFFF" />
      <rect x="85" y="28" width="11" height="52" rx="3" fill="#FDE047" />
      {/* Briefcase / deal symbol foreground */}
      <rect x="98" y="46" width="58" height="44" rx="10" fill="#1F2937" />
      <path
        d="M116 46v-6c0-2.761 2.239-5 5-5h12c2.761 0 5 2.239 5 5v6"
        fill="none"
        stroke="#1F2937"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M98 62h58" stroke="#374151" strokeWidth="3" />
      <rect x="122" y="57" width="10" height="10" rx="2.5" fill="#FBBF24" />
      {/* Accent coin / target badge */}
      <circle cx="48" cy="24" r="13" fill="#FFFFFF" />
      <path
        d="M42.5 24.5l3.5 3.5 7.5-7.5"
        fill="none"
        stroke="#16A34A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function QuickAppsGridIcon() {
  return (
    <div className="w-16 h-16 rounded-2xl bg-[#13D185] flex items-center justify-center shadow-inner">
      <div className="grid grid-cols-2 gap-1.5">
        <span className="w-3.5 h-3.5 rounded-[4px] bg-white block" />
        <span className="w-3.5 h-3.5 rounded-[4px] bg-white block" />
        <span className="w-3.5 h-3.5 rounded-[4px] bg-white block" />
        <span className="w-3.5 h-3.5 rounded-[4px] bg-white block" />
      </div>
    </div>
  );
}
