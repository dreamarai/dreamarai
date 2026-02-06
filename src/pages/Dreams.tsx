import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DreamCard } from "@/components/DreamCard";
import { DreamFiltersSheet, DreamFilters } from "@/components/DreamFilters";
import { DreamSort, SortOption, getEmotionScore } from "@/components/DreamSort";
import { DreamCalendarFilter, DateFilter } from "@/components/DreamCalendarFilter";
import { BannerAd } from "@/components/BannerAd";
import { MonthlyRecapPlayer } from "@/components/dreamflix/MonthlyRecapPlayer";
import { EpisodePlayer } from "@/components/dreamflix/EpisodePlayer";
import { PendingEpisodesBanner } from "@/components/PendingEpisodesBanner";

import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Plus, Film, Play, Crown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format } from "date-fns";

interface Dream {
  id: string;
  title: string;
  description: string;
  emotion?: string;
  tags?: string[];
  ai_image_url?: string;
  ai_video_url?: string;
  has_watermark?: boolean;
  created_at: string;
  likes_count?: number;
}

interface MonthlyRecap {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  status: string;
  month_start: string;
  created_at: string;
  dream_ids: string[];
  thumbnail_url?: string; // Fetched separately from first dream
}

interface CompletedEpisode {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  arc_name: string | null;
  status: string;
  created_at: string;
  dream_ids: string[];
  thumbnail_url?: string;
}

const DREAMS_PER_PAGE = 18;

const Dreams = () => {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filters, setFilters] = useState<DreamFilters>({ emotions: [], mediaType: "all" });
  const [dateFilter, setDateFilter] = useState<DateFilter>({ startDate: null, endDate: null, preset: null });
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);
  const [monthlyRecaps, setMonthlyRecaps] = useState<any[]>([]);
  const [dreamsWithVideos, setDreamsWithVideos] = useState<Dream[]>([]);
  const [completedEpisodes, setCompletedEpisodes] = useState<CompletedEpisode[]>([]);
  const [selectedRecap, setSelectedRecap] = useState<any | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<CompletedEpisode | null>(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  // Read mood filter from URL on mount
  useEffect(() => {
    const moodParam = searchParams.get("mood");
    if (moodParam) {
      const validMoods = ["happy", "sad", "scary", "calm", "excited", "romantic"];
      const mood = moodParam.toLowerCase();
      if (validMoods.includes(mood)) {
        setFilters(prev => ({ ...prev, emotions: [mood] }));
      }
      setSearchParams({});
    }
  }, []);

  useEffect(() => {
    fetchDreams();
    fetchUserTier();
    fetchMonthlyRecaps();
    fetchDreamsWithVideos();
    fetchCompletedEpisodes();
  }, []);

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

  const fetchMonthlyRecaps = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("monthly_recaps")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("month_start", { ascending: false })
        .limit(10);

      if (error) throw error;
      
      const recaps = data || [];
      
      // Fetch thumbnails from first dream of each recap
      if (recaps.length > 0) {
        const allDreamIds = recaps.flatMap((r: any) => r.dream_ids?.[0] ? [r.dream_ids[0]] : []);
        
        if (allDreamIds.length > 0) {
          const { data: dreamData } = await supabase
            .from("dreams")
            .select("id, ai_image_url")
            .in("id", allDreamIds);
          
          const thumbnailMap: Record<string, string> = {};
          (dreamData || []).forEach(d => {
            if (d.ai_image_url) {
              thumbnailMap[d.id] = d.ai_image_url;
            }
          });
          
          recaps.forEach((recap: any) => {
            if (recap.dream_ids?.[0]) {
              recap.thumbnail_url = thumbnailMap[recap.dream_ids[0]];
            }
          });
        }
      }
      
      setMonthlyRecaps(recaps);
    } catch (error) {
      console.error("Error fetching monthly recaps:", error);
    }
  };

  const fetchDreamsWithVideos = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, has_watermark, created_at, ai_video_url, ai_image_url")
        .eq("user_id", user.id)
        .not("ai_video_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setDreamsWithVideos((data as Dream[]) || []);
    } catch (error) {
      console.error("Error fetching dreams with videos:", error);
    }
  };

  const fetchCompletedEpisodes = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("pending_episodes")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      
      const episodes = (data as CompletedEpisode[]) || [];
      
      // Fetch thumbnails from first dream of each episode
      if (episodes.length > 0) {
        const allDreamIds = episodes.flatMap(e => e.dream_ids?.[0] ? [e.dream_ids[0]] : []);
        
        if (allDreamIds.length > 0) {
          const { data: dreamData } = await supabase
            .from("dreams")
            .select("id, ai_image_url")
            .in("id", allDreamIds);
          
          const thumbnailMap: Record<string, string> = {};
          (dreamData || []).forEach(d => {
            if (d.ai_image_url) {
              thumbnailMap[d.id] = d.ai_image_url;
            }
          });
          
          // Attach thumbnail to each episode
          episodes.forEach(episode => {
            if (episode.dream_ids?.[0]) {
              episode.thumbnail_url = thumbnailMap[episode.dream_ids[0]];
            }
          });
        }
      }
      
      setCompletedEpisodes(episodes);
    } catch (error) {
      console.error("Error fetching completed episodes:", error);
    }
  };

  const fetchDreams = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, has_watermark, created_at, ai_video_url, ai_image_url, ai_image_url_original")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(DREAMS_PER_PAGE);

      if (error) throw error;
      
      // Fetch like counts for all dreams
      const dreamIds = (data || []).map(d => d.id);
      const { data: likesData } = await supabase
        .from("dream_likes")
        .select("dream_id")
        .in("dream_id", dreamIds);
      
      // Count likes per dream
      const likeCounts: Record<string, number> = {};
      (likesData || []).forEach(like => {
        likeCounts[like.dream_id] = (likeCounts[like.dream_id] || 0) + 1;
      });
      
      // Merge likes into dreams
      const dreamsWithLikes = (data || []).map(dream => ({
        ...dream,
        likes_count: likeCounts[dream.id] || 0
      }));
      
      setDreams(dreamsWithLikes);
      setHasMore((data?.length || 0) >= DREAMS_PER_PAGE);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching dreams:", error);
      setLoading(false);
    }
  }, [navigate]);

  const loadMoreDreams = useCallback(async () => {
    if (loadingMore || !hasMore || dreams.length === 0) return;
    
    setLoadingMore(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const lastDream = dreams[dreams.length - 1];
      const { data, error } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, has_watermark, created_at, ai_video_url, ai_image_url, ai_image_url_original")
        .eq("user_id", user.id)
        .lt("created_at", lastDream.created_at)
        .order("created_at", { ascending: false })
        .limit(DREAMS_PER_PAGE);

      if (error) throw error;
      
      // Fetch like counts for new dreams
      const dreamIds = (data || []).map(d => d.id);
      const { data: likesData } = await supabase
        .from("dream_likes")
        .select("dream_id")
        .in("dream_id", dreamIds);
      
      const likeCounts: Record<string, number> = {};
      (likesData || []).forEach(like => {
        likeCounts[like.dream_id] = (likeCounts[like.dream_id] || 0) + 1;
      });
      
      const dreamsWithLikes = (data || []).map(dream => ({
        ...dream,
        likes_count: likeCounts[dream.id] || 0
      }));
      
      setDreams(prev => [...prev, ...dreamsWithLikes]);
      setHasMore((data?.length || 0) >= DREAMS_PER_PAGE);
    } catch (error) {
      console.error("Error loading more dreams:", error);
    } finally {
      setLoadingMore(false);
    }
  }, [dreams, loadingMore, hasMore]);

  // Infinite scroll - IntersectionObserver to load more when scrolling to bottom
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading && filters.emotions.length === 0 && filters.mediaType === "all") {
          loadMoreDreams();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, loadMoreDreams, filters]);

  const filteredDreams = useMemo(() => {
    let result = dreams.filter(dream => {
      // Emotion filter - case insensitive and partial match
      if (filters.emotions.length > 0) {
        const dreamEmotion = (dream.emotion || "").toLowerCase();
        const hasMatchingEmotion = filters.emotions.some(filterEmotion => {
          const filter = filterEmotion.toLowerCase();
          return dreamEmotion.includes(filter) || 
                 (filter === "scary" && (dreamEmotion.includes("fear") || dreamEmotion.includes("nightmare"))) ||
                 (filter === "happy" && dreamEmotion.includes("joy")) ||
                 (filter === "calm" && dreamEmotion.includes("peaceful")) ||
                 (filter === "romantic" && dreamEmotion.includes("love")) ||
                 (filter === "excited" && dreamEmotion.includes("wild"));
        });
        if (!hasMatchingEmotion) return false;
      }
      
      // Media type filter
      if (filters.mediaType === "video" && !dream.ai_video_url) {
        return false;
      }
      if (filters.mediaType === "image" && dream.ai_video_url) {
        return false;
      }

      // Date filter
      if (dateFilter.startDate && dateFilter.endDate) {
        const dreamDate = new Date(dream.created_at);
        if (dreamDate < dateFilter.startDate || dreamDate > dateFilter.endDate) {
          return false;
        }
      }
      
      return true;
    });

    // Sort dreams
    switch (sortBy) {
      case "oldest":
        result = [...result].sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        break;
      case "most-likes":
        result = [...result].sort((a, b) => 
          (b.likes_count || 0) - (a.likes_count || 0)
        );
        break;
      case "least-likes":
        result = [...result].sort((a, b) => 
          (a.likes_count || 0) - (b.likes_count || 0)
        );
        break;
      case "happy-to-scary":
        result = [...result].sort((a, b) => 
          getEmotionScore(a.emotion) - getEmotionScore(b.emotion)
        );
        break;
      case "scary-to-happy":
        result = [...result].sort((a, b) => 
          getEmotionScore(b.emotion) - getEmotionScore(a.emotion)
        );
        break;
      case "newest":
      default:
        break;
    }

    return result;
  }, [dreams, filters, dateFilter, sortBy]);

  const activeFilterCount = filters.emotions.length + (filters.mediaType !== "all" ? 1 : 0);
  const isDateFilterActive = dateFilter.startDate !== null;

  // Skeleton loader grid
  const SkeletonGrid = () => (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
      {Array.from({ length: 12 }).map((_, i) => (
        <Skeleton key={i} className="aspect-square rounded-xl" />
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-nebula p-4 pt-safe">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <Button variant="ghost" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
              <div className="flex gap-2 w-full sm:w-auto justify-center sm:justify-start">
                <div className="flex-1 sm:flex-none">
                  <DreamCalendarFilter 
                    filter={dateFilter}
                    onChange={setDateFilter}
                    isActive={isDateFilterActive}
                  />
                </div>
                <div className="flex-1 sm:flex-none">
                  <DreamSort value={sortBy} onChange={setSortBy} />
                </div>
                <div className="flex-1 sm:flex-none">
                  <DreamFiltersSheet 
                    filters={filters} 
                    onChange={setFilters} 
                    activeCount={activeFilterCount}
                  />
                </div>
              </div>
              <Button
                onClick={() => navigate("/journal")}
                className="bg-primary hover:bg-primary/90 shadow-glow w-full sm:w-auto h-9"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Dream
              </Button>
            </div>
          </div>

          <h1 className="text-4xl font-bold mb-4">My Dream Journal</h1>

          {/* Pending Episodes Banner */}
          <PendingEpisodesBanner />

          {/* Videos & Recaps Section */}
          {(monthlyRecaps.length > 0 || dreamsWithVideos.length > 0 || completedEpisodes.length > 0) && (
            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Film className="h-5 w-5 text-primary" />
                My Videos & Recaps
                {subscriptionTier === "ultra" && (
                  <span className="flex items-center gap-1 text-amber-400 text-xs ml-2">
                    <Crown className="h-3 w-3" />
                    Ultra
                  </span>
                )}
              </h2>
              <HorizontalScroll className="pb-2">
                <div className="flex gap-3">
                  {/* All videos sorted chronologically - newest first */}
                  {(() => {
                    // Combine all video items with a type discriminator
                    type VideoItem = 
                      | { type: 'episode'; data: CompletedEpisode; created_at: string }
                      | { type: 'recap'; data: any; created_at: string }
                      | { type: 'dream'; data: Dream; created_at: string };
                    
                    const allItems: VideoItem[] = [
                      ...completedEpisodes.map(e => ({ type: 'episode' as const, data: e, created_at: e.created_at })),
                      ...monthlyRecaps.map(r => ({ type: 'recap' as const, data: r, created_at: r.created_at })),
                      ...dreamsWithVideos.map(d => ({ type: 'dream' as const, data: d, created_at: d.created_at })),
                    ];
                    
                    // Sort by created_at descending (newest first)
                    allItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
                    
                    return allItems.map((item) => {
                      if (item.type === 'episode') {
                        const episode = item.data;
                        return (
                          <motion.div
                            key={`episode-${episode.id}`}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex-shrink-0 w-40 cursor-pointer group"
                            onClick={() => setSelectedEpisode(episode)}
                          >
                            <Card className="bg-gradient-to-br from-accent/20 to-primary/20 border-accent/30 overflow-hidden hover:border-accent/50 transition-colors">
                              <div className="relative aspect-video">
                                {episode.thumbnail_url ? (
                                  <img 
                                    src={episode.thumbnail_url} 
                                    alt={episode.arc_name || "Episode"}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-accent/20 to-primary/20 flex items-center justify-center">
                                    <Film className="h-8 w-8 text-accent/50" />
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                                    <Play className="h-4 w-4 text-white fill-white" />
                                  </div>
                                </div>
                                <div className="absolute top-1 left-1 bg-accent/90 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                  Episode
                                </div>
                              </div>
                              <div className="p-2">
                                <h4 className="font-medium text-xs truncate">{episode.arc_name || "Dream Episode"}</h4>
                                <p className="text-[10px] text-muted-foreground">{format(new Date(episode.created_at), "MMM d, yyyy")}</p>
                              </div>
                            </Card>
                          </motion.div>
                        );
                      }
                      
                      if (item.type === 'recap') {
                        const recap = item.data;
                        return (
                          <motion.div
                            key={`recap-${recap.id}`}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex-shrink-0 w-40 cursor-pointer group"
                            onClick={() => setSelectedRecap(recap)}
                          >
                            <Card className="bg-gradient-to-br from-primary/20 to-accent/20 border-primary/30 overflow-hidden hover:border-primary/50 transition-colors">
                              <div className="relative aspect-video">
                                {recap.thumbnail_url ? (
                                  <img 
                                    src={recap.thumbnail_url} 
                                    alt={format(new Date(recap.month_start), "MMMM yyyy")}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                                    <Film className="h-8 w-8 text-primary/50" />
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                                    <Play className="h-4 w-4 text-white fill-white" />
                                  </div>
                                </div>
                                <div className="absolute top-1 left-1 bg-primary/90 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                  Monthly
                                </div>
                              </div>
                              <div className="p-2">
                                <h4 className="font-medium text-xs truncate">{format(new Date(recap.month_start), "MMMM yyyy")}</h4>
                                <p className="text-[10px] text-muted-foreground">{format(new Date(recap.created_at), "MMM d, yyyy")}</p>
                              </div>
                            </Card>
                          </motion.div>
                        );
                      }
                      
                      // type === 'dream'
                      const dream = item.data;
                      return (
                        <motion.div
                          key={`dream-${dream.id}`}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex-shrink-0 w-40 cursor-pointer group"
                          onClick={() => navigate(`/dream/${dream.id}`)}
                        >
                          <Card className="bg-white/5 border-white/10 overflow-hidden hover:border-primary/50 transition-colors">
                            <div className="relative aspect-video">
                              {dream.ai_image_url ? (
                                <img 
                                  src={dream.ai_image_url} 
                                  alt={dream.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                                  <span className="text-2xl">🌙</span>
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                                  <Play className="h-4 w-4 text-white fill-white" />
                                </div>
                              </div>
                              <div className="absolute top-1 right-1 bg-accent/90 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                Video
                              </div>
                              {dream.has_watermark && (
                                <div className="absolute bottom-1 right-1 bg-black/60 px-1 py-0.5 rounded text-[8px] text-white/60">
                                  Free
                                </div>
                              )}
                            </div>
                            <div className="p-2">
                              <h4 className="font-medium text-xs truncate">{dream.title}</h4>
                              <p className="text-[10px] text-muted-foreground">{format(new Date(dream.created_at), "MMM d, yyyy")}</p>
                            </div>
                          </Card>
                        </motion.div>
                      );
                    });
                  })()}
                </div>
              </HorizontalScroll>
            </section>
          )}

          {/* Banner ad for free users - under header before dreams */}
          {subscriptionTier === "free" && (
            <BannerAd adSlot="dreams-page-banner" className="mb-6" />
          )}

          {loading ? (
            <SkeletonGrid />
          ) : dreams.length === 0 ? (
            <Card className="p-12 text-center bg-card/80 backdrop-blur-sm border-border shadow-deep">
              <div className="max-w-md mx-auto space-y-4">
                <div className="text-6xl mb-4">💭</div>
                <h3 className="text-2xl font-bold">No dreams yet</h3>
                <p className="text-muted-foreground">
                  Start recording your dreams and watch them come to life with AI-generated visuals
                </p>
                <Button 
                  onClick={() => navigate("/journal")}
                  className="bg-primary hover:bg-primary/90 shadow-glow"
                >
                  Record Your First Dream
                </Button>
              </div>
            </Card>
          ) : filteredDreams.length === 0 ? (
            <Card className="p-12 text-center bg-card/80 backdrop-blur-sm border-border shadow-deep">
              <div className="max-w-md mx-auto space-y-4">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-bold">No matching dreams</h3>
                <p className="text-muted-foreground">
                  Try adjusting your filters to see more dreams
                </p>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setFilters({ emotions: [], mediaType: "all" });
                    setDateFilter({ startDate: null, endDate: null, preset: null });
                  }}
                >
                  Clear Filters
                </Button>
              </div>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                {filteredDreams.map((dream) => (
                  <DreamCard
                    key={dream.id}
                    dream={dream}
                    onClick={() => navigate(`/dream/${dream.id}`)}
                  />
                ))}
              </div>
              {/* Infinite scroll sentinel */}
              {hasMore && filters.emotions.length === 0 && filters.mediaType === "all" && !isDateFilterActive && (
                <div ref={loadMoreSentinelRef} className="flex justify-center py-6">
                  {loadingMore && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                      <span className="text-sm">Loading more dreams...</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </motion.div>

        {/* Monthly Recap Player Modal */}
        <AnimatePresence>
          {selectedRecap && (
            <MonthlyRecapPlayer
              recap={selectedRecap}
              onClose={() => setSelectedRecap(null)}
            />
          )}
          {selectedEpisode && (
            <EpisodePlayer
              episode={selectedEpisode}
              onClose={() => setSelectedEpisode(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Dreams;
