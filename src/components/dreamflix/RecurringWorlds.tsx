import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Globe, Compass, Film, Check, X, Loader2, Play } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getVideoPriceForTier } from "@/lib/pricing";
import { WORLD_CATEGORIES } from "@/lib/dreamThemes";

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

interface RecurringElement {
  name: string;
  count: number;
  dreams: Dream[];
  thumbnail: string | null;
}

interface RecurringWorldsProps {
  worlds: RecurringElement[];
  userTier?: string;
}

export const RecurringWorlds = ({ worlds, userTier = "ultra" }: RecurringWorldsProps) => {
  const navigate = useNavigate();
  const [selectedDreams, setSelectedDreams] = useState<Record<string, Set<string>>>({});
  const [selectingWorld, setSelectingWorld] = useState<string | null>(null);
  const [generatingWorld, setGeneratingWorld] = useState<string | null>(null);
  const { toast } = useToast();

  const toggleDreamSelection = (worldName: string, dreamId: string) => {
    setSelectedDreams((prev) => {
      const worldSet = new Set(prev[worldName] || []);
      if (worldSet.has(dreamId)) {
        worldSet.delete(dreamId);
      } else {
        worldSet.add(dreamId);
      }
      return { ...prev, [worldName]: worldSet };
    });
  };

  const startSelection = (worldName: string) => {
    setSelectingWorld(worldName);
    setSelectedDreams((prev) => ({ ...prev, [worldName]: new Set() }));
  };

  const cancelSelection = () => {
    if (selectingWorld) {
      setSelectedDreams((prev) => {
        const newState = { ...prev };
        delete newState[selectingWorld];
        return newState;
      });
    }
    setSelectingWorld(null);
  };

  const handleStitchDreams = async (worldName: string) => {
    const dreamIds = Array.from(selectedDreams[worldName] || []);
    if (dreamIds.length < 2) {
      toast({
        title: "Select at least 2 dreams",
        description: "Choose 2 or more dreams to stitch together.",
        variant: "destructive",
      });
      return;
    }

    const world = worlds.find((w) => w.name === worldName);
    const selectedDreamObjects = world?.dreams.filter((d) => dreamIds.includes(d.id)) || [];
    const dreamsWithImages = selectedDreamObjects.filter((d) => d.ai_image_url);

    if (dreamsWithImages.length === 0) {
      toast({
        title: "No images available",
        description: "At least one selected dream needs an image.",
        variant: "destructive",
      });
      return;
    }

    setGeneratingWorld(worldName);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: "Not authenticated", variant: "destructive" });
        return;
      }

      // Check free video credits for Ultra users
      if (userTier === "ultra") {
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", user.id)
          .single();

        if (profile && (profile.free_videos_remaining ?? 0) > 0) {
          await supabase
            .from("profiles")
            .update({ free_videos_remaining: (profile.free_videos_remaining ?? 0) - 1 })
            .eq("id", user.id);

          toast({
            title: "Using free video credit",
            description: `Stitching ${dreamIds.length} dreams from "${worldName}"...`,
          });
        } else {
          // Would need payment - redirect to purchase
          const { priceId } = getVideoPriceForTier(userTier);
          const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
            body: { boltOnType: "video", dreamId: dreamIds[0], priceId },
          });
          if (error) throw error;
          if (data?.url) {
            window.open(data.url, "_blank");
            setGeneratingWorld(null);
            setSelectingWorld(null);
            return;
          }
        }
      }

      // Generate the stitched video
      const { data, error } = await supabase.functions.invoke("generate-story-arc-video", {
        body: {
          userId: user.id,
          dreamIds,
          arcName: `The ${worldName}`,
          duration: 10,
        },
      });

      if (error) throw error;

      toast({
        title: "Video created! 🎬",
        description: `Your "${worldName}" world video is ready.`,
      });

      setSelectingWorld(null);
      setSelectedDreams((prev) => {
        const newState = { ...prev };
        delete newState[worldName];
        return newState;
      });
    } catch (error) {
      console.error("Stitch error:", error);
      toast({
        title: "Failed to create video",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setGeneratingWorld(null);
    }
  };

  if (worlds.length === 0) {
    return (
      <div className="text-center py-16">
        <Globe className="h-16 w-16 text-white/20 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Recurring Worlds Yet</h3>
        <p className="text-white/60 max-w-md mx-auto">
          As you explore more dreamscapes, we'll identify locations and environments 
          that you frequently visit in your dreams.
        </p>
      </div>
    );
  }

  const { price } = getVideoPriceForTier(userTier);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-3">
          <Globe className="h-7 w-7 text-accent" />
          Recurring Worlds
        </h2>
        <p className="text-white/60 text-sm">{worlds.length} worlds discovered</p>
      </div>

      <p className="text-white/70">
        These dreamscapes appear across multiple dreams. Select dreams within a world to stitch them into a cinematic video.
      </p>

      {/* Netflix-style rows for each world */}
      {worlds.map((world, index) => {
        const isSelecting = selectingWorld === world.name;
        const isGenerating = generatingWorld === world.name;
        const selectedCount = selectedDreams[world.name]?.size || 0;

        return (
          <motion.section
            key={world.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="space-y-3"
          >
            {/* World Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg overflow-hidden bg-gradient-to-br ${WORLD_CATEGORIES[world.name]?.color || 'from-gray-500 to-gray-700'} flex items-center justify-center`}>
                  {world.thumbnail ? (
                    <img src={world.thumbnail} alt={world.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg">{WORLD_CATEGORIES[world.name]?.emoji || '🌍'}</span>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{world.name}</h3>
                  <p className="text-xs text-white/50">{world.count} dream{world.count !== 1 ? "s" : ""}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isSelecting ? (
                  <>
                    <span className="text-xs text-primary mr-2">{selectedCount} selected</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={cancelSelection}
                      className="text-white/60 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleStitchDreams(world.name)}
                      disabled={selectedCount < 2 || isGenerating}
                      className="bg-primary hover:bg-primary/90 gap-2"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Film className="h-4 w-4" />
                          Stitch Video
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startSelection(world.name)}
                    className="border-accent/30 text-accent hover:bg-accent/10 gap-2"
                  >
                    <Film className="h-4 w-4" />
                    Select & Stitch
                  </Button>
                )}
              </div>
            </div>

            {/* Horizontal scroll of dreams */}
            <HorizontalScroll className="pb-2">
              <div className="flex gap-3">
                {world.dreams.map((dream) => {
                  const isSelected = selectedDreams[world.name]?.has(dream.id);

                  return (
                    <motion.div
                      key={dream.id}
                      className={`
                        flex-shrink-0 w-44 cursor-pointer group relative
                        ${isSelecting ? "cursor-pointer" : ""}
                      `}
                      onClick={() => {
                        if (isSelecting) {
                          toggleDreamSelection(world.name, dream.id);
                        } else {
                          navigate(`/dream/${dream.id}`);
                        }
                      }}
                      whileHover={{ scale: isSelecting ? 1 : 1.02 }}
                    >
                      <Card className={`
                        bg-white/5 border-white/10 overflow-hidden transition-all
                        ${isSelected ? "border-primary ring-2 ring-primary/50" : "hover:border-white/30"}
                      `}>
                        {/* Thumbnail */}
                        <div className="relative aspect-video">
                          {dream.ai_image_url ? (
                            <img
                              src={dream.ai_image_url}
                              alt={dream.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-accent/20 to-primary/20 flex items-center justify-center">
                              <span className="text-3xl opacity-50">🌙</span>
                            </div>
                          )}

                          {/* Video indicator */}
                          {dream.ai_video_url && (
                            <div className="absolute top-2 left-2 bg-black/60 rounded-full p-1">
                              <Play className="h-3 w-3 text-white fill-white" />
                            </div>
                          )}

                          {/* Selection checkbox */}
                          {isSelecting && (
                            <div className={`
                              absolute top-2 right-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                              ${isSelected 
                                ? "bg-primary border-primary" 
                                : "bg-black/40 border-white/50 group-hover:border-white"}
                            `}>
                              {isSelected && <Check className="h-4 w-4 text-white" />}
                            </div>
                          )}

                          {/* Hover overlay */}
                          {!isSelecting && (
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                                <Play className="h-4 w-4 text-white fill-white" />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Dream info */}
                        <div className="p-3">
                          <h4 className="font-medium text-sm truncate">{dream.title}</h4>
                          <p className="text-xs text-white/50">{dream.emotion || "Neutral"}</p>
                        </div>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </HorizontalScroll>
          </motion.section>
        );
      })}

      {/* Insight Card */}
      <Card className="bg-gradient-to-r from-primary/20 to-accent/20 border-primary/30 p-6 mt-8">
        <div className="flex items-start gap-4">
          <Compass className="h-8 w-8 text-primary flex-shrink-0" />
          <div>
            <h3 className="font-semibold mb-2">Thematic World Insight</h3>
            <p className="text-sm text-white/80">
              {worlds.length > 0 && (
                <>
                  Your dreams frequently explore <strong>{worlds[0].name}</strong> themes 
                  ({worlds[0].count} dreams). These worlds are detected using phrase-based 
                  thematic analysis of your dream descriptions. Select dreams from any world 
                  and stitch them together into a cinematic video.
                </>
              )}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
