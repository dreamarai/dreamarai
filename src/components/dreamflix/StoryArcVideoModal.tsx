import { useState } from "react";
import { motion } from "framer-motion";
import { X, Film, Loader2, Play, Download, Volume2, VolumeX, Pause, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getVideoPriceForTier } from "@/lib/pricing";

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

interface StoryArc {
  id: string;
  name: string;
  theme: string;
  dreams: Dream[];
  color: string;
}

interface StoryArcVideoModalProps {
  arc: StoryArc;
  userTier: string;
  onClose: () => void;
}

export const StoryArcVideoModal = ({ arc, userTier, onClose }: StoryArcVideoModalProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState<{
    videoUrl: string;
    audioUrl: string;
    narrative: string;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const { toast } = useToast();

  const { price } = getVideoPriceForTier(userTier);
  const dreamsWithImages = arc.dreams.filter(d => d.ai_image_url);

  const handlePurchaseAndGenerate = async () => {
    if (dreamsWithImages.length === 0) {
      toast({
        title: "No images available",
        description: "At least one dream in this arc needs an image to create a video trailer.",
        variant: "destructive",
      });
      return;
    }

    setIsPurchasing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Not authenticated",
          description: "Please log in to purchase.",
          variant: "destructive",
        });
        return;
      }

      // For Ultra users with free videos remaining, skip payment
      if (userTier === "ultra") {
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", user.id)
          .single();

        if (profile && (profile.free_videos_remaining ?? 0) > 0) {
          // Use free video credit
          await supabase
            .from("profiles")
            .update({ free_videos_remaining: (profile.free_videos_remaining ?? 0) - 1 })
            .eq("id", user.id);

          toast({
            title: "Using free video credit",
            description: "Generating your story arc trailer...",
          });

          setIsPurchasing(false);
          await handleGenerate(user.id);
          return;
        }
      }

      // Process payment via Stripe
      const { priceId } = getVideoPriceForTier(userTier);
      const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
        body: {
          boltOnType: "video",
          dreamId: arc.dreams[0].id, // Use first dream as reference
          priceId,
        },
      });

      if (error) throw error;

      if (data?.url) {
        // Open Stripe checkout in new tab to preserve session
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
      } else {
        // Payment processed, generate video
        toast({
          title: "Payment successful",
          description: "Generating your story arc trailer...",
        });
        setIsPurchasing(false);
        await handleGenerate(user.id);
      }
    } catch (error) {
      console.error("Purchase error:", error);
      toast({
        title: "Purchase failed",
        description: "Unable to process payment. Please try again.",
        variant: "destructive",
      });
      setIsPurchasing(false);
    }
  };

  const handleGenerate = async (userId: string) => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-story-arc-video", {
        body: {
          userId,
          dreamIds: arc.dreams.map(d => d.id),
          arcName: arc.name,
          duration: 10,
        },
      });

      if (error) throw error;

      if (data?.videoUrl) {
        setGeneratedVideo({
          videoUrl: data.videoUrl,
          audioUrl: data.audioUrl,
          narrative: data.narrative,
        });

        toast({
          title: "Trailer ready! 🎬",
          description: "Your story arc trailer has been generated.",
        });
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast({
        title: "Generation failed",
        description: "Unable to generate trailer. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!generatedVideo?.videoUrl) return;

    try {
      const response = await fetch(generatedVideo.videoUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${arc.name.toLowerCase().replace(/\s+/g, "-")}-trailer.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download started",
        description: "Your trailer is downloading.",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Unable to download. Please try again.",
        variant: "destructive",
      });
    }
  };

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
        className="bg-gradient-to-br from-gray-900 to-black border border-white/10 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-full bg-gradient-to-r ${arc.color}`}>
              <Film className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Create Story Arc Trailer</h2>
              <p className="text-sm text-white/60">{arc.name}</p>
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

        {/* Content */}
        <div className="p-6 space-y-6">
          {!generatedVideo ? (
            <>
              {/* Preview of dreams in arc */}
              <div className="space-y-3">
                <h3 className="font-semibold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Dreams in this arc ({arc.dreams.length} episodes)
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {arc.dreams.slice(0, 8).map((dream) => (
                    <div key={dream.id} className="aspect-video rounded-lg overflow-hidden bg-white/10">
                      {dream.ai_image_url ? (
                        <img
                          src={dream.ai_image_url}
                          alt={dream.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          🌙
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {arc.dreams.length > 8 && (
                  <p className="text-xs text-white/40">+{arc.dreams.length - 8} more dreams</p>
                )}
              </div>

              {/* What you get */}
              <Card className="bg-white/5 border-white/10 p-4">
                <h4 className="font-medium mb-2">Your Trailer Includes:</h4>
                <ul className="space-y-2 text-sm text-white/70">
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    10-15 second cinematic video
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    AI-generated dramatic voiceover narration
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Movie-trailer style editing
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Downloadable MP4 file
                  </li>
                </ul>
              </Card>

              {/* Warning if no images */}
              {dreamsWithImages.length === 0 && (
                <Card className="bg-destructive/10 border-destructive/30 p-4">
                  <p className="text-sm text-destructive">
                    None of the dreams in this arc have images. Generate images for at least one dream first.
                  </p>
                </Card>
              )}

              {/* Purchase button */}
              <Button
                onClick={handlePurchaseAndGenerate}
                disabled={isPurchasing || isGenerating || dreamsWithImages.length === 0}
                className="w-full bg-primary hover:bg-primary/90 h-12"
              >
                {isPurchasing ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : isGenerating ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Generating trailer...
                  </>
                ) : (
                  <>
                    <Film className="h-5 w-5 mr-2" />
                    Create Trailer — £{price.toFixed(2)}
                  </>
                )}
              </Button>

              {isGenerating && (
                <p className="text-xs text-white/50 text-center">
                  This may take 2-3 minutes. Please keep this window open.
                </p>
              )}
            </>
          ) : (
            <>
              {/* Video player */}
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
                <video
                  src={generatedVideo.videoUrl}
                  className="w-full h-full object-cover"
                  loop
                  muted
                  playsInline
                  autoPlay
                  onClick={() => setIsPlaying(!isPlaying)}
                />
                {generatedVideo.audioUrl && (
                  <audio
                    src={generatedVideo.audioUrl}
                    autoPlay={isPlaying}
                    muted={isMuted}
                  />
                )}

                {/* Controls overlay */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-white hover:bg-white/20"
                        onClick={() => setIsPlaying(!isPlaying)}
                      >
                        {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-white" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-white hover:bg-white/20"
                        onClick={() => setIsMuted(!isMuted)}
                      >
                        {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:bg-white/20"
                      onClick={handleDownload}
                    >
                      <Download className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Narrative */}
              {generatedVideo.narrative && (
                <Card className="bg-white/5 border-white/10 p-4">
                  <h4 className="font-medium mb-2 text-sm text-white/60">Narration Script</h4>
                  <p className="text-sm italic">"{generatedVideo.narrative}"</p>
                </Card>
              )}

              {/* Action buttons */}
              <div className="flex gap-3">
                <Button
                  onClick={handleDownload}
                  className="flex-1 bg-primary hover:bg-primary/90"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Trailer
                </Button>
                <Button
                  onClick={onClose}
                  variant="outline"
                  className="border-white/20 text-white hover:bg-white/10"
                >
                  Done
                </Button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
