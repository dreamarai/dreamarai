import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Play, Sparkles, Clock, Users, Globe, Film, ChevronRight, Crown, Loader2, Wand2, Plus, ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { useToast } from "@/hooks/use-toast";
import { ContinueWatching } from "@/components/dreamflix/ContinueWatching";
import { StoryArcTimeline } from "@/components/dreamflix/StoryArcTimeline";
import { RecurringCharacters } from "@/components/dreamflix/RecurringCharacters";
import { RecurringWorlds } from "@/components/dreamflix/RecurringWorlds";
import { WatchRecap } from "@/components/dreamflix/WatchRecap";
import { GenerateEpisode } from "@/components/dreamflix/GenerateEpisode";
import { WeeklyRecapPlayer } from "@/components/dreamflix/WeeklyRecapPlayer";
import { StoryArcVideoModal } from "@/components/dreamflix/StoryArcVideoModal";
import { WeeklyDreamTimeline } from "@/components/dreamflix/WeeklyDreamTimeline";
import logo from "@/assets/logo.png";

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
  const [scanningFaces, setScanningFaces] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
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
      
      setWeeklyRecaps(deduplicatedRecaps);
      
      // Auto-show the latest completed recap on entry (most recent week with a completed video)
      const latestCompletedRecap = deduplicatedRecaps.find(r => r.status === "completed");
      if (latestCompletedRecap) {
        setSelectedWeeklyRecap(latestCompletedRecap);
      }
      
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
    // Extract and group by tags
    const tagGroups: Record<string, { dreams: Dream[]; thumbnail: string | null }> = {};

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

    dreamsList.forEach((dream) => {
      const tags = dream.tags || [];

      // Group by tags - each tag is a potential "world"
      tags.forEach((tag) => {
        if (!tagGroups[tag]) {
          tagGroups[tag] = { dreams: [], thumbnail: null };
        }
        tagGroups[tag].dreams.push(dream);
        if (!tagGroups[tag].thumbnail && dream.ai_image_url) {
          tagGroups[tag].thumbnail = dream.ai_image_url;
        }
      });
    });

    // Create story arcs from recurring tags (2+ dreams)
    const arcColors = [
      "from-violet-600 to-purple-800",
      "from-blue-600 to-cyan-800",
      "from-rose-600 to-pink-800",
      "from-amber-600 to-orange-800",
      "from-emerald-600 to-teal-800",
    ];
    const sortedTags = Object.entries(tagGroups)
      .filter(([_, data]) => data.dreams.length >= 2)
      .sort((a, b) => b[1].dreams.length - a[1].dreams.length);

    const arcs: StoryArc[] = sortedTags.slice(0, 5).map(([tag, data], index) => ({
      id: tag,
      name: `The ${tag.charAt(0).toUpperCase() + tag.slice(1)} Saga`,
      theme: tag,
      dreams: data.dreams,
      color: arcColors[index % arcColors.length],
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

    // Create worlds by grouping similar tags into broader genre-like categories
    const genreMapping: Record<string, string[]> = {
      "Adventure & Exploration": ["adventure", "exploration", "journey", "travel", "quest", "expedition", "discovery", "wandering", "searching", "exploring"],
      "Fantasy & Magic": ["fantasy", "magic", "magical", "supernatural", "mythical", "enchanted", "wizard", "witch", "dragon", "fairy", "unicorn", "spell", "mystical"],
      "Nature & Outdoors": ["nature", "forest", "ocean", "beach", "mountain", "water", "river", "lake", "sea", "garden", "tree", "animal", "wildlife", "outdoor", "sky", "clouds", "rain", "storm", "snow", "sun", "moon", "stars"],
      "Urban & City Life": ["city", "urban", "building", "street", "downtown", "apartment", "office", "work", "traffic", "subway", "metropolitan"],
      "Home & Family": ["home", "house", "family", "parent", "mother", "father", "child", "children", "sibling", "relative", "domestic", "bedroom", "kitchen", "living room"],
      "Action & Conflict": ["chase", "running", "escape", "fight", "battle", "war", "conflict", "danger", "threat", "attack", "defend", "survival", "action"],
      "Romance & Relationships": ["love", "romance", "romantic", "relationship", "dating", "marriage", "partner", "friend", "friendship", "social", "ex", "crush"],
      "Fear & Nightmares": ["fear", "scary", "nightmare", "horror", "dark", "death", "falling", "drowning", "monster", "demon", "ghost", "haunted", "terrifying", "anxiety", "panic"],
      "Flying & Freedom": ["flying", "flight", "floating", "soaring", "levitating", "wings", "freedom", "liberation", "weightless"],
      "School & Learning": ["school", "college", "university", "classroom", "teacher", "student", "exam", "test", "study", "learning", "education"],
      "Transformation & Change": ["transformation", "change", "metamorphosis", "becoming", "evolving", "shifting", "morphing", "different", "new"],
      "Mystery & Unknown": ["mystery", "unknown", "strange", "weird", "bizarre", "surreal", "confused", "lost", "puzzle", "secret", "hidden"],
    };

    // Create a map to group dreams by genre
    const genreGroups: Record<string, { dreams: Set<string>; dreamsList: Dream[]; thumbnail: string | null }> = {};
    
    // Initialize genre groups
    Object.keys(genreMapping).forEach(genre => {
      genreGroups[genre] = { dreams: new Set(), dreamsList: [], thumbnail: null };
    });
    genreGroups["Other Dreams"] = { dreams: new Set(), dreamsList: [], thumbnail: null };

    // Assign each dream to genres based on tags
    dreamsList.forEach((dream) => {
      const tags = dream.tags || [];
      let assigned = false;
      
      tags.forEach((tag) => {
        const tagLower = tag.toLowerCase();
        for (const [genre, keywords] of Object.entries(genreMapping)) {
          if (keywords.some(keyword => tagLower.includes(keyword) || keyword.includes(tagLower))) {
            if (!genreGroups[genre].dreams.has(dream.id)) {
              genreGroups[genre].dreams.add(dream.id);
              genreGroups[genre].dreamsList.push(dream);
              if (!genreGroups[genre].thumbnail && dream.ai_image_url) {
                genreGroups[genre].thumbnail = dream.ai_image_url;
              }
            }
            assigned = true;
          }
        }
      });
      
      // If no genre matched, add to "Other Dreams"
      if (!assigned && !genreGroups["Other Dreams"].dreams.has(dream.id)) {
        genreGroups["Other Dreams"].dreams.add(dream.id);
        genreGroups["Other Dreams"].dreamsList.push(dream);
        if (!genreGroups["Other Dreams"].thumbnail && dream.ai_image_url) {
          genreGroups["Other Dreams"].thumbnail = dream.ai_image_url;
        }
      }
    });

    // Convert to array and filter out empty genres
    const worldsArray: RecurringElement[] = Object.entries(genreGroups)
      .filter(([_, data]) => data.dreamsList.length > 0)
      .map(([name, data]) => ({
        name,
        count: data.dreamsList.length,
        dreams: data.dreamsList,
        thumbnail: data.thumbnail,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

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
        <header className="sticky top-0 z-50 backdrop-blur-xl bg-black/80 border-b border-white/5">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/")}
                className="text-white/60 hover:text-white hover:bg-white/10"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-3">
                <Film className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
                  DreamFlix
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/journal")}
                className="text-white/60 hover:text-white hover:bg-white/10 gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Dream
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateRecap}
                disabled={generatingRecap}
                className="border-primary/30 text-primary hover:bg-primary/10 gap-2"
              >
                {generatingRecap ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    Generate Recap
                  </>
                )}
              </Button>
              <span className="text-xs text-primary/80 bg-primary/10 px-2 py-1 rounded-full flex items-center gap-1">
                <Crown className="h-3 w-3" />
                Ultra
              </span>
            </div>
          </div>
        </header>

        {/* Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="max-w-7xl mx-auto px-4">
          <TabsList className="bg-white/5 border border-white/10 mt-4 h-auto flex-wrap gap-1 p-1">
            <TabsTrigger value="hub" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Hub
            </TabsTrigger>
            <TabsTrigger value="timeline" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Timeline
            </TabsTrigger>
            <TabsTrigger value="characters" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Characters
            </TabsTrigger>
            <TabsTrigger value="worlds" className="data-[state=active]:bg-primary/20 data-[state=active]:text-white text-sm px-3 py-1.5">
              Worlds
            </TabsTrigger>
          </TabsList>

          {/* Hub Content */}
          <TabsContent value="hub" className="mt-6 space-y-10 pb-20">
            {/* Weekly Dream Timeline */}
            <WeeklyDreamTimeline
              dreams={dreams}
              weeklyRecaps={weeklyRecaps}
              onWatchRecap={(recap) => setSelectedWeeklyRecap(recap)}
              onWatchDream={(dream) => setSelectedRecap(dream)}
              onRecapGenerated={(recap) => setWeeklyRecaps((prev) => [recap, ...prev.filter((r) => r.id !== recap.id)])}
              isUltra={subscriptionTier === "ultra"}
              weeksToShow={12}
            />

            {/* Continue Watching */}
            <ContinueWatching 
              dreams={dreams}
              weeklyRecaps={weeklyRecaps}
              onWatch={(dream) => setSelectedRecap(dream)}
              onWatchWeeklyRecap={(recap) => setSelectedWeeklyRecap(recap)}
              onGenerate={() => setShowGenerateModal(true)}
            />

            {/* Story Arcs Preview */}
            {storyArcs.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold">Your Story Arcs</h2>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-white/60 hover:text-white"
                    onClick={() => setActiveTab("timeline")}
                  >
                    View All <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {storyArcs.slice(0, 3).map((arc) => (
                    <motion.div
                      key={arc.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ scale: 1.02 }}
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
                            Create Trailer
                          </Button>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* Recurring Elements Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {characters.length > 0 && (
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-primary" />
                      <h2 className="text-lg font-semibold">Recurring Characters</h2>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-white/60 hover:text-white text-xs"
                      onClick={() => setActiveTab("characters")}
                    >
                      View All
                    </Button>
                  </div>
                  <HorizontalScroll gap="gap-3" className="pb-2">
                    {characters.slice(0, 6).map((char) => (
                      <div 
                        key={char.name}
                        className="flex-shrink-0 text-center cursor-pointer"
                        onClick={() => setActiveTab("characters")}
                      >
                        <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 overflow-hidden mb-2">
                          {char.thumbnail ? (
                            <img src={char.thumbnail} alt={char.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl">👤</div>
                          )}
                        </div>
                        <p className="text-xs text-white/80">{char.name}</p>
                        <p className="text-xs text-white/40">{char.count}x</p>
                      </div>
                    ))}
                  </HorizontalScroll>
                </section>
              )}

              {worlds.length > 0 && (
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-accent" />
                      <h2 className="text-lg font-semibold">Recurring Worlds</h2>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-white/60 hover:text-white text-xs"
                      onClick={() => setActiveTab("worlds")}
                    >
                      View All
                    </Button>
                  </div>
                  <HorizontalScroll gap="gap-3" className="pb-2">
                    {worlds.slice(0, 6).map((world) => (
                      <div 
                        key={world.name}
                        className="flex-shrink-0 text-center cursor-pointer"
                        onClick={() => setActiveTab("worlds")}
                      >
                        <div className="w-16 h-16 rounded-lg bg-white/10 border border-white/20 overflow-hidden mb-2">
                          {world.thumbnail ? (
                            <img src={world.thumbnail} alt={world.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl">🌍</div>
                          )}
                        </div>
                        <p className="text-xs text-white/80">{world.name}</p>
                        <p className="text-xs text-white/40">{world.count}x</p>
                      </div>
                    ))}
                  </HorizontalScroll>
                </section>
              )}
            </div>

            {/* Lucid Dream Tips */}
            <section>
              <Card className="bg-gradient-to-r from-primary/20 to-accent/20 border-primary/30 p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-full bg-primary/30">
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Lucid Dream Assessment</h3>
                    <p className="text-sm text-white/70 mb-3">
                      Based on your recurring patterns, here's your tip for tonight:
                    </p>
                    <p className="text-sm text-white/90 italic">
                      {characters.length > 0 
                        ? `Watch for "${characters[0].name}" in your dreams - they appear frequently. Use them as a reality check trigger.`
                        : worlds.length > 0 
                          ? `Your dreams often feature "${worlds[0].name}" settings. Look for inconsistencies in these environments to become lucid.`
                          : "Keep a dream journal and look for patterns. Recurring elements are your gateway to lucidity."}
                    </p>
                  </div>
                </div>
              </Card>
            </section>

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

          {/* Timeline Content */}
          <TabsContent value="timeline" className="mt-6 pb-20">
            <StoryArcTimeline storyArcs={storyArcs} dreams={dreams} userTier={subscriptionTier} />
          </TabsContent>

          {/* Characters Content */}
          <TabsContent value="characters" className="mt-6 pb-20">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold">Recurring Characters</h2>
                <p className="text-sm text-white/60">Based on dreams marked as having your face inserted.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleScanFaceDreams}
                disabled={scanningFaces}
                className="border-primary/30 text-primary hover:bg-primary/10 gap-2"
              >
                {scanningFaces ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning…
                  </>
                ) : (
                  <>
                    <ScanFace className="h-4 w-4" />
                    Scan past dreams
                  </>
                )}
              </Button>
            </div>
            <RecurringCharacters characters={characters} />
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

        {/* Generate Episode Modal */}
        <AnimatePresence>
          {showGenerateModal && (
            <GenerateEpisode 
              subscriptionTier={subscriptionTier}
              onClose={() => setShowGenerateModal(false)}
            />
          )}
        </AnimatePresence>

        {/* Story Arc Video Modal */}
        <AnimatePresence>
          {selectedArcForVideo && (
            <StoryArcVideoModal
              arc={selectedArcForVideo}
              userTier={subscriptionTier}
              onClose={() => setSelectedArcForVideo(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Dreamflix;
