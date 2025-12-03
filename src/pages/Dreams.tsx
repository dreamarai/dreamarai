import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DreamCard } from "@/components/DreamCard";
import { motion } from "framer-motion";
import { ArrowLeft, Plus, Calendar, Filter } from "lucide-react";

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
  const navigate = useNavigate();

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

      // Only fetch essential fields for grid - NOT the huge ai_image_url
      const { data, error } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, has_watermark, created_at, ai_video_url")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDreams(data || []);
    } catch (error) {
      console.error("Error fetching dreams:", error);
    } finally {
      setLoading(false);
    }
  };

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
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <Button variant="outline" size="sm">
                <Calendar className="h-4 w-4 mr-2" />
                Calendar
              </Button>
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
              <Button
                onClick={() => navigate("/journal")}
                className="bg-primary hover:bg-primary/90 shadow-glow w-full sm:w-auto"
              >
                <Plus className="mr-2 h-4 w-4" />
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
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
              {dreams.map((dream) => (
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
