import { motion } from "framer-motion";
import { Globe, Compass } from "lucide-react";
import { Card } from "@/components/ui/card";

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
}

export const RecurringWorlds = ({ worlds }: RecurringWorldsProps) => {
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-3">
          <Globe className="h-7 w-7 text-accent" />
          Recurring Worlds
        </h2>
        <p className="text-white/60 text-sm">{worlds.length} worlds discovered</p>
      </div>

      <p className="text-white/70">
        These dreamscapes appear across multiple dreams. They form the backdrop of your subconscious adventures.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {worlds.map((world, index) => (
          <motion.div
            key={world.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="bg-white/5 border-white/10 overflow-hidden hover:border-accent/50 transition-colors group cursor-pointer">
              {/* World Image */}
              <div className="relative h-48">
                {world.thumbnail ? (
                  <img 
                    src={world.thumbnail} 
                    alt={world.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-accent/20 to-secondary/20 flex items-center justify-center">
                    <span className="text-6xl">🌍</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                
                {/* World Name Overlay */}
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <h3 className="font-bold text-2xl mb-1">The {world.name}</h3>
                  <p className="text-white/70">Visited {world.count} times</p>
                </div>
              </div>

              {/* Connected Dreams */}
              <div className="p-4 border-t border-white/10">
                <p className="text-xs text-white/50 mb-3">Dreams in this world:</p>
                <div className="space-y-2">
                  {world.dreams.slice(0, 3).map((dream) => (
                    <div 
                      key={dream.id}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.location.href = `/dream/${dream.id}`;
                      }}
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0">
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
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{dream.title}</p>
                        <p className="text-xs text-white/50">{dream.emotion || "Neutral"}</p>
                      </div>
                    </div>
                  ))}
                </div>
                {world.dreams.length > 3 && (
                  <p className="text-xs text-white/40 mt-2 text-center">
                    + {world.dreams.length - 3} more dreams
                  </p>
                )}
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Insight Card */}
      <Card className="bg-gradient-to-r from-cyan-500/20 to-teal-500/20 border-cyan-500/30 p-6 mt-8">
        <div className="flex items-start gap-4">
          <Compass className="h-8 w-8 text-cyan-400 flex-shrink-0" />
          <div>
            <h3 className="font-semibold mb-2">World Insight</h3>
            <p className="text-sm text-white/80">
              {worlds.length > 0 && (
                <>
                  You frequently visit <strong>The {worlds[0].name}</strong> in your dreams 
                  ({worlds[0].count} times). Recurring locations often symbolize emotional states 
                  or life situations. Consider what this place represents to you in waking life.
                </>
              )}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
