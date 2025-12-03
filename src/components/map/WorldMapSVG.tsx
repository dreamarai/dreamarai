import React, { memo, useState, useCallback } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
} from 'react-simple-maps';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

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
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<[number, number]>([0, 30]);
  
  // Fixed center position - no panning allowed
  const defaultCenter: [number, number] = [0, 30];
  
  // Calculate max for normalization - use percentage-based scaling
  const maxPercentage = Math.max(...Object.values(countryData), 1);

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev + 0.5, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev - 0.5, 1));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setCenter(defaultCenter);
  }, []);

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
      className="w-full h-full relative"
    >
      {/* Zoom controls */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 bg-background/80 backdrop-blur-sm"
          onClick={handleZoomIn}
          disabled={zoom >= 3}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 bg-background/80 backdrop-blur-sm"
          onClick={handleZoomOut}
          disabled={zoom <= 1}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        {zoom !== 1 && (
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 bg-background/80 backdrop-blur-sm"
            onClick={handleReset}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        )}
      </div>

      <ComposableMap
        projection="geoMercator"
        projectionConfig={{
          scale: 120,
          center: defaultCenter,
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomableGroup 
          zoom={zoom} 
          center={center}
          minZoom={1} 
          maxZoom={3}
          onMoveEnd={({ coordinates, zoom: newZoom }) => {
            // Constrain center to prevent losing the map
            const constrainedX = Math.max(-180, Math.min(180, coordinates[0]));
            const constrainedY = Math.max(-60, Math.min(80, coordinates[1]));
            setCenter([constrainedX, constrainedY]);
            setZoom(newZoom);
          }}
          translateExtent={[[-200, -100], [200, 100]]}
        >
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
