import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { EmotionSlider } from "@/components/EmotionSlider";
import { FaceSelector } from "@/components/FaceSelector";
import { DreamDetailMeter } from "@/components/DreamDetailMeter";
import { DreamLoadingAnimation } from "@/components/DreamLoadingAnimation";
import { VideoAdOverlay } from "@/components/VideoAdOverlay";
import { DreamStreak } from "@/components/DreamStreak";
import { BannerAd } from "@/components/BannerAd";
import { ImagePackPurchase } from "@/components/ImagePackPurchase";
import { ExternalCheckoutFallbackDialog } from "@/components/ExternalCheckoutFallbackDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Wand2, Image, Palette, Users, Zap, Flame, Gift, Loader2 } from "lucide-react";
import { MetallicRecordButton } from "@/components/MetallicRecordButton";
import { useState, useRef, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunctionWithRetry } from "@/lib/invokeWithRetry";
import { navigateToExternal } from "@/lib/navigateToExternal";
import { Switch } from "@/components/ui/switch";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { usePlatform } from "@/hooks/usePlatform";
import { VoiceRecorder } from 'capacitor-voice-recorder';
import { purchaseProduct } from "@/lib/iap";
import { BOLT_ONS, FACE_PACKS, SUBSCRIPTION_TIERS } from "@/lib/pricing";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDreamAnalytics } from "@/hooks/useDreamAnalytics";
import { useRef as useRefForTime } from "react";
import { triggerPurchaseConfetti } from "@/lib/confetti";
import {
  calculateWordCount,
  estimateDreamDuration,
  extractCharactersCount,
  extractLocationsCount,
  extractObjectsCount,
  detectDreamTypes,
  calculateSentimentScore,
  getCurrentLogTime
} from "@/lib/dreamMetrics";

interface GenerationResult {
  imageUrl: string;
  imageUrlOriginal?: string;
  videoUrl?: string;
  hasWatermark: boolean;
  tier: string;
  tags: string[];
  title: string;
  hasFace: boolean;
  faceId?: string;
}

const DreamJournal = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { isNative, isIOS, platform } = usePlatform();
  const { trackDreamCreated, trackImageGenerated, trackGeneration, trackBoltOn } = useDreamAnalytics();
  
  // Check for pre-populated data from recreate or retry
  const recreateData = location.state as {
    description?: string;
    emotion?: number;
    imageStyle?: "animated" | "cartoon" | "real";
    selectedFaces?: string[];
    retryFromFailed?: boolean;
  } | null;
  
  const [description, setDescription] = useState(recreateData?.description || "");
  const [emotion, setEmotion] = useState(recreateData?.emotion || 50);
  const [generating, setGenerating] = useState(false);
  const [showVideoAd, setShowVideoAd] = useState(false);
  const [generationComplete, setGenerationComplete] = useState(false);
  const [generationResult, setGenerationResult] = useState<GenerationResult | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micPermissionOpen, setMicPermissionOpen] = useState(false);
  const [micPermissionMessage, setMicPermissionMessage] = useState<string | null>(null);
  const [imageStyle, setImageStyle] = useState<"animated" | "cartoon" | "real">(recreateData?.imageStyle || "animated");
  const [insertFace, setInsertFace] = useState((recreateData?.selectedFaces?.length || 0) > 0);
  const [selectedFaces, setSelectedFaces] = useState<string[]>(recreateData?.selectedFaces || []);
  const [userTier, setUserTier] = useState<"free" | "premium" | "ultra">("free");
  const [faceFeatureUnlocked, setFaceFeatureUnlocked] = useState(false);
  const [facePackExpiresAt, setFacePackExpiresAt] = useState<string | null>(null);
  const [hasPaidFace, setHasPaidFace] = useState(false);
  const [showBuyExtraDream, setShowBuyExtraDream] = useState(false);
  const [showBuyMoreFaces, setShowBuyMoreFaces] = useState(false);
  const [isCreatingFaceCheckout, setIsCreatingFaceCheckout] = useState(false);
  const [selectedFacePack, setSelectedFacePack] = useState<string>("");
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutHelpOpen, setCheckoutHelpOpen] = useState(false);
  const [showFaceDecisionModal, setShowFaceDecisionModal] = useState(false);
  const [pendingGeneration, setPendingGeneration] = useState(false);
  const [streakData, setStreakData] = useState({
    streakCount: 0,
    streakFaceInsertions: 0,
    lastDreamDate: null as string | null,
  });
  const [dailyFaceInsertionsUsed, setDailyFaceInsertionsUsed] = useState(0);
  const [lastFaceInsertionDate, setLastFaceInsertionDate] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const generateButtonRef = useRef<HTMLButtonElement>(null);
  
  // Check if microphone permission was already granted (stored in localStorage)
  const micPermissionGranted = useRef(localStorage.getItem('micPermissionGranted') === 'true');

  useEffect(() => {
    checkUserTier();
    
    // Show toast if retrying from a failed dream
    if (recreateData?.retryFromFailed) {
      toast({
        title: "Dream restored",
        description: "Your inputs have been loaded. Try generating again!",
      });
    }
    
    // Restore pending dream data from sessionStorage (after returning from Stripe)
    const pendingDream = sessionStorage.getItem("pendingDream");
    if (pendingDream) {
      try {
        const data = JSON.parse(pendingDream);
        if (data.description) setDescription(data.description);
        if (data.emotion !== undefined) setEmotion(data.emotion);
        if (data.imageStyle) setImageStyle(data.imageStyle);
        if (data.selectedFaces) setSelectedFaces(data.selectedFaces);
        sessionStorage.removeItem("pendingDream");
        toast({
          title: "Dream restored",
          description: "Your dream data has been restored. Continue where you left off!",
        });
      } catch (e) {
        console.error("Failed to restore pending dream:", e);
        sessionStorage.removeItem("pendingDream");
      }
    }
    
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

    // Check for image pack purchase success
    const imagePackSuccess = searchParams.get("image_pack_success");
    const imagesAdded = searchParams.get("images");
    if (imagePackSuccess === "true" && imagesAdded) {
      handleImagePackSuccess(parseInt(imagesAdded, 10));
      // Clear URL params
      window.history.replaceState({}, '', '/journal');
    }

    // Cleanup on unmount - reset any loading states
    return () => {
      setGenerating(false);
      setShowVideoAd(false);
      setGenerationComplete(false);
    };
  }, [searchParams]);

  const handleImagePackSuccess = async (imageCount: number) => {
    try {
      // Try to refresh the session first in case it expired during checkout
      const { data: sessionData, error: sessionError } = await supabase.auth.refreshSession();
      
      let user = sessionData?.user;
      
      // If refresh failed, try getting current user
      if (!user || sessionError) {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        user = currentUser;
      }
      
      if (!user) {
        // Session completely lost - the webhook should handle this
        toast({
          title: "Payment received!",
          description: "Your images will be credited shortly. Please log in again to see them.",
          duration: 8000,
        });
        return;
      }

      // Fetch current extra images and add the purchased amount
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      const currentExtra = ((profile as any)?.extra_images as number) || 0;
      await supabase
        .from("profiles")
        .update({ extra_images: currentExtra + imageCount } as any)
        .eq("id", user.id);

      triggerPurchaseConfetti();

      toast({
        title: "Images Added! 🎨",
        description: `${imageCount} dream images added to your account`,
        duration: 5000,
      });
    } catch (error) {
      console.error("Error updating image count:", error);
      // Still show a success message since payment went through
      toast({
        title: "Payment received!",
        description: "Your images will be credited shortly via our system.",
        duration: 8000,
      });
    }
  };

  const checkUserTier = async (): Promise<{ hasActiveFacePack: boolean } | null> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "subscription_tier, face_feature_unlocked, face_pack_expires_at, dream_streak_count, streak_face_insertions, last_dream_date, daily_face_insertions_used, last_face_insertion_date"
        )
        .eq("id", user.id)
        .single();

      if (profile) {
        const expiresAt = profile.face_pack_expires_at;
        const hasActivePack = !!expiresAt && new Date(expiresAt) > new Date();

        setUserTier(profile.subscription_tier || "free");
        setFacePackExpiresAt(hasActivePack ? expiresAt : null);
        setFaceFeatureUnlocked(Boolean(profile.face_feature_unlocked) || hasActivePack);

        // Check if daily face insertions should reset (new day)
        const today = new Date().toISOString().split("T")[0];
        const lastInsertDate = profile.last_face_insertion_date;

        if (lastInsertDate !== today) {
          // It's a new day, reset the count
          setDailyFaceInsertionsUsed(0);
        } else {
          setDailyFaceInsertionsUsed(profile.daily_face_insertions_used || 0);
        }
        setLastFaceInsertionDate(lastInsertDate);

        // Calculate effective streak - if missed a day, streak is broken
        const lastDream = profile.last_dream_date;
        let effectiveStreak = profile.dream_streak_count || 0;
        let effectiveStreakFaces = profile.streak_face_insertions || 0;
        
        if (lastDream) {
          const lastDate = new Date(lastDream);
          const todayDate = new Date();
          lastDate.setHours(0, 0, 0, 0);
          todayDate.setHours(0, 0, 0, 0);
          
          const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          
          // If more than 1 day has passed, streak is broken
          if (diffDays > 1) {
            effectiveStreak = 0;
            effectiveStreakFaces = 0;
          }
        }

        setStreakData({
          streakCount: effectiveStreak,
          streakFaceInsertions: effectiveStreakFaces,
          lastDreamDate: lastDream,
        });

        return { hasActiveFacePack: hasActivePack };
      }

      return { hasActiveFacePack: false };
    } catch (error) {
      console.error("Error checking user tier:", error);
      return null;
    }
  };

  const handleUpgradeForMore = () => {
    // No extra dream purchase - redirect to subscriptions
    setShowBuyExtraDream(false);
    navigate("/subscriptions");
  };

  const handleBuyMoreFaces = async () => {
    if (isCreatingFaceCheckout) return;

    try {
      setIsCreatingFaceCheckout(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      if (isNative) {
        // Native in-app purchase
        const result = await purchaseProduct(isIOS ? "com.dreamarai.face.insertion" : "com.dreamarai.face.insertion");
        if (result) {
          setHasPaidFace(true);
          setInsertFace(true);
          setShowBuyMoreFaces(false);
          toast({
            title: "Face insertion unlocked!",
            description: "You can now add faces to your dreams",
          });
        }
        return;
      }

      // Web Stripe checkout
      const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
        body: {
          priceId: BOLT_ONS.faceInsertionSingle.priceId,
          dreamId: "pending",
          boltOnType: "face_insertion",
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error("No checkout URL returned");

      // Store current state so we can restore after returning from Stripe
      sessionStorage.setItem(
        "pendingDream",
        JSON.stringify({ description, emotion, imageStyle, selectedFaces })
      );

      // Always show a manual fallback first (helps when Stripe gets stuck on iOS / in-app browsers)
      setCheckoutUrl(data.url);
      setCheckoutHelpOpen(true);
      setShowBuyMoreFaces(false);

      toast({
        title: "Opening checkout...",
        description: "Use the dialog button if the page doesn't open automatically",
      });

      // Small delay to ensure dialog renders before attempting navigation
      setTimeout(() => {
        navigateToExternal(data.url);
      }, 100);
    } catch (error) {
      console.error("Payment error:", error);
      toast({
        title: "Purchase failed",
        description: "Could not open Stripe checkout",
        variant: "destructive",
      });
    } finally {
      setIsCreatingFaceCheckout(false);
    }
  };

  const handleBuyFacePack = async (packKey: string) => {
    if (isCreatingFaceCheckout) return;

    const pack = FACE_PACKS[packKey as keyof typeof FACE_PACKS];
    if (!pack) return;

    try {
      setIsCreatingFaceCheckout(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      // Web Stripe checkout for face pack (retry on transient preview/network failures)
      const data = await invokeFunctionWithRetry<{ url: string }>(
        "purchase-face-pack",
        {
          body: {
            priceId: pack.priceId,
            packType: packKey,
          },
        },
        { retries: 2, initialDelayMs: 600 }
      );

      if (!data?.url) throw new Error("No checkout URL returned");

      // Store current state so we can restore after returning from Stripe
      sessionStorage.setItem(
        "pendingDream",
        JSON.stringify({ description, emotion, imageStyle, selectedFaces })
      );

      // Always show a manual fallback (helps when Stripe gets stuck on iOS / in-app browsers)
      setCheckoutUrl(data.url);
      setCheckoutHelpOpen(true);

      setShowBuyMoreFaces(false);
      setSelectedFacePack("");

      // Attempt automatic navigation
      navigateToExternal(data.url);
      return;
    } catch (error) {
      console.error("Payment error:", error);
      toast({
        title: "Purchase failed",
        description: "Could not open Stripe checkout",
        variant: "destructive",
      });
    } finally {
      setIsCreatingFaceCheckout(false);
    }
  };

  // Calculate Premium face insertions remaining (3 per day)
  const premiumFaceInsertionsRemaining = userTier === "premium" ? Math.max(0, 3 - dailyFaceInsertionsUsed) : 0;
  const hasActiveFacePack = !!facePackExpiresAt && new Date(facePackExpiresAt) > new Date();
  
  const handleFaceToggle = async (checked: boolean) => {
    // Helper to scroll to generate button after enabling faces
    const scrollToGenerateButton = () => {
      setTimeout(() => {
        generateButtonRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    };

    // Ultra tier gets unlimited free face insertions
    if (userTier === "ultra") {
      setInsertFace(checked);
      if (checked) scrollToGenerateButton();
      return;
    }

    // If pack status hasn't propagated yet (e.g., returning from checkout), refresh once
    if (checked && !hasActiveFacePack) {
      const refreshed = await checkUserTier();
      if (refreshed?.hasActiveFacePack) {
        setInsertFace(true);
        scrollToGenerateButton();
        return;
      }
    }

    // Active face pack overrides purchase prompts
    if (hasActiveFacePack) {
      setInsertFace(checked);
      if (checked) scrollToGenerateButton();
      return;
    }

    // Premium tier gets 3 free face insertions per day
    if (userTier === "premium") {
      if (premiumFaceInsertionsRemaining > 0) {
        setInsertFace(checked);
        if (checked) scrollToGenerateButton();
        return;
      } else if (checked) {
        // Show buy more faces popup
        setShowBuyMoreFaces(true);
        return;
      }
    }

    // If already paid for this session or feature unlocked
    if (hasPaidFace || faceFeatureUnlocked) {
      setInsertFace(checked);
      if (checked) scrollToGenerateButton();
      return;
    }

    // Check if free user has streak-earned free face insertions
    if (userTier === "free" && streakData.streakFaceInsertions > 0) {
      setInsertFace(checked);
      if (checked) scrollToGenerateButton();
      return;
    }

    // Free tier without credits - allow toggle, prompt at generation time
    setInsertFace(checked);
    if (checked) scrollToGenerateButton();
  };

  // Handle ad completion - navigate to result
  const handleAdComplete = useCallback(() => {
    if (generationResult) {
      setShowVideoAd(false);
      setGenerating(false);
      setGenerationComplete(false);
      navigate("/dream-result", {
        state: {
          imageUrl: generationResult.imageUrl,
          imageUrlOriginal: generationResult.imageUrlOriginal,
          videoUrl: generationResult.videoUrl,
          hasWatermark: generationResult.hasWatermark,
          tier: generationResult.tier,
          dreamText: description,
          emotion: emotion.toString(),
          tags: generationResult.tags,
          title: generationResult.title,
          hasFace: generationResult.hasFace,
          faceId: generationResult.faceId,
        },
      });
      setGenerationResult(null);
    }
  }, [generationResult, description, emotion, navigate]);

  // Background generation for Premium/Ultra users - no loading screen!
  const handleBackgroundGeneration = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Generate title and tags quickly
      const [titleResult, tagsResult] = await Promise.all([
        supabase.functions.invoke("generate-dream-title", {
          body: { dreamText: description.substring(0, 500) },
        }).catch(() => null),
        supabase.functions.invoke("suggest-tags", {
          body: { dreamText: description.substring(0, 500) },
        }).catch(() => null),
      ]);

      const finalTitle = titleResult?.data?.title || new Date().toLocaleString('en-US', { 
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true 
      });
      const tagsArray: string[] = tagsResult?.data?.tags || [];

      // Get face URLs if selected
      let faceData: { url: string; name: string | null; number: number }[] = [];
      if (insertFace && selectedFaces.length > 0) {
        const { data: facesData } = await supabase
          .from("user_faces")
          .select("id, face_image_url, face_name")
          .in("id", selectedFaces);
        
        if (facesData) {
          faceData = selectedFaces.map((faceId, index) => {
            const face = facesData.find(f => f.id === faceId);
            return {
              url: face?.face_image_url || "",
              name: face?.face_name || null,
              number: index + 1,
            };
          }).filter(f => f.url);
        }
      }

      // Create pending dream record
      const { data: pendingDream, error: pendingError } = await supabase
        .from("pending_dreams")
        .insert({
          user_id: user.id,
          description,
          emotion: emotion.toString(),
          image_style: imageStyle,
          tags: tagsArray,
          title: finalTitle,
          face_ids: selectedFaces,
          status: "pending",
        })
        .select()
        .single();

      if (pendingError) throw pendingError;

      // Start background generation
      const { error: bgError } = await supabase.functions.invoke("generate-dream-background", {
        body: {
          pendingDreamId: pendingDream.id,
          dreamText: description,
          emotion: emotion.toString(),
          tags: tagsArray,
          style: imageStyle,
          faceData: faceData.length > 0 ? faceData : undefined,
          hasPaidFace: hasPaidFace,
        },
      });

      if (bgError) throw bgError;

      // Success! Navigate to dreams page immediately
      toast({
        title: "✨ Dream submitted!",
        description: "We'll notify you when your dream visualization is ready",
      });

      // Navigate to dreams page
      navigate("/dreams");

    } catch (error: any) {
      console.error("Error starting background generation:", error);
      toast({
        title: "Error",
        description: error.message || "Could not start dream generation",
        variant: "destructive",
      });
    }
  };


  // Helper to check if free user has face insertion credits
  const hasFaceInsertionCredits = (): boolean => {
    // Ultra gets unlimited
    if (userTier === "ultra") return true;
    // Premium gets 3/day
    if (userTier === "premium" && premiumFaceInsertionsRemaining > 0) return true;
    // Active face pack
    if (hasActiveFacePack) return true;
    // Already paid this session or feature unlocked
    if (hasPaidFace || faceFeatureUnlocked) return true;
    // Free user with streak bonus
    if (userTier === "free" && streakData.streakFaceInsertions > 0) return true;
    return false;
  };

  const handleGenerateImage = async (skipFaceInsertion = false) => {
    if (!description) {
      toast({
        title: "Missing description",
        description: "Please describe your dream first",
        variant: "destructive",
      });
      return;
    }

    // If skipping face insertion, clear the selections
    const effectiveInsertFace = skipFaceInsertion ? false : insertFace;
    const effectiveSelectedFaces = skipFaceInsertion ? [] : selectedFaces;

    // Validate face selection if toggle is on and not skipping
    if (effectiveInsertFace && effectiveSelectedFaces.length === 0) {
      toast({
        title: "No face selected",
        description: "Please select at least one face or turn off face insertion",
        variant: "destructive",
      });
      return;
    }

    // Check if free user is trying to use face insertion without credits
    if (effectiveInsertFace && effectiveSelectedFaces.length > 0 && !hasFaceInsertionCredits()) {
      // Show the decision modal instead of proceeding
      setShowFaceDecisionModal(true);
      return;
    }

    // For Premium/Ultra users: use background generation (no loading screen!)
    if (userTier === "premium" || userTier === "ultra") {
      await handleBackgroundGeneration();
      return;
    }

    const generationStartTime = Date.now();

    setGenerating(true);
    setGenerationComplete(false);
    setGenerationResult(null);
    
    // Track generation started
    trackGeneration("started", "", {
      hasFace: effectiveInsertFace && effectiveSelectedFaces.length > 0,
      tier: userTier,
    });
    
    // Show video ad for free users
    if (userTier === "free") {
      setShowVideoAd(true);
    }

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

      // Get face URLs if faces are selected - preserve order from selectedFaces
      let faceData: { url: string; name: string | null; number: number }[] = [];
      if (effectiveInsertFace && effectiveSelectedFaces.length > 0) {
        const { data: facesData } = await supabase
          .from("user_faces")
          .select("id, face_image_url, face_name")
          .in("id", effectiveSelectedFaces);
        
        if (facesData) {
          // Map faces in the order they were selected (matching the numbered display)
          faceData = effectiveSelectedFaces.map((faceId, index) => {
            const face = facesData.find(f => f.id === faceId);
            return {
              url: face?.face_image_url || "",
              name: face?.face_name || null,
              number: index + 1, // 1-based numbering to match UI
            };
          }).filter(f => f.url);
        }
      }

      // Use longer timeout for face-based generation (up to 3 minutes)
      const timeoutMs = faceData.length > 0 ? 180000 : 60000;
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
            faceData: faceData.length > 0 ? faceData : undefined,
            hasPaidFace: hasPaidFace,
          }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 429 || errorData?.error === "Generation limit reached") {
          // Show buy extra dream option for free/premium users
          setShowBuyExtraDream(true);
          setGenerating(false);
          setShowVideoAd(false);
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
        setShowVideoAd(false);
        return;
      }

      // Calculate enhanced metrics for analytics
      const wordCount = calculateWordCount(description);
      const dreamTypes = detectDreamTypes(description, tagsArray);
      const charactersCount = extractCharactersCount(description);
      const locationsCount = extractLocationsCount(description);
      const objectsCount = extractObjectsCount(description);
      const loggedAt = getCurrentLogTime();
      
      // Store the result with enhanced metadata
      const result: GenerationResult = {
        imageUrl: data.imageUrl,
        imageUrlOriginal: data.imageUrlOriginal,
        videoUrl: data.videoUrl,
        hasWatermark: data.hasWatermark,
        tier: data.tier,
        tags: tagsArray,
        title: finalTitle,
        hasFace: effectiveInsertFace && effectiveSelectedFaces.length > 0,
        faceId: effectiveInsertFace && effectiveSelectedFaces.length > 0 ? effectiveSelectedFaces[0] : undefined,
      };
      
      setGenerationResult(result);
      setGenerationComplete(true);

      // Track generation completed
      const generationDuration = Date.now() - generationStartTime;
      if (data.dreamId) {
        trackGeneration("completed", data.dreamId, {
          hasFace: effectiveInsertFace && effectiveSelectedFaces.length > 0,
          durationMs: generationDuration,
          tier: userTier,
        });
      }

      // Track analytics
      if (data.dreamId) {
        trackDreamCreated(data.dreamId, {
          wordCount,
          tagCount: tagsArray.length,
          hasMood: true,
          hasEmotion: true,
        });
        trackImageGenerated(data.dreamId, insertFace && selectedFaces.length > 0);
      }

      // If not showing video ad (premium/ultra), navigate immediately
      if (userTier !== "free") {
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
            hasFace: insertFace && selectedFaces.length > 0,
            faceId: insertFace && selectedFaces.length > 0 ? selectedFaces[0] : undefined,
            // Enhanced metadata for result page
            metadata: {
              wordCount,
              dreamTypes,
              charactersCount,
              locationsCount,
              objectsCount,
              loggedAt,
              estimatedDuration: estimateDreamDuration(wordCount),
            }
          },
        });
      }
    } catch (error: any) {
      console.error("Error generating dream image:", error);
      toast({
        title: "Error",
        description: error.message || "Could not generate dream image",
        variant: "destructive",
      });
      setShowVideoAd(false);
      setGenerating(false);
      setGenerationComplete(false);
    } finally {
      if (userTier !== "free") {
        setGenerating(false);
      }
    }
  };


  const startRecording = async (opts?: { fromPermissionDialog?: boolean }) => {
    // Log at the very top so we can see isNative value
    console.log("[Mic] startRecording – isNative:", isNative, "platform:", platform, "fromDialog:", opts?.fromPermissionDialog);
    try {
      // Haptic feedback on start
      if (isNative) {
        await Haptics.impact({ style: ImpactStyle.Medium });
      }

      // Use the native capacitor-voice-recorder plugin on iOS / Android
      // CRITICAL: On iOS WKWebView, recording MUST start synchronously from user gesture
      // Do NOT use dynamic import() here as it breaks the gesture context
      if (isNative) {
        console.log("[Mic] Attempting native VoiceRecorder plugin (pre-imported)...");
        try {
          // Check/request permission first
          console.log("[Mic] Checking permission...");
          const permResult = await VoiceRecorder.requestAudioRecordingPermission();
          console.log("[Mic] Permission result:", JSON.stringify(permResult));

          if (!permResult.value) {
            console.log("[Mic] Permission denied");
            setMicPermissionOpen(true);
            return;
          }

          // Permission granted - remember this
          localStorage.setItem('micPermissionGranted', 'true');
          micPermissionGranted.current = true;

          // Start recording immediately - this must happen close to the user tap
          console.log("[Mic] Calling VoiceRecorder.startRecording...");
          const startResult = await VoiceRecorder.startRecording();
          console.log("[Mic] startRecording result:", JSON.stringify(startResult));

          setIsRecording(true);
          toast({
            title: "Recording started",
            description: "Speak your dream clearly...",
          });
          return;
        } catch (nativeErr: any) {
          console.error("[Mic] Native VoiceRecorder error:", nativeErr?.message ?? nativeErr, JSON.stringify(nativeErr));
          // If native plugin fails, fall through to web fallback below
        }
      }

      // Web fallback – only reachable on web OR if native plugin failed
      console.log("[Mic] navigator.mediaDevices:", typeof navigator.mediaDevices);
      console.log("[Mic] getUserMedia:", typeof navigator.mediaDevices?.getUserMedia);
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.error("[Mic] getUserMedia not supported");
        toast({
          title: "Not Supported",
          description: "Audio recording is not supported on this device.",
          variant: "destructive",
        });
        return;
      }

      console.log("[Mic] Requesting getUserMedia...");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log("[Mic] getUserMedia succeeded, stream:", stream, "tracks:", stream?.getAudioTracks?.());
      
      // Permission granted - remember this forever
      localStorage.setItem('micPermissionGranted', 'true');
      micPermissionGranted.current = true;
      
      // Check MediaRecorder support
      console.log("[Mic] MediaRecorder supported:", typeof MediaRecorder);
      if (typeof MediaRecorder === 'undefined') {
        console.error("[Mic] MediaRecorder not supported");
        stream.getTracks().forEach(track => track.stop());
        toast({
          title: "Not Supported",
          description: "Audio recording is not supported on this device.",
          variant: "destructive",
        });
        return;
      }
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        console.log("[Mic] ondataavailable, size:", event.data.size);
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        console.log("[Mic] onstop, chunks:", audioChunksRef.current.length);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.onerror = (event) => {
        console.error("[Mic] MediaRecorder error:", event);
      };

      console.log("[Mic] Starting MediaRecorder...");
      mediaRecorder.start();
      console.log("[Mic] MediaRecorder started, state:", mediaRecorder.state);
      setIsRecording(true);
      toast({
        title: "Recording started",
        description: "Speak your dream clearly...",
      });
    } catch (error: any) {
      console.error("[Mic] Error starting recording:", JSON.stringify(error), "name:", error?.name, "message:", error?.message, "stack:", error?.stack);
      // For NotAllowedError or any permission issue - show clean permission dialog.
      // IMPORTANT: If the user triggered this from within the dialog, do NOT immediately
      // reopen it on failure (it looks like it never closed). Instead, let the user
      // tap the record button again to retry.
      if (error?.name === "NotAllowedError" || !micPermissionGranted.current) {
        setMicPermissionMessage(null);

        if (opts?.fromPermissionDialog) {
          // Keep it closed; user can retry by tapping record again.
          console.log("[Mic] Permission denied from dialog, closing dialog");
          setMicPermissionOpen(false);
        } else {
          console.log("[Mic] Permission denied, opening dialog");
          setMicPermissionOpen(true);
        }
        return;
      }

      // Only show toast for non-permission errors after permission was granted
      toast({
        title: "Microphone Error",
        description: error?.message || "Could not access microphone. Please check your settings.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = async () => {
    console.log("[Mic] stopRecording called, isRecording:", isRecording, "isNative:", isNative);
    
    // Native recording - use voice recorder plugin (pre-imported at top of file)
    if (isNative && isRecording) {
      try {
        await Haptics.impact({ style: ImpactStyle.Light });
        
        const result = await VoiceRecorder.stopRecording();
        console.log("[Mic] Native stop result:", result.value?.mimeType, "data length:", result.value?.recordDataBase64?.length);
        
        setIsRecording(false);
        
        if (result.value?.recordDataBase64) {
          // The plugin returns base64 data - convert to blob for transcription
          const mimeType = result.value.mimeType || 'audio/aac';
          console.log("[Mic] Converting base64 to blob, mimeType:", mimeType);
          
          // Decode base64 to binary
          const binaryString = atob(result.value.recordDataBase64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const audioBlob = new Blob([bytes], { type: mimeType });
          console.log("[Mic] Blob created, size:", audioBlob.size);
          
          await transcribeAudio(audioBlob);
        }
      } catch (error) {
        console.error("[Mic] Error stopping native recording:", error);
        setIsRecording(false);
        toast({
          title: "Recording Error",
          description: "Could not stop recording properly.",
          variant: "destructive",
        });
      }
      return;
    }
    
    // Web recording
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
    console.log("[Mic] transcribeAudio called, blob size:", audioBlob.size, "type:", audioBlob.type);
    
    try {
      // Convert blob to base64 using Promise wrapper (fixes async timing issue)
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          const base64 = result.split(',')[1];
          console.log("[Mic] Base64 conversion complete, length:", base64?.length);
          resolve(base64);
        };
        reader.onerror = () => reject(new Error("Failed to read audio file"));
        reader.readAsDataURL(audioBlob);
      });

      console.log("[Mic] Calling transcribe-audio edge function...");
      const { data, error } = await supabase.functions.invoke("transcribe-audio", {
        body: { audio: base64Audio, mimeType: audioBlob.type || 'audio/webm', platform },
      });

      console.log("[Mic] Edge function response:", { data, error });

      if (error) throw error;

      if (data?.error) {
        toast({
          title: "Transcription Error",
          description: data.error,
          variant: "destructive",
        });
        return;
      }

      // Append transcribed text to description
      const newText = data?.text;
      if (newText) {
        setDescription(prev => prev ? `${prev}\n\n${newText}` : newText);
        
        toast({
          title: "Transcription complete!",
          description: "Your voice has been converted to text",
        });
      } else {
        console.warn("[Mic] No text in response:", data);
      }
    } catch (error: any) {
      console.error("[Mic] Error transcribing audio:", error);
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
      {/* Video ad overlay for free users */}
      {showVideoAd && userTier === "free" && (
        <VideoAdOverlay 
          onAdComplete={handleAdComplete}
          adDurationSeconds={insertFace && selectedFaces.length > 0 ? 30 : 20}
          isGenerationComplete={generationComplete}
          hasFaceInsertion={insertFace && selectedFaces.length > 0}
          tier={userTier}
        />
      )}
      
       {/* Standard loading animation for paid users */}
       {generating && userTier !== "free" && (
         <DreamLoadingAnimation hasFaces={insertFace && selectedFaces.length > 0} />
       )}

       <AlertDialog open={micPermissionOpen} onOpenChange={setMicPermissionOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Enable Microphone</AlertDialogTitle>
              <AlertDialogDescription>
                To record your dream, dreamarAI needs access to your microphone. Please allow access when prompted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Not now</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  setMicPermissionOpen(false);
                  // Trigger the native permission prompt (if available)
                  await startRecording({ fromPermissionDialog: true });
                }}
              >
                Allow Microphone
              </AlertDialogAction>
              {isNative && isIOS && (
                <AlertDialogAction
                  onClick={() => {
                    // Best-effort deep link to iOS Settings
                    window.location.href = "app-settings:";
                  }}
                >
                  Open Settings
                </AlertDialogAction>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
       
       <div className="min-h-screen bg-gradient-nebula p-4 pt-safe">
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
              <div className="flex flex-col items-center gap-6 pb-4">
                <MetallicRecordButton
                  isRecording={isRecording}
                  isTranscribing={isTranscribing}
                  onClick={isRecording ? stopRecording : startRecording}
                />
                
                <p className="text-sm font-medium text-muted-foreground mt-8">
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
                  className="mt-1 min-h-[200px] scrollbar-hide"
                />
                <DreamDetailMeter description={description} />
              </div>

              <EmotionSlider value={emotion} onChange={setEmotion} />

              <div>
                <Label className="mb-3 block">Image Style</Label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setImageStyle("animated")}
                    className={`p-3 rounded-lg border transition-all ${
                      imageStyle === "animated"
                        ? "border-primary bg-primary/20 ring-2 ring-primary/50"
                        : "border-border bg-card/50 hover:border-primary/50"
                    }`}
                  >
                    <div className="text-center">
                      <span className="text-2xl mb-1 block">✨</span>
                      <p className="font-medium text-sm">Animated</p>
                      <p className="text-[10px] text-muted-foreground">Whimsical/Dreamy</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageStyle("cartoon")}
                    className={`p-3 rounded-lg border transition-all ${
                      imageStyle === "cartoon"
                        ? "border-primary bg-primary/20 ring-2 ring-primary/50"
                        : "border-border bg-card/50 hover:border-primary/50"
                    }`}
                  >
                    <div className="text-center">
                      <span className="text-2xl mb-1 block">🎨</span>
                      <p className="font-medium text-sm">Cartoon</p>
                      <p className="text-[10px] text-muted-foreground">Bold & Playful</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageStyle("real")}
                    className={`p-3 rounded-lg border transition-all ${
                      imageStyle === "real"
                        ? "border-primary bg-primary/20 ring-2 ring-primary/50"
                        : "border-border bg-card/50 hover:border-primary/50"
                    }`}
                  >
                    <div className="text-center">
                      <span className="text-2xl mb-1 block">📷</span>
                      <p className="font-medium text-sm">Real Life</p>
                      <p className="text-[10px] text-muted-foreground">Photorealistic</p>
                    </div>
                  </button>
                </div>
                {imageStyle === "real" && (
                  <div className="mt-2 p-3 bg-primary/10 border border-primary/20 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Image className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-foreground">
                        <strong>Tip:</strong> Real Life images work best when uploading faces for specific people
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
                          ? "Unlimited with Ultra"
                          : userTier === "premium"
                          ? (
                            <span className="flex items-center gap-1 text-primary">
                              <Users className="h-3 w-3" />
                              {premiumFaceInsertionsRemaining}/3 free today
                            </span>
                          )
                          : userTier === "free" && streakData.streakFaceInsertions > 0
                          ? (
                            <span className="flex items-center gap-1 text-emerald-400">
                              <Gift className="h-3 w-3" />
                              {streakData.streakFaceInsertions} free from streak!
                            </span>
                          )
                          : hasActiveFacePack || hasPaidFace || faceFeatureUnlocked
                          ? "Include specific people"
                          : "£0.49 per image"}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={insertFace}
                    onCheckedChange={handleFaceToggle}
                  />
                </div>
                
                {insertFace && (
                  <div className="mt-4 space-y-4">
                    {/* Show streak info for free users when face toggle is on */}
                    {userTier === "free" && (
                      <DreamStreak
                        streakCount={streakData.streakCount}
                        streakFaceInsertions={streakData.streakFaceInsertions}
                        lastDreamDate={streakData.lastDreamDate}
                        variant="compact"
                      />
                    )}
                    
                    <FaceSelector 
                      selectedFaces={selectedFaces}
                      onFacesChange={setSelectedFaces}
                    />
                    {userTier === "premium" && premiumFaceInsertionsRemaining > 0 && (
                      <div className="mt-3 p-2 rounded-lg bg-primary/20 border border-primary/30">
                        <p className="text-xs text-primary flex items-center gap-2">
                          <Users className="h-3 w-3" />
                          Using Premium face insertion ({premiumFaceInsertionsRemaining} remaining today)
                        </p>
                      </div>
                    )}
                    {userTier === "free" && streakData.streakFaceInsertions > 0 && (
                      <div className="mt-3 p-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30">
                        <p className="text-xs text-emerald-400 flex items-center gap-2">
                          <Flame className="h-3 w-3" />
                          Using today's free streak face insertion
                        </p>
                      </div>
                    )}
                    {/* Show warning for free users without credits */}
                    {userTier === "free" && !hasFaceInsertionCredits() && (
                      <div className="mt-3 p-2 rounded-lg bg-amber-500/20 border border-amber-500/30">
                        <p className="text-xs text-amber-400 flex items-center gap-2">
                          <Sparkles className="h-3 w-3" />
                          Face insertion costs £0.49 - you'll be prompted at generation
                        </p>
                      </div>
                    )}
                  </div>
                )}

              </div>

              <Button
                ref={generateButtonRef}
                type="button"
                onClick={() => handleGenerateImage()}
                disabled={generating}
                className="w-full bg-primary hover:bg-primary/90 shadow-glow"
              >
                <Wand2 className="mr-2 h-4 w-4" />
                {generating ? "Generating..." : "Generate Dream Image"}
              </Button>

              {/* Banner ad for free users */}
              {userTier === "free" && (
                <BannerAd className="mt-4" />
              )}
            </div>
          </Card>
        </motion.div>
      </div>
    </div>

      <ExternalCheckoutFallbackDialog
        open={checkoutHelpOpen}
        url={checkoutUrl}
        onOpenChange={setCheckoutHelpOpen}
        title="Checkout link"
        description="If the Stripe page is stuck loading on iPhone, tap Open checkout or copy the link and open it in Safari."
      />

      {/* Image Pack Purchase Modal */}
      <ImagePackPurchase
        open={showBuyExtraDream}
        onOpenChange={setShowBuyExtraDream}
        userTier={userTier}
        onPurchaseSuccess={() => checkUserTier()}
        pendingDreamData={{ description, emotion, imageStyle, selectedFaces }}
      />

      {/* Buy More Faces Modal for Free/Premium Users */}
      <Dialog open={showBuyMoreFaces} onOpenChange={(open) => {
        setShowBuyMoreFaces(open);
        if (!open) setSelectedFacePack("");
      }}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              {userTier === "premium" ? "Need More Face Insertions" : "Unlock Face Insertions"}
            </DialogTitle>
            <DialogDescription>
              {userTier === "premium" 
                ? "You've used all 3 free face insertions for today."
                : "Add your face to dream images with a face pack or single purchase."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Face Pack Selector */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Choose a Package</Label>
              <Select value={selectedFacePack} onValueChange={setSelectedFacePack}>
                <SelectTrigger className="w-full bg-background">
                  <SelectValue placeholder="Select a face pack..." />
                </SelectTrigger>
                <SelectContent className="bg-card z-50">
                  <SelectItem value="day">
                    <div className="flex justify-between items-center w-full gap-4">
                      <span>Day Pass (24 hours)</span>
                      <span className="text-primary font-semibold">£{FACE_PACKS.day.price.toFixed(2)}</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="week">
                    <div className="flex justify-between items-center w-full gap-4">
                      <span>Week Pass (7 days) ⭐</span>
                      <span className="text-primary font-semibold">£{FACE_PACKS.week.price.toFixed(2)}</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="month">
                    <div className="flex justify-between items-center w-full gap-4">
                      <span>Month Pass (30 days)</span>
                      <span className="text-primary font-semibold">£{FACE_PACKS.month.price.toFixed(2)}</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              {selectedFacePack && (
                <Button 
                  onClick={() => handleBuyFacePack(selectedFacePack)}
                  disabled={isCreatingFaceCheckout}
                  className="w-full bg-primary hover:bg-primary/90"
                >
                  {isCreatingFaceCheckout ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Opening checkout...
                    </>
                  ) : (
                    <>
                      <Zap className="mr-2 h-4 w-4" />
                      Buy {FACE_PACKS[selectedFacePack as keyof typeof FACE_PACKS]?.name} - £{FACE_PACKS[selectedFacePack as keyof typeof FACE_PACKS]?.price.toFixed(2)}
                    </>
                  )}
                </Button>
              )}
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">or</span>
              </div>
            </div>

            {/* Single Face Button */}
            <Button 
              variant="outline"
              onClick={handleBuyMoreFaces}
              disabled={isCreatingFaceCheckout}
              className="w-full"
            >
              {isCreatingFaceCheckout && !selectedFacePack ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Opening checkout...
                </>
              ) : (
                <>
                  <Users className="mr-2 h-4 w-4" />
                  1 Face Credit - £{FACE_PACKS.single.price.toFixed(2)}
                </>
              )}
            </Button>

            <Button 
              variant="ghost" 
              onClick={() => setShowBuyMoreFaces(false)}
              className="w-full text-muted-foreground"
            >
              Cancel
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">or subscribe for more</span>
              </div>
            </div>

            {/* Subscription options */}
            <div className="space-y-2">
              {userTier === "free" && (
                <Button 
                  variant="outline"
                  onClick={() => {
                    setShowBuyMoreFaces(false);
                    navigate("/subscriptions?plan=premium");
                  }}
                  className="w-full border-primary/50 hover:bg-primary/10"
                >
                  <Users className="mr-2 h-4 w-4 text-primary" />
                  <span className="flex-1 text-left">Premium - 3 free faces/day</span>
                  <span className="text-muted-foreground text-sm">£{SUBSCRIPTION_TIERS.premium.monthlyPrice}/mo</span>
                </Button>
              )}
              <Button 
                variant="secondary"
                onClick={() => {
                  setShowBuyMoreFaces(false);
                  navigate("/subscriptions?plan=ultra");
                }}
                className="w-full bg-gradient-to-r from-primary/20 to-accent/20 hover:from-primary/30 hover:to-accent/30 border border-primary/30"
              >
                <Sparkles className="mr-2 h-4 w-4 text-primary" />
                <span className="flex-1 text-left">Ultra - Unlimited faces</span>
                <span className="text-muted-foreground text-sm">£{SUBSCRIPTION_TIERS.ultra.monthlyPrice}/mo</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Face Insertion Decision Modal - shown when free user tries to generate with face but no credits */}
      <Dialog open={showFaceDecisionModal} onOpenChange={setShowFaceDecisionModal}>
        <DialogContent className="sm:max-w-md bg-gradient-to-br from-card via-card to-primary/5 border-primary/20">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Face Insertion Required
            </DialogTitle>
            <DialogDescription>
              You've selected a face but don't have face insertion credits. Choose how to proceed:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Pay for Face Insertion */}
            <Button 
              onClick={() => {
                setShowFaceDecisionModal(false);
                handleBuyMoreFaces();
              }}
              disabled={isCreatingFaceCheckout}
              className="w-full bg-primary hover:bg-primary/90"
            >
              {isCreatingFaceCheckout ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Opening checkout...
                </>
              ) : (
                <>
                  <Users className="mr-2 h-4 w-4" />
                  Continue with Face - £{FACE_PACKS.single.price.toFixed(2)}
                </>
              )}
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">or</span>
              </div>
            </div>

            {/* Continue Without Face */}
            <Button 
              variant="outline"
              onClick={() => {
                setShowFaceDecisionModal(false);
                // Clear face selection and generate without face
                setInsertFace(false);
                setSelectedFaces([]);
                // Trigger generation without face
                handleGenerateImage(true);
              }}
              className="w-full"
            >
              <Image className="mr-2 h-4 w-4" />
              Continue Without Face
            </Button>

            <Button 
              variant="ghost" 
              onClick={() => setShowFaceDecisionModal(false)}
              className="w-full text-muted-foreground"
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DreamJournal;
