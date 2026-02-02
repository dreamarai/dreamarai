import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Film, Loader2, Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getVideoPriceForTier } from "@/lib/pricing";
import { format } from "date-fns";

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

interface DreamSelectionModalProps {
  title: string;
  subtitle?: string;
  color: string;
  dreams: Dream[];
  userTier: string;
  onClose: () => void;
  onSuccess?: () => void;
}

type VideoType = "trailer" | "episode";

export const DreamSelectionModal = ({
  title,
  subtitle,
  color,
  dreams,
  userTier,
  onClose,
  onSuccess,
}: DreamSelectionModalProps) => {
  const [selectedDreams, setSelectedDreams] = useState<string[]>([]);
  const [videoType, setVideoType] = useState<VideoType>("trailer");
  const [searchQuery, setSearchQuery] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const { toast } = useToast();

  const { price } = getVideoPriceForTier(userTier);
  const duration = videoType === "trailer" ? 10 : 20;

  // Filter dreams by search query
  const filteredDreams = useMemo(() => {
    if (!searchQuery.trim()) return dreams;
    const query = searchQuery.toLowerCase();
    return dreams.filter(
      (d) =>
        d.title.toLowerCase().includes(query) ||
        d.description.toLowerCase().includes(query) ||
        d.tags?.some((t) => t.toLowerCase().includes(query))
    );
  }, [dreams, searchQuery]);

  // Dreams with images for validation
  const selectedDreamsWithImages = useMemo(() => {
    return dreams
      .filter((d) => selectedDreams.includes(d.id) && d.ai_image_url)
      .length;
  }, [dreams, selectedDreams]);

  const toggleDreamSelection = (dreamId: string) => {
    setSelectedDreams((prev) =>
      prev.includes(dreamId)
        ? prev.filter((id) => id !== dreamId)
        : prev.length < 5
        ? [...prev, dreamId]
        : prev
    );
  };

  const handleSelectAll = () => {
    const dreamsWithImages = dreams
      .filter((d) => d.ai_image_url)
      .slice(0, 5)
      .map((d) => d.id);
    setSelectedDreams(dreamsWithImages);
  };

  const handleClearSelection = () => {
    setSelectedDreams([]);
  };

  const handleGenerate = async () => {
    if (selectedDreams.length === 0) {
      toast({
        title: "No dreams selected",
        description: "Please select at least one dream to create a reel.",
        variant: "destructive",
      });
      return;
    }

    if (selectedDreamsWithImages === 0) {
      toast({
        title: "No images available",
        description: "At least one selected dream needs an image.",
        variant: "destructive",
      });
      return;
    }

    setIsPurchasing(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Not authenticated",
          description: "Please log in to continue.",
          variant: "destructive",
        });
        return;
      }

      // Check for free videos for Ultra users
      if (userTier === "ultra") {
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", user.id)
          .single();

        if (profile && (profile.free_videos_remaining ?? 0) > 0) {
          // Create pending episode for async generation
          const { data: pendingEpisode, error: pendingError } = await supabase
            .from("pending_episodes")
            .insert({
              user_id: user.id,
              dream_ids: selectedDreams,
              duration,
              arc_name: title,
              status: "pending",
            })
            .select()
            .single();

          if (pendingError) throw pendingError;

          toast({
            title: "Using free video credit",
            description: "Your dream reel is being generated...",
          });

          setIsPurchasing(false);
          setIsGenerating(true);

          // Fire and forget - the edge function will update pending_episodes
          supabase.functions.invoke("generate-story-arc-video", {
            body: {
              userId: user.id,
              dreamIds: selectedDreams,
              arcName: title,
              duration,
              pendingEpisodeId: pendingEpisode.id,
              usesFreeVideo: true,
            },
          });

          toast({
            title: "Dream reel is generating! 🎬",
            description: "You'll be notified when it's ready. This may take 2-3 minutes.",
          });

          onSuccess?.();
          onClose();
          return;
        }
      }

      // Process payment via Stripe
      const { priceId } = getVideoPriceForTier(userTier);
      const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
        body: {
          boltOnType: "video",
          dreamId: selectedDreams[0],
          priceId,
        },
      });

      if (error) throw error;

      if (data?.url) {
        const opened = window.open(data.url, "_blank", "noopener,noreferrer");
        if (!opened) {
          window.location.href = data.url;
        } else {
          toast({
            title: "Checkout opened",
            description: "Complete your purchase in the new tab",
          });
        }
        setIsPurchasing(false);
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast({
        title: "Failed to start generation",
        description: "Please try again.",
        variant: "destructive",
      });
      setIsPurchasing(false);
      setIsGenerating(false);
    }
  };

  // Get user's free video status
  const [freeVideosRemaining, setFreeVideosRemaining] = useState<number | null>(null);
  
  // Fetch free videos on mount
  useEffect(() => {
    const fetchFreeVideos = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", user.id)
          .single();
        setFreeVideosRemaining(profile?.free_videos_remaining ?? 0);
      }
    };
    fetchFreeVideos();
  }, []);

  const hasFreeVideo = userTier === "ultra" && (freeVideosRemaining ?? 0) > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-gradient-to-br from-gray-900 to-black border border-white/10 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-full bg-gradient-to-r ${color}`}>
              <Film className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Create Dream Reel</h2>
              <p className="text-sm text-white/60">{title}{subtitle && ` • ${subtitle}`}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-white/60 hover:text-white"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Video Type Selection */}
        <div className="p-4 border-b border-white/10 flex-shrink-0">
          <p className="text-sm text-white/60 mb-3">Video Type</p>
          <div className="flex gap-2">
            <Button
              variant={videoType === "trailer" ? "default" : "outline"}
              size="sm"
              onClick={() => setVideoType("trailer")}
              className={videoType === "trailer" 
                ? "bg-primary hover:bg-primary/90" 
                : "border-white/20 text-white/70 hover:bg-white/10"
              }
            >
              Trailer (10s)
            </Button>
            <Button
              variant={videoType === "episode" ? "default" : "outline"}
              size="sm"
              onClick={() => setVideoType("episode")}
              className={videoType === "episode" 
                ? "bg-primary hover:bg-primary/90" 
                : "border-white/20 text-white/70 hover:bg-white/10"
              }
            >
              Episode (20s)
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-white/10 flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
            <Input
              placeholder="Search dreams..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/40"
            />
          </div>
        </div>

        {/* Selection controls */}
        <div className="px-4 py-2 flex items-center justify-between text-sm border-b border-white/10 flex-shrink-0">
          <span className="text-white/60">
            Selected: <span className="text-white font-medium">{selectedDreams.length}/5</span>
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleSelectAll}
              className="text-primary hover:text-primary/80 text-xs"
            >
              Select all (max 5)
            </button>
            {selectedDreams.length > 0 && (
              <button
                onClick={handleClearSelection}
                className="text-white/50 hover:text-white/70 text-xs"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Dreams list - scrollable */}
        <div className="flex-1 overflow-y-auto p-4 min-h-[200px]">
          <div className="space-y-2">
            {filteredDreams.map((dream) => {
              const isSelected = selectedDreams.includes(dream.id);
              const hasImage = !!dream.ai_image_url;

              return (
                <div
                  key={dream.id}
                  onClick={() => toggleDreamSelection(dream.id)}
                  className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                    isSelected
                      ? "bg-primary/20 border border-primary/50"
                      : "bg-white/5 border border-transparent hover:bg-white/10"
                  } ${!hasImage ? "opacity-50" : ""}`}
                >
                  {/* Selection indicator */}
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                      isSelected
                        ? "bg-primary border-primary"
                        : "border-white/30"
                    }`}
                  >
                    {isSelected && <Check className="h-4 w-4 text-white" />}
                  </div>

                  {/* Thumbnail */}
                  <div className="w-16 h-10 rounded-md overflow-hidden flex-shrink-0 bg-white/10">
                    {dream.ai_image_url ? (
                      <img
                        src={dream.ai_image_url}
                        alt={dream.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/30 text-xs">
                        No img
                      </div>
                    )}
                  </div>

                  {/* Dream info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate text-sm">{dream.title}</p>
                    <p className="text-xs text-white/50">
                      {format(new Date(dream.created_at), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
              );
            })}

            {filteredDreams.length === 0 && (
              <div className="text-center py-8 text-white/50">
                <p>No dreams found</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex-shrink-0 space-y-3">
          {/* Credit status */}
          <div className="text-center text-xs text-white/50">
            {hasFreeVideo ? (
              <span className="text-primary">
                {freeVideosRemaining}/2 free videos remain • Monthly recap included
              </span>
            ) : userTier === "ultra" ? (
              <span>No free videos remaining</span>
            ) : (
              <span>
                Upgrade to Ultra for free monthly recap
              </span>
            )}
          </div>

          {/* Generate button */}
          <Button
            onClick={handleGenerate}
            disabled={
              isPurchasing ||
              isGenerating ||
              selectedDreams.length === 0 ||
              selectedDreamsWithImages === 0
            }
            className="w-full bg-primary hover:bg-primary/90 h-12"
          >
            {isPurchasing || isGenerating ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                {isPurchasing ? "Processing..." : "Generating..."}
              </>
            ) : hasFreeVideo ? (
              <>
                <Film className="h-5 w-5 mr-2" />
                Generate Free {videoType === "trailer" ? "Trailer" : "Episode"}
              </>
            ) : (
              <>
                <Film className="h-5 w-5 mr-2" />
                Generate {videoType === "trailer" ? "Trailer" : "Episode"} — £{price.toFixed(2)}
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};
