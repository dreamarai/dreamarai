import { useState } from "react";
import { motion } from "framer-motion";
import { X, Film, Sparkles, Crown, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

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
  dreams: Dream[];
  subscriptionTier: string;
  onClose: () => void;
}

export const GenerateEpisode = ({ dreams, subscriptionTier, onClose }: GenerateEpisodeProps) => {
  const [selectedDreams, setSelectedDreams] = useState<string[]>([dreams[0]?.id || ""]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [duration, setDuration] = useState<15 | 30>(15);
  const { toast } = useToast();

  const isUltra = subscriptionTier === "ultra";
  const freeVideosRemaining = 3; // This would come from profile in a real implementation

  const toggleDream = (dreamId: string) => {
    setSelectedDreams((prev) => {
      if (prev.includes(dreamId)) {
        return prev.filter((id) => id !== dreamId);
      }
      if (prev.length < 5) {
        return [...prev, dreamId];
      }
      return prev;
    });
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
      // In a real implementation, this would call an edge function to generate the video
      toast({
        title: "Generating Episode",
        description: "Your DreamFlix episode is being created. This may take a few minutes.",
      });

      // Simulate generation time
      await new Promise((resolve) => setTimeout(resolve, 3000));

      toast({
        title: "Episode Queued",
        description: "We'll notify you when your episode is ready to watch!",
      });

      onClose();
    } catch (error) {
      console.error("Error generating episode:", error);
      toast({
        title: "Generation Failed",
        description: "There was an error generating your episode. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const getPrice = () => {
    if (isUltra && freeVideosRemaining > 0) return "Free";
    if (isUltra) return "£1.49";
    return "£2.49";
  };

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
        className="relative w-full max-w-2xl bg-gradient-to-b from-gray-900 to-black border border-white/10 rounded-2xl overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative p-6 border-b border-white/10">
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
              <p className="text-sm text-white/60">Create a stitched recap video</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Duration Selection */}
          <div>
            <label className="text-sm text-white/70 mb-3 block">Video Duration</label>
            <div className="flex gap-3">
              <button
                onClick={() => setDuration(15)}
                className={`flex-1 p-4 rounded-xl border transition-colors ${
                  duration === 15
                    ? "bg-primary/20 border-primary"
                    : "bg-white/5 border-white/10 hover:border-white/20"
                }`}
              >
                <p className="font-semibold">15 seconds</p>
                <p className="text-xs text-white/60">Quick recap</p>
              </button>
              <button
                onClick={() => setDuration(30)}
                className={`flex-1 p-4 rounded-xl border transition-colors ${
                  duration === 30
                    ? "bg-primary/20 border-primary"
                    : "bg-white/5 border-white/10 hover:border-white/20"
                }`}
              >
                <p className="font-semibold">30 seconds</p>
                <p className="text-xs text-white/60">Full episode</p>
              </button>
            </div>
          </div>

          {/* Dream Selection */}
          <div>
            <label className="text-sm text-white/70 mb-3 block">
              Select Dreams to Include ({selectedDreams.length}/5)
            </label>
            <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto">
              {dreams.slice(0, 10).map((dream) => (
                <button
                  key={dream.id}
                  onClick={() => toggleDream(dream.id)}
                  className={`relative flex items-center gap-3 p-3 rounded-xl border transition-colors text-left ${
                    selectedDreams.includes(dream.id)
                      ? "bg-primary/20 border-primary"
                      : "bg-white/5 border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                    {dream.ai_image_url ? (
                      <img
                        src={dream.ai_image_url}
                        alt={dream.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/10 flex items-center justify-center">
                        🌙
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{dream.title}</p>
                    <p className="text-xs text-white/50 truncate">
                      {dream.tags?.slice(0, 2).join(", ") || "No tags"}
                    </p>
                  </div>
                  {selectedDreams.includes(dream.id) && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                      <Check className="h-3 w-3 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Pricing Info */}
          <Card className="bg-white/5 border-white/10 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium">Episode Cost</p>
                  {isUltra && freeVideosRemaining > 0 && (
                    <p className="text-xs text-white/60">
                      {freeVideosRemaining} free videos remaining this week
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-primary">{getPrice()}</p>
                {!isUltra && (
                  <p className="text-xs text-white/60">
                    <Crown className="h-3 w-3 inline mr-1" />
                    Ultra: £1.49
                  </p>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-white/10 bg-white/5">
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
            ) : (
              <>
                <Film className="h-5 w-5 mr-2" />
                Generate Episode
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};
