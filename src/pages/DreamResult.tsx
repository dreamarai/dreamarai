import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Share2, Sparkles, Plus, Pencil, Check, Film, Globe, RefreshCw, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePlatform } from "@/hooks/usePlatform";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Media } from "@capacitor-community/media";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { purchaseProduct, IAP_PRODUCTS } from "@/lib/iap";
import { getVideoPriceForTier } from "@/lib/pricing";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Clock } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { useVideoNotifications } from "@/hooks/useVideoNotifications";
import { applyWatermark, getWatermarkedBase64 } from "@/lib/watermark";
import { InterstitialAd } from "@/components/InterstitialAd";
import { useDreamAnalytics } from "@/hooks/useDreamAnalytics";
import { useShareBonus } from "@/hooks/useShareBonus";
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
import { MessageCircle } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DreamPatternInsight } from "@/components/DreamPatternInsight";
import { CollapsibleDreamText } from "@/components/CollapsibleDreamText";
import { DreamTagGroups } from "@/components/DreamTagGroups";
import { DreamSafetyFooter } from "@/components/DreamSafetyFooter";

const DreamResult = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const { isNative, isIOS } = usePlatform();
  const { scheduleContinueDreamNotification, showStreakMilestoneNotification, showFreeFaceEarnedNotification, settings } = useNotifications();
  const { trackVideoGeneration } = useVideoNotifications();
  const { trackShare, trackVideoGenerated, trackDreamCreated } = useDreamAnalytics();
  const { shareWithBonus } = useShareBonus();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [currentTags, setCurrentTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [showAddTag, setShowAddTag] = useState(false);
  
  // Video generation state
  const [generateVideo, setGenerateVideo] = useState(false);
  const [videoLength, setVideoLength] = useState(5);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [userTier, setUserTier] = useState<"free" | "premium" | "ultra">("free");
  const [videoFeatureUnlocked, setVideoFeatureUnlocked] = useState(false);
  const [freeVideosRemaining, setFreeVideosRemaining] = useState(0);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [userCountry, setUserCountry] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [purchasingVideo, setPurchasingVideo] = useState(false);

  const getEstimatedTime = (length: number) => {
    if (length <= 5) return "~30-60 seconds";
    if (length <= 7) return "~45-90 seconds";
    return "~60-120 seconds";
  };

  const dreamData = location.state as {
    dreamId?: string; // If present, dream is already saved (from background generation)
    imageUrl: string;
    imageUrlOriginal: string;
    videoUrl?: string;
    hasWatermark: boolean;
    tier: string;
    dreamText: string;
    emotion: string;
    tags: string[];
    title: string;
    hasFace?: boolean;
    faceId?: string;
    fromBackground?: boolean;
    metadata?: {
      wordCount: number;
      dreamTypes: string[];
      charactersCount: number;
      locationsCount: number;
      objectsCount: number;
      loggedAt: string;
      estimatedDuration: number;
    };
  };
  
  // Track if dream is already saved (from background generation or manual save)
  const [savedDreamId, setSavedDreamId] = useState<string | null>(dreamData?.dreamId || null);

  useEffect(() => {
    checkUserTier();
    detectCountry();
    if (dreamData?.videoUrl) {
      setGeneratedVideoUrl(dreamData.videoUrl);
    }
    
    // Check for payment success from watermark removal
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('payment_success') === 'true') {
      // Restore pending dream data and save without watermark
      const pendingDreamStr = sessionStorage.getItem('pendingDream');
      if (pendingDreamStr) {
        const pendingDream = JSON.parse(pendingDreamStr);
        sessionStorage.removeItem('pendingDream');
        
        // Update dream data with unwatermarked version
        if (pendingDream.editedTitle) setEditedTitle(pendingDream.editedTitle);
        if (pendingDream.currentTags) setCurrentTags(pendingDream.currentTags);
        if (pendingDream.isPublic !== undefined) setIsPublic(pendingDream.isPublic);
        
        // Update dreamData to use original (unwatermarked) image
        dreamData.imageUrl = pendingDream.imageUrl;
        dreamData.hasWatermark = false;
        
        toast({
          title: "Payment successful!",
          description: "Your dream will be saved without watermark.",
        });
        
        // Auto-save the dream
        setTimeout(() => handleSave(), 500);
      }
      
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const detectCountry = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-user-country');
      if (!error && data?.country) {
        setUserCountry(data.country);
      }
    } catch (err) {
      console.log('Could not detect country:', err);
    }
  };

  const checkUserTier = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier, video_feature_unlocked, free_videos_remaining")
        .eq("id", user.id)
        .single();

      if (profile) {
        setUserTier(profile.subscription_tier || "free");
        setVideoFeatureUnlocked(profile.video_feature_unlocked || false);
        setFreeVideosRemaining(profile.free_videos_remaining ?? 0);
      }
    } catch (error) {
      console.error("Error checking user tier:", error);
    }
  };

  if (!dreamData) {
    navigate("/journal");
    return null;
  }

  // Initialize states
  if (!isEditingTitle && !editedTitle) {
    setEditedTitle(dreamData.title);
  }
  if (currentTags.length === 0 && dreamData.tags.length > 0) {
    setCurrentTags(dreamData.tags);
  }


  const handleVideoPurchase = async () => {
    setPurchasingVideo(true);
    try {
      const { price, priceId } = getVideoPriceForTier(userTier);
      
      if (isNative) {
        // Use IAP for native
        const productId = userTier === "ultra" 
          ? IAP_PRODUCTS.videoUltra.ios 
          : userTier === "premium" 
            ? IAP_PRODUCTS.videoPremium.ios 
            : IAP_PRODUCTS.videoFree.ios;
        
        const result = await purchaseProduct(productId);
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
              description: "You can now generate a cinematic video",
            });
          }
        }
      } else {
        // Use Stripe for web - save dream first to get ID for redirect
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          toast({
            title: "Please log in",
            description: "You need to be logged in to purchase videos",
            variant: "destructive",
          });
          return;
        }
        
        const { data, error } = await supabase.functions.invoke('purchase-bolt-on', {
          body: {
            priceId,
            boltOnType: 'video',
          }
        });
        
        if (error) throw error;
        if (data?.url) {
          window.open(data.url, '_blank');
        }
      }
    } catch (error: any) {
      console.error("Video purchase error:", error);
      toast({
        title: "Purchase failed",
        description: error.message || "Could not complete purchase",
        variant: "destructive",
      });
    } finally {
      setPurchasingVideo(false);
    }
  };

  const handleVideoToggle = async (checked: boolean) => {
    // Ultra users with free videos remaining, or user has paid for a video credit
    const canAccessVideo = (userTier === "ultra" && freeVideosRemaining > 0) || videoFeatureUnlocked;
    
    if (!canAccessVideo && checked) {
      // Don't toggle on - they need to purchase first
      return;
    }

    setGenerateVideo(checked);
  };

  const handleGenerateVideo = async () => {
    setGeneratingVideo(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to generate videos",
          variant: "destructive",
        });
        setGeneratingVideo(false);
        return;
      }

      // First, save the dream to get a dreamId for video generation
      const emotionMap: Record<number, string> = {
        0: "nightmare",
        25: "intense",
        50: "neutral",
        75: "peaceful",
        100: "joyful",
      };

      // Calculate enhanced metrics if not provided
      const metadata = dreamData.metadata || {
        wordCount: calculateWordCount(dreamData.dreamText),
        dreamTypes: detectDreamTypes(dreamData.dreamText, currentTags.length > 0 ? currentTags : dreamData.tags),
        charactersCount: extractCharactersCount(dreamData.dreamText),
        locationsCount: extractLocationsCount(dreamData.dreamText),
        objectsCount: extractObjectsCount(dreamData.dreamText),
        loggedAt: getCurrentLogTime(),
        estimatedDuration: estimateDreamDuration(calculateWordCount(dreamData.dreamText)),
      };
      
      const moodFromEmotion = emotionMap[parseInt(dreamData.emotion)] || 'neutral';
      const sentimentScore = calculateSentimentScore(moodFromEmotion, dreamData.emotion);

      const { data: savedDream, error: saveError } = await supabase.from("dreams").insert({
        user_id: user.id,
        title: editedTitle || dreamData.title,
        description: dreamData.dreamText,
        emotion: moodFromEmotion,
        mood: moodFromEmotion,
        tags: currentTags.length > 0 ? currentTags : dreamData.tags,
        ai_image_url: dreamData.imageUrl,
        ai_image_url_original: dreamData.imageUrlOriginal,
        has_watermark: dreamData.hasWatermark,
        has_face: dreamData.hasFace || false,
        face_id: dreamData.faceId || null,
        is_public: isPublic,
        country: userCountry,
        // Enhanced analytics fields
        logged_at: metadata.loggedAt,
        word_count: metadata.wordCount,
        estimated_duration_minutes: metadata.estimatedDuration,
        dream_type: metadata.dreamTypes,
        characters_count: metadata.charactersCount,
        locations_count: metadata.locationsCount,
        objects_count: metadata.objectsCount,
        sentiment_score: sentimentScore,
        is_recurring: metadata.dreamTypes.includes('recurring'),
      }).select().single();

      if (saveError) throw saveError;

      toast({
        title: "Generating video...",
        description: `Creating ${videoLength}s video. ${getEstimatedTime(videoLength)} estimated.`,
      });

      // Use the original image without watermark for video generation
      const imageToUse = dreamData.imageUrlOriginal || dreamData.imageUrl;
      
      const { data, error } = await supabase.functions.invoke("generate-dream-video", {
        body: { 
          imageUrl: imageToUse, 
          prompt: dreamData.dreamText,
          dreamId: savedDream.id,
          videoLength: videoLength 
        },
      });

      if (error) throw error;

      if (data?.success) {
        // Decrement free videos if user is not ultra and used a free video
        if (userTier !== "ultra" && freeVideosRemaining > 0 && !videoFeatureUnlocked) {
          setFreeVideosRemaining(freeVideosRemaining - 1);
        } else if (videoFeatureUnlocked && userTier !== "ultra") {
          setVideoFeatureUnlocked(false);
        }
        
        // Schedule "continue your dream" notification for 24h later
        if (settings.enabled && settings.continueEnabled) {
          scheduleContinueDreamNotification(new Date());
        }
        
        // Track video for notification when complete
        trackVideoGeneration(savedDream.id, editedTitle || dreamData.title);
        
        toast({
          title: "Video is being created! 🎬",
          description: `Your dream was saved. We'll notify you when it's ready.`,
          duration: 6000,
        });
        
        // Navigate to dream detail page to watch for video completion
        navigate(`/dream/${savedDream.id}`);
      } else {
        throw new Error(data?.error || "Failed to start video generation");
      }
    } catch (error: any) {
      console.error("Error generating video:", error);
      toast({
        title: "Video generation failed",
        description: error.message || "Could not generate video. Please try again.",
        variant: "destructive",
      });
      setGeneratingVideo(false);
    }
  };

  const handleInterstitialClose = () => {
    setShowInterstitial(false);
    if (pendingNavigation) {
      navigate(pendingNavigation);
      setPendingNavigation(null);
    }
  };

  const handleSave = async () => {
    // If already saved (from background generation), just navigate to journal
    if (savedDreamId) {
      navigate(`/dream/${savedDreamId}`);
      return;
    }
    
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

      // Calculate enhanced metrics if not provided
      const metadata = dreamData.metadata || {
        wordCount: calculateWordCount(dreamData.dreamText),
        dreamTypes: detectDreamTypes(dreamData.dreamText, currentTags),
        charactersCount: extractCharactersCount(dreamData.dreamText),
        locationsCount: extractLocationsCount(dreamData.dreamText),
        objectsCount: extractObjectsCount(dreamData.dreamText),
        loggedAt: getCurrentLogTime(),
        estimatedDuration: estimateDreamDuration(calculateWordCount(dreamData.dreamText)),
      };
      
      const moodFromEmotion = emotionMap[parseInt(dreamData.emotion)] || 'neutral';
      const sentimentScore = calculateSentimentScore(moodFromEmotion, dreamData.emotion);

      const { data: savedDream, error } = await supabase.from("dreams").insert({
        user_id: user.id,
        title: editedTitle || dreamData.title,
        description: dreamData.dreamText,
        emotion: moodFromEmotion,
        mood: moodFromEmotion,
        tags: currentTags,
        ai_image_url: dreamData.imageUrl,
        ai_image_url_original: dreamData.imageUrlOriginal,
        ai_video_url: generatedVideoUrl || dreamData.videoUrl || null,
        has_watermark: dreamData.hasWatermark,
        has_face: dreamData.hasFace || false,
        face_id: dreamData.faceId || null,
        is_public: isPublic,
        country: userCountry,
        // Enhanced analytics fields
        logged_at: metadata.loggedAt,
        word_count: metadata.wordCount,
        estimated_duration_minutes: metadata.estimatedDuration,
        dream_type: metadata.dreamTypes,
        characters_count: metadata.charactersCount,
        locations_count: metadata.locationsCount,
        objects_count: metadata.objectsCount,
        sentiment_score: sentimentScore,
        is_recurring: metadata.dreamTypes.includes('recurring'),
      }).select().single();

      if (error) throw error;
      
      // Mark as saved to prevent duplicate saves
      setSavedDreamId(savedDream.id);

      // Reset video consumable if used
      if (generatedVideoUrl && videoFeatureUnlocked && userTier !== "ultra") {
        await supabase
          .from("profiles")
          .update({ video_feature_unlocked: false })
          .eq("id", user.id);
      }

      // Schedule "continue your dream" notification for 24h later
      if (settings.enabled && settings.continueEnabled) {
        scheduleContinueDreamNotification(new Date());
      }

      // Check for streak milestones and free face notifications (for free users)
      if (userTier === "free" && settings.enabled) {
        // Fetch updated profile to get new streak count
        const { data: updatedProfile } = await supabase
          .from("profiles")
          .select("dream_streak_count, streak_face_insertions")
          .eq("id", user.id)
          .single();

        if (updatedProfile) {
          const newStreak = updatedProfile.dream_streak_count || 0;
          
          // Check for milestone notifications (3, 7, 14, 30 days)
          if ([3, 7, 14, 30].includes(newStreak)) {
            showStreakMilestoneNotification(newStreak);
          }

          // If streak just reached 3+ and earned a free face insertion
          if (newStreak >= 3 && updatedProfile.streak_face_insertions === 1) {
            showFreeFaceEarnedNotification();
          }
        }
      }

      toast({
        title: "Dream saved!",
        description: "Your dream has been added to your journal",
      });
      
      // Show interstitial for free users, then navigate
      if (userTier === "free") {
        setPendingNavigation("/dreams");
        setShowInterstitial(true);
      } else {
        navigate("/dreams");
      }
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

  // Helper to get image as a temporary file path for sharing (always applies branded watermark)
  const getImageFileForShare = async (): Promise<string | null> => {
    const sourceUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
    
    try {
      // Always apply branded watermark for social sharing to drive organic growth
      const watermarkedBase64 = await getWatermarkedBase64(sourceUrl);
      const base64Data = watermarkedBase64.split(',')[1];
      
      const fileName = `dreamarAI-${Date.now()}.png`;
      const result = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });
      
      return result.uri;
    } catch (error) {
      console.error('Error preparing image for share:', error);
      return null;
    }
  };

  const getShareText = () => {
    const title = editedTitle || dreamData.title;
    return `✨ I just visualized my dream "${title}" with dreamarAI!\n\nTurn your dreams into art → dreamarAI.app`;
  };

  const handleShare = async () => {
    try {
      if (isNative) {
        const fileUri = await getImageFileForShare();
        if (fileUri) {
          // Save to photo library so user doesn't lose it
          try {
            await Media.savePhoto({ path: fileUri });
          } catch (saveError) {
            console.log("Could not save to photos:", saveError);
          }
          
          // Also save to journal if not already saved (skip for background-generated dreams)
          if (!saving && !savedDreamId) {
            handleSave();
          }
          
          // Use shareWithBonus to track the share and award bonus images
          const result = await shareWithBonus(
            undefined, // Dream not saved yet
            {
              title: editedTitle || dreamData.title,
              text: getShareText(),
              files: [fileUri],
              dialogTitle: 'Share your dream',
            },
            "native"
          );
          
          if (result.shared) {
            trackShare(undefined, result.platform || "native");
          }
        }
      } else if (navigator.share) {
        // Web share - use URL-based sharing to avoid iframe file restrictions
        try {
          await navigator.share({
            title: editedTitle || dreamData.title,
            text: getShareText(),
            url: "https://dreamarai.app",
          });
          
          // Record share with bonus for web
          const result = await shareWithBonus(
            undefined,
            { title: editedTitle || dreamData.title, text: getShareText() },
            "web"
          );
          
          if (result.shared) {
            trackShare(undefined, "web");
          }
        } catch (error: any) {
          // If share was blocked by policy, show share sheet with platform options
          if (error.name === 'NotAllowedError') {
            setShowShareSheet(true);
          }
          // AbortError means user cancelled - do nothing
        }
      } else {
        // No share API available - show share sheet with platform options
        setShowShareSheet(true);
      }
    } catch (error: any) {
      if (error.message !== 'Share canceled') {
        console.error("Share failed:", error);
        toast({
          title: "Share failed",
          description: "Could not share image",
          variant: "destructive",
        });
      }
    }
  };

  const shareToInstagram = async () => {
    if (isNative) {
      try {
        toast({
          title: "Preparing for Instagram...",
          description: "Creating Stories format & saving dream",
        });

        // Create Stories format image (9:16 vertical)
        const { createStoriesImage, getStoriesBase64 } = await import("@/lib/storiesFormat");
        const sourceUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
        const storiesBase64 = await getStoriesBase64(sourceUrl, editedTitle || dreamData.title);
        const base64Data = storiesBase64.split(',')[1];

        // Save to camera roll first
        await Media.savePhoto({
          path: `data:image/png;base64,${base64Data}`,
          albumIdentifier: undefined,
        });

        // Also save to journal if not already saved
        if (!saving) {
          handleSave();
        }

        toast({
          title: "Saved to Photos & Journal!",
          description: "Opening Instagram Stories...",
        });

        // Try to open Instagram Stories directly
        // On iOS, we can try the instagram-stories:// URL scheme
        // On Android, we use the share sheet with Instagram pre-selected
        if (isIOS) {
          // Instagram Stories URL scheme for iOS
          const instagramUrl = `instagram-stories://share`;
          window.location.href = instagramUrl;
          
          // Fallback: after a short delay, if we're still here, show instructions
          setTimeout(() => {
            toast({
              title: "Image saved!",
              description: "Tap + in Instagram Stories and select from gallery",
            });
          }, 1500);
        } else {
          // Android: Use share sheet which includes Instagram
          const fileName = `dream-story-${Date.now()}.png`;
          const fileUri = await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Cache,
          });
          
          await Share.share({
            files: [fileUri.uri],
            title: "Share to Instagram Stories",
            dialogTitle: "Share to Instagram Stories",
          });
        }
      } catch (error: any) {
        console.error("Instagram share error:", error);
        // Fallback to just downloading
        await handleDownload();
        toast({
          title: "Saved to Camera Roll!",
          description: "Open Instagram Stories and upload from gallery",
        });
      }
    } else {
      // Web: Download Stories format image
      try {
        const { createStoriesImage } = await import("@/lib/storiesFormat");
        const sourceUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
        const storiesBlob = await createStoriesImage(sourceUrl, editedTitle || dreamData.title);
        
        const blobUrl = URL.createObjectURL(storiesBlob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `dreamarAI-story-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        
        toast({
          title: "Stories image downloaded!",
          description: "Open Instagram, create a Story, and upload from gallery",
        });
      } catch (error) {
        console.error("Stories creation error:", error);
        handleDownload();
        toast({
          title: "Downloaded!",
          description: "Open Instagram and upload from gallery",
        });
      }
    }
  };

  const shareToFacebook = async () => {
    if (isNative) {
      try {
        const fileUri = await getImageFileForShare();
        if (fileUri) {
          await Share.share({
            files: [fileUri],
            dialogTitle: 'Share to Facebook',
          });
        }
      } catch (error: any) {
        if (error.message !== 'Share canceled') {
          console.error("Share failed:", error);
        }
      }
    } else {
      const url = encodeURIComponent(window.location.href);
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank");
    }
  };

  const shareToTwitter = async () => {
    if (isNative) {
      try {
        const fileUri = await getImageFileForShare();
        if (fileUri) {
          await Share.share({
            title: getShareText(),
            files: [fileUri],
            dialogTitle: 'Share to Twitter/X',
          });
        }
      } catch (error: any) {
        if (error.message !== 'Share canceled') {
          console.error("Share failed:", error);
        }
      }
    } else {
      const text = encodeURIComponent(`✨ Just visualized my dream "${editedTitle || dreamData.title}" with @DreamArAI!\n\nTurn your dreams into art 👇`);
      const url = encodeURIComponent("https://dreamarai.app");
      window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank");
    }
  };

  const copyToClipboard = async () => {
    try {
      const sourceUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
      let blob: Blob;
      
      if (dreamData.hasWatermark) {
        blob = await applyWatermark(sourceUrl);
      } else {
        blob = await fetch(sourceUrl).then(r => r.blob());
      }
      
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);
      toast({
        title: "Copied!",
        description: "Image copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Could not copy image",
        variant: "destructive",
      });
    }
  };

  const handleDownload = async () => {
    // Use original image URL for watermarking (we apply watermark client-side)
    const sourceUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
    
    try {
      if (dreamData.hasWatermark) {
        // Apply watermark client-side for free tier
        if (isNative) {
          const watermarkedBase64 = await getWatermarkedBase64(sourceUrl);
          const base64Data = watermarkedBase64.split(',')[1];
          
          await Media.savePhoto({
            path: `data:image/png;base64,${base64Data}`,
            albumIdentifier: undefined,
          });

          toast({
            title: "Saved to Camera Roll!",
            description: "Image saved to your photo gallery",
          });
        } else {
          const watermarkedBlob = await applyWatermark(sourceUrl);
          const blobUrl = URL.createObjectURL(watermarkedBlob);
          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = `dream-${Date.now()}.png`;
          link.click();
          URL.revokeObjectURL(blobUrl);
        }
      } else {
        // No watermark needed - download original
        if (isNative) {
          let base64Data: string;
          
          if (sourceUrl.startsWith('data:')) {
            base64Data = sourceUrl.split(',')[1];
          } else {
            const response = await fetch(sourceUrl);
            const blob = await response.blob();
            base64Data = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(blob);
            });
          }
          
          await Media.savePhoto({
            path: `data:image/png;base64,${base64Data}`,
            albumIdentifier: undefined,
          });

          toast({
            title: "Saved to Camera Roll!",
            description: "Image saved to your photo gallery",
          });
        } else {
          const link = document.createElement("a");
          link.href = sourceUrl;
          link.download = `dream-${Date.now()}.png`;
          link.click();
        }
      }
    } catch (error) {
      console.error("Error downloading:", error);
      toast({
        title: "Error",
        description: "Could not save image",
        variant: "destructive",
      });
    }
  };

  const handleWatermarkRemoval = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in",
          variant: "destructive",
        });
        return;
      }

      // Check user's subscription tier
      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier")
        .eq("id", user.id)
        .single();

      const tier = profile?.subscription_tier || "free";

      // If user is premium/ultra, they shouldn't have watermarks anyway - just save
      if (tier !== "free") {
        dreamData.imageUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
        dreamData.hasWatermark = false;
        await handleSave();
        return;
      }

      // Free user - needs to pay for watermark removal
      if (isNative) {
        // Use IAP for native
        await purchaseProduct('com.dreamarai.watermark.removal');
        toast({
          title: "Purchase successful!",
          description: "Watermark removed from this dream",
        });
        // Update dream data to use original image
        dreamData.imageUrl = dreamData.imageUrlOriginal || dreamData.imageUrl;
        dreamData.hasWatermark = false;
        await handleSave();
      } else {
        // Use Stripe for web - single image price (£0.24) for watermark removal
        // Store dream data first so we can restore after payment
        sessionStorage.setItem('pendingDream', JSON.stringify({
          ...dreamData,
          imageUrl: dreamData.imageUrlOriginal || dreamData.imageUrl,
          hasWatermark: false,
          editedTitle,
          currentTags,
          isPublic,
        }));

        const { data, error } = await supabase.functions.invoke('create-payment', {
          body: {
            priceId: 'price_1SdKMyApqtTDRZX8A0hPfhQh', // £0.24 single image price
            successUrl: `${window.location.origin}/dream-result?payment_success=true`,
            cancelUrl: `${window.location.origin}/dream-result?payment_canceled=true`,
            paymentType: 'watermark_removal',
          }
        });

        if (error) throw error;
        if (data?.url) {
          window.open(data.url, '_blank');
          toast({
            title: "Complete payment",
            description: "A payment window has opened. Complete the £0.24 payment to remove the watermark.",
          });
        }
      }
    } catch (error) {
      console.error("Watermark removal error:", error);
      toast({
        title: "Error",
        description: "Could not process watermark removal",
        variant: "destructive",
      });
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !currentTags.includes(newTag.trim().toLowerCase())) {
      setCurrentTags([...currentTags, newTag.trim().toLowerCase()]);
      setNewTag("");
      setShowAddTag(false);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setCurrentTags(currentTags.filter(tag => tag !== tagToRemove));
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

          <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-border shadow-deep rounded-3xl">
            <div className="relative">
              {generatedVideoUrl || dreamData.videoUrl ? (
                <video
                  src={generatedVideoUrl || dreamData.videoUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  className="w-full aspect-square object-cover rounded-t-3xl"
                >
                  Your browser does not support the video tag.
                </video>
              ) : (
                <img
                  src={dreamData.imageUrl}
                  alt="Generated dream"
                  className="w-full aspect-square object-cover rounded-t-3xl"
                />
              )}
            </div>

            <div className="p-6 space-y-4">
              {/* Dream Pattern Insight - PROMPT 1 */}
              <DreamPatternInsight tags={currentTags} dreamText={dreamData.dreamText} />

              <div>
                {/* Cinematic title styling - PROMPT 3 */}
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 mb-3">
                    <Input
                      value={editedTitle}
                      onChange={(e) => setEditedTitle(e.target.value)}
                      className="text-2xl font-bold"
                      autoFocus
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setIsEditingTitle(false)}
                    >
                      <Check className="h-5 w-5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mb-3 group">
                    <h2 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight">
                      {editedTitle || dreamData.title}
                    </h2>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setIsEditingTitle(true)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                
                {/* Collapsible dream text - PROMPT 2 */}
                <CollapsibleDreamText text={dreamData.dreamText} maxLines={2} />
                
                {/* Grouped tags - PROMPT 4 */}
                <div className="mt-4 space-y-2">
                  <DreamTagGroups 
                    tags={currentTags} 
                    onRemoveTag={handleRemoveTag}
                    editable={true}
                  />
                  
                  {showAddTag ? (
                    <div className="flex items-center gap-2 mt-2">
                      <Input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        placeholder="new tag"
                        className="h-8 w-32"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddTag();
                          if (e.key === "Escape") setShowAddTag(false);
                        }}
                        autoFocus
                      />
                      <Button size="sm" onClick={handleAddTag}>
                        <Check className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAddTag(true)}
                      className="h-7"
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Add Tag
                    </Button>
                  )}
                </div>
              </div>

              {/* Primary Share CTA - PROMPT 6 & 7 */}
              <Button
                onClick={handleShare}
                className="w-full bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-glow"
                size="lg"
              >
                <Send className="h-5 w-5 mr-2" />
                Share This Dream
              </Button>

              {/* Share to Dream Map Section - PROMPT 5 */}
              <Card className="p-4 bg-card/50 border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">🌍</span>
                    <div>
                      <p className="font-medium">Share Anonymously to Dream Map</p>
                      <p className="text-xs text-muted-foreground">
                        Help shape global dream trends
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={isPublic}
                    onCheckedChange={setIsPublic}
                  />
                </div>
              </Card>

              {/* Video Generation Section - PROMPT 9 */}
              {!generatedVideoUrl && !dreamData.videoUrl && (
                <Card className="p-4 bg-card/50 border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎬</span>
                      <div>
                        <p className="font-medium">Turn this dream into a cinematic moment</p>
                        <p className="text-xs text-muted-foreground">
                          {userTier === "ultra" && freeVideosRemaining > 0
                            ? `${freeVideosRemaining} free video${freeVideosRemaining !== 1 ? 's' : ''} remaining`
                            : videoFeatureUnlocked
                            ? "One video credit available"
                            : `£${getVideoPriceForTier(userTier).price.toFixed(2)}`}
                        </p>
                      </div>
                    </div>
                    {((userTier === "ultra" && freeVideosRemaining > 0) || videoFeatureUnlocked) ? (
                      <Switch 
                        checked={generateVideo}
                        onCheckedChange={handleVideoToggle}
                      />
                    ) : (
                      <Button
                        size="sm"
                        onClick={handleVideoPurchase}
                        disabled={purchasingVideo}
                        className="bg-primary hover:bg-primary/90"
                      >
                        {purchasingVideo ? "..." : `£${getVideoPriceForTier(userTier).price.toFixed(2)}`}
                      </Button>
                    )}
                  </div>
                  
                  {generateVideo && ((userTier === "ultra" && freeVideosRemaining > 0) || videoFeatureUnlocked) && (
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="video-length" className="text-sm flex items-center justify-between">
                          <span>Video Length: {videoLength} seconds</span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {getEstimatedTime(videoLength)}
                          </span>
                        </Label>
                        <Slider
                          value={[videoLength]}
                          onValueChange={(value) => setVideoLength(value[0])}
                          min={5}
                          max={10}
                          step={1}
                          className="w-full mt-2"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                          <span>5s (~2-3 min)</span>
                          <span>10s (~4-5 min)</span>
                        </div>
                      </div>
                      <Button 
                        onClick={handleGenerateVideo}
                        disabled={generatingVideo}
                        className="w-full"
                      >
                        <Film className="h-4 w-4 mr-2" />
                        {generatingVideo ? "Generating Video..." : "Generate Video"}
                      </Button>
                    </div>
                  )}
                </Card>
              )}

              {/* Watermark messaging - PROMPT 8 */}
              {dreamData.hasWatermark && (
                <Card className="p-4 bg-muted/5 border-muted/20 overflow-hidden">
                  <div className="space-y-3 w-full">
                    <div className="flex items-start gap-3">
                      <span className="text-lg flex-shrink-0">✨</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium mb-1">Shared images include a DreamarAI mark</p>
                        <p className="text-xs text-muted-foreground">
                          Upgrade to remove
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 w-full">
                      <Button 
                        size="sm"
                        onClick={() => navigate("/subscriptions")}
                        className="w-full bg-primary hover:bg-primary/90"
                      >
                        Upgrade to Remove Permanently
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={handleWatermarkRemoval}
                        className="w-full"
                      >
                        Remove from This Dream (£0.49)
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Safety footer - PROMPT 10 */}
              <DreamSafetyFooter dreamText={dreamData.dreamText} tags={currentTags} />

              {/* Reordered action buttons - PROMPT 6: Share → Save → Download */}
              <div className="flex flex-wrap gap-2">
                {/* Secondary share options */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Share2 className="h-4 w-4 mr-2" />
                      Share to...
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={shareToInstagram}>
                      📸 Instagram Stories
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={shareToFacebook}>
                      👥 Facebook
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={shareToTwitter}>
                      🐦 Twitter/X
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={copyToClipboard}>
                      📋 Copy Image
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleShare}>
                      ➕ More...
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  onClick={handleSave}
                  disabled={saving}
                  variant="secondary"
                  size="sm"
                >
                  {saving ? "..." : savedDreamId ? "View in Journal" : "Save"}
                </Button>
                
                <Button onClick={handleDownload} variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    navigate("/journal", {
                      state: {
                        description: dreamData.dreamText,
                        emotion: parseInt(dreamData.emotion) || 50,
                        imageStyle: "animated" as "animated" | "real",
                      },
                    });
                  }}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Regenerate
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>

      {/* Interstitial ad for free users after save */}
      <InterstitialAd 
        isOpen={showInterstitial} 
        onClose={handleInterstitialClose}
        adSlot="dream-result-interstitial"
      />

      {/* Share Sheet for web fallback */}
      <Sheet open={showShareSheet} onOpenChange={setShowShareSheet}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader className="pb-4">
            <SheetTitle className="text-center">Share This Dream</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-4 gap-4 pb-6">
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                const shareText = getShareText();
                window.open(`https://wa.me/?text=${encodeURIComponent(shareText + " https://dreamarai.app")}`, "_blank");
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-[#25D366] flex items-center justify-center">
                <MessageCircle className="h-6 w-6 text-white" />
              </div>
              <span className="text-xs">WhatsApp</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                const shareText = getShareText();
                window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://dreamarai.app")}&quote=${encodeURIComponent(shareText)}`, "_blank");
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-[#1877F2] flex items-center justify-center">
                <span className="text-white font-bold text-xl">f</span>
              </div>
              <span className="text-xs">Facebook</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                const shareText = getShareText();
                window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText + " https://dreamarai.app")}`, "_blank");
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-black flex items-center justify-center">
                <span className="text-white font-bold text-lg">𝕏</span>
              </div>
              <span className="text-xs">X</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                window.open(`https://www.instagram.com/`, "_blank");
                navigator.clipboard.writeText(dreamData.imageUrl);
                toast({
                  title: "Link copied!",
                  description: "Paste it in Instagram to share",
                });
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#833AB4] via-[#FD1D1D] to-[#F77737] flex items-center justify-center">
                <span className="text-white text-xl">📷</span>
              </div>
              <span className="text-xs">Instagram</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                const shareText = getShareText();
                window.open(`sms:?body=${encodeURIComponent(shareText)}`, "_blank");
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <MessageCircle className="h-6 w-6" />
              </div>
              <span className="text-xs">Message</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                const shareText = getShareText();
                window.open(`mailto:?subject=${encodeURIComponent(editedTitle || dreamData.title)}&body=${encodeURIComponent(shareText)}`, "_blank");
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <Send className="h-6 w-6" />
              </div>
              <span className="text-xs">Email</span>
            </button>
            <button
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors"
              onClick={() => {
                navigator.clipboard.writeText(dreamData.imageUrl);
                toast({
                  title: "Link copied!",
                  description: "Share it anywhere you like",
                });
                setShowShareSheet(false);
              }}
            >
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <span className="text-xl">📋</span>
              </div>
              <span className="text-xs">Copy Link</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default DreamResult;
