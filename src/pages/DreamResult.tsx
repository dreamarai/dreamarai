import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Share2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";

const DreamResult = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const dreamData = location.state as {
    imageUrl: string;
    hasWatermark: boolean;
    tier: string;
    dreamText: string;
    emotion: string;
    tags: string[];
    title: string;
  };

  if (!dreamData) {
    navigate("/journal");
    return null;
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to save dreams",
          variant: "destructive",
        });
        return;
      }

      const emotionMap: Record<number, string> = {
        0: "scary",
        25: "sad",
        50: "neutral",
        75: "calm",
        100: "happy",
      };

      const { error } = await supabase.from("dreams").insert({
        user_id: user.id,
        title: dreamData.title,
        description: dreamData.dreamText,
        emotion: emotionMap[parseInt(dreamData.emotion)],
        tags: dreamData.tags,
        ai_image_url: dreamData.imageUrl,
        has_watermark: dreamData.hasWatermark,
        is_public: false,
      });

      if (error) throw error;

      toast({
        title: "Dream saved!",
        description: "Your dream has been added to your journal",
      });
      
      navigate("/dreams");
    } catch (error) {
      console.error("Error saving dream:", error);
      toast({
        title: "Error",
        description: "Could not save dream",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleShare = () => {
    toast({
      title: "Coming soon!",
      description: "Dream sharing will be available in the next update",
    });
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = dreamData.imageUrl;
    link.download = `dream-${Date.now()}.png`;
    link.click();
  };

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button variant="ghost" onClick={() => navigate("/journal")} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            New Dream
          </Button>

          <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-border shadow-deep">
            <div className="relative">
              <img
                src={dreamData.imageUrl}
                alt="Generated dream"
                className="w-full aspect-square object-cover"
              />
              {dreamData.hasWatermark && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/10 backdrop-blur-[2px] pointer-events-none">
                  <span className="text-white/50 text-2xl font-bold tracking-wider">DREAMARAI</span>
                </div>
              )}
            </div>

            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-2xl font-bold mb-2">{dreamData.title}</h2>
                <p className="text-muted-foreground">{dreamData.dreamText}</p>
              </div>

              {dreamData.hasWatermark && (
                <Card className="p-4 bg-primary/10 border-primary/20">
                  <div className="flex items-start gap-3">
                    <Sparkles className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium mb-1">Free Tier Watermark</p>
                      <p className="text-xs text-muted-foreground">
                        Upgrade to Premium or Ultra to remove watermarks from your dream images
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              <div className="grid grid-cols-3 gap-3">
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-primary hover:bg-primary/90 shadow-glow"
                >
                  {saving ? "Saving..." : "Save to Log"}
                </Button>
                <Button onClick={handleShare} variant="outline">
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button onClick={handleDownload} variant="outline">
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default DreamResult;
