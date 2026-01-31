import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Play, ChevronDown, ChevronUp, Calendar, Film } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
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

interface StoryArc {
  id: string;
  name: string;
  theme: string;
  dreams: Dream[];
  color: string;
}

interface StoryArcTimelineProps {
  storyArcs: StoryArc[];
  dreams: Dream[];
  userTier?: string;
}

export const StoryArcTimeline = ({ storyArcs, dreams, userTier = "free" }: StoryArcTimelineProps) => {
  const navigate = useNavigate();
  const [expandedArc, setExpandedArc] = useState<string | null>(storyArcs[0]?.id || null);
  const [selectedArcForVideo, setSelectedArcForVideo] = useState<StoryArc | null>(null);

  if (storyArcs.length === 0) {
    return (
      <div className="text-center py-16">
        <Calendar className="h-16 w-16 text-white/20 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Story Arcs Yet</h3>
        <p className="text-white/60 max-w-md mx-auto">
          Keep recording your dreams! Once you have recurring themes across multiple dreams, 
          they'll automatically be grouped into story arcs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Dream Series</h2>
        <p className="text-white/60 text-sm">{storyArcs.length} series detected</p>
      </div>

      {storyArcs.map((arc, arcIndex) => (
        <motion.div
          key={arc.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: arcIndex * 0.1 }}
        >
          <Card className="bg-white/5 border-white/10 overflow-hidden">
            {/* Arc Header - Clickable to expand */}
            <div 
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
              onClick={() => setExpandedArc(expandedArc === arc.id ? null : arc.id)}
            >
              <div className="flex-1 flex items-center gap-4">
                <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${arc.color}`} />
                <div>
                  <h3 className="font-semibold text-lg">{arc.name}</h3>
                  <p className="text-sm text-white/60">{arc.dreams.length} episodes • Theme: {arc.theme}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-primary/30 text-primary hover:bg-primary/10 gap-1.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedArcForVideo(arc);
                  }}
                >
                  <Film className="h-4 w-4" />
                  <span className="hidden sm:inline">Create Dream Reel</span>
                </Button>
                <div className="p-2">
                  {expandedArc === arc.id ? (
                    <ChevronUp className="h-5 w-5 text-white/60" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-white/60" />
                  )}
                </div>
              </div>
            </div>

            {/* Arc Timeline - Shows dreams when expanded */}
            <AnimatePresence>
              {expandedArc === arc.id && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="border-t border-white/10"
                >
                  <div className="p-4 space-y-4">
                    {arc.dreams
                      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                      .map((dream, dreamIndex) => (
                        <div 
                          key={dream.id}
                          className="flex gap-4 group cursor-pointer hover:bg-white/5 rounded-lg p-3 -m-3 transition-colors"
                          onClick={() => navigate(`/dream/${dream.id}`)}
                        >
                          {/* Timeline connector */}
                          <div className="flex flex-col items-center">
                            <div className={`w-8 h-8 rounded-full bg-gradient-to-r ${arc.color} flex items-center justify-center text-sm font-bold`}>
                              {dreamIndex + 1}
                            </div>
                            {dreamIndex < arc.dreams.length - 1 && (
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
                                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                                  <span className="text-xl">🌙</span>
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
      ))}

      {/* Overall Timeline */}
      <Card className="bg-white/5 border-white/10 p-6 mt-8">
        <h3 className="font-semibold mb-4">All Dreams Timeline</h3>
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary via-accent to-secondary" />
          <div className="space-y-4 pl-12">
            {dreams.slice(0, 10).map((dream, index) => (
              <motion.div
                key={dream.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="relative cursor-pointer hover:bg-white/5 rounded-lg p-2 -ml-2 transition-colors"
                onClick={() => navigate(`/dream/${dream.id}`)}
              >
                <div className="absolute -left-10 w-4 h-4 rounded-full bg-primary border-2 border-black" />
                <p className="text-sm font-medium">{dream.title}</p>
                <p className="text-xs text-white/50">{format(new Date(dream.created_at), "MMM d, yyyy")}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Card>

      {/* Dream Selection Modal */}
      <AnimatePresence>
        {selectedArcForVideo && (
          <DreamSelectionModal
            title={selectedArcForVideo.name}
            subtitle={selectedArcForVideo.theme}
            color={selectedArcForVideo.color}
            dreams={selectedArcForVideo.dreams}
            userTier={userTier}
            onClose={() => setSelectedArcForVideo(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
