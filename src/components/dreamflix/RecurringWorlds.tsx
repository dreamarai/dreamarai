import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp, Play, Film, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { WORLD_CATEGORIES } from "@/lib/dreamThemes";
import { DreamSelectionModal } from "./DreamSelectionModal";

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
  // Filter out "Other Dreams" category
  const filteredWorlds = worlds.filter(w => w.name !== "Other Dreams");
  const [expandedWorld, setExpandedWorld] = useState<string | null>(filteredWorlds[0]?.name || null);
  const [selectedWorldForVideo, setSelectedWorldForVideo] = useState<RecurringElement | null>(null);

  if (filteredWorlds.length === 0) {
    return (
      <div className="text-center py-16">
        <Calendar className="h-16 w-16 text-white/20 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Worlds Yet</h3>
        <p className="text-white/60 max-w-md mx-auto">
          Keep recording your dreams! Once you have recurring themes across multiple dreams, 
          they'll automatically be grouped into worlds.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Worlds</h2>
        <p className="text-white/60 text-sm">{filteredWorlds.length} worlds discovered</p>
      </div>

      {filteredWorlds.map((world, worldIndex) => {
        const categoryInfo = WORLD_CATEGORIES[world.name] || { color: "from-gray-500 to-gray-700", emoji: "🌍" };
        
        return (
          <motion.div
            key={world.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: worldIndex * 0.1 }}
          >
            <Card className="bg-white/5 border-white/10 overflow-hidden">
              {/* World Header - Clickable to expand */}
              <div 
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => setExpandedWorld(expandedWorld === world.name ? null : world.name)}
              >
                <div className="flex-1 flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg overflow-hidden bg-gradient-to-br ${categoryInfo.color} flex items-center justify-center`}>
                    {world.thumbnail ? (
                      <img src={world.thumbnail} alt={world.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-lg">{categoryInfo.emoji}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{world.name}</h3>
                    <p className="text-sm text-white/60">{world.count} dream{world.count !== 1 ? "s" : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-primary/30 text-primary hover:bg-primary/10 gap-1.5"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedWorldForVideo(world);
                    }}
                  >
                    <Film className="h-4 w-4" />
                    <span className="hidden sm:inline">Create Dream Reel</span>
                  </Button>
                  <div className="p-2">
                    {expandedWorld === world.name ? (
                      <ChevronUp className="h-5 w-5 text-white/60" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-white/60" />
                    )}
                  </div>
                </div>
              </div>

              {/* World Timeline - Shows dreams when expanded */}
              <AnimatePresence>
                {expandedWorld === world.name && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-white/10"
                  >
                    <div className="p-4 space-y-4">
                      {world.dreams
                        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                        .map((dream, dreamIndex) => (
                          <div 
                            key={dream.id}
                            className="flex gap-4 group cursor-pointer hover:bg-white/5 rounded-lg p-3 -m-3 transition-colors"
                            onClick={() => navigate(`/dream/${dream.id}`)}
                          >
                            {/* Timeline connector */}
                            <div className="flex flex-col items-center">
                              <div className={`w-8 h-8 rounded-full bg-gradient-to-r ${categoryInfo.color} flex items-center justify-center text-sm font-bold`}>
                                {dreamIndex + 1}
                              </div>
                              {dreamIndex < world.dreams.length - 1 && (
                                <div className="w-0.5 h-full bg-white/20 mt-2" />
                              )}
                            </div>

                            {/* Dream Card */}
                            <div className="flex-1 flex gap-4">
                              <div className="w-24 h-16 rounded-lg overflow-hidden flex-shrink-0">
                                {dream.ai_image_url ? (
                                  <img 
                                    src={dream.ai_image_url} 
                                    alt={dream.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className={`w-full h-full bg-gradient-to-br ${categoryInfo.color} flex items-center justify-center`}>
                                    <span className="text-xl">{categoryInfo.emoji}</span>
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-medium truncate">{dream.title}</h4>
                                  {dream.ai_video_url && (
                                    <Play className="h-4 w-4 text-primary flex-shrink-0" />
                                  )}
                                </div>
                                <p className="text-sm text-white/60 line-clamp-1">{dream.description}</p>
                                <p className="text-xs text-white/40 mt-1">
                                  {format(new Date(dream.created_at), "MMMM d, yyyy")}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          </motion.div>
        );
      })}

      {/* Dream Selection Modal */}
      <AnimatePresence>
        {selectedWorldForVideo && (
          <DreamSelectionModal
            title={selectedWorldForVideo.name}
            subtitle={`${selectedWorldForVideo.count} dreams`}
            color={WORLD_CATEGORIES[selectedWorldForVideo.name]?.color || "from-gray-500 to-gray-700"}
            dreams={selectedWorldForVideo.dreams}
            userTier={userTier}
            onClose={() => setSelectedWorldForVideo(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
