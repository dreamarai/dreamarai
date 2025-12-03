import React, { memo } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
} from 'react-simple-maps';
import { motion } from 'framer-motion';

// TopoJSON world map URL
const geoUrl = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

// Country name to ISO code mapping for common countries
const countryNameToCode: Record<string, string> = {
  'United States of America': 'US',
  'United Kingdom': 'GB',
  'Canada': 'CA',
  'Australia': 'AU',
  'Germany': 'DE',
  'France': 'FR',
  'Japan': 'JP',
  'China': 'CN',
  'India': 'IN',
  'Brazil': 'BR',
  'Mexico': 'MX',
  'Spain': 'ES',
  'Italy': 'IT',
  'Russia': 'RU',
  'South Korea': 'KR',
  'Netherlands': 'NL',
  'Sweden': 'SE',
  'Norway': 'NO',
  'Finland': 'FI',
  'Poland': 'PL',
  'Ukraine': 'UA',
  'Turkey': 'TR',
  'Saudi Arabia': 'SA',
  'United Arab Emirates': 'AE',
  'Egypt': 'EG',
  'South Africa': 'ZA',
  'Nigeria': 'NG',
  'Kenya': 'KE',
  'Argentina': 'AR',
  'Colombia': 'CO',
  'Chile': 'CL',
  'Peru': 'PE',
  'Indonesia': 'ID',
  'Philippines': 'PH',
  'Thailand': 'TH',
  'Vietnam': 'VN',
  'Malaysia': 'MY',
  'Singapore': 'SG',
  'New Zealand': 'NZ',
  'Ireland': 'IE',
  'Belgium': 'BE',
  'Switzerland': 'CH',
  'Austria': 'AT',
  'Portugal': 'PT',
  'Greece': 'GR',
  'Iran': 'IR',
  'Pakistan': 'PK',
  'Bangladesh': 'BD',
};

interface WorldMapSVGProps {
  countryData: Record<string, number>; // countryCode -> percentage
  onCountryClick: (countryCode: string, countryName: string) => void;
  selectedCountry: string | null;
}

const WorldMapSVG: React.FC<WorldMapSVGProps> = ({ countryData, onCountryClick, selectedCountry }) => {
  // Calculate max for normalization - use percentage-based scaling
  const maxPercentage = Math.max(...Object.values(countryData), 1);

  const getCountryOpacity = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    if (percentage === 0) return 0.45; // Base visibility for countries with no dreams
    // Scale from 0.6 to 1 based on percentage of total
    return Math.min(1, 0.6 + (percentage / maxPercentage) * 0.4);
  };

  const getGlowIntensity = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    if (percentage === 0) return 0;
    // Stronger glow for higher percentages
    return Math.min(20, (percentage / maxPercentage) * 20);
  };

  const getCountryCode = (geoName: string): string => {
    return countryNameToCode[geoName] || geoName.slice(0, 2).toUpperCase();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="w-full h-full"
    >
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{
          scale: 120,
          center: [0, 30],
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomableGroup zoom={1} minZoom={1} maxZoom={4}>
          <Geographies geography={geoUrl}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const countryName = geo.properties.name;
                const countryCode = getCountryCode(countryName);
                const isSelected = selectedCountry === countryCode;
                const opacity = getCountryOpacity(countryCode);
                const hasData = countryData[countryCode] && countryData[countryCode] > 0;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    onClick={() => onCountryClick(countryCode, countryName)}
                    style={{
                      default: {
                        fill: hasData 
                          ? `hsl(271 100% 68% / ${opacity})` 
                          : `hsl(260 30% 45% / ${opacity})`,
                        stroke: isSelected ? 'hsl(271 100% 85%)' : 'hsl(260 20% 35%)',
                        strokeWidth: isSelected ? 1.5 : 0.3,
                        outline: 'none',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        filter: hasData 
                          ? `drop-shadow(0 0 ${getGlowIntensity(countryCode)}px hsl(271 100% 70%)) drop-shadow(0 0 ${getGlowIntensity(countryCode) * 0.5}px hsl(271 100% 80%))` 
                          : 'none',
                      },
                      hover: {
                        fill: 'hsl(271 100% 75%)',
                        stroke: 'hsl(271 100% 85%)',
                        strokeWidth: 1,
                        outline: 'none',
                        cursor: 'pointer',
                        filter: 'drop-shadow(0 0 12px hsl(271 100% 70%))',
                      },
                      pressed: {
                        fill: 'hsl(271 100% 80%)',
                        stroke: 'hsl(271 100% 90%)',
                        strokeWidth: 1.5,
                        outline: 'none',
                      },
                    }}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>
    </motion.div>
  );
};

export default memo(WorldMapSVG);
