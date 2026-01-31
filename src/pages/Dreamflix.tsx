import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Sparkles, Clock, Globe, Film, ChevronRight, Crown, Loader2, Wand2, Plus, Brain, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { useToast } from "@/hooks/use-toast";
import { ContinueWatching } from "@/components/dreamflix/ContinueWatching";
import { StoryArcTimeline } from "@/components/dreamflix/StoryArcTimeline";
import { RecurringWorlds } from "@/components/dreamflix/RecurringWorlds";
import { WatchRecap } from "@/components/dreamflix/WatchRecap";
import { GenerateEpisode } from "@/components/dreamflix/GenerateEpisode";
import { WeeklyRecapPlayer } from "@/components/dreamflix/WeeklyRecapPlayer";
import { WeeklyDreamTimeline } from "@/components/dreamflix/WeeklyDreamTimeline";
import { BannerAd } from "@/components/BannerAd";
import { AIPatternInsights } from "@/components/dreamflix/AIPatternInsights";
import { PendingEpisodesBanner } from "@/components/PendingEpisodesBanner";
import { LucidDreamPriming } from "@/components/dreamflix/LucidDreamPriming";
import { DreamSelectionModal } from "@/components/dreamflix/DreamSelectionModal";
import logo from "@/assets/logo.png";
import { groupDreamsByWorld, generateStoryArcs, WORLD_CATEGORIES, DreamWithThemes } from "@/lib/dreamThemes";

interface Dream {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  ai_video_url: string | null;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
  has_face?: boolean | null;
  face_id?: string | null;
}

interface UserFace {
  id: string;
  face_name: string | null;
  face_image_url: string;
}

interface StoryArc {
  id: string;
  name: string;
  theme: string;
  dreams: Dream[];
  color: string;
}

interface RecurringElement {
  key?: string;
  name: string;
  count: number;
  dreams: Dream[];
  thumbnail: string | null;
}

interface WeeklyRecap {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  status: string;
  week_start: string;
  created_at: string;
  dream_ids?: string[];
  thumbnail_url?: string | null;
}

const DREAMS_PER_PAGE = 20;

const Dreamflix = () => {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [storyArcs, setStoryArcs] = useState<StoryArc[]>([]);
  const [characters, setCharacters] = useState<RecurringElement[]>([]);
  const [worlds, setWorlds] = useState<RecurringElement[]>([]);
  const [weeklyRecaps, setWeeklyRecaps] = useState<WeeklyRecap[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [generatingRecap, setGeneratingRecap] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState<string>("free");
  const [selectedRecap, setSelectedRecap] = useState<Dream | null>(null);
  const [selectedWeeklyRecap, setSelectedWeeklyRecap] = useState<WeeklyRecap | null>(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [activeTab, setActiveTab] = useState("hub");
  const [userId, setUserId] = useState<string | null>(null);
  const [userFaces, setUserFaces] = useState<UserFace[]>([]);
  const [selectedArcForVideo, setSelectedArcForVideo] = useState<StoryArc | null>(null);
  const [selectedWorldForVideo, setSelectedWorldForVideo] = useState<RecurringElement | null>(null);
  const [scanningFaces, setScanningFaces] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const aiAnalystRef = useRef<HTMLDivElement>(null);
  const aiAnalystTriggerRef = useRef<(() => void) | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          loadMoreDreams();
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, dreams.length, userFaces]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      setUserId(user.id);

      // Fetch profile for subscription tier
      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.subscription_tier) {
        setSubscriptionTier(profile.subscription_tier);
      }

      // Check if user has ultra access
      if (profile?.subscription_tier !== "ultra") {
        navigate("/subscriptions");
        toast({
          title: "Ultra Required",
          description: "DreamFlix is exclusively available for Ultra members.",
          variant: "destructive",
        });
        return;
      }

      // Fetch initial page of dreams (include face_id for character grouping)
      const { data: dreamsData, error } = await supabase
        .from("dreams")
        .select("id, title, description, ai_image_url, ai_video_url, tags, emotion, created_at, has_face, face_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .range(0, DREAMS_PER_PAGE - 1);

      if (error) throw error;

      const fetchedDreams = dreamsData || [];
      setDreams(fetchedDreams);
      setHasMore(fetchedDreams.length === DREAMS_PER_PAGE);
      
      // Fetch user's saved faces for recurring characters
      const { data: facesData } = await supabase
        .from("user_faces")
        .select("id, face_name, face_image_url")
        .eq("user_id", user.id);
      
      const faces = facesData || [];
      setUserFaces(faces);
      
      // Fetch weekly recaps - order by week_start DESC, then created_at DESC to get most recent per week
      const { data: recapsData } = await supabase
        .from("weekly_recaps" as any)
        .select("*")
        .eq("user_id", user.id)
        .order("week_start", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50) as { data: WeeklyRecap[] | null };

      // Deduplicate: keep only the most recent completed recap per week_start
      const recapsByWeek = new Map<string, WeeklyRecap>();
      (recapsData || []).forEach(recap => {
        const weekKey = recap.week_start;
        const existing = recapsByWeek.get(weekKey);
        // Prefer completed status, then most recent created_at
        if (!existing) {
          recapsByWeek.set(weekKey, recap);
        } else if (recap.status === "completed" && existing.status !== "completed") {
          recapsByWeek.set(weekKey, recap);
        } else if (recap.status === existing.status && new Date(recap.created_at) > new Date(existing.created_at)) {
          recapsByWeek.set(weekKey, recap);
        }
      });
      
      const deduplicatedRecaps = Array.from(recapsByWeek.values())
        .sort((a, b) => new Date(b.week_start).getTime() - new Date(a.week_start).getTime());
      
      // Fetch thumbnail for each recap (first dream's image)
      const recapsWithThumbnails = await Promise.all(
        deduplicatedRecaps.map(async (recap) => {
          if (!recap.dream_ids || recap.dream_ids.length === 0) return recap;
          
          // Get first dream's image
          const { data: dreamData } = await supabase
            .from("dreams")
            .select("ai_image_url")
            .eq("id", recap.dream_ids[0])
            .single();
          
          return {
            ...recap,
            thumbnail_url: dreamData?.ai_image_url || null
          };
        })
      );
      
      setWeeklyRecaps(recapsWithThumbnails);
      
      // Don't auto-open a recap modal on page entry.
      // (We still show recaps in the timeline/cards; user explicitly chooses what to watch.)
      setSelectedWeeklyRecap(null);
      
      // Analyze dreams and extract story arcs, characters (using user faces), worlds
      analyzeContent(fetchedDreams, faces);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreDreams = async () => {
    if (!userId || loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    try {
      const startIndex = dreams.length;
      const { data: moreDreams, error } = await supabase
        .from("dreams")
        .select("id, title, description, ai_image_url, ai_video_url, tags, emotion, created_at, has_face, face_id")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .range(startIndex, startIndex + DREAMS_PER_PAGE - 1);

      if (error) throw error;

      const newDreams = moreDreams || [];
      const allDreams = [...dreams, ...newDreams];
      setDreams(allDreams);
      setHasMore(newDreams.length === DREAMS_PER_PAGE);
      
      // Re-analyze with all dreams using stored userFaces
      analyzeContent(allDreams, userFaces);
    } catch (error) {
      console.error("Error loading more dreams:", error);
      toast({
        title: "Error",
        description: "Failed to load more dreams.",
        variant: "destructive",
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const analyzeContent = (dreamsList: Dream[], faces: UserFace[]) => {
    // Convert dreams to DreamWithThemes format
    const dreamsWithThemes: DreamWithThemes[] = dreamsList.map(d => ({
      ...d,
      themes: [],
      worldCategories: [],
    }));

    // Group dreams by face_id for accurate per-face counting
    const dreamsByFaceId: Record<string, Dream[]> = {};
    dreamsList.forEach((dream) => {
      if (dream.face_id) {
        if (!dreamsByFaceId[dream.face_id]) {
          dreamsByFaceId[dream.face_id] = [];
        }
        dreamsByFaceId[dream.face_id].push(dream);
      }
    });

    // Use smart thematic detection for story arcs
    const smartArcs = generateStoryArcs(dreamsWithThemes, 5);
    const arcs: StoryArc[] = smartArcs.map(arc => ({
      id: arc.id,
      name: arc.name,
      theme: arc.theme,
      dreams: arc.dreams as Dream[],
      color: arc.color,
    }));

    // Create characters from user's saved faces - only show faces that appear in dreams, limit to top 5
    const charactersArray: RecurringElement[] = faces
      .map((face) => {
        const faceDreams = dreamsByFaceId[face.id] || [];
        return {
          key: face.id,
          name: face.face_name || "You",
          count: faceDreams.length,
          dreams: faceDreams,
          thumbnail: face.face_image_url,
        };
      })
      .filter((char) => char.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Use smart thematic detection for worlds
    const worldGroups = groupDreamsByWorld(dreamsWithThemes);
    
    // Convert to RecurringElement format
    const worldsArray: RecurringElement[] = Object.entries(worldGroups)
      .map(([name, data]) => ({
        name,
        count: data.dreams.length,
        dreams: data.dreams as Dream[],
        thumbnail: data.thumbnail,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    setStoryArcs(arcs);
    setCharacters(charactersArray);
    setWorlds(worldsArray);
  };

  const handleGenerateRecap = async () => {
    setGeneratingRecap(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Not authenticated",
          description: "Please log in to generate a recap.",
          variant: "destructive",
        });
        return;
      }

      // Check if user has enough dreams with images
      const dreamsWithImages = dreams.filter((d) => d.ai_image_url);
      if (dreamsWithImages.length < 3) {
        toast({
          title: "Not enough dreams",
          description: `You need at least 3 dreams with images. You have ${dreamsWithImages.length}.`,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Generating your DreamFlix movie...",
        description: "This takes 1-2 minutes. We'll notify you when it's ready!",
      });

      const { data, error } = await supabase.functions.invoke("generate-weekly-recap", {
        body: { userId: user.id },
      });

      if (error) throw error;

      // Start polling for completion
      const pollInterval = setInterval(async () => {
        const { data: recaps } = await supabase
          .from("weekly_recaps" as any)
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1) as { data: WeeklyRecap[] | null };

        const latestRecap = recaps?.[0];
        if (latestRecap?.status === "completed") {
          clearInterval(pollInterval);
          setGeneratingRecap(false);
          setWeeklyRecaps((prev) => [latestRecap, ...prev.filter((r) => r.id !== latestRecap.id)]);
          toast({
            title: "Your DreamFlix movie is ready! 🎬",
            description: "Tap to watch your cinematic dream recap.",
          });
          setSelectedWeeklyRecap(latestRecap);
        } else if (
          latestRecap?.status === "failed" ||
          latestRecap?.status === "insufficient_dreams" ||
          latestRecap?.status === "no_images"
        ) {
          clearInterval(pollInterval);
          setGeneratingRecap(false);
          toast({
            title: "Couldn't generate recap",
            description: (latestRecap as any).narrative || "Please try again later.",
            variant: "destructive",
          });
        }
      }, 5000);

      // Stop polling after 3 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        if (generatingRecap) {
          setGeneratingRecap(false);
          toast({
            title: "Still processing",
            description: "Your recap is taking longer than expected. Check back soon!",
          });
        }
      }, 180000);
    } catch (error) {
      console.error("Error generating recap:", error);
      toast({
        title: "Error",
        description: "Failed to start recap generation.",
        variant: "destructive",
      });
      setGeneratingRecap(false);
    }
  };

  const handleScanFaceDreams = async () => {
    if (scanningFaces) return;
    setScanningFaces(true);
    try {
      const { data, error } = await supabase.functions.invoke("backfill-has-face", {
        body: { limit: 60 },
      });
      if (error) throw error;

      const updated = Number((data as any)?.updated ?? 0);
      const scanned = Number((data as any)?.scanned ?? 0);

      toast({
        title: "Face scan complete",
        description: updated > 0
          ? `Marked ${updated} dream${updated === 1 ? "" : "s"} as face dreams (scanned ${scanned}).`
          : `No face dreams detected (scanned ${scanned}).`,
      });

      // Refresh to update counts
      await fetchData();
    } catch (e: any) {
      toast({
        title: "Face scan failed",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setScanningFaces(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Film className="h-16 w-16 text-primary animate-pulse" />
          <p className="text-white/60 font-light tracking-wider">Loading DreamFlix...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      {/* Cinematic gradient overlay */}
      <div className="fixed inset-0 bg-gradient-to-b from-black via-black/95 to-black pointer-events-none" />
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(120,50,255,0.15),transparent_50%)] pointer-events-none" />
      
      <div className="relative z-10 overflow-x-hidden">
        {/* Header */}
        <header className="sticky top-0 z-50 backdrop-blur-xl bg-black/80 border-b border-white/5 pt-safe">
          <div className="max-w-7xl mx-auto px-4 py-3">
            {/* Title Row */}
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/")}
                className="text-white/70 hover:text-white hover:bg-white/10 gap-1 min-w-[70px]"
              >
                <ChevronLeft className="h-5 w-5" />
                Back
              </Button>
              <div className="flex items-center gap-3 absolute left-1/2 transform -translate-x-1/2">
                <Film className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
                  DreamFlix
                </h1>
              </div>
              <div className="w-[70px]" /> {/* Spacer for centering */}
            </div>
          </div>
        </header>

        {/* Pending Episodes Banner */}
        <div className="max-w-7xl mx-auto px-4 pt-3">
          <PendingEpisodesBanner />
        </div>

        {/* Action Buttons */}
        <div className="max-w-7xl mx-auto px-4 pt-3 flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/journal")}
            className="text-white/70 hover:text-white hover:bg-white/10 gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Dream
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setActiveTab("hub");
              setTimeout(() => {
                aiAnalystRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                aiAnalystTriggerRef.current?.();
              }, 100);
            }}
            className="text-white/70 hover:text-white hover:bg-white/10 gap-1.5 text-xs"
          >
            <Brain className="h-3.5 w-3.5" />
            AI Analyst
          </Button>
        </div>

        {/* Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="max-w-7xl mx-auto px-4">
          <TabsList className="bg-white/5 border border-white/10 mt-3 h-auto flex-wrap gap-1 p-1">
            <TabsTrigger value="hub" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Hub
            </TabsTrigger>
            <TabsTrigger value="series" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Series
            </TabsTrigger>
            <TabsTrigger value="worlds" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Worlds
            </TabsTrigger>
          </TabsList>

          {/* Hub Content */}
          <TabsContent value="hub" className="mt-6 space-y-10 pb-20">
            {/* Continue Watching - Always Present */}
            <ContinueWatching 
              dreams={dreams}
              weeklyRecaps={weeklyRecaps}
              onWatch={(dream) => setSelectedRecap(dream)}
              onWatchWeeklyRecap={(recap) => setSelectedWeeklyRecap(recap)}
              onGenerate={() => setShowGenerateModal(true)}
              lucidPrimingSlot={<LucidDreamPriming dreams={dreams} />}
            />

            {/* Weekly Highlight Reel */}
            <WeeklyDreamTimeline
              dreams={dreams}
              weeklyRecaps={weeklyRecaps}
              onWatchRecap={(recap) => setSelectedWeeklyRecap(recap)}
              onWatchDream={(dream) => setSelectedRecap(dream)}
              onRecapGenerated={(recap) => setWeeklyRecaps((prev) => [recap, ...prev.filter((r) => r.id !== recap.id)])}
              isUltra={subscriptionTier === "ultra"}
              weeksToShow={12}
            />

            {/* Series Preview */}
            {storyArcs.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold mb-4">Series</h2>
                <HorizontalScroll gap="gap-4" className="pb-2">
                  {storyArcs.map((arc) => (
                    <motion.div
                      key={arc.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ scale: 1.02 }}
                      className="flex-shrink-0 w-[280px] md:w-[320px]"
                    >
                      <Card className="bg-white/5 border-white/10 overflow-hidden">
                        {/* Episode Thumbnails Grid */}
                        <div className="grid grid-cols-3 gap-0.5 h-28">
                          {arc.dreams.slice(0, 3).map((dream, idx) => (
                            <div key={dream.id} className="relative overflow-hidden">
                              {dream.ai_image_url ? (
                                <img 
                                  src={dream.ai_image_url} 
                                  alt={dream.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className={`w-full h-full bg-gradient-to-br ${arc.color} flex items-center justify-center`}>
                                  <span className="text-2xl opacity-50">🌙</span>
                                </div>
                              )}
                              {idx === 2 && arc.dreams.length > 3 && (
                                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                  <span className="text-white font-semibold">+{arc.dreams.length - 3}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        {/* Arc Info & Actions */}
                        <div className="p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h3 className="font-semibold text-white">{arc.name}</h3>
                              <p className="text-sm text-white/60">{arc.dreams.length} episodes • {arc.theme}</p>
                            </div>
                            <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${arc.color}`} />
                          </div>
                          <Button
                            size="sm"
                            className="w-full bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 gap-2"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedArcForVideo(arc);
                            }}
                          >
                            <Film className="h-4 w-4" />
                            Create Dream Reel
                          </Button>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </HorizontalScroll>
              </section>
            )}

            {/* Worlds Preview */}
            {worlds.filter(w => w.name !== "Other Dreams").length > 0 && (
              <section>
                <h2 className="text-xl font-semibold mb-4">Worlds</h2>
                <HorizontalScroll gap="gap-4" className="pb-2">
                  {worlds.filter(w => w.name !== "Other Dreams").map((world) => {
                    const categoryInfo = WORLD_CATEGORIES[world.name] || { color: "from-gray-500 to-gray-700", emoji: "🌍" };
                    return (
                      <motion.div
                        key={world.name}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ scale: 1.02 }}
                        className="flex-shrink-0 w-[280px] md:w-[320px]"
                      >
                        <Card className="bg-white/5 border-white/10 overflow-hidden">
                          {/* Dream Thumbnails Grid */}
                          <div className="grid grid-cols-3 gap-0.5 h-28">
                            {world.dreams.slice(0, 3).map((dream, idx) => (
                              <div key={dream.id} className="relative overflow-hidden">
                                {dream.ai_image_url ? (
                                  <img 
                                    src={dream.ai_image_url} 
                                    alt={dream.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className={`w-full h-full bg-gradient-to-br ${categoryInfo.color} flex items-center justify-center`}>
                                    <span className="text-2xl opacity-50">{categoryInfo.emoji}</span>
                                  </div>
                                )}
                                {idx === 2 && world.dreams.length > 3 && (
                                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                    <span className="text-white font-semibold">+{world.dreams.length - 3}</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                          {/* World Info & Actions */}
                          <div className="p-4">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h3 className="font-semibold text-white">{world.name}</h3>
                                <p className="text-sm text-white/60">{world.count} dream{world.count !== 1 ? "s" : ""}</p>
                              </div>
                              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${categoryInfo.color} flex items-center justify-center`}>
                                <span className="text-lg">{categoryInfo.emoji}</span>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              className="w-full bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 gap-2"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWorldForVideo(world);
                              }}
                            >
                              <Film className="h-4 w-4" />
                              Create Dream Reel
                            </Button>
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </HorizontalScroll>
              </section>
            )}

            {/* AI Pattern Insights */}
            <div ref={aiAnalystRef}>
              <AIPatternInsights dreams={dreams} onTriggerRef={(fn) => { aiAnalystTriggerRef.current = fn; }} />
            </div>

            {/* Infinite Scroll Trigger */}
            <div 
              ref={loadMoreRef}
              className="flex justify-center py-8"
            >
              {loadingMore && (
                <div className="flex items-center gap-2 text-white/60">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Loading more dreams...</span>
                </div>
              )}
              {!hasMore && dreams.length > 0 && (
                <p className="text-sm text-white/40">All {dreams.length} dreams loaded</p>
              )}
            </div>
          </TabsContent>

          {/* Series Content */}
          <TabsContent value="series" className="mt-6 pb-20">
            <StoryArcTimeline storyArcs={storyArcs} dreams={dreams} userTier={subscriptionTier} />
          </TabsContent>

          {/* Worlds Content */}
          <TabsContent value="worlds" className="mt-6 pb-20">
            <RecurringWorlds worlds={worlds} userTier={subscriptionTier} />
          </TabsContent>
        </Tabs>

        {/* Watch Recap Modal */}
        <AnimatePresence>
          {selectedRecap && (
            <WatchRecap 
              dream={selectedRecap} 
              onClose={() => setSelectedRecap(null)} 
            />
          )}
        </AnimatePresence>

        {/* Weekly Recap Modal */}
        <AnimatePresence>
          {selectedWeeklyRecap && (
            <WeeklyRecapPlayer
              recap={selectedWeeklyRecap}
              onClose={() => setSelectedWeeklyRecap(null)}
            />
          )}
        </AnimatePresence>

        {/* Arc Dream Selection Modal */}
        <AnimatePresence>
          {selectedArcForVideo && (
            <DreamSelectionModal
              title={selectedArcForVideo.name}
              subtitle={selectedArcForVideo.theme}
              color={selectedArcForVideo.color}
              dreams={selectedArcForVideo.dreams}
              userTier={subscriptionTier}
              onClose={() => setSelectedArcForVideo(null)}
            />
          )}
        </AnimatePresence>

        {/* World Dream Selection Modal */}
        <AnimatePresence>
          {selectedWorldForVideo && (
            <DreamSelectionModal
              title={selectedWorldForVideo.name}
              subtitle={`${selectedWorldForVideo.count} dreams`}
              color={WORLD_CATEGORIES[selectedWorldForVideo.name]?.color || "from-gray-500 to-gray-700"}
              dreams={selectedWorldForVideo.dreams}
              userTier={subscriptionTier}
              onClose={() => setSelectedWorldForVideo(null)}
            />
          )}
        </AnimatePresence>

        {/* Generate Episode Modal */}
        <AnimatePresence>
          {showGenerateModal && (
            <GenerateEpisode 
              subscriptionTier={subscriptionTier}
              onClose={() => setShowGenerateModal(false)}
            />
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};

export default Dreamflix;
