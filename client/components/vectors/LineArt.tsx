import React from 'react';

export const CandleLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({ 
  className = "w-24 h-24", 
  strokeColor = "#f298b3" 
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M50 15 C45 25, 42 32, 50 40 C58 32, 55 25, 50 15 Z 
         M50 40 L50 48 
         M30 48 Q30 45, 35 45 L65 45 Q70 45, 70 48 L70 85 Q70 90, 65 90 L35 90 Q30 90, 30 85 Z
         M30 55 C38 52, 42 58, 50 55 C58 52, 62 58, 70 55
         M38 72 C42 70, 46 74, 52 71 C58 68, 62 72, 66 70" 
      stroke={strokeColor} 
      strokeWidth="1.8" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    />
    <circle cx="50" cy="24" r="2" fill={strokeColor} opacity="0.6" />
    <circle cx="78" cy="35" r="3" fill={strokeColor} opacity="0.4" />
    <circle cx="22" cy="65" r="2.5" fill={strokeColor} opacity="0.5" />
  </svg>
);

export const LeafLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({ 
  className = "w-24 h-24", 
  strokeColor = "#f298b3" 
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M20 85 Q45 65, 80 15 
         M80 15 C60 18, 48 28, 45 42 Q40 58, 20 85
         M80 15 C82 35, 72 50, 58 58 Q42 65, 20 85
         M45 42 C38 35, 30 36, 25 38
         M58 58 C55 68, 48 74, 42 78
         M65 30 C72 26, 78 27, 83 29" 
      stroke={strokeColor} 
      strokeWidth="1.8" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    />
    <circle cx="85" cy="18" r="2.5" fill={strokeColor} opacity="0.6" />
  </svg>
);

export const TerrazzoLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({ 
  className = "w-24 h-24", 
  strokeColor = "#f298b3" 
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Geometric Flakes */}
    <path d="M25 20 L38 15 L32 30 Z" fill={strokeColor} opacity="0.25" stroke={strokeColor} strokeWidth="1.2" />
    <path d="M68 25 L82 22 L75 40 L62 35 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18 60 L32 55 L28 72 L15 68 Z" fill={strokeColor} opacity="0.2" stroke={strokeColor} strokeWidth="1.2" />
    <path d="M72 65 L88 75 L70 88 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" />
    <path d="M42 78 L55 72 L50 90 Z" fill={strokeColor} opacity="0.3" stroke={strokeColor} strokeWidth="1.2" />
    
    {/* Continuous Swirl Curve */}
    <path 
      d="M10 45 C30 20, 70 20, 90 45 C70 70, 30 70, 10 45 Z" 
      stroke={strokeColor} 
      strokeWidth="1.5" 
      strokeDasharray="4 4"
    />
    <circle cx="50" cy="50" r="4" fill={strokeColor} opacity="0.5" />
  </svg>
);

export const AbstractContinuousLine: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-full h-full",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 500 300" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M-20 150 C50 50, 120 250, 200 120 C280 -10, 350 280, 430 140 C480 50, 520 180, 550 150" 
      stroke={strokeColor} 
      strokeWidth="2" 
      strokeLinecap="round" 
      opacity="0.35"
    />
    <path 
      d="M-10 200 C80 280, 160 80, 250 220 C340 320, 410 40, 510 190" 
      stroke={strokeColor} 
      strokeWidth="1.5" 
      strokeLinecap="round" 
      strokeDasharray="6 6"
      opacity="0.25"
    />
  </svg>
);

export const GraduationCapLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 20 L90 38 L50 56 L10 38 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M26 46 V66 C26 74, 74 74, 74 66 V46"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M80 43 V68 C80 72, 85 75, 83 80"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="80" cy="43" r="2.5" fill={strokeColor} />
    <circle cx="83" cy="81" r="3" fill={strokeColor} opacity="0.6" />
    <path d="M18 24 L22 28 M22 24 L18 28" stroke={strokeColor} strokeWidth="1.2" opacity="0.6" />
    <path d="M78 18 L82 22 M82 18 L78 22" stroke={strokeColor} strokeWidth="1.2" opacity="0.6" />
  </svg>
);

export const BookOpenLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 35 V82 
         M50 35 C40 30, 22 30, 10 36 V78 C22 72, 40 72, 50 78
         M50 35 C60 30, 78 30, 90 36 V78 C78 72, 60 72, 50 78"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 46 C30 42, 40 43, 45 45
         M20 56 C30 52, 40 53, 45 55
         M80 46 C70 42, 60 43, 55 45
         M80 56 C70 52, 60 53, 55 55"
      stroke={strokeColor}
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path d="M50 16 V25 M34 20 L40 26 M66 20 L60 26" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    <circle cx="50" cy="12" r="2" fill={strokeColor} opacity="0.7" />
  </svg>
);

export const CertificateRibbonLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="42" r="26" stroke={strokeColor} strokeWidth="1.8" strokeDasharray="3 3" />
    <circle cx="50" cy="42" r="20" stroke={strokeColor} strokeWidth="1.5" />
    <path
      d="M42 42 L47 47 L58 36"
      stroke={strokeColor}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M38 64 L30 90 L44 82 L50 90 L46 68
         M62 64 L70 90 L56 82 L50 90 L54 68"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const LightbulbIdeaLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M35 58 C26 50, 24 35, 36 22 C48 10, 66 14, 70 30 C74 44, 62 52, 65 58
         M38 58 H62 M41 66 H59 M44 74 H56"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M44 40 Q50 32, 56 40 M50 40 V50"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path d="M47 74 Q50 79, 53 74" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18 30 L26 33 M82 30 L74 33 M50 8 V14 M24 15 L30 20 M76 15 L70 20" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
  </svg>
);

export const PaletteCraftLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 15 C75 15, 88 30, 85 52 C82 72, 60 88, 42 85 C24 82, 12 65, 15 42 C18 20, 32 15, 50 15 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="68" cy="62" r="5" stroke={strokeColor} strokeWidth="1.5" />
    <circle cx="32" cy="32" r="4" fill={strokeColor} opacity="0.6" />
    <circle cx="48" cy="28" r="3.5" stroke={strokeColor} strokeWidth="1.2" />
    <circle cx="65" cy="34" r="4" fill={strokeColor} opacity="0.4" />
    <circle cx="28" cy="48" r="3" stroke={strokeColor} strokeWidth="1.2" />
    <path
      d="M72 20 L88 8 M83 13 L88 8 L93 13"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CoffeeCupLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M25 40 L30 75 Q32 82, 50 82 Q68 82, 70 75 L75 40 Z
         M18 85 L82 85
         M75 48 C85 48, 87 62, 73 66"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M38 30 C35 22, 43 18, 40 10
         M50 32 C47 24, 55 20, 52 12
         M62 30 C59 22, 67 18, 64 10"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path
      d="M44 54 C44 50, 48 48, 50 51 C52 48, 56 50, 56 54 C56 58, 50 62, 50 62 C50 62, 44 58, 44 54 Z"
      stroke={strokeColor}
      strokeWidth="1.2"
      fill={strokeColor}
      opacity="0.3"
    />
  </svg>
);

export const StarBurstLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 15 C50 35, 65 50, 85 50 C65 50, 50 65, 50 85 C50 65, 35 50, 15 50 C35 50, 50 35, 50 15 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinejoin="round"
      fill={strokeColor}
      fillOpacity="0.1"
    />
    <path
      d="M80 18 C80 25, 85 30, 92 30 C85 30, 80 35, 80 42 C80 35, 75 30, 68 30 C75 30, 80 25, 80 18 Z"
      stroke={strokeColor}
      strokeWidth="1.4"
      opacity="0.7"
    />
    <path
      d="M22 68 C22 73, 26 77, 31 77 C26 77, 22 81, 22 86 C22 81, 18 77, 13 77 C18 77, 22 73, 22 68 Z"
      stroke={strokeColor}
      strokeWidth="1.2"
      opacity="0.6"
    />
    <circle cx="28" cy="24" r="2" fill={strokeColor} opacity="0.6" />
    <circle cx="75" cy="78" r="2.5" fill={strokeColor} opacity="0.5" />
  </svg>
);

export const CompassNavigationLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="36" stroke={strokeColor} strokeWidth="1.8" />
    <circle cx="50" cy="50" r="30" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="2 4" />
    <path
      d="M50 20 L58 45 L50 50 L42 45 Z"
      stroke={strokeColor}
      strokeWidth="1.5"
      fill={strokeColor}
      fillOpacity="0.3"
    />
    <path
      d="M50 80 L58 55 L50 50 L42 55 Z"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="50" cy="50" r="3" fill={strokeColor} />
    <path d="M50 10 V14 M50 86 V90 M10 50 H14 M86 50 H90" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const TrophyVictoryLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M30 20 L70 20 L66 50 Q60 66, 50 66 Q40 66, 34 50 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M30 26 C18 26, 18 45, 33 46
         M70 26 C82 26, 82 45, 67 46"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M50 66 V78 M32 88 H68 M38 78 H62 L68 88 H32 Z"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M50 30 L52 35 L57 35 L53 38 L55 43 L50 40 L45 43 L47 38 L43 35 L48 35 Z"
      stroke={strokeColor}
      strokeWidth="1.2"
      fill={strokeColor}
      opacity="0.4"
    />
  </svg>
);

export const FlowerBloomLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 32 C45 20, 55 20, 50 32 Z
         M50 68 C45 80, 55 80, 50 68 Z
         M32 50 C20 45, 20 55, 32 50 Z
         M68 50 C80 45, 80 55, 68 50 Z
         M37 37 C26 26, 36 18, 41 33 Z
         M63 63 C74 74, 64 82, 59 67 Z
         M63 37 C74 26, 82 36, 67 41 Z
         M37 63 C26 74, 18 64, 33 59 Z"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="50" cy="50" r="6" stroke={strokeColor} strokeWidth="1.5" fill={strokeColor} fillOpacity="0.2" />
    <circle cx="50" cy="50" r="2" fill={strokeColor} />
  </svg>
);

export const TargetGoalLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="38" stroke={strokeColor} strokeWidth="1.8" />
    <circle cx="50" cy="50" r="26" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="3 3" />
    <circle cx="50" cy="50" r="14" stroke={strokeColor} strokeWidth="1.5" />
    <circle cx="50" cy="50" r="4" fill={strokeColor} />
    <path
      d="M78 22 L53 47 M78 22 L68 22 M78 22 L78 32 M73 27 L83 17"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const RocketLaunchLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 15 C65 25, 68 50, 62 68 H38 C32 50, 35 25, 50 15 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M38 52 L22 68 V76 L38 68
         M62 52 L78 68 V76 L62 68"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="50" cy="40" r="7" stroke={strokeColor} strokeWidth="1.5" fill={strokeColor} fillOpacity="0.2" />
    <path
      d="M42 68 C42 80, 50 88, 50 88 C50 88, 58 80, 58 68 Z"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="18" cy="24" r="1.5" fill={strokeColor} opacity="0.6" />
    <circle cx="82" cy="32" r="2" fill={strokeColor} opacity="0.6" />
  </svg>
);

export const BrainLogicLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 20 C36 18, 22 26, 20 40 C18 54, 28 66, 32 75 C36 84, 46 82, 50 80
         M32 40 C38 48, 44 42, 50 48
         M24 55 C32 58, 38 68, 50 64"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M50 20 C64 18, 78 26, 80 40 C82 54, 72 66, 68 75 C64 84, 54 82, 50 80
         M68 40 C62 48, 56 42, 50 48
         M76 55 C68 58, 62 68, 50 64"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="50" cy="30" r="2.5" fill={strokeColor} />
    <circle cx="50" cy="48" r="2.5" fill={strokeColor} />
    <circle cx="50" cy="64" r="2.5" fill={strokeColor} />
  </svg>
);

export const GeometricWaveLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-full h-full",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 400 200" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M0 100 Q100 20, 200 100 T400 100
         M0 120 Q100 40, 200 120 T400 120
         M0 140 Q100 60, 200 140 T400 140"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.3"
    />
    <circle cx="200" cy="100" r="3" fill={strokeColor} opacity="0.5" />
    <circle cx="100" cy="60" r="2" fill={strokeColor} opacity="0.4" />
    <circle cx="300" cy="140" r="2.5" fill={strokeColor} opacity="0.4" />
  </svg>
);

export const CraftPotteryLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M38 35 H62 M34 35 C28 48, 22 65, 30 82 H70 C78 65, 72 48, 66 35 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M50 35 C50 20, 36 12, 30 18 C26 22, 38 30, 50 35 Z
         M50 35 C50 18, 64 10, 70 16 C74 20, 62 28, 50 35 Z"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={strokeColor}
      fillOpacity="0.15"
    />
    <circle cx="50" cy="58" r="8" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="2 3" />
  </svg>
);

export const PerfumeBottleLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M42 22 H58 V32 H42 Z M46 15 H54 V22 H46 Z"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M30 32 H70 L76 46 V84 C76 88, 72 90, 68 90 H32 C28 90, 24 88, 24 84 V46 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="36" y="50" width="28" height="26" rx="4" stroke={strokeColor} strokeWidth="1.4" strokeDasharray="3 2" />
    <circle cx="50" cy="63" r="3" fill={strokeColor} opacity="0.6" />
    <path d="M18 20 C22 14, 28 18, 24 24" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
  </svg>
);

export const ShoppingBagLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M22 36 L28 88 C28 92, 32 94, 36 94 H64 C68 94, 72 92, 72 88 L78 36 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M36 44 V26 C36 18, 42 12, 50 12 C58 12, 64 18, 64 26 V44"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M44 58 C44 54, 48 52, 50 55 C52 52, 56 54, 56 58 C56 63, 50 67, 50 67 C50 67, 44 63, 44 58 Z"
      stroke={strokeColor}
      strokeWidth="1.4"
      fill={strokeColor}
      fillOpacity="0.3"
    />
  </svg>
);

export const MedalBadgeLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="38" r="24" stroke={strokeColor} strokeWidth="1.8" />
    <circle cx="50" cy="38" r="18" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="3 3" />
    <path
      d="M50 26 L53 32 L60 33 L55 38 L56 45 L50 42 L44 45 L45 38 L40 33 L47 32 Z"
      stroke={strokeColor}
      strokeWidth="1.2"
      fill={strokeColor}
      fillOpacity="0.25"
    />
    <path
      d="M38 58 L28 90 L44 82 L50 88 M62 58 L72 90 L56 82 L50 88"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const HandshakeHeartLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M20 48 L35 35 Q45 25, 50 40 Q55 25, 65 35 L80 48"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M30 45 L42 58 L50 50 L58 58 L70 45
         M36 68 Q50 82, 64 68"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M38 30 C38 22, 44 18, 50 24 C56 18, 62 22, 62 30 C62 38, 50 44, 50 44 C50 44, 38 38, 38 30 Z"
      stroke={strokeColor}
      strokeWidth="1.4"
      fill={strokeColor}
      fillOpacity="0.2"
    />
  </svg>
);

export const CalendarClockLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="18" y="22" width="64" height="64" rx="12" stroke={strokeColor} strokeWidth="1.8" />
    <path d="M18 38 H82 M34 14 V26 M66 14 V26" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="50" cy="62" r="14" stroke={strokeColor} strokeWidth="1.5" />
    <path d="M50 54 V62 L56 66" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="30" cy="48" r="2" fill={strokeColor} opacity="0.6" />
    <circle cx="70" cy="48" r="2" fill={strokeColor} opacity="0.6" />
  </svg>
);

export const SparklesClusterLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 10 C50 30, 70 50, 90 50 C70 50, 50 70, 50 90 C50 70, 30 50, 10 50 C30 50, 50 30, 50 10 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinejoin="round"
      fill={strokeColor}
      fillOpacity="0.1"
    />
    <path
      d="M25 15 C25 23, 33 30, 40 30 C33 30, 25 37, 25 45 C25 37, 17 30, 10 30 C17 30, 25 23, 25 15 Z"
      stroke={strokeColor}
      strokeWidth="1.4"
      opacity="0.8"
    />
    <path
      d="M75 60 C75 66, 81 72, 88 72 C81 72, 75 78, 75 85 C75 78, 69 72, 62 72 C69 72, 75 66, 75 60 Z"
      stroke={strokeColor}
      strokeWidth="1.2"
      opacity="0.7"
    />
    <circle cx="78" cy="22" r="2.5" fill={strokeColor} />
    <circle cx="22" cy="78" r="2" fill={strokeColor} />
  </svg>
);

export const FeatherPenLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M78 12 C78 12, 38 24, 25 65 L22 88 L34 76 C52 50, 78 12, 78 12 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M78 12 L30 70 M45 42 Q60 38, 72 32 M38 52 Q50 48, 62 42"
      stroke={strokeColor}
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path d="M12 88 H32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const AbstractFaceLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M40 18 C65 15, 80 32, 75 55 C70 78, 50 90, 32 82 C18 75, 15 55, 25 35 C30 25, 35 20, 40 18 Z"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M42 32 C45 40, 52 48, 48 56 L42 58 H54 M44 70 Q52 74, 58 68"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M30 42 Q36 38, 42 42 M58 42 Q64 38, 70 42" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="36" cy="46" r="2" fill={strokeColor} opacity="0.6" />
    <circle cx="64" cy="46" r="2" fill={strokeColor} opacity="0.6" />
  </svg>
);

export const CrownLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M18 72 L12 30 L34 50 L50 20 L66 50 L88 30 L82 72 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M18 80 H82" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="26" r="3" fill={strokeColor} />
    <circle cx="50" cy="15" r="4" fill={strokeColor} />
    <circle cx="88" cy="26" r="3" fill={strokeColor} />
    <circle cx="50" cy="55" r="3" stroke={strokeColor} strokeWidth="1.2" fill={strokeColor} fillOpacity="0.3" />
  </svg>
);

export const ShieldCheckLineArt: React.FC<{ className?: string; strokeColor?: string }> = ({
  className = "w-24 h-24",
  strokeColor = "#f298b3"
}) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M50 14 L80 24 V50 C80 70, 65 86, 50 92 C35 86, 20 70, 20 50 V24 Z"
      stroke={strokeColor}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M38 50 L46 58 L64 38"
      stroke={strokeColor}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const DotGridMatrix: React.FC<{ className?: string; rows?: number; cols?: number; color?: string }> = ({
  className = "",
  rows = 5,
  cols = 6,
  color = "#f298b3"
}) => {
  return (
    <div className={`grid gap-3 pointer-events-none select-none ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: rows * cols }).map((_, i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full transition-opacity duration-300"
          style={{ backgroundColor: color, opacity: (i % 3 === 0 ? 0.6 : i % 2 === 0 ? 0.4 : 0.25) }}
        />
      ))}
    </div>
  );
};
