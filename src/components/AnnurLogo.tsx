interface AnnurLogoProps {
  className?: string;
  size?: number;
}

export function AnnurLogo({ className = '', size = 32 }: AnnurLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Bottle cap */}
      <rect x="25" y="4" width="14" height="6" rx="1.5" stroke="#D4AF37" strokeWidth="2" />
      <path d="M28 10V15H36V10" stroke="#D4AF37" strokeWidth="2" />
      {/* Outer luxury frame */}
      <path
        d="M14 19C14 16.7909 15.7909 15 18 15H46C48.2091 15 50 16.7909 50 19V51C50 54.3137 47.3137 57 44 57H20C16.6863 57 14 54.3137 14 51V19Z"
        stroke="url(#annurGold)"
        strokeWidth="2.2"
        fill="#120F0B"
      />
      {/* Monogram A & P */}
      <path
        d="M21 44L29.5 23L34.5 35M23.5 38H32"
        stroke="url(#annurGold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34.5 44V26H40.5C43.2614 26 45.2 27.7 45.2 30.2C45.2 32.7 43.2614 34.4 40.5 34.4H34.5"
        stroke="url(#annurGold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="annurGold" x1="14" y1="15" x2="50" y2="57" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F4E29C" />
          <stop offset="0.5" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#A67C1E" />
        </linearGradient>
      </defs>
    </svg>
  );
}
