import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { EmotionSlider } from "@/components/EmotionSlider";
import { FaceSelector } from "@/components/FaceSelector";
import { DreamLoadingAnimation } from "@/components/DreamLoadingAnimation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Wand2, Mic, StopCircle, Image, Palette, Users, Zap } from "lucide-react";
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
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  
  // Check for pre-populated data from recreate
  const recreateData = location.state as {
    description?: string;
    emotion?: number;
    imageStyle?: "animated" | "real";
  } | null;
  
  const [description, setDescription] = useState(recreateData?.description || "");
  const [emotion, setEmotion] = useState(recreateData?.emotion || 50);
  const [generating, setGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [imageStyle, setImageStyle] = useState<"animated" | "real">(recreateData?.imageStyle || "animated");
  const [insertFace, setInsertFace] = useState(false);
  const [selectedFaces, setSelectedFaces] = useState<string[]>([]);
  const [userTier, setUserTier] = useState<"free" | "premium" | "ultra">("free");
  const [faceFeatureUnlocked, setFaceFeatureUnlocked] = useState(false);
  const [hasPaidFace, setHasPaidFace] = useState(false);
  const [showBuyExtraDream, setShowBuyExtraDream] = useState(false);
  const [buyingExtraDream, setBuyingExtraDream] = useState(false);
  const [hasExtraDreamCredit, setHasExtraDreamCredit] = useState(false);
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

    // Check for extra dream purchase success
    const extraDreamPurchased = searchParams.get("extra_dream_purchased");
    if (extraDreamPurchased === "true") {
      // Restore pending dream data
      const pendingDream = sessionStorage.getItem("pendingDream");
      if (pendingDream) {
        try {
          const data = JSON.parse(pendingDream);
          if (data.description) setDescription(data.description);
          if (data.emotion) setEmotion(data.emotion);
          if (data.imageStyle) setImageStyle(data.imageStyle);
          if (data.selectedFaces) setSelectedFaces(data.selectedFaces);
          if (data.insertFace) setInsertFace(data.insertFace);
          sessionStorage.removeItem("pendingDream");
        } catch (e) {
          console.error("Error restoring pending dream:", e);
        }
      }
      toast({
        title: "Extra dream purchased! 🌙",
        description: "Click 'Generate Dream Image' to create your dream",
      });
      setHasExtraDreamCredit(true);
    }
  }, [searchParams]);

  const checkUserTier = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier, face_feature_unlocked")
        .eq("id", user.id)
        .single();

      if (profile) {
        setUserTier(profile.subscription_tier || "free");
        setFaceFeatureUnlocked(profile.face_feature_unlocked || false);
      }
    } catch (error) {
      console.error("Error checking user tier:", error);
    }
  };

  const handleBuyExtraDream = async () => {
    setBuyingExtraDream(true);
    try {
      if (isNative) {
        // Native in-app purchase
        const result = await purchaseProduct(isIOS ? "com.dreamarai.extra.dream" : "com.dreamarai.extra.dream");
        if (result) {
          setShowBuyExtraDream(false);
          toast({
            title: "Extra dream purchased!",
            description: "Generating your dream now...",
          });
          // Retry generation
          handleGenerateImage();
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
            priceId: BOLT_ONS.additionalDream.priceId,
            dreamId: "extra",
            boltOnType: "extra_dream",
          },
        });

        if (error) throw error;

        if (data?.url) {
          // Store current dream state for after payment
          sessionStorage.setItem("pendingDream", JSON.stringify({
            description,
            emotion,
            imageStyle,
            selectedFaces,
            insertFace,
          }));
          window.location.href = data.url;
        }
      }
    } catch (error) {
      console.error("Payment error:", error);
      toast({
        title: "Purchase failed",
        description: "Could not complete purchase",
        variant: "destructive",
      });
    } finally {
      setBuyingExtraDream(false);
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

      // Generate title and tags in parallel with timeout - don't let these block image generation
      const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> =>
        Promise.race([
          promise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))
        ]);

      const [titleResult, tagsResult] = await Promise.all([
        withTimeout(
          supabase.functions.invoke("generate-dream-title", {
            body: { dreamText: description.substring(0, 500) }, // Limit description length
          }),
          10000 // 10 second timeout for title
        ).catch(() => null),
        withTimeout(
          supabase.functions.invoke("suggest-tags", {
            body: { dreamText: description.substring(0, 500) }, // Limit description length
          }),
          10000 // 10 second timeout for tags
        ).catch(() => null),
      ]);

      // Process title result
      let finalTitle = "";
      if (titleResult?.data?.title) {
        finalTitle = titleResult.data.title;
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

      // Process tags result
      const tagsArray: string[] = tagsResult?.data?.tags || [];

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

      // Use longer timeout for face-based generation (up to 3 minutes)
      const timeoutMs = faceUrls.length > 0 ? 180000 : 60000;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-dream-image`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`,
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            dreamText: description,
            emotion: emotion.toString(),
            tags: tagsArray,
            style: imageStyle,
            faceUrls: faceUrls.length > 0 ? faceUrls : undefined,
            hasPaidFace: hasPaidFace,
            hasExtraDreamCredit: hasExtraDreamCredit,
          }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      // Clear extra dream credit after use (whether successful or not for limit)
      if (hasExtraDreamCredit) {
        setHasExtraDreamCredit(false);
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 429 || errorData?.error === "Generation limit reached") {
          // Show buy extra dream option for free/premium users
          setShowBuyExtraDream(true);
          setGenerating(false);
          return;
        }
        throw new Error(errorData?.error || `Request failed with status ${response.status}`);
      }

      const data = await response.json();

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
      {generating && <DreamLoadingAnimation hasFaces={insertFace && selectedFaces.length > 0} />}
      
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

      {/* Buy Extra Dream Dialog */}
      <Dialog open={showBuyExtraDream} onOpenChange={setShowBuyExtraDream}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Out of Dreams This Week
            </DialogTitle>
            <DialogDescription>
              You've used all your dream generations. Get an extra dream now or upgrade your plan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Button 
              onClick={handleBuyExtraDream}
              disabled={buyingExtraDream}
              className="w-full bg-primary hover:bg-primary/90"
            >
              <Zap className="mr-2 h-4 w-4" />
              {buyingExtraDream ? "Processing..." : "Buy Extra Dream - £0.24"}
            </Button>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowBuyExtraDream(false);
                navigate("/subscriptions");
              }}
              className="w-full"
            >
              View Subscription Plans
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DreamJournal;
