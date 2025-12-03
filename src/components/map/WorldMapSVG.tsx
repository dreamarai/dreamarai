import React from 'react';
import { motion } from 'framer-motion';

// Simplified world map paths for major countries
const countryPaths: Record<string, { d: string; name: string }> = {
  US: {
    name: 'United States',
    d: 'M 50 120 L 140 120 L 145 140 L 130 155 L 50 155 Z M 25 120 L 45 115 L 45 145 L 25 145 Z'
  },
  CA: {
    name: 'Canada', 
    d: 'M 50 80 L 160 80 L 165 115 L 50 115 Z'
  },
  MX: {
    name: 'Mexico',
    d: 'M 50 160 L 90 160 L 100 190 L 60 195 L 50 175 Z'
  },
  BR: {
    name: 'Brazil',
    d: 'M 160 200 L 210 180 L 230 220 L 200 280 L 160 260 Z'
  },
  GB: {
    name: 'United Kingdom',
    d: 'M 280 95 L 290 90 L 295 105 L 285 110 Z'
  },
  FR: {
    name: 'France',
    d: 'M 280 115 L 300 110 L 305 135 L 280 135 Z'
  },
  DE: {
    name: 'Germany',
    d: 'M 305 100 L 325 100 L 325 125 L 305 125 Z'
  },
  IT: {
    name: 'Italy',
    d: 'M 310 130 L 320 125 L 330 160 L 315 165 Z'
  },
  ES: {
    name: 'Spain',
    d: 'M 260 130 L 285 125 L 285 150 L 260 150 Z'
  },
  RU: {
    name: 'Russia',
    d: 'M 340 50 L 550 50 L 550 110 L 340 110 Z'
  },
  CN: {
    name: 'China',
    d: 'M 470 120 L 550 115 L 560 170 L 480 180 L 465 150 Z'
  },
  JP: {
    name: 'Japan',
    d: 'M 575 130 L 590 125 L 595 160 L 580 165 Z'
  },
  IN: {
    name: 'India',
    d: 'M 430 160 L 470 150 L 480 210 L 440 220 L 420 190 Z'
  },
  AU: {
    name: 'Australia',
    d: 'M 510 270 L 580 260 L 590 320 L 520 330 L 500 300 Z'
  },
  ZA: {
    name: 'South Africa',
    d: 'M 340 290 L 375 280 L 380 320 L 345 325 Z'
  },
  EG: {
    name: 'Egypt',
    d: 'M 350 160 L 380 155 L 385 190 L 355 195 Z'
  },
  NG: {
    name: 'Nigeria',
    d: 'M 305 200 L 335 195 L 340 230 L 310 235 Z'
  },
  KE: {
    name: 'Kenya',
    d: 'M 375 215 L 395 210 L 400 245 L 380 250 Z'
  },
  SA: {
    name: 'Saudi Arabia',
    d: 'M 385 165 L 420 160 L 425 200 L 390 205 Z'
  },
  AE: {
    name: 'UAE',
    d: 'M 420 175 L 440 172 L 442 190 L 422 193 Z'
  },
  KR: {
    name: 'South Korea',
    d: 'M 560 140 L 575 138 L 577 158 L 562 160 Z'
  },
  ID: {
    name: 'Indonesia',
    d: 'M 500 220 L 560 215 L 565 245 L 505 250 Z'
  },
  PH: {
    name: 'Philippines',
    d: 'M 555 185 L 570 182 L 573 210 L 558 213 Z'
  },
  TH: {
    name: 'Thailand',
    d: 'M 495 180 L 510 177 L 513 210 L 498 213 Z'
  },
  VN: {
    name: 'Vietnam',
    d: 'M 515 175 L 530 172 L 533 215 L 518 218 Z'
  },
  AR: {
    name: 'Argentina',
    d: 'M 160 280 L 190 275 L 195 350 L 165 355 Z'
  },
  CL: {
    name: 'Chile',
    d: 'M 145 280 L 158 278 L 162 360 L 148 362 Z'
  },
  CO: {
    name: 'Colombia',
    d: 'M 125 190 L 155 185 L 160 220 L 130 225 Z'
  },
  PE: {
    name: 'Peru',
    d: 'M 120 225 L 150 220 L 155 270 L 125 275 Z'
  },
  PL: {
    name: 'Poland',
    d: 'M 325 95 L 350 93 L 352 115 L 327 117 Z'
  },
  UA: {
    name: 'Ukraine',
    d: 'M 355 95 L 390 92 L 392 115 L 357 118 Z'
  },
  TR: {
    name: 'Turkey',
    d: 'M 355 130 L 400 125 L 402 150 L 357 155 Z'
  },
  IR: {
    name: 'Iran',
    d: 'M 405 140 L 440 135 L 445 175 L 410 180 Z'
  },
  PK: {
    name: 'Pakistan',
    d: 'M 425 145 L 455 140 L 458 175 L 428 180 Z'
  },
  NZ: {
    name: 'New Zealand',
    d: 'M 600 320 L 615 318 L 618 350 L 603 352 Z'
  },
  SE: {
    name: 'Sweden',
    d: 'M 315 60 L 330 55 L 333 90 L 318 93 Z'
  },
  NO: {
    name: 'Norway',
    d: 'M 300 50 L 315 45 L 320 85 L 305 88 Z'
  },
  FI: {
    name: 'Finland',
    d: 'M 340 55 L 355 52 L 358 85 L 343 88 Z'
  },
  NL: {
    name: 'Netherlands',
    d: 'M 295 100 L 308 98 L 309 112 L 296 114 Z'
  },
  BE: {
    name: 'Belgium',
    d: 'M 290 112 L 302 110 L 303 122 L 291 124 Z'
  },
  CH: {
    name: 'Switzerland',
    d: 'M 298 122 L 312 120 L 313 132 L 299 134 Z'
  },
  AT: {
    name: 'Austria',
    d: 'M 315 118 L 335 116 L 336 130 L 316 132 Z'
  },
  PT: {
    name: 'Portugal',
    d: 'M 250 130 L 260 128 L 261 152 L 251 154 Z'
  },
  GR: {
    name: 'Greece',
    d: 'M 340 140 L 355 138 L 358 165 L 343 167 Z'
  },
  MY: {
    name: 'Malaysia',
    d: 'M 500 200 L 525 198 L 527 218 L 502 220 Z'
  },
  SG: {
    name: 'Singapore',
    d: 'M 510 215 L 518 214 L 519 222 L 511 223 Z'
  },
  BD: {
    name: 'Bangladesh',
    d: 'M 470 170 L 485 168 L 487 185 L 472 187 Z'
  },
};

interface WorldMapSVGProps {
  countryData: Record<string, number>; // countryCode -> percentage
  onCountryClick: (countryCode: string, countryName: string) => void;
  selectedCountry: string | null;
}

const WorldMapSVG: React.FC<WorldMapSVGProps> = ({ countryData, onCountryClick, selectedCountry }) => {
  // Calculate max for normalization
  const maxPercentage = Math.max(...Object.values(countryData), 1);

  const getCountryOpacity = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    // Minimum opacity of 0.15, max of 1
    return Math.max(0.15, (percentage / maxPercentage) * 0.85 + 0.15);
  };

  const getCountryGlow = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    const intensity = (percentage / maxPercentage) * 20;
    return `drop-shadow(0 0 ${intensity}px hsl(271 100% 68%))`;
  };

  return (
    <svg
      viewBox="0 0 640 400"
      className="w-full h-full"
      style={{ background: 'transparent' }}
    >
      {/* Background glow effect */}
      <defs>
        <radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(271 100% 68%)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </radialGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Background */}
      <rect width="640" height="400" fill="url(#mapGlow)" />

      {/* Country paths */}
      {Object.entries(countryPaths).map(([code, { d, name }]) => (
        <motion.path
          key={code}
          d={d}
          fill={`hsl(271 100% 68%)`}
          fillOpacity={getCountryOpacity(code)}
          stroke={selectedCountry === code ? 'hsl(271 100% 85%)' : 'hsl(271 60% 40%)'}
          strokeWidth={selectedCountry === code ? 2 : 0.5}
          style={{ filter: getCountryGlow(code) }}
          className="cursor-pointer transition-all duration-300"
          onClick={() => onCountryClick(code, name)}
          whileHover={{ 
            fillOpacity: 1,
            scale: 1.02,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: Math.random() * 0.3 }}
        />
      ))}

      {/* Country labels for selected */}
      {selectedCountry && countryPaths[selectedCountry] && (
        <motion.text
          x="320"
          y="380"
          textAnchor="middle"
          fill="hsl(271 100% 85%)"
          fontSize="14"
          fontWeight="bold"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {countryPaths[selectedCountry].name}
        </motion.text>
      )}
    </svg>
  );
};

export default WorldMapSVG;
