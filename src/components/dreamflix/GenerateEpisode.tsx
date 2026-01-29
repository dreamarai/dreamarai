import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { X, Film, Sparkles, Crown, Check, Loader2, Search, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { usePlatform } from "@/hooks/usePlatform";
import { IAP_PRODUCTS, purchaseProduct } from "@/lib/iap";
import { SUBSCRIPTION_TIERS } from "@/lib/pricing";

interface Dream {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  ai_video_url: string | null;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
}

interface GenerateEpisodeProps {
  subscriptionTier: string;
  onClose: () => void;
}

const PAGE_SIZE = 20;

export const GenerateEpisode = ({ subscriptionTier, onClose }: GenerateEpisodeProps) => {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [selectedDreams, setSelectedDreams] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [duration, setDuration] = useState<15 | 30>(15);
  const [freeVideosRemaining, setFreeVideosRemaining] = useState<number>(0);
  const { toast } = useToast();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { isNative, platform } = usePlatform();

  const isUltra = subscriptionTier === "ultra";
  const isPremium = subscriptionTier === "premium";

  // Get video price based on tier
  const getVideoPrice = () => {
    const tierConfig = SUBSCRIPTION_TIERS[subscriptionTier as keyof typeof SUBSCRIPTION_TIERS];
    return tierConfig?.videoPrice ?? 2.99;
  };

  // Fetch user's free videos remaining from profile
  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("free_videos_remaining")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        setFreeVideosRemaining(profile.free_videos_remaining ?? 0);
      }
    };
    fetchProfile();
  }, []);

  const fetchDreams = useCallback(async (pageNum: number, search: string, reset: boolean = false) => {
    try {
      setIsLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let query = supabase
        .from("dreams")
        .select("id, title, description, ai_image_url, ai_video_url, tags, emotion, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })

        .range(pageNum * PAGE_SIZE, (pageNum + 1) * PAGE_SIZE - 1);

      // Smart search: title/description substring + exact tag matches (tokenized)
      const q = search.trim();
      if (q) {
        const tokens = q.split(/\s+/).filter(Boolean).slice(0, 5);
        const tagClauses = tokens.map((t) => `tags.cs.{${t}}`).join(",");
        const base = `title.ilike.%${q}%,description.ilike.%${q}%`;
        query = query.or(tagClauses ? `${base},${tagClauses}` : base);
      }

      const { data, error } = await query;

      if (error) throw error;

      if (reset) {
        setDreams(data || []);
      } else {
        setDreams(prev => [...prev, ...(data || [])]);
      }
      
      setHasMore((data?.length || 0) === PAGE_SIZE);
    } catch (error) {
      console.error("Error fetching dreams:", error);
      toast({
        title: "Error",
        description: "Failed to load dreams",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDreams(0, "", true);
  }, [fetchDreams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      fetchDreams(0, searchQuery, true);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchDreams]);

  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    const rootEl = scrollContainerRef.current;
    if (!rootEl) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading) {
          setPage(prev => {
            const nextPage = prev + 1;
            fetchDreams(nextPage, searchQuery, false);
            return nextPage;
          });
        }
      },
      // IMPORTANT: Observe within the scroll container, not the viewport.
      // Otherwise the sentinel is "always visible" when results are short, causing request loops/freezes.
      { threshold: 0.1, root: rootEl }
    );

    if (loadMoreRef.current) {
      observerRef.current.observe(loadMoreRef.current);
    }

    return () => observerRef.current?.disconnect();
  }, [hasMore, isLoading, searchQuery, fetchDreams]);

  const toggleDream = (dreamId: string) => {
    setSelectedDreams((prev) => {
      if (prev.includes(dreamId)) {
        return prev.filter((id) => id !== dreamId);
      }
      if (prev.length < 5) {
        return [...prev, dreamId];
      }
      toast({
        title: "Maximum Reached",
        description: "You can select up to 5 dreams per episode",
      });
      return prev;
    });
  };

  const handleNativePurchase = async () => {
    try {
      // Get the appropriate IAP product based on tier
      let productId: string;
      if (isUltra) {
        productId = platform === 'ios' ? IAP_PRODUCTS.videoUltra.ios : IAP_PRODUCTS.videoUltra.android;
      } else if (isPremium) {
        productId = platform === 'ios' ? IAP_PRODUCTS.videoPremium.ios : IAP_PRODUCTS.videoPremium.android;
      } else {
        productId = platform === 'ios' ? IAP_PRODUCTS.videoFree.ios : IAP_PRODUCTS.videoFree.android;
      }

      toast({
        title: "Processing Purchase",
        description: "Please complete the purchase in the app store...",
      });

      await purchaseProduct(productId);
      return true;
    } catch (error) {
      console.error("Native purchase failed:", error);
      toast({
        title: "Purchase Failed",
        description: "The purchase could not be completed. Please try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  const handleWebPurchase = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("purchase-episode-video", {
        body: {
          dreamIds: selectedDreams,
          duration,
          subscriptionTier,
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error("No checkout URL returned");

      // Open Stripe checkout in new tab
      window.open(data.url, "_blank");
      return true;
    } catch (error) {
      console.error("Web purchase failed:", error);
      toast({
        title: "Purchase Failed",
        description: "Could not start checkout. Please try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  const handleGenerate = async () => {
    if (selectedDreams.length === 0) {
      toast({
        title: "Select Dreams",
        description: "Please select at least one dream to generate an episode.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Check if Ultra user can use free video
      const usesFreeVideo = isUltra && freeVideosRemaining > 0;

      if (usesFreeVideo) {
        // Use free video - decrement count and generate
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ free_videos_remaining: freeVideosRemaining - 1 })
          .eq("id", user.id);

        if (updateError) throw updateError;
        setFreeVideosRemaining(prev => prev - 1);

        // Create pending episode record first
        const { data: pendingEpisode, error: pendingError } = await supabase
          .from("pending_episodes")
          .insert({
            user_id: user.id,
            dream_ids: selectedDreams,
            arc_name: `Episode ${new Date().toLocaleDateString()}`,
            duration,
            status: "pending",
          })
          .select()
          .single();

        if (pendingError) throw pendingError;

        toast({
          title: "🎬 Episode Queued",
          description: `Generating your episode. ${freeVideosRemaining - 1} free videos remaining this month.`,
        });

        // Call the edge function with the pending episode ID
        // This runs async - we don't wait for it
        supabase.functions.invoke("generate-story-arc-video", {
          body: {
            userId: user.id,
            dreamIds: selectedDreams,
            arcName: `Episode ${new Date().toLocaleDateString()}`,
            duration,
            pendingEpisodeId: pendingEpisode.id,
          },
        }).catch((error) => {
          console.error("Episode generation error:", error);
        });

        onClose();
      } else {
        // Need to purchase - use appropriate payment method
        if (isNative) {
          const success = await handleNativePurchase();
          if (success) {
            toast({
              title: "Purchase Complete",
              description: "Generating your episode...",
            });
            // TODO: Trigger episode generation after successful purchase
            onClose();
          }
        } else {
          // Web - redirect to Stripe checkout
          await handleWebPurchase();
          toast({
            title: "Complete Payment",
            description: "Complete payment in the new tab to generate your episode.",
          });
        }
      }
    } catch (error) {
      console.error("Error generating episode:", error);
      toast({
        title: "Generation Failed",
        description: "There was an error. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const getPrice = () => {
    if (isUltra && freeVideosRemaining > 0) return "Free";
    return `£${getVideoPrice().toFixed(2)}`;
  };

  const selectedDreamObjects = dreams.filter(d => selectedDreams.includes(d.id));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-2xl bg-gradient-to-b from-gray-900 to-black border border-white/10 rounded-2xl overflow-hidden my-4 max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative p-6 border-b border-white/10 flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 text-white/60 hover:text-white hover:bg-white/10"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
          
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-full bg-primary/20">
              <Film className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Generate Next Episode</h2>
              <p className="text-sm text-white/60">Select dreams from your journal</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col p-6 space-y-4">
          {/* Video Type Selection */}
          <div className="flex-shrink-0">
            <label className="text-sm text-white/70 mb-3 block">Video Type</label>
            <div className="flex gap-3">
              <button
                onClick={() => setDuration(15)}
                className={`flex-1 p-4 rounded-xl border transition-colors ${
                  duration === 15
                    ? "bg-primary/20 border-primary"
                    : "bg-white/5 border-white/10 hover:border-white/20"
                }`}
              >
                <p className="font-semibold">Trailer</p>
                <p className="text-xs text-white/60">15 seconds</p>
              </button>
              <button
                onClick={() => setDuration(30)}
                className={`flex-1 p-4 rounded-xl border transition-colors ${
                  duration === 30
                    ? "bg-primary/20 border-primary"
                    : "bg-white/5 border-white/10 hover:border-white/20"
                }`}
              >
                <p className="font-semibold">Episode</p>
                <p className="text-xs text-white/60">30 seconds</p>
              </button>
            </div>
          </div>

          {/* Selected Dreams Preview moved into scroll pane so the list height never shrinks */}

          {/* Search */}
          <div className="flex-shrink-0 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
            <Input
              placeholder="Search dreams..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/40"
            />
          </div>

          {/* Dream Selection - Scrollable - Show 3-4 dreams at a time */}
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <label className="text-sm text-white/70 mb-2 block">
              {searchQuery ? `Search Results` : `All Dreams`}
            </label>
            <div 
              ref={scrollContainerRef}
              className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-2 pb-24 touch-pan-y overscroll-contain"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              {selectedDreams.length > 0 && (
                <div className="p-2 rounded-xl border border-white/10 bg-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-white/70">Selected ({selectedDreams.length}/5)</p>
                    <p className="text-xs text-white/50">Tap thumbnail to remove</p>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {selectedDreamObjects.map((dream) => (
                      <div
                        key={dream.id}
                        className="relative flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden cursor-pointer group"
                        onClick={() => toggleDream(dream.id)}
                      >
                        {dream.ai_image_url ? (
                          <img src={dream.ai_image_url} alt={dream.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-white/10 flex items-center justify-center">🌙</div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <X className="h-4 w-4 text-white" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {dreams.map((dream) => (
                <div
                  key={dream.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleDream(dream.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleDream(dream.id);
                    }
                  }}
                  className={`relative w-full flex items-center gap-3 p-3 rounded-xl border transition-colors text-left ${
                    selectedDreams.includes(dream.id)
                      ? "bg-primary/20 border-primary"
                      : "bg-white/5 border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0">
                    {dream.ai_image_url ? (
                      <img
                        src={dream.ai_image_url}
                        alt={dream.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/10 flex items-center justify-center text-lg">
                        🌙
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{dream.title}</p>
                    <p className="text-xs text-white/50 truncate">
                      {dream.tags?.slice(0, 3).join(", ") || "No tags"}
                    </p>
                    <p className="text-xs text-white/40">
                      {new Date(dream.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  {selectedDreams.includes(dream.id) && (
                    <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <Check className="h-4 w-4 text-white" />
                    </div>
                  )}
                </div>
              ))}
              
              {/* Load More Trigger */}
              <div ref={loadMoreRef} className="h-4" />
              
              {isLoading && (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin text-white/40" />
                </div>
              )}
              
              {!isLoading && dreams.length === 0 && (
                <div className="text-center py-8 text-white/40">
                  {searchQuery ? "No dreams found" : "No dreams in your journal yet"}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-6 border-t border-white/10 bg-white/5 flex-shrink-0 space-y-2">
          <Button
            onClick={handleGenerate}
            disabled={isGenerating || selectedDreams.length === 0}
            className="w-full bg-primary hover:bg-primary/90 h-12 text-lg"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Generating...
              </>
            ) : freeVideosRemaining > 0 ? (
              <>
                <Film className="h-5 w-5 mr-2" />
                Generate Free Episode
              </>
            ) : (
              <>
                <CreditCard className="h-5 w-5 mr-2" />
                Generate Episode - £1.99
              </>
            )}
          </Button>
          {/* Free videos remaining indicator */}
          <p className="text-xs text-center text-white/50">
            {isUltra ? (
              freeVideosRemaining > 0 
                ? `${freeVideosRemaining}/2 free videos remain • Weekly recaps included`
                : "Free videos used • Weekly recaps still included"
            ) : (
              "Upgrade to Ultra for 2 free videos/month + weekly recaps"
            )}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};
