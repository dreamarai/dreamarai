import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmotionSlider } from "@/components/EmotionSlider";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Wand2, Tag, Mic, StopCircle, Image, Palette } from "lucide-react";
import { useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";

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
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [imageStyle, setImageStyle] = useState<"animated" | "real">("animated");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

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
    if (!description) {
      toast({
        title: "Missing description",
        description: "Please describe your dream first",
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

      // Auto-generate title if empty
      let finalTitle = title.trim();
      if (!finalTitle) {
        try {
          const { data: titleData, error: titleError } = await supabase.functions.invoke("generate-dream-title", {
            body: { dreamText: description },
          });
          
          if (!titleError && titleData?.title) {
            finalTitle = titleData.title;
          } else {
            // Fallback to date/time if title generation fails
            const now = new Date();
            finalTitle = now.toLocaleString('en-US', { 
              month: 'short', 
              day: 'numeric', 
              hour: 'numeric', 
              minute: '2-digit',
              hour12: true 
            });
          }
          setTitle(finalTitle);
        } catch (error) {
          // Fallback to date/time if title generation fails
          const now = new Date();
          finalTitle = now.toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
          });
          setTitle(finalTitle);
        }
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
          style: imageStyle,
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
          imageUrlOriginal: data.imageUrlOriginal,
          hasWatermark: data.hasWatermark,
          tier: data.tier,
          dreamText: description,
          emotion: emotion.toString(),
          tags: tagsArray,
          title: finalTitle,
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

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast({
        title: "Recording started",
        description: "Speak your dream clearly...",
      });
    } catch (error: any) {
      console.error("Error starting recording:", error);
      toast({
        title: "Microphone Error",
        description: "Could not access microphone. Please grant permission.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    try {
      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];

        const { data, error } = await supabase.functions.invoke("transcribe-audio", {
          body: { audio: base64Audio },
        });

        if (error) throw error;

        if (data.error) {
          toast({
            title: "Transcription Error",
            description: data.error,
            variant: "destructive",
          });
          return;
        }

        // Append transcribed text to description
        const newText = data.text;
        setDescription(prev => prev ? `${prev}\n\n${newText}` : newText);
        
        toast({
          title: "Transcription complete!",
          description: "Your voice has been converted to text",
        });
      };
    } catch (error: any) {
      console.error("Error transcribing audio:", error);
      toast({
        title: "Transcription Error",
        description: error.message || "Could not transcribe audio",
        variant: "destructive",
      });
    } finally {
      setIsTranscribing(false);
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
                <Label htmlFor="title">Dream Title (optional)</Label>
                <Input
                  id="title"
                  placeholder="Leave blank for AI-generated title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  AI will create a title if left blank, or we'll use the date & time
                </p>
              </div>

              <div className="flex flex-col items-center gap-4">
                <Button
                  type="button"
                  size="lg"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isTranscribing}
                  className={`
                    w-40 h-40 rounded-full shadow-2xl transition-all duration-300 ease-out
                    ${isRecording 
                      ? "bg-destructive hover:bg-destructive/90 scale-95 animate-pulse" 
                      : "bg-primary hover:bg-primary/90 hover:scale-105"
                    }
                    ${isTranscribing ? "opacity-50 cursor-not-allowed" : ""}
                  `}
                >
                  {isRecording ? (
                    <StopCircle className="w-16 h-16" />
                  ) : isTranscribing ? (
                    <Mic className="w-16 h-16 animate-pulse" />
                  ) : (
                    <Mic className="w-16 h-16" />
                  )}
                </Button>
                
                <p className="text-sm font-medium text-muted-foreground">
                  {isRecording 
                    ? "Recording... Tap to stop" 
                    : isTranscribing 
                    ? "Transcribing your dream..." 
                    : "Tap to record your dream"
                  }
                </p>
              </div>

              <div>
                <Label htmlFor="description">Dream Description</Label>
                <Textarea
                  id="description"
                  placeholder="Your recorded dream will appear here, or type manually..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 min-h-[200px]"
                />
              </div>

              <EmotionSlider value={emotion} onChange={setEmotion} />

              <div>
                <Label className="mb-3 block">Image Style</Label>
                <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-card/50">
                  <div className="flex items-center gap-3">
                    <Palette className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">
                        {imageStyle === "animated" ? "Animated" : "Real Photo"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {imageStyle === "animated" 
                          ? "Artistic, dreamy illustrations" 
                          : "Photorealistic images"}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={imageStyle === "real"}
                    onCheckedChange={(checked) => setImageStyle(checked ? "real" : "animated")}
                  />
                </div>
                {imageStyle === "real" && (
                  <div className="mt-2 p-3 bg-primary/10 border border-primary/20 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Image className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-foreground">
                        <strong>Tip:</strong> Real images work best when uploading faces or creating images with specific people
                      </p>
                    </div>
                  </div>
                )}
              </div>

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
