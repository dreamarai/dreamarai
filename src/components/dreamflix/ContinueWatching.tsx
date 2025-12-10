import { motion } from "framer-motion";
import { Play, Plus, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

interface ContinueWatchingProps {
  dreams: Dream[];
  onWatch: (dream: Dream) => void;
  onGenerate: () => void;
}

export const ContinueWatching = ({ dreams, onWatch, onGenerate }: ContinueWatchingProps) => {
  const recentDreams = dreams.slice(0, 5);
  const latestDream = dreams[0];

  if (dreams.length === 0) {
    return (
      <section>
        <h2 className="text-xl font-semibold mb-4">Continue Your Dream Tonight</h2>
        <Card className="bg-white/5 border-white/10 p-8 text-center">
          <p className="text-white/60 mb-4">No dreams recorded yet. Start your DreamFlix journey!</p>
          <Button onClick={() => window.location.href = "/journal"} className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" />
            Record Your First Dream
          </Button>
        </Card>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      {/* Hero - Continue Your Dream */}
      {latestDream && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative rounded-2xl overflow-hidden"
        >
          {/* Background Image */}
          <div className="absolute inset-0">
            {latestDream.ai_image_url ? (
              <img 
                src={latestDream.ai_image_url} 
                alt={latestDream.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/30 to-accent/30" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-transparent" />
          </div>

          {/* Content */}
          <div className="relative p-8 md:p-12 min-h-[300px] md:min-h-[400px] flex flex-col justify-end">
            <div className="max-w-xl">
              <p className="text-primary text-sm font-medium mb-2 tracking-wider uppercase">
                Continue Your Dream Tonight
              </p>
              <h2 className="text-3xl md:text-4xl font-bold mb-3">{latestDream.title}</h2>
              <p className="text-white/70 text-sm md:text-base line-clamp-2 mb-4">
                {latestDream.description.slice(0, 150)}...
              </p>
              <div className="flex items-center gap-2 text-white/50 text-sm mb-6">
                <Clock className="h-4 w-4" />
                <span>{format(new Date(latestDream.created_at), "MMM d, yyyy")}</span>
                {latestDream.tags && latestDream.tags.length > 0 && (
                  <>
                    <span className="mx-2">•</span>
                    <span>{latestDream.tags.slice(0, 3).join(", ")}</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                {latestDream.ai_video_url ? (
                  <Button 
                    size="lg" 
                    onClick={() => onWatch(latestDream)}
                    className="bg-white text-black hover:bg-white/90"
                  >
                    <Play className="h-5 w-5 mr-2 fill-current" />
                    Watch Recap
                  </Button>
                ) : (
                  <Button 
                    size="lg" 
                    onClick={onGenerate}
                    className="bg-primary hover:bg-primary/90"
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    Generate Episode
                  </Button>
                )}
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="border-white/30 text-white hover:bg-white/10"
                  onClick={() => window.location.href = `/dream/${latestDream.id}`}
                >
                  View Details
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Previously On */}
      {recentDreams.length > 1 && (
        <div>
          <h3 className="text-lg font-semibold mb-4 text-white/90">Previously on Your Dream Series</h3>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {recentDreams.slice(1).map((dream, index) => (
              <motion.div
                key={dream.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex-shrink-0 w-64 cursor-pointer group"
                onClick={() => onWatch(dream)}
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
                        <span className="text-3xl">🌙</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="bg-white/20 backdrop-blur-sm rounded-full p-3">
                        <Play className="h-6 w-6 text-white fill-white" />
                      </div>
                    </div>
                    {dream.ai_video_url && (
                      <div className="absolute top-2 right-2 bg-primary/80 px-2 py-0.5 rounded text-xs">
                        Video
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h4 className="font-medium text-sm truncate">{dream.title}</h4>
                    <p className="text-xs text-white/50">{format(new Date(dream.created_at), "MMM d")}</p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
