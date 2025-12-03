import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Globe, MapPin, TrendingUp, X } from "lucide-react";
import WorldMapSVG from "@/components/map/WorldMapSVG";
import TrendingTags from "@/components/map/TrendingTags";
import PublicDreamsFeed from "@/components/map/PublicDreamsFeed";
import { useCountryTrends, codeToCountryName } from "@/hooks/useCountryTrends";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const Map = () => {
  const navigate = useNavigate();
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedCountryName, setSelectedCountryName] = useState<string | null>(null);
  const [userCountry, setUserCountry] = useState<string | null>(null);
  const [userCountryCode, setUserCountryCode] = useState<string | null>(null);
  const [feedCountryFilter, setFeedCountryFilter] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'map' | 'feed'>('map');

  const { countryData, trendingTags, globalTrends, isLoading } = useCountryTrends(selectedCountry);

  // Detect user's country on mount
  useEffect(() => {
    const detectCountry = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('get-user-country');
        if (!error && data) {
          setUserCountry(data.country);
          setUserCountryCode(data.countryCode);
        }
      } catch (err) {
        console.log('Could not detect country:', err);
      }
    };
    detectCountry();
  }, []);

  const handleCountryClick = (countryCode: string, countryName: string) => {
    if (selectedCountry === countryCode) {
      setSelectedCountry(null);
      setSelectedCountryName(null);
    } else {
      setSelectedCountry(countryCode);
      setSelectedCountryName(countryName);
    }
  };

  const handleViewLocalTrends = () => {
    if (userCountryCode) {
      setSelectedCountry(userCountryCode);
      setSelectedCountryName(userCountry);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Dream Map
          </h1>
          <div className="w-20" /> {/* Spacer */}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'map' | 'feed')} className="mb-6">
          <TabsList className="grid w-full max-w-xs mx-auto grid-cols-2">
            <TabsTrigger value="map" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Heatmap
            </TabsTrigger>
            <TabsTrigger value="feed" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Feed
            </TabsTrigger>
          </TabsList>

          {/* Map Tab */}
          <TabsContent value="map" className="mt-6">
            {/* World Map */}
            <motion.div
              className="relative bg-card/30 backdrop-blur-sm border border-border rounded-2xl overflow-hidden mb-6"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              {/* Glow effect behind map */}
              <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-primary/10 pointer-events-none" />
              
              <div className="relative aspect-[16/9] md:aspect-[2/1]">
                <WorldMapSVG
                  countryData={countryData}
                  onCountryClick={handleCountryClick}
                  selectedCountry={selectedCountry}
                />
              </div>

              {/* Map legend */}
              <div className="absolute bottom-4 left-4 flex items-center gap-2 text-xs text-muted-foreground bg-card/80 backdrop-blur-sm px-3 py-2 rounded-lg">
                <span>Less dreams</span>
                <div className="flex gap-0.5">
                  {[0.2, 0.4, 0.6, 0.8, 1].map((opacity) => (
                    <div
                      key={opacity}
                      className="w-4 h-3 rounded-sm"
                      style={{ 
                        backgroundColor: `hsl(271 100% 68% / ${opacity})`,
                      }}
                    />
                  ))}
                </div>
                <span>More dreams</span>
              </div>

              {/* Quick actions */}
              <div className="absolute top-4 right-4 flex gap-2">
                {userCountry && (
                  <Button
                    size="sm"
                    variant={selectedCountry === userCountryCode ? "default" : "secondary"}
                    onClick={handleViewLocalTrends}
                    className="text-xs"
                  >
                    <MapPin className="h-3 w-3 mr-1" />
                    {userCountry}
                  </Button>
                )}
                {selectedCountry && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedCountry(null);
                      setSelectedCountryName(null);
                    }}
                    className="text-xs"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Clear
                  </Button>
                )}
              </div>
            </motion.div>

            {/* Trending Section */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Global Trends */}
              <TrendingTags
                tags={globalTrends}
                title="Worldwide Trends"
                icon="globe"
                isLoading={isLoading}
              />

              {/* Selected Country or Local Trends */}
              <AnimatePresence mode="wait">
                {selectedCountry ? (
                  <motion.div
                    key={selectedCountry}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                  >
                    <TrendingTags
                      tags={trendingTags}
                      title={`${selectedCountryName || codeToCountryName(selectedCountry)} Dreams`}
                      icon="pin"
                      isLoading={isLoading}
                    />
                  </motion.div>
                ) : userCountry ? (
                  <motion.div
                    key="local"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                  >
                    <div className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-6 flex flex-col items-center justify-center text-center h-full">
                      <MapPin className="w-8 h-8 text-accent mb-3" />
                      <h3 className="font-semibold mb-2">Your Location</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        You're in {userCountry}
                      </p>
                      <Button size="sm" onClick={handleViewLocalTrends}>
                        View Local Dreams
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-6 flex flex-col items-center justify-center text-center"
                  >
                    <Globe className="w-8 h-8 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Tap a country on the map to see local trends
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          {/* Feed Tab */}
          <TabsContent value="feed" className="mt-6">
            <PublicDreamsFeed
              countryFilter={feedCountryFilter}
              onCountryChange={setFeedCountryFilter}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Map;
