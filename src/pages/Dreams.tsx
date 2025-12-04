import { useEffect, useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DreamCard } from "@/components/DreamCard";
import { DreamFiltersSheet, DreamFilters } from "@/components/DreamFilters";
import { DreamSort, SortOption, getEmotionScore } from "@/components/DreamSort";
import { DreamCalendarFilter, DateFilter } from "@/components/DreamCalendarFilter";
import { motion } from "framer-motion";
import { ArrowLeft, Plus } from "lucide-react";

interface Dream {
  id: string;
  title: string;
  description: string;
  emotion?: string;
  tags?: string[];
  ai_image_url?: string;
  ai_video_url?: string;
  has_watermark?: boolean;
  created_at: string;
}

const Dreams = () => {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<DreamFilters>({ emotions: [], mediaType: "all" });
  const [dateFilter, setDateFilter] = useState<DateFilter>({ startDate: null, endDate: null, preset: null });
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read mood filter from URL on mount
  useEffect(() => {
    const moodParam = searchParams.get("mood");
    if (moodParam) {
      // Use lowercase to match filter values
      const validMoods = ["happy", "sad", "scary", "calm", "excited", "romantic"];
      const mood = moodParam.toLowerCase();
      if (validMoods.includes(mood)) {
        setFilters(prev => ({ ...prev, emotions: [mood] }));
      }
      // Clear the URL param after reading
      setSearchParams({});
    }
  }, []);

  useEffect(() => {
    fetchDreams();
  }, []);

  const fetchDreams = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      // First, quickly fetch metadata (no images)
      const { data, error } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, has_watermark, created_at, ai_video_url")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Set dreams immediately with placeholders
      const dreamsWithoutImages = (data || []).map(d => ({ ...d, ai_image_url: undefined }));
      setDreams(dreamsWithoutImages);
      setLoading(false);
      
      // Then progressively load images in batches
      if (data && data.length > 0) {
        await loadImagesProgressively(data.map(d => d.id));
      }
    } catch (error) {
      console.error("Error fetching dreams:", error);
      setLoading(false);
    }
  };

  const loadImagesProgressively = async (dreamIds: string[]) => {
    const batchSize = 4;
    
    for (let i = 0; i < dreamIds.length; i += batchSize) {
      const batchIds = dreamIds.slice(i, i + batchSize);
      
      const { data: imageData } = await supabase
        .from("dreams")
        .select("id, ai_image_url")
        .in("id", batchIds);
      
      if (imageData) {
        setDreams(prev => prev.map(dream => {
          const found = imageData.find(img => img.id === dream.id);
          return found ? { ...dream, ai_image_url: found.ai_image_url || undefined } : dream;
        }));
      }
      
      if (i + batchSize < dreamIds.length) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
  };

  // Filter and sort dreams
  const filteredDreams = useMemo(() => {
    let result = dreams.filter(dream => {
      // Emotion filter - case insensitive and partial match
      if (filters.emotions.length > 0) {
        const dreamEmotion = (dream.emotion || "").toLowerCase();
        const hasMatchingEmotion = filters.emotions.some(filterEmotion => {
          const filter = filterEmotion.toLowerCase();
          return dreamEmotion.includes(filter) || 
                 (filter === "scary" && (dreamEmotion.includes("fear") || dreamEmotion.includes("nightmare"))) ||
                 (filter === "happy" && dreamEmotion.includes("joy")) ||
                 (filter === "calm" && dreamEmotion.includes("peaceful")) ||
                 (filter === "romantic" && dreamEmotion.includes("love")) ||
                 (filter === "excited" && dreamEmotion.includes("wild"));
        });
        if (!hasMatchingEmotion) return false;
      }
      
      // Media type filter
      if (filters.mediaType === "video" && !dream.ai_video_url) {
        return false;
      }
      if (filters.mediaType === "image" && dream.ai_video_url) {
        return false;
      }

      // Date filter
      if (dateFilter.startDate && dateFilter.endDate) {
        const dreamDate = new Date(dream.created_at);
        if (dreamDate < dateFilter.startDate || dreamDate > dateFilter.endDate) {
          return false;
        }
      }
      
      return true;
    });

    // Sort dreams
    switch (sortBy) {
      case "oldest":
        result = [...result].sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        break;
      case "happy-to-scary":
        result = [...result].sort((a, b) => 
          getEmotionScore(a.emotion) - getEmotionScore(b.emotion)
        );
        break;
      case "scary-to-happy":
        result = [...result].sort((a, b) => 
          getEmotionScore(b.emotion) - getEmotionScore(a.emotion)
        );
        break;
      case "newest":
      default:
        // Already sorted by newest from DB
        break;
    }

    return result;
  }, [dreams, filters, dateFilter, sortBy]);

  const activeFilterCount = filters.emotions.length + (filters.mediaType !== "all" ? 1 : 0);
  const isDateFilterActive = dateFilter.startDate !== null;

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <Button variant="ghost" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
              {/* Row 1: Calendar, Sort, Filter */}
              <div className="flex gap-2 w-full sm:w-auto justify-center sm:justify-start">
                <div className="flex-1 sm:flex-none">
                  <DreamCalendarFilter 
                    filter={dateFilter}
                    onChange={setDateFilter}
                    isActive={isDateFilterActive}
                  />
                </div>
                <div className="flex-1 sm:flex-none">
                  <DreamSort value={sortBy} onChange={setSortBy} />
                </div>
                <div className="flex-1 sm:flex-none">
                  <DreamFiltersSheet 
                    filters={filters} 
                    onChange={setFilters} 
                    activeCount={activeFilterCount}
                  />
                </div>
              </div>
              {/* Row 2: New Dream button */}
              <Button
                onClick={() => navigate("/journal")}
                className="bg-primary hover:bg-primary/90 shadow-glow w-full sm:w-auto h-9"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Dream
              </Button>
            </div>
          </div>

          <h1 className="text-4xl font-bold mb-8">My Dream Journal</h1>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Loading dreams...</p>
            </div>
          ) : dreams.length === 0 ? (
            <Card className="p-12 text-center bg-card/80 backdrop-blur-sm border-border shadow-deep">
              <div className="max-w-md mx-auto space-y-4">
                <div className="text-6xl mb-4">💭</div>
                <h3 className="text-2xl font-bold">No dreams yet</h3>
                <p className="text-muted-foreground">
                  Start recording your dreams and watch them come to life with AI-generated visuals
                </p>
                <Button 
                  onClick={() => navigate("/journal")}
                  className="bg-primary hover:bg-primary/90 shadow-glow"
                >
                  Record Your First Dream
                </Button>
              </div>
            </Card>
          ) : filteredDreams.length === 0 ? (
            <Card className="p-12 text-center bg-card/80 backdrop-blur-sm border-border shadow-deep">
              <div className="max-w-md mx-auto space-y-4">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-bold">No matching dreams</h3>
                <p className="text-muted-foreground">
                  Try adjusting your filters to see more dreams
                </p>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setFilters({ emotions: [], mediaType: "all" });
                    setDateFilter({ startDate: null, endDate: null, preset: null });
                  }}
                >
                  Clear Filters
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
              {filteredDreams.map((dream) => (
                <DreamCard
                  key={dream.id}
                  dream={dream}
                  onClick={() => navigate(`/dream/${dream.id}`)}
                />
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Dreams;
