import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Users, Eye, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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

interface RecurringCharactersProps {
  characters: RecurringElement[];
}

export const RecurringCharacters = ({ characters }: RecurringCharactersProps) => {
  const navigate = useNavigate();

  if (characters.length === 0) {
    return (
      <div className="text-center py-16">
        <Users className="h-16 w-16 text-white/20 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Characters Yet</h3>
        <p className="text-white/60 max-w-md mx-auto mb-4">
          Add your face in Profile settings to see yourself as a recurring character across your dreams!
        </p>
        <Button 
          variant="outline" 
          className="border-primary text-primary hover:bg-primary/10"
          onClick={() => navigate("/profile")}
        >
          <Users className="h-4 w-4 mr-2" />
          Add Your Face
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-3">
          <Users className="h-7 w-7 text-primary" />
          Recurring Characters
        </h2>
        <p className="text-white/60 text-sm">{characters.length} characters detected</p>
      </div>

      <p className="text-white/70">
        These beings appear across multiple dreams. They might hold special significance in your subconscious.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {characters.map((character, index) => (
          <motion.div
            key={(character as any).key ?? `${character.name}-${index}`}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card className="bg-white/5 border-white/10 overflow-hidden hover:border-primary/50 transition-colors group cursor-pointer">
              {/* Character Avatar */}
              <div className="aspect-square relative">
                {character.thumbnail ? (
                  <img 
                    src={character.thumbnail} 
                    alt={character.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <span className="text-5xl">👤</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <p className="text-sm text-white/80 font-medium">{character.count} dreams</p>
                </div>
              </div>

              {/* Character Dreams */}
              <div className="p-4 border-t border-white/10">
                <p className="text-xs text-white/50 mb-2">Appears in:</p>
                <div className="flex gap-2 overflow-x-auto">
                  {character.dreams.slice(0, 3).map((dream) => (
                    <div 
                      key={dream.id}
                      className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/dream/${dream.id}`);
                      }}
                    >
                      {dream.ai_image_url ? (
                        <img 
                          src={dream.ai_image_url} 
                          alt={dream.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-white/10 flex items-center justify-center text-xs">
                          🌙
                        </div>
                      )}
                    </div>
                  ))}
                  {character.dreams.length > 3 && (
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-xs text-white/60">
                      +{character.dreams.length - 3}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Insight Card */}
      <Card className="bg-gradient-to-r from-violet-500/20 to-purple-500/20 border-violet-500/30 p-6 mt-8">
        <div className="flex items-start gap-4">
          <Sparkles className="h-8 w-8 text-violet-400 flex-shrink-0" />
          <div>
            <h3 className="font-semibold mb-2">Your Dream Presence</h3>
            <p className="text-sm text-white/80">
              {characters.length > 0 && characters[0].count > 0 ? (
                <>
                  <strong>{characters[0].name}</strong> appears in {characters[0].count} dreams where you've inserted your face. 
                  Seeing yourself in your dreams can help with lucid dreaming and self-awareness. 
                  Keep inserting your face to track your dream appearances!
                </>
              ) : (
                <>
                  You haven't inserted your face in any dreams yet. 
                  Use the face insertion feature when generating dream images to see yourself in your dreams!
                </>
              )}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
