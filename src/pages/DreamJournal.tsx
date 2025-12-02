import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { EmotionSlider } from "@/components/EmotionSlider";
import { FaceSelector } from "@/components/FaceSelector";
import { DreamLoadingAnimation } from "@/components/DreamLoadingAnimation";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Wand2, Mic, StopCircle, Image, Palette, Users, Film } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct } from "@/lib/iap";
import { BOLT_ONS } from "@/lib/pricing";

const DreamJournal = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  const [description, setDescription] = useState("");
  const [emotion, setEmotion] = useState(50);
  const [generating, setGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [imageStyle, setImageStyle] = useState<"animated" | "real">("animated");
  const [insertFace, setInsertFace] = useState(false);
  const [selectedFaces, setSelectedFaces] = useState<string[]>([]);
  const [userTier, setUserTier] = useState<"free" | "premium" | "ultra">("free");
  const [faceFeatureUnlocked, setFaceFeatureUnlocked] = useState(false);
  const [hasPaidFace, setHasPaidFace] = useState(false); // One-time face payment for this session
  const [generateVideo, setGenerateVideo] = useState(false);
  const [videoLength, setVideoLength] = useState(5);
  const [videoFeatureUnlocked, setVideoFeatureUnlocked] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    checkUserTier();
    
    // Check for face payment success from URL
    const facePaid = searchParams.get("face_paid");
    if (facePaid === "true") {
      setHasPaidFace(true);
      setInsertFace(true);
      toast({
        title: "Face feature unlocked!",
        description: "You can now add faces to this dream",
      });
    }
  }, [searchParams]);

  const checkUserTier = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier, face_feature_unlocked, video_feature_unlocked")
        .eq("id", user.id)
        .single();

      if (profile) {
        setUserTier(profile.subscription_tier || "free");
        setFaceFeatureUnlocked(profile.face_feature_unlocked || false);
        setVideoFeatureUnlocked(profile.video_feature_unlocked || false);
      }
    } catch (error) {
      console.error("Error checking user tier:", error);
    }
  };

  const handleFaceToggle = async (checked: boolean) => {
    // Ultra tier gets free face insertion
    if (userTier === "ultra") {
      setInsertFace(checked);
      return;
    }
    
    // If already paid for this session or feature unlocked
    if (hasPaidFace || faceFeatureUnlocked) {
      setInsertFace(checked);
      return;
    }
    
    // Need to pay for face insertion
    if (checked) {
      toast({
        title: "Unlock Face Insertion",
        description: "Add faces to your dreams for £0.99",
      });

      try {
        if (isNative) {
          // Native in-app purchase
          const result = await purchaseProduct(isIOS ? "com.dreamarai.face.insertion" : "com.dreamarai.face.insertion");
          if (result) {
            setHasPaidFace(true);
            setInsertFace(true);
            toast({
              title: "Feature unlocked!",
              description: "You can now add faces to your dreams",
            });
          }
        } else {
          // Web Stripe checkout
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            navigate("/auth");
            return;
          }
          
          const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
            body: { 
              priceId: BOLT_ONS.faceInsertion.priceId,
              dreamId: "pending", // Will be created after payment
              boltOnType: "face_insertion",
            },
          });

          if (error) throw error;

          if (data?.url) {
            // Store current state and redirect
            sessionStorage.setItem("pendingDream", JSON.stringify({
              description,
              emotion,
              imageStyle,
              selectedFaces,
            }));
            window.location.href = data.url.replace("dream/pending", "journal") + "&face_paid=true";
          }
        }
      } catch (error) {
        console.error("Payment error:", error);
        toast({
          title: "Purchase failed",
          description: "Could not complete purchase",
          variant: "destructive",
        });
      }
    }
  };

  const handleVideoToggle = async (checked: boolean) => {
    const canAccessVideo = userTier === "ultra" || videoFeatureUnlocked;
    
    if (!canAccessVideo) {
      toast({
        title: "Unlock Video Generation",
        description: "Create 5-10 second dream videos for £1.99 (one-time use)",
      });

      try {
        if (isNative) {
          const result = await purchaseProduct("com.dreamarai.video.generation");
          if (result) {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              await supabase
                .from("profiles")
                .update({ video_feature_unlocked: true })
                .eq("id", user.id);
              
              setVideoFeatureUnlocked(true);
              setGenerateVideo(true);
              toast({
                title: "Video unlocked!",
                description: "You can now generate one video",
              });
            }
          }
        } else {
          toast({
            title: "Feature unavailable",
            description: "Video generation is only available via in-app purchase on mobile or Ultra subscription",
            variant: "destructive",
          });
        }
      } catch (error: any) {
        console.error("IAP error:", error);
        toast({
          title: "Purchase failed",
          description: "Could not complete purchase",
          variant: "destructive",
        });
      }
      return;
    }

    setGenerateVideo(checked);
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

    // Validate face selection if toggle is on
    if (insertFace && selectedFaces.length === 0) {
      toast({
        title: "No face selected",
        description: "Please select at least one face or turn off face insertion",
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

      // Auto-generate title
      let finalTitle = "";
      try {
        const { data: titleData, error: titleError } = await supabase.functions.invoke("generate-dream-title", {
          body: { dreamText: description },
        });
        
        if (!titleError && titleData?.title) {
          finalTitle = titleData.title;
        } else {
          const now = new Date();
          finalTitle = now.toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
          });
        }
      } catch (error) {
        const now = new Date();
        finalTitle = now.toLocaleString('en-US', { 
          month: 'short', 
          day: 'numeric', 
          hour: 'numeric', 
          minute: '2-digit',
          hour12: true 
        });
      }

      // Auto-generate tags
      let tagsArray: string[] = [];
      try {
        const { data: tagsData, error: tagsError } = await supabase.functions.invoke("suggest-tags", {
          body: { dreamText: description },
        });
        
        if (!tagsError && tagsData?.tags) {
          tagsArray = tagsData.tags;
        }
      } catch (error) {
        console.error("Error generating tags:", error);
      }

      // Get face URLs if faces are selected
      let faceUrls: string[] = [];
      if (insertFace && selectedFaces.length > 0) {
        const { data: facesData } = await supabase
          .from("user_faces")
          .select("face_image_url")
          .in("id", selectedFaces);
        
        if (facesData) {
          faceUrls = facesData.map(f => f.face_image_url);
        }
      }

      const { data, error } = await supabase.functions.invoke("generate-dream-image", {
        body: {
          dreamText: description,
          emotion: emotion.toString(),
          tags: tagsArray,
          userId: user.id,
          style: imageStyle,
          faceUrls: faceUrls.length > 0 ? faceUrls : undefined,
          hasPaidFace: hasPaidFace, // Pass face payment status
          generateVideo: generateVideo,
          videoLength: generateVideo ? videoLength : undefined,
        },
      });

      // Reset video consumable if used
      if (generateVideo && videoFeatureUnlocked && userTier !== "ultra") {
        await supabase
          .from("profiles")
          .update({ video_feature_unlocked: false })
          .eq("id", user.id);
        setVideoFeatureUnlocked(false);
        setGenerateVideo(false);
      }

      if (error) {
        if (error.message?.includes("429") || data?.error === "Generation limit reached") {
          toast({
            title: "You're out of free dream captures! 🌙",
            description: "Upgrade to Premium (15/week) or Ultra (unlimited) to keep capturing your dreams. Or grab individual images for £0.99 each!",
            variant: "destructive",
          });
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

      navigate("/dream-result", {
        state: {
          imageUrl: data.imageUrl,
          imageUrlOriginal: data.imageUrlOriginal,
          videoUrl: data.videoUrl,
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


  const startRecording = async () => {
    try {
      // Haptic feedback on start
      if (isNative) {
        await Haptics.impact({ style: ImpactStyle.Medium });
      }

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

  const stopRecording = async () => {
    if (mediaRecorderRef.current && isRecording) {
      // Haptic feedback on stop
      if (isNative) {
        await Haptics.impact({ style: ImpactStyle.Light });
      }
      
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
    <>
      {generating && <DreamLoadingAnimation />}
      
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

            <div className="space-y-6">
              <div className="flex flex-col items-center gap-6">
                <div className="relative">
                  {/* Outer pulsating glow rings */}
                  <div className="absolute inset-0 rounded-full bg-primary/30 animate-[pulse_2s_ease-in-out_infinite] blur-2xl scale-150" />
                  <div className="absolute inset-0 rounded-full bg-primary/20 animate-[pulse_2.5s_ease-in-out_infinite] blur-xl scale-125" />
                  
                  {/* Button container with 3D effect */}
                  <div className="relative">
                    <Button
                      type="button"
                      size="lg"
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isTranscribing}
                      className={`
                        relative w-44 h-44 rounded-full transition-all duration-300 ease-out
                        shadow-[0_8px_0_hsl(var(--primary)/0.5),0_15px_30px_hsl(var(--primary)/0.4)]
                        active:shadow-[0_4px_0_hsl(var(--primary)/0.5),0_8px_15px_hsl(var(--primary)/0.4)]
                        active:translate-y-1
                        ${isRecording 
                          ? "bg-gradient-to-br from-destructive via-destructive to-destructive/80 shadow-[0_8px_0_hsl(0_75%_45%),0_15px_40px_rgba(239,68,68,0.6)] hover:shadow-[0_10px_0_hsl(0_75%_45%),0_20px_50px_rgba(239,68,68,0.7)]" 
                          : "bg-gradient-to-br from-primary via-primary to-primary/80 hover:shadow-[0_10px_0_hsl(var(--primary)/0.6),0_20px_40px_hsl(var(--primary)/0.5)] hover:scale-105"
                        }
                        ${isTranscribing ? "opacity-50 cursor-not-allowed" : ""}
                        before:absolute before:inset-0 before:rounded-full before:bg-gradient-to-t before:from-transparent before:to-white/20
                      `}
                    >
                      <span className="relative z-10 drop-shadow-lg">
                        {isRecording ? (
                          <StopCircle className="w-20 h-20 animate-pulse" />
                        ) : isTranscribing ? (
                          <Mic className="w-20 h-20 animate-pulse" />
                        ) : (
                          <Mic className="w-20 h-20" />
                        )}
                      </span>
                    </Button>
                  </div>
                </div>
                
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

              <div className="space-y-4">
                <Label className="mb-3 block">Insert Face</Label>
                <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-card/50">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">
                        Add faces to your dream
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {userTier === "ultra" 
                          ? "Free with Ultra"
                          : hasPaidFace || faceFeatureUnlocked
                          ? "Include specific people"
                          : "£0.99 per image"}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={insertFace}
                    onCheckedChange={handleFaceToggle}
                  />
                </div>
                
                {insertFace && (userTier === "ultra" || hasPaidFace || faceFeatureUnlocked) && (
                  <div className="mt-4">
                    <FaceSelector 
                      selectedFaces={selectedFaces}
                      onFacesChange={setSelectedFaces}
                    />
                  </div>
                )}

                <Label className="mb-3 block mt-4">Generate Video</Label>
                <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-card/50">
                  <div className="flex items-center gap-3">
                    <Film className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">
                        Create animated video
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {userTier === "ultra" 
                          ? "5-10 second dream videos"
                          : videoFeatureUnlocked
                          ? "One-time use available"
                          : "£1.99 per video (Ultra unlimited)"}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={generateVideo}
                    onCheckedChange={handleVideoToggle}
                    disabled={userTier !== "ultra" && !videoFeatureUnlocked}
                    className={(userTier !== "ultra" && !videoFeatureUnlocked) ? "opacity-50" : ""}
                  />
                </div>
                
                {generateVideo && (userTier === "ultra" || videoFeatureUnlocked) && (
                  <div className="mt-4 p-4 border border-border rounded-lg bg-card/50">
                    <Label htmlFor="video-length" className="mb-2 block">
                      Video Length: {videoLength} seconds
                    </Label>
                    <input
                      id="video-length"
                      type="range"
                      min="5"
                      max="10"
                      step="1"
                      value={videoLength}
                      onChange={(e) => setVideoLength(Number(e.target.value))}
                      className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>5s</span>
                      <span>10s</span>
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="button"
                onClick={handleGenerateImage}
                disabled={generating}
                className="w-full bg-primary hover:bg-primary/90 shadow-glow"
              >
                <Wand2 className="mr-2 h-4 w-4" />
                {generating ? "Generating..." : "Generate Dream Image"}
              </Button>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
    </>
  );
};

export default DreamJournal;
