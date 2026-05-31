import React from 'react';

interface LogoProps {
  className?: string;
}

export function KahawaBuiLogo({ className = "h-8 w-8" }: LogoProps) {
  return (
    <svg 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg" 
      className={className}
    >
      {/* Espresso cup outline and background with subtle warm radial gradient */}
      <path 
        d="M26 44H74C74 65 62 74 50 74C38 74 26 65 26 44Z" 
        fill="url(#cup-grad)" 
        stroke="currentColor" 
        strokeWidth="4" 
        strokeLinecap="round"
        strokeLinejoin="round" 
      />
      
      {/* Dynamic coffee handle */}
      <path 
        d="M74 50C83 50 86 59 74 64" 
        stroke="currentColor" 
        strokeWidth="4" 
        strokeLinecap="round" 
      />
      
      {/* Saucer / Plate line under the cup */}
      <path 
        d="M20 81H80" 
        stroke="currentColor" 
        strokeWidth="4" 
        strokeLinecap="round" 
      />
      
      {/* Elegant bubble froth beads representing "Bui" or foaming crema */}
      <circle cx="43" cy="38" r="4" fill="currentColor" opacity="0.85" />
      <circle cx="50" cy="34" r="5" fill="currentColor" opacity="0.95" />
      <circle cx="58" cy="39" r="3.5" fill="currentColor" opacity="0.85" />
      
      {/* Micro-bubbles of foaming froth rising or popping */}
      <circle cx="46" cy="27" r="1.5" fill="currentColor" opacity="0.6" />
      <circle cx="53" cy="25" r="2" fill="currentColor" opacity="0.7" />
      
      {/* Steam lines showing freshly served hot coffee */}
      <path 
        d="M37 20C35 15 40 12 38 7" 
        stroke="currentColor" 
        strokeWidth="2.5" 
        strokeLinecap="round" 
        opacity="0.4" 
      />
      <path 
        d="M50 18C48 12 53 9 51 4" 
        stroke="currentColor" 
        strokeWidth="3.2" 
        strokeLinecap="round" 
        opacity="0.75" 
      />
      <path 
        d="M63 20C61 15 66 12 64 7" 
        stroke="currentColor" 
        strokeWidth="2.5" 
        strokeLinecap="round" 
        opacity="0.4" 
      />

      <defs>
        <radialGradient 
          id="cup-grad" 
          cx="0" cy="0" r="1" 
          gradientUnits="userSpaceOnUse" 
          gradientTransform="translate(50 56) rotate(90) scale(18 26)"
        >
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
