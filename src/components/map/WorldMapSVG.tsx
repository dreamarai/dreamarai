import React, { memo, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
} from 'react-simple-maps';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ZoomIn, ZoomOut, RotateCcw, Search, X, MapPin } from 'lucide-react';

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

// List of all country names for search
const allCountries = Object.keys(countryNameToCode).sort();

interface WorldMapSVGProps {
  countryData: Record<string, number>; // countryCode -> percentage
  onCountryClick: (countryCode: string, countryName: string) => void;
  selectedCountry: string | null;
}

const WorldMapSVG: React.FC<WorldMapSVGProps> = ({ countryData, onCountryClick, selectedCountry }) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // Touch gesture state
  const touchState = useRef({
    lastDistance: 0,
    lastCenter: { x: 0, y: 0 },
    isPinching: false,
    isDragging: false,
    startPan: { x: 0, y: 0 },
  });
  
  // Calculate max for normalization
  const maxPercentage = Math.max(...Object.values(countryData), 1);

  // Filtered countries for search
  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) return allCountries;
    const query = searchQuery.toLowerCase();
    return allCountries.filter(country => 
      country.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  // Focus search input when opened
  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  const handleCountrySelect = (countryName: string) => {
    const countryCode = countryNameToCode[countryName];
    if (countryCode) {
      onCountryClick(countryCode, countryName);
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  };

  // Calculate pan limits based on zoom level - generous limits for full map exploration
  const getPanLimits = useCallback((currentZoom: number) => {
    // Allow much wider panning to explore the entire map when zoomed
    const maxPanX = (currentZoom - 1) * 200; // Horizontal: allows reaching USA/Alaska from center
    const maxPanY = (currentZoom - 1) * 120; // Vertical: allows reaching poles
    return { maxX: maxPanX, maxY: maxPanY };
  }, []);

  // Constrain pan within limits
  const constrainPan = useCallback((x: number, y: number, currentZoom: number) => {
    const limits = getPanLimits(currentZoom);
    return {
      x: Math.max(-limits.maxX, Math.min(limits.maxX, x)),
      y: Math.max(-limits.maxY, Math.min(limits.maxY, y)),
    };
  }, [getPanLimits]);

  // Auto-center when zoom reaches 1
  useEffect(() => {
    if (zoom <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev + 0.5, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => {
      const newZoom = Math.max(prev - 0.5, 1);
      if (newZoom === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        // Constrain pan for new zoom level
        setPan(p => constrainPan(p.x, p.y, newZoom));
      }
      return newZoom;
    });
  }, [constrainPan]);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.2 : 0.2;
      setZoom(prev => {
        const newZoom = Math.max(1, Math.min(3, prev + delta));
        if (newZoom === 1) {
          setPan({ x: 0, y: 0 });
        }
        return newZoom;
      });
    }
  }, []);

  // Get distance between two touch points
  const getTouchDistance = (touches: React.TouchList) => {
    if (touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Get center point between two touches
  const getTouchCenter = (touches: React.TouchList) => {
    if (touches.length < 2) {
      return { x: touches[0].clientX, y: touches[0].clientY };
    }
    return {
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2,
    };
  };

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch gesture start
      touchState.current.isPinching = true;
      touchState.current.isDragging = false;
      touchState.current.lastDistance = getTouchDistance(e.touches);
      touchState.current.lastCenter = getTouchCenter(e.touches);
    } else if (e.touches.length === 1 && zoom > 1) {
      // Single finger drag (only when zoomed in)
      touchState.current.isDragging = true;
      touchState.current.isPinching = false;
      touchState.current.lastCenter = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      touchState.current.startPan = { ...pan };
    }
  }, [zoom, pan]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchState.current.isPinching && e.touches.length === 2) {
      e.preventDefault();
      
      const newDistance = getTouchDistance(e.touches);
      const scale = newDistance / touchState.current.lastDistance;
      
      setZoom(prev => {
        const newZoom = Math.max(1, Math.min(3, prev * scale));
        if (newZoom === 1) {
          setPan({ x: 0, y: 0 });
        }
        return newZoom;
      });
      
      touchState.current.lastDistance = newDistance;
    } else if (touchState.current.isDragging && e.touches.length === 1 && zoom > 1) {
      e.preventDefault();
      
      const dx = e.touches[0].clientX - touchState.current.lastCenter.x;
      const dy = e.touches[0].clientY - touchState.current.lastCenter.y;
      
      const newX = touchState.current.startPan.x + dx;
      const newY = touchState.current.startPan.y + dy;
      
      setPan(constrainPan(newX, newY, zoom));
    }
  }, [zoom, constrainPan]);

  const handleTouchEnd = useCallback(() => {
    touchState.current.isPinching = false;
    touchState.current.isDragging = false;
    
    // Re-constrain pan after gesture ends
    if (zoom > 1) {
      setPan(p => constrainPan(p.x, p.y, zoom));
    }
  }, [zoom, constrainPan]);

  const getCountryOpacity = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    if (percentage === 0) return 0.45;
    return Math.min(1, 0.6 + (percentage / maxPercentage) * 0.4);
  };

  const getGlowIntensity = (countryCode: string) => {
    const percentage = countryData[countryCode] || 0;
    if (percentage === 0) return 0;
    return Math.min(20, (percentage / maxPercentage) * 20);
  };

  const getCountryCode = (geoName: string): string => {
    return countryNameToCode[geoName] || geoName.slice(0, 2).toUpperCase();
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="w-full h-full relative overflow-hidden touch-none"
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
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
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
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

      {/* Search button and dropdown - top right */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
        {/* Zoom indicator */}
        {zoom > 1 && !isSearchOpen && (
          <div className="bg-background/80 backdrop-blur-sm px-2 py-1 rounded text-xs text-muted-foreground">
            {Math.round(zoom * 100)}%
          </div>
        )}
        
        {/* Search toggle */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 bg-background/80 backdrop-blur-sm"
          onClick={() => setIsSearchOpen(!isSearchOpen)}
        >
          {isSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
        </Button>

        {/* Search dropdown */}
        <AnimatePresence>
          {isSearchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="bg-background/95 backdrop-blur-sm border border-border rounded-lg shadow-lg overflow-hidden w-56"
            >
              <div className="p-2 border-b border-border">
                <Input
                  ref={searchInputRef}
                  placeholder="Search country..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="max-h-48 overflow-y-auto">
                {filteredCountries.length === 0 ? (
                  <div className="p-3 text-sm text-muted-foreground text-center">
                    No countries found
                  </div>
                ) : (
                  filteredCountries.map((country) => {
                    const code = countryNameToCode[country];
                    const hasData = countryData[code] && countryData[code] > 0;
                    return (
                      <button
                        key={country}
                        onClick={() => handleCountrySelect(country)}
                        className={`w-full px-3 py-2 text-left text-sm hover:bg-muted/50 transition-colors flex items-center justify-between ${
                          selectedCountry === code ? 'bg-primary/10 text-primary' : ''
                        }`}
                      >
                        <span>{country}</span>
                        {hasData && (
                          <span className="w-2 h-2 rounded-full bg-primary" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Hovered country indicator - bottom right */}
      <AnimatePresence>
        {hoveredCountry && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-3 right-3 z-10 bg-background/90 backdrop-blur-sm border border-border rounded-lg px-3 py-2 flex items-center gap-2"
          >
            <MapPin className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">{hoveredCountry}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map container with transform */}
      <motion.div 
        className="w-full h-full origin-center"
        animate={{ 
          scale: zoom,
          x: pan.x,
          y: pan.y,
        }}
        transition={{ 
          type: zoom === 1 ? "spring" : "tween",
          stiffness: 300,
          damping: 30,
          duration: zoom === 1 ? 0.3 : 0.1,
        }}
      >
        <ComposableMap
          projection="geoMercator"
          projectionConfig={{
            scale: 120,
            center: [0, 30],
          }}
          style={{ width: '100%', height: '100%' }}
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
                    onMouseEnter={() => setHoveredCountry(countryName)}
                    onMouseLeave={() => setHoveredCountry(null)}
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
        </ComposableMap>
      </motion.div>
    </motion.div>
  );
};

export default memo(WorldMapSVG);
