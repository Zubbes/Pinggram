interface PinggramIconProps {
  size?: number;
  className?: string;
}

export function PinggramIcon({ size = 32, className = '' }: PinggramIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pg-base" x1="6" y1="0" x2="58" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F5BD5" />
          <stop offset="32%" stopColor="#962FBF" />
          <stop offset="65%" stopColor="#D62976" />
          <stop offset="100%" stopColor="#FA7E1E" />
        </linearGradient>
        <radialGradient id="pg-warm" cx="28%" cy="100%" r="76%" fx="28%" fy="100%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="22%" stopColor="#FEDA75" />
          <stop offset="52%" stopColor="#FD5949" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#D6249F" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="15.5" fill="url(#pg-base)" />
      <rect width="64" height="64" rx="15.5" fill="url(#pg-warm)" />
      <rect x="9.2" y="9.2" width="45.6" height="45.6" rx="12" stroke="#FFFFFF" strokeWidth="4.4" />
      <circle cx="46" cy="18" r="2.8" fill="#FFFFFF" />
      <circle cx="32" cy="21.5" r="2.4" fill="#FFFFFF" />
      <path
        d="M32 22.8C26.7 22.8 23.2 26.8 23.2 31.8V35.2L20.5 39.6C19.9 40.6 20.6 41.8 21.8 41.8H42.2C43.4 41.8 44.1 40.6 43.5 39.6L40.8 35.2V31.8C40.8 26.8 37.3 22.8 32 22.8Z"
        fill="#FFFFFF"
      />
      <circle cx="32" cy="45.2" r="3.1" fill="#FFFFFF" />
    </svg>
  );
}
