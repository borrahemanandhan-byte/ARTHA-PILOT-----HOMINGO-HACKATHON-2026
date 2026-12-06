import React, { useId } from 'react';

interface BrandLogoProps {
  showWordmark?: boolean;
  showSubtitle?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  showWordmark = true,
  showSubtitle = false,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `ap-bg-${uid}`;
  const ringId = `ap-ring-${uid}`;
  const apexId = `ap-apex-${uid}`;

  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const titleSize =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[22px]' : 'text-[19px]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none min-w-0 ${className}`}>
      {/* Classic FinTech Monogram Crest: Precision Compass Apex 'A' */}
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0 drop-shadow-[0_2px_8px_rgba(25,195,125,0.22)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#162640" />
            <stop offset="100%" stopColor="#0A1221" />
          </linearGradient>
          <linearGradient id={ringId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6C982" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#19C37D" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#C9A85B" stopOpacity="0.68" />
          </linearGradient>
          <linearGradient id={apexId} x1="20" y1="9" x2="20" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4CE2A1" />
            <stop offset="100%" stopColor="#149F64" />
          </linearGradient>
        </defs>

        {/* Outer Classic Rounded Shield Frame */}
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="10"
          fill={`url(#${bgId})`}
          stroke={`url(#${ringId})`}
          strokeWidth="1.25"
        />

        {/* Subtle Inner Filigree Border */}
        <rect
          x="4.25"
          y="4.25"
          width="31.5"
          height="31.5"
          rx="7.5"
          stroke="#E6C982"
          strokeOpacity="0.2"
          strokeWidth="0.75"
        />

        {/* Classic Architectural 'A' + Upward Pilot Chevron */}
        <path
          d="M20 9.5L11.2 29.2H14.9L20 17.2L25.1 29.2H28.8L20 9.5Z"
          fill={`url(#${apexId})`}
        />

        {/* Refined Champagne-Gold Crossbar & Compass Diamond Accent */}
        <path
          d="M15.4 24.4H24.6"
          stroke="#E6C982"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <path
          d="M20 20.6L21.75 22.35L20 24.1L18.25 22.35L20 20.6Z"
          fill="#F0D89B"
        />
      </svg>

      {showWordmark && (
        <div className="min-w-0 leading-none">
          <div
            className={`font-serif ${titleSize} font-bold tracking-[-0.01em] text-[#F8FAFC] whitespace-nowrap truncate`}
          >
            <span>Artha</span>
            <span className="text-[#19C37D]">Pilot</span>
          </div>
          {showSubtitle && (
            <p className="text-[8.5px] font-medium uppercase tracking-[0.22em] text-[#C9B37E] mt-1 whitespace-nowrap truncate">
              Financial Co-Pilot
            </p>
          )}
        </div>
      )}
    </div>
  );
};
