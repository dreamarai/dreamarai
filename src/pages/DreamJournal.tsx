import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmotionSlider } from "@/components/EmotionSlider";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Wand2, Tag } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const DreamJournal = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [emotion, setEmotion] = useState(50);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [suggestingTags, setSuggestingTags] = useState(false);

  const handleSaveOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title || !description) {
      toast({
        title: "Missing information",
        description: "Please provide a title and description for your dream",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const emotionMap: Record<number, string> = {
        0: "scary",
        25: "sad",
        50: "neutral",
        75: "calm",
        100: "happy",
      };

      const tagsArray = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      const { error } = await supabase.from("dreams").insert({
        user_id: user.id,
        title,
        description,
        emotion: emotionMap[emotion],
        tags: tagsArray,
      });

      if (error) throw error;

      toast({
        title: "Dream saved!",
        description: "Your dream has been added to your journal",
      });

      setTitle("");
      setDescription("");
      setTags("");
      setEmotion(50);
      navigate("/dreams");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!title || !description) {
      toast({
        title: "Missing information",
        description: "Please provide a title and description first",
        variant: "destructive",
      });
      return;
    }

    setGenerating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const tagsArray = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      const { data, error } = await supabase.functions.invoke("generate-dream-image", {
        body: {
          dreamText: description,
          emotion: emotion.toString(),
          tags: tagsArray,
          userId: user.id,
        },
      });

      if (error) {
        // Check if it's a generation limit error (429)
        if (error.message?.includes("429") || data?.error === "Generation limit reached") {
          toast({
            title: "You're out of free dream captures! 🌙",
            description: "Upgrade to Premium (15/week) or Ultra (unlimited) to keep capturing your dreams. Or grab individual images for £0.99 each!",
            variant: "destructive",
          });
          // Navigate after showing toast
          setTimeout(() => navigate("/subscriptions"), 2000);
          return;
        }
        throw error;
      }

      if (data.error) {
        toast({
          title: "Generation Error",
          description: data.message || data.error,
          variant: "destructive",
        });
        return;
      }

      // Navigate to result page with the generated image
      navigate("/dream-result", {
        state: {
          imageUrl: data.imageUrl,
          hasWatermark: data.hasWatermark,
          tier: data.tier,
          dreamText: description,
          emotion: emotion.toString(),
          tags: tagsArray,
          title,
        },
      });
    } catch (error: any) {
      console.error("Error generating dream image:", error);
      toast({
        title: "Error",
        description: error.message || "Could not generate dream image",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSuggestTags = async () => {
    if (!description) {
      toast({
        title: "Missing description",
        description: "Please write your dream description first",
        variant: "destructive",
      });
      return;
    }

    setSuggestingTags(true);
    try {
      const { data, error } = await supabase.functions.invoke("suggest-tags", {
        body: { dreamText: description },
      });

      if (error) throw error;

      if (data.error) {
        toast({
          title: "Error",
          description: data.error,
          variant: "destructive",
        });
        return;
      }

      setTags(data.tags.join(", "));
      toast({
        title: "Tags suggested!",
        description: "Feel free to edit or add more",
      });
    } catch (error: any) {
      console.error("Error suggesting tags:", error);
      toast({
        title: "Error",
        description: error.message || "Could not suggest tags",
        variant: "destructive",
      });
    } finally {
      setSuggestingTags(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button variant="ghost" onClick={() => navigate("/")} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <Card className="p-6 bg-card/80 backdrop-blur-sm border-border shadow-deep">
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="h-6 w-6 text-primary" />
              <h1 className="text-3xl font-bold">Record Your Dream</h1>
            </div>

            <form onSubmit={handleSaveOnly} className="space-y-6">
              <div>
                <Label htmlFor="title">Dream Title</Label>
                <Input
                  id="title"
                  placeholder="Give your dream a title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="description">Dream Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe your dream in detail..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 min-h-[200px]"
                />
              </div>

              <EmotionSlider value={emotion} onChange={setEmotion} />

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label htmlFor="tags">Tags (comma-separated)</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleSuggestTags}
                    disabled={suggestingTags || !description}
                  >
                    <Tag className="mr-2 h-4 w-4" />
                    {suggestingTags ? "Suggesting..." : "AI Suggest"}
                  </Button>
                </div>
                <Input
                  id="tags"
                  placeholder="e.g., flying, ocean, adventure"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={handleGenerateImage}
                  disabled={generating || loading}
                  className="flex-1 bg-primary hover:bg-primary/90 shadow-glow"
                >
                  <Wand2 className="mr-2 h-4 w-4" />
                  {generating ? "Generating..." : "Generate Dream Image"}
                </Button>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={loading || generating}
                >
                  {loading ? "Saving..." : "Save Only"}
                </Button>
              </div>
            </form>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default DreamJournal;
