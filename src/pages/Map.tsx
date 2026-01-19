import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Globe, MapPin, TrendingUp, X, RefreshCw } from "lucide-react";
import WorldMapSVG from "@/components/map/WorldMapSVG";
import TrendingTags from "@/components/map/TrendingTags";
import MoodTrends from "@/components/map/MoodTrends";
import PublicDreamsFeed from "@/components/map/PublicDreamsFeed";
import { useCountryTrends, codeToCountryName } from "@/hooks/useCountryTrends";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { BannerAd } from "@/components/BannerAd";

const Map = () => {
  const navigate = useNavigate();
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedCountryName, setSelectedCountryName] = useState<string | null>(null);
  const [userCountry, setUserCountry] = useState<string | null>(null);
  const [userCountryCode, setUserCountryCode] = useState<string | null>(null);
  const [feedCountryFilter, setFeedCountryFilter] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'map' | 'feed'>('map');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);
  const feedRefetchRef = useRef<(() => Promise<void>) | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const isPulling = useRef(false);

  const { countryData, trendingTags, globalTrends, moodTrends, globalMoodTrends, isLoading, refetchAll } = useCountryTrends(selectedCountry);

  // Fetch user subscription tier
  useEffect(() => {
    const fetchUserTier = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('subscription_tier')
          .eq('id', user.id)
          .single();
        if (profile) {
          setSubscriptionTier(profile.subscription_tier || 'free');
        }
      }
    };
    fetchUserTier();
  }, []);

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

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      handleRefresh(true);
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // Refresh handler
  const handleRefresh = useCallback(async (silent = false) => {
    if (isRefreshing) return;
    
    setIsRefreshing(true);
    try {
      await refetchAll();
      if (feedRefetchRef.current) {
        await feedRefetchRef.current();
      }
      setLastUpdated(new Date());
      if (!silent) {
        toast.success("Data refreshed");
      }
    } catch (error) {
      if (!silent) {
        toast.error("Failed to refresh data");
      }
    } finally {
      setIsRefreshing(false);
      setPullDistance(0);
    }
  }, [isRefreshing, refetchAll]);

  // Pull-to-refresh handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    const scrollTop = containerRef.current?.scrollTop || 0;
    if (scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY;
      isPulling.current = true;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isPulling.current) return;
    
    const currentY = e.touches[0].clientY;
    const diff = currentY - touchStartY.current;
    
    if (diff > 0 && diff < 150) {
      setPullDistance(diff);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance > 80) {
      handleRefresh();
    } else {
      setPullDistance(0);
    }
    isPulling.current = false;
  };

  // Format last updated time
  const formatLastUpdated = () => {
    const now = new Date();
    const diff = Math.floor((now.getTime() - lastUpdated.getTime()) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 120) return '1 min ago';
    return `${Math.floor(diff / 60)} mins ago`;
  };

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
    <div 
      className="min-h-screen bg-background"
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <AnimatePresence>
        {pullDistance > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ 
              opacity: pullDistance / 80, 
              height: Math.min(pullDistance, 80) 
            }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center justify-center bg-primary/10"
          >
            <RefreshCw 
              className={`h-6 w-6 text-primary transition-transform ${
                pullDistance > 80 ? 'animate-spin' : ''
              }`}
              style={{ transform: `rotate(${pullDistance * 2}deg)` }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm border-b border-border pt-safe">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <div className="flex flex-col items-center">
            <h1 className="text-lg font-semibold flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              Dream Map
            </h1>
            <span className="text-xs text-muted-foreground">
              Updated {formatLastUpdated()}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRefresh()}
            disabled={isRefreshing}
            className="w-20 justify-end"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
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

              {/* Quick actions */}
              {selectedCountry && (
                <div className="absolute top-4 right-4">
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
                </div>
              )}
            </motion.div>

            {/* Map legend - below map */}
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
              <span>Less dreams</span>
              <div className="flex gap-0.5">
                {[0.2, 0.4, 0.6, 0.8, 1].map((opacity) => (
                  <div
                    key={opacity}
                    className="w-5 h-3 rounded-sm"
                    style={{ 
                      backgroundColor: `hsl(271 100% 68% / ${opacity})`,
                    }}
                  />
                ))}
              </div>
              <span>More dreams</span>
            </div>

            {/* Banner ad below map - free users only */}
            {subscriptionTier === "free" && (
              <BannerAd adSlot="world-map-banner" className="mb-6" />
            )}

            {/* Trending Section */}
            <div className="grid md:grid-cols-2 gap-4 mb-6">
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

            {/* Mood Trends Section */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Global Mood Trends */}
              <MoodTrends
                moods={globalMoodTrends}
                title="Worldwide Moods"
                icon="globe"
                isLoading={isLoading}
              />

              {/* Selected Country Mood Trends */}
              <AnimatePresence mode="wait">
                {selectedCountry ? (
                  <motion.div
                    key={`mood-${selectedCountry}`}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                  >
                    <MoodTrends
                      moods={moodTrends}
                      title={`${selectedCountryName || codeToCountryName(selectedCountry)} Moods`}
                      icon="pin"
                      isLoading={isLoading}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="mood-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-6 flex flex-col items-center justify-center text-center"
                  >
                    <Globe className="w-8 h-8 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Select a country to see local mood trends
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          {/* Feed Tab */}
          <TabsContent value="feed" className="mt-6">
            {/* Banner ad for free users - top of feed */}
            {subscriptionTier === "free" && (
              <BannerAd adSlot="dream-feed-top" className="mb-6" />
            )}
            <PublicDreamsFeed
              countryFilter={feedCountryFilter}
              onCountryChange={setFeedCountryFilter}
              onRefetchRef={(refetch) => { feedRefetchRef.current = refetch; }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Map;
