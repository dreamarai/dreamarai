import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { ArrowLeft, Calendar, Trash2, Download, Share2, Sparkles, Video, User, MessageCircle, Clock, Image, RefreshCw, Globe, Lock, Smartphone, Send, ChevronLeft, ChevronRight } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct, IAP_PRODUCTS } from "@/lib/iap";
import { BOLT_ONS, SUBSCRIPTION_TIERS } from "@/lib/pricing";
import { applyWatermark, getWatermarkedBase64 } from "@/lib/watermark";
import { BannerAd } from "@/components/BannerAd";
import { createStoriesImage, getStoriesBase64 } from "@/lib/storiesFormat";
import { triggerPurchaseConfetti } from "@/lib/confetti";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Media } from "@capacitor-community/media";
import { useShareBonus } from "@/hooks/useShareBonus";
import { DreamPatternInsight } from "@/components/DreamPatternInsight";
import { CollapsibleDreamText } from "@/components/CollapsibleDreamText";
import { DreamTagGroups } from "@/components/DreamTagGroups";
import { DreamSafetyFooter } from "@/components/DreamSafetyFooter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const DreamDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  const { shareWithBonus } = useShareBonus();
  const [dream, setDream] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPollingVideo, setIsPollingVideo] = useState(false);
  const [videoLength, setVideoLength] = useState(5);
  const [showVideoOptions, setShowVideoOptions] = useState(false);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [showVideo, setShowVideo] = useState(true); // Toggle between video/image view
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoPurchaseSuccess, setVideoPurchaseSuccess] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  
  // Adjacent dreams for swipe navigation
  const [adjacentDreams, setAdjacentDreams] = useState<{ prev: string | null; next: string | null }>({ prev: null, next: null });
  const [isNavigating, setIsNavigating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const getEstimatedTime = (length: number) => {
    if (length <= 5) return "~30-60 seconds";
    if (length <= 7) return "~45-90 seconds";
    return "~60-120 seconds";
  };

  // Poll for video completion
  const pollForVideoCompletion = async (dreamId: string) => {
    if (isPollingVideo) return;
    setIsPollingVideo(true);
    
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes at 5-second intervals for longer videos
    
    const checkVideo = async () => {
      attempts++;
      const { data } = await supabase
        .from("dreams")
        .select("ai_video_url")
        .eq("id", dreamId)
        .single();
      
      if (data?.ai_video_url) {
        setIsPollingVideo(false);
        setGeneratingVideo(false);
        setVideoError(false); // Reset error state for new video
        setShowVideo(true); // Show the new video
        setDream((prev: any) => ({ ...prev, ai_video_url: data.ai_video_url }));
        toast({
          title: "Your dream video is ready! 🎉",
          description: "Tap to watch your dream come to life.",
          duration: 10000,
        });
        return;
      }
      
      if (attempts < maxAttempts) {
        setTimeout(checkVideo, 5000);
      } else {
        setIsPollingVideo(false);
        setGeneratingVideo(false);
        toast({
          title: "Video still processing",
          description: "Check back in a moment - your video is taking longer than expected.",
        });
      }
    };
    
    setTimeout(checkVideo, 10000); // Start checking after 10 seconds
  };

  // Helper function to share with bonus tracking
  const handleShareWithBonus = useCallback(async (
    fileUri: string,
    title: string,
    text: string,
    dialogTitle: string,
    platform: string
  ) => {
    if (!dream?.id) return;
    
    const result = await shareWithBonus(
      dream.id,
      {
        files: [fileUri],
        title,
        text,
        dialogTitle,
      },
      platform
    );
    
    return result;
  }, [dream?.id, shareWithBonus]);

  useEffect(() => {
    fetchDream();
    fetchProfile();
    
    // Check for bolt-on success
    const boltOnSuccess = searchParams.get("bolt_on_success");
    if (boltOnSuccess) {
      handleBoltOnSuccess(boltOnSuccess);
    }
  }, [id, searchParams]);

  const handleBoltOnSuccess = async (boltOnType: string) => {
    triggerPurchaseConfetti();
    
    if (boltOnType === "video" || boltOnType === "video_generation") {
      // Video purchase successful - show success indicator and unlock video
      setVideoPurchaseSuccess(true);
      setShowVideoOptions(true);
      
      // Update profile to reflect video credit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({ video_feature_unlocked: true })
          .eq("id", user.id);
        
        // Refresh profile to show updated state
        fetchProfile();
      }
      
      toast({
        title: "Video credit unlocked! 🎬",
        description: "You can now generate a cinematic video from this dream.",
        duration: 8000,
      });
      
      // Clear the URL param
      window.history.replaceState({}, '', `/dream/${id}`);
      return;
    }
    
    toast({
      title: "Purchase successful!",
      description: `Your ${boltOnType.replace("_", " ")} has been applied.`,
    });
    
    // Update dream based on bolt-on type
    if (boltOnType === "watermark_removal" && dream) {
      // Get the original unwatermarked image URL
      const originalUrl = dream.ai_image_url_original;
      const watermarkedUrl = dream.ai_image_url;
      
      // Update dream to use original image and remove watermark flag
      await supabase
        .from("dreams")
        .update({ 
          has_watermark: false,
          ai_image_url: originalUrl // Swap to original unwatermarked image
        })
        .eq("id", id);
      
      // Delete the watermarked file from storage if it's different from original
      if (watermarkedUrl && originalUrl && watermarkedUrl !== originalUrl) {
        try {
          // Extract file path from URL (format: .../dream-images/userId/filename.png)
          const urlParts = watermarkedUrl.split('/dream-images/');
          if (urlParts.length > 1) {
            const filePath = urlParts[1];
            await supabase.storage.from('dream-images').remove([filePath]);
            console.log("Deleted watermarked image:", filePath);
          }
        } catch (err) {
          console.error("Failed to delete watermarked image:", err);
        }
      }
    }
    
    // Refresh dream data
    fetchDream();
  };

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const { data } = await supabase
        .from("profiles")
        .select("subscription_tier, face_feature_unlocked, video_feature_unlocked, free_videos_remaining")
        .eq("id", user.id)
        .single();
      
      setProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const fetchDream = async () => {
    try {
      const { data, error } = await supabase
        .from("dreams")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      setDream(data);
      
      // Fetch adjacent dreams for navigation
      if (data) {
        fetchAdjacentDreams(data.created_at, data.user_id);
      }
    } catch (error) {
      console.error("Error fetching dream:", error);
      toast({
        title: "Error",
        description: "Could not load dream",
        variant: "destructive",
      });
      navigate("/dreams");
    } finally {
      setLoading(false);
    }
  };

  // Fetch previous and next dreams for swipe navigation
  const fetchAdjacentDreams = async (currentCreatedAt: string, userId: string) => {
    try {
      // Fetch the next dream (newer)
      const { data: nextDream } = await supabase
        .from("dreams")
        .select("id")
        .eq("user_id", userId)
        .gt("created_at", currentCreatedAt)
        .order("created_at", { ascending: true })
        .limit(1)
        .single();

      // Fetch the previous dream (older)
      const { data: prevDream } = await supabase
        .from("dreams")
        .select("id")
        .eq("user_id", userId)
        .lt("created_at", currentCreatedAt)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      setAdjacentDreams({
        next: nextDream?.id || null,
        prev: prevDream?.id || null,
      });
    } catch (error) {
      // Silently fail - navigation just won't be available
      console.log("Could not fetch adjacent dreams");
    }
  };

  // Navigate to adjacent dream
  const navigateToDream = useCallback((dreamId: string) => {
    if (isNavigating) return;
    setIsNavigating(true);
    setLoading(true);
    setVideoError(false);
    setShowVideo(true);
    navigate(`/dream/${dreamId}`, { replace: true });
    setTimeout(() => setIsNavigating(false), 300);
  }, [navigate, isNavigating]);

  // Handle swipe gestures
  const handleDragEnd = useCallback((event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = 100;
    const velocity = 0.5;
    
    if (info.offset.x > threshold || info.velocity.x > velocity) {
      // Swiped right - go to previous (older) dream
      if (adjacentDreams.prev) {
        navigateToDream(adjacentDreams.prev);
      }
    } else if (info.offset.x < -threshold || info.velocity.x < -velocity) {
      // Swiped left - go to next (newer) dream
      if (adjacentDreams.next) {
        navigateToDream(adjacentDreams.next);
      }
    }
  }, [adjacentDreams, navigateToDream]);

  // Keyboard navigation for desktop users
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && adjacentDreams.prev) {
        navigateToDream(adjacentDreams.prev);
      } else if (e.key === "ArrowRight" && adjacentDreams.next) {
        navigateToDream(adjacentDreams.next);
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [adjacentDreams, navigateToDream]);

  // Helper to get image base64 with watermark applied if needed
  const getImageBase64ForShare = async (): Promise<string> => {
    const sourceUrl = dream?.ai_image_url_original || dream?.ai_image_url;
    if (!sourceUrl) throw new Error("No image URL");
    
    if (dream?.has_watermark) {
      // Apply watermark client-side
      const watermarkedBase64 = await getWatermarkedBase64(sourceUrl);
      return watermarkedBase64;
    } else {
      // No watermark needed
      const response = await fetch(sourceUrl);
      const blob = await response.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    }
  };

  const handleDelete = async () => {
    try {
      // First delete any pending_dreams that reference this dream
      await supabase.from("pending_dreams").delete().eq("dream_id", id);
      
      // Then delete the dream itself
      const { error } = await supabase.from("dreams").delete().eq("id", id);

      if (error) throw error;

      toast({
        title: "Dream deleted",
        description: "Your dream has been removed from your journal",
      });
      navigate("/dreams");
    } catch (error) {
      console.error("Error deleting dream:", error);
      toast({
        title: "Error",
        description: "Could not delete dream",
        variant: "destructive",
      });
    }
  };

  const handleBoltOnPurchase = async (boltOnType: string, priceId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Not authenticated",
          description: "Please log in to make a purchase",
          variant: "destructive",
        });
        navigate("/auth");
        return;
      }

      // Check if video generation is free for this user
      if (boltOnType === "video_generation") {
        const canGenerateFree = tier === "ultra" || (profile?.free_videos_remaining ?? 0) > 0 || profile?.video_feature_unlocked;
        
        if (canGenerateFree) {
          // Generate video directly without payment
          setGeneratingVideo(true);
          toast({
            title: "Generating video...",
            description: `Creating ${videoLength}s video. ${getEstimatedTime(videoLength)} estimated.`,
          });
          
          let imageToUse = dream.ai_image_url_original || dream.ai_image_url;
          
          // If image is base64, upload to storage first (legacy dreams)
          if (imageToUse.startsWith('data:')) {
            console.log("Uploading legacy base64 image to storage...");
            try {
              const base64Content = imageToUse.replace(/^data:image\/\w+;base64,/, '');
              const binaryStr = atob(base64Content);
              const bytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
              }
              
              const fileName = `${session.user.id}/dream_${id}_${Date.now()}.png`;
              const { data: uploadData, error: uploadError } = await supabase.storage
                .from('dream-images')
                .upload(fileName, bytes, { contentType: 'image/png', upsert: true });
              
              if (uploadError) {
                console.error("Storage upload error:", uploadError);
                throw new Error("Failed to prepare image for video generation");
              }
              
              const { data: { publicUrl } } = supabase.storage
                .from('dream-images')
                .getPublicUrl(fileName);
              
              imageToUse = publicUrl;
              
              // Update dream with new storage URL
              await supabase
                .from('dreams')
                .update({ ai_image_url: publicUrl, ai_image_url_original: publicUrl })
                .eq('id', id);
              
              console.log("Image uploaded to storage:", publicUrl);
            } catch (e) {
              console.error("Failed to upload base64 to storage:", e);
              setGeneratingVideo(false);
              toast({
                title: "Error",
                description: "Failed to prepare image for video generation",
                variant: "destructive",
              });
              return;
            }
          }
          
          const { data: videoData, error: videoError } = await supabase.functions.invoke("generate-dream-video", {
            body: { 
              imageUrl: imageToUse, 
              prompt: dream.description,
              dreamId: id,
              videoLength: videoLength
            },
          });

          if (videoError) {
            setGeneratingVideo(false);
            throw videoError;
          }

          if (videoData?.success) {
            toast({
              title: "Video is being created! 🎬",
              description: `${videoLength}s video generating. ${getEstimatedTime(videoLength)} estimated.`,
              duration: 6000,
            });
            fetchProfile(); // Update free videos count
            setShowVideoOptions(false);
            
            // Start polling for video completion
            pollForVideoCompletion(id as string);
          } else {
            setGeneratingVideo(false);
            throw new Error(videoData?.error || "Failed to start video generation");
          }
          return;
        }
      }

      if (isNative) {
        // Native in-app purchase
        let productId: string;
        if (boltOnType === "video_generation") {
          // Use tier-specific video product
          if (tier === "ultra") {
            productId = isIOS ? IAP_PRODUCTS.videoUltra.ios : IAP_PRODUCTS.videoUltra.android;
          } else if (tier === "premium") {
            productId = isIOS ? IAP_PRODUCTS.videoPremium.ios : IAP_PRODUCTS.videoPremium.android;
          } else {
            productId = isIOS ? IAP_PRODUCTS.videoFree.ios : IAP_PRODUCTS.videoFree.android;
          }
        } else if (boltOnType === "face_insertion") {
          productId = isIOS ? IAP_PRODUCTS.faceInsertion.ios : IAP_PRODUCTS.faceInsertion.android;
        } else {
          throw new Error("Unknown bolt-on type");
        }
        
        await purchaseProduct(productId);
        toast({
          title: "Purchase successful!",
          description: "Your purchase has been applied.",
        });
        fetchDream();
      } else {
        // Web Stripe checkout
        const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
          body: { 
            priceId,
            dreamId: id,
            boltOnType,
          },
        });

        if (error) throw error;

        if (data?.url) {
          window.open(data.url, "_blank");
        }
      }
    } catch (error: any) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    }
  };

  const getVideoPrice = () => {
    const tier = profile?.subscription_tier || "free";
    if (tier === "ultra") {
      return { price: BOLT_ONS.videoUltra.price, priceId: BOLT_ONS.videoUltra.priceId };
    } else if (tier === "premium") {
      return { price: BOLT_ONS.videoPremium.price, priceId: BOLT_ONS.videoPremium.priceId };
    }
    return { price: BOLT_ONS.videoFree.price, priceId: BOLT_ONS.videoFree.priceId };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
        <p className="text-muted-foreground">Loading dream...</p>
      </div>
    );
  }

  if (!dream) return null;

  const emotionEmojis: Record<string, string> = {
    scary: "😱",
    sad: "😢",
    neutral: "😐",
    calm: "😌",
    happy: "😊",
  };

  const tier = profile?.subscription_tier || "free";
  const videoInfo = getVideoPrice();

  return (
    <div className="min-h-screen bg-gradient-nebula p-4 pt-safe" ref={containerRef}>
      <div className="max-w-3xl mx-auto relative">
        {/* Previous/Next Dream Navigation Arrows */}
        <AnimatePresence>
          {adjacentDreams.prev && (
            <motion.button
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onClick={() => navigateToDream(adjacentDreams.prev!)}
              className="fixed left-2 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border shadow-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-card transition-all md:left-4"
              aria-label="Previous dream"
            >
              <ChevronLeft className="h-6 w-6" />
            </motion.button>
          )}
          {adjacentDreams.next && (
            <motion.button
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              onClick={() => navigateToDream(adjacentDreams.next!)}
              className="fixed right-2 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border shadow-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-card transition-all md:right-4"
              aria-label="Next dream"
            >
              <ChevronRight className="h-6 w-6" />
            </motion.button>
          )}
        </AnimatePresence>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragEnd={handleDragEnd}
          style={{ touchAction: "pan-y" }}
        >
          {/* Banner ad for free users - top of page */}
          {tier === "free" && (
            <BannerAd adSlot="dream-detail-top" className="mb-4" />
          )}

          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" onClick={() => {
              const from = searchParams.get("from");
              navigate(from === "dreamflix" ? "/dreamflix" : "/dreams");
            }}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {searchParams.get("from") === "dreamflix" ? "Back to DreamFlix" : "Back to Dreams"}
            </Button>
            
            {/* Dream counter indicator */}
            {(adjacentDreams.prev || adjacentDreams.next) && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="hidden sm:inline">Swipe or use arrows to navigate</span>
                <span className="sm:hidden">← Swipe →</span>
              </div>
            )}
          </div>

          <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-border shadow-deep rounded-3xl">
            {(dream.ai_video_url || dream.ai_image_url) && (
              <div className="relative aspect-video rounded-t-3xl overflow-hidden">
                {dream.ai_video_url && showVideo && !videoError ? (
                  <video
                    src={dream.ai_video_url}
                    controls
                    autoPlay
                    loop
                    muted
                    className="w-full h-full object-cover"
                    onError={() => {
                      setVideoError(true);
                      setShowVideo(false);
                      toast({
                        title: "Video expired",
                        description: "The video link has expired. Please regenerate the video.",
                        variant: "destructive",
                      });
                    }}
                  >
                    Your browser does not support the video tag.
                  </video>
                ) : (
                  <img
                    src={dream.ai_image_url}
                    alt={dream.title}
                    className="w-full h-full object-cover"
                  />
                )}
                {/* Watermark overlay for free tier */}
                {dream.has_watermark && !showVideo && (
                  <div className="absolute bottom-4 left-0 right-0 flex justify-center pointer-events-none">
                    <span className="text-white/35 text-sm font-light tracking-wide drop-shadow-sm">dreamarAI</span>
                  </div>
                )}
                {/* Toggle between image and video */}
                {dream.ai_video_url && dream.ai_image_url && !videoError && (
                  <div className="absolute bottom-4 right-4 flex gap-2 bg-black/70 backdrop-blur-md rounded-lg p-1.5">
                    <button
                      onClick={() => setShowVideo(false)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-md transition-all font-medium text-sm ${!showVideo ? 'bg-white text-black' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
                    >
                      <Image className="h-4 w-4" />
                      Image
                    </button>
                    <button
                      onClick={() => setShowVideo(true)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-md transition-all font-medium text-sm ${showVideo ? 'bg-white text-black' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
                    >
                      <Video className="h-4 w-4" />
                      Video
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="p-6 space-y-4">
              {/* Dream Pattern Insight */}
              <DreamPatternInsight tags={dream.tags || []} dreamText={dream.description} />

              <div className="flex items-start justify-between">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight">{dream.title}</h1>
                    {dream.emotion && (
                      <span className="text-3xl">
                        {emotionEmojis[dream.emotion] || "💭"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {new Date(dream.created_at).toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </div>
                </div>
              </div>

              {/* Full dream text - expanded by default on detail page */}
              <CollapsibleDreamText text={dream.description} maxLines={4} startExpanded={true} />

              {/* Grouped tags */}
              {dream.tags && dream.tags.length > 0 && (
                <div className="pt-2">
                  <DreamTagGroups tags={dream.tags} />
                </div>
              )}

              {/* Primary Share CTA - matching dropdown "Share via..." */}
              <Button
                onClick={async () => {
                  const shareText = `Check out my dream: "${dream.title}"`;
                  const isVideo = showVideo && dream.ai_video_url && !videoError;
                  
                  if (isNative) {
                    try {
                      let base64Data: string;
                      let fileName: string;
                      
                      if (isVideo && dream.ai_video_url) {
                        const response = await fetch(dream.ai_video_url);
                        const blob = await response.blob();
                        base64Data = await new Promise<string>((resolve) => {
                          const reader = new FileReader();
                          reader.onloadend = () => resolve(reader.result as string);
                          reader.readAsDataURL(blob);
                        });
                        fileName = `dream-${dream.id}.mp4`;
                      } else {
                        base64Data = await getImageBase64ForShare();
                        fileName = `dream-${dream.id}.png`;
                      }
                      
                      const fileUri = await Filesystem.writeFile({
                        path: fileName,
                        data: base64Data,
                        directory: Directory.Cache,
                      });
                      
                      // Use shareWithBonus to track and award bonus images
                      await handleShareWithBonus(
                        fileUri.uri,
                        dream.title,
                        shareText,
                        "Share your dream",
                        "native"
                      );
                    } catch (error: any) {
                      if (error.message !== 'Share canceled') {
                        console.error("Share error:", error);
                        toast({
                          title: "Share failed",
                          description: "Could not share file",
                          variant: "destructive",
                        });
                      }
                    }
                  } else if (navigator.share) {
                    // Web share - use URL-based sharing to avoid iframe file restrictions
                    try {
                      await navigator.share({
                        title: dream.title,
                        text: shareText,
                        url: "https://dreamarai.app",
                      });
                      
                      // Record share with bonus for web
                      await shareWithBonus(
                        dream.id,
                        { title: dream.title, text: shareText },
                        "web"
                      );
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
                }}
                className="w-full bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-glow"
                size="lg"
              >
                <Send className="h-5 w-5 mr-2" />
                Share This Dream
              </Button>

              {/* Share to Dream Map Section */}
              <Card className="p-4 bg-card/50 border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    {dream.is_public ? (
                      <span className="text-lg">🌍</span>
                    ) : (
                      <Lock className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-sm font-medium">
                        {dream.is_public ? "Shared Anonymously on Dream Map" : "Private Dream"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {dream.is_public 
                          ? "Helping shape global dream trends" 
                          : "Only you can see this dream"}
                      </p>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    variant={dream.is_public ? "outline" : "default"}
                    onClick={async () => {
                      try {
                        const { error } = await supabase
                          .from("dreams")
                          .update({ is_public: !dream.is_public })
                          .eq("id", id);
                        
                        if (error) throw error;
                        
                        setDream((prev: any) => ({ ...prev, is_public: !prev.is_public }));
                        toast({
                          title: dream.is_public ? "Dream is now private" : "Dream is now public!",
                          description: dream.is_public 
                            ? "Removed from the worldwide feed" 
                            : "Your dream is now visible on the worldwide feed",
                        });
                      } catch (error) {
                        console.error("Error updating dream:", error);
                        toast({
                          title: "Error",
                          description: "Could not update dream visibility",
                          variant: "destructive",
                        });
                      }
                    }}
                  >
                    {dream.is_public ? "Make Private" : "Share Publicly"}
                  </Button>
                </div>
              </Card>

              {/* Bolt-on Options */}
              <div className="space-y-3 pt-4">
                {/* Watermark messaging - reframed */}
                {dream.has_watermark && (
                  <Card className={`p-4 ${tier === "free" ? "bg-muted/5 border-muted/20" : "bg-primary/5 border-primary/20"}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-start gap-3">
                        <span className="text-lg flex-shrink-0">✨</span>
                        <div>
                          <p className="text-sm font-medium">
                            {tier === "free" ? "Shared images include a DreamarAI mark" : "Remove Watermark"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tier === "free" 
                              ? "Upgrade to remove"
                              : "As an upgraded member, you can remove the watermark from this image"}
                          </p>
                        </div>
                      </div>
                      {tier === "free" ? (
                        <Button 
                          size="sm" 
                          onClick={() => navigate("/subscriptions")}
                        >
                          Upgrade
                        </Button>
                      ) : (
                        <Button 
                          size="sm"
                          variant="default"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={async () => {
                            try {
                              const originalUrl = dream.ai_image_url_original;
                              if (!originalUrl) {
                                toast({
                                  title: "Cannot remove watermark",
                                  description: "Original image not available",
                                  variant: "destructive",
                                });
                                return;
                              }
                              
                              // Update dream to use original image and remove watermark flag
                              const { error } = await supabase
                                .from("dreams")
                                .update({ 
                                  has_watermark: false,
                                  ai_image_url: originalUrl
                                })
                                .eq("id", id);
                              
                              if (error) throw error;
                              
                              setDream((prev: any) => ({ 
                                ...prev, 
                                has_watermark: false, 
                                ai_image_url: originalUrl 
                              }));
                              
                              toast({
                                title: "Watermark removed! ✨",
                                description: "Your image is now watermark-free",
                              });
                            } catch (error) {
                              console.error("Error removing watermark:", error);
                              toast({
                                title: "Error",
                                description: "Could not remove watermark",
                                variant: "destructive",
                              });
                            }
                          }}
                        >
                          <Sparkles className="h-4 w-4 mr-1" />
                          Remove Free
                        </Button>
                      )}
                    </div>
                  </Card>
                )}

                {/* Video Purchase Success Banner */}
                {videoPurchaseSuccess && !dream.ai_video_url && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-3"
                  >
                    <Card className="p-4 bg-green-500/10 border-green-500/30">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-green-500/20 flex items-center justify-center">
                          <Sparkles className="h-5 w-5 text-green-500" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-green-400">Video Credit Ready!</p>
                          <p className="text-xs text-muted-foreground">
                            Your purchase was successful. Generate your cinematic video below.
                          </p>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                )}

                {/* Video Generation or Regeneration (when video expired/failed) */}
                {((!dream.ai_video_url || videoError) && dream.ai_image_url) && (
                  <Card className={`p-4 border ${videoPurchaseSuccess || profile?.video_feature_unlocked ? 'bg-green-500/5 border-green-500/30' : videoError ? 'bg-amber-500/5 border-amber-500/30' : 'bg-secondary/5 border-secondary/20'}`}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-start gap-3">
                        <Video className={`h-5 w-5 flex-shrink-0 mt-0.5 ${videoPurchaseSuccess || profile?.video_feature_unlocked ? 'text-green-500' : videoError ? 'text-amber-500' : 'text-secondary'}`} />
                        <div>
                          <p className="text-sm font-medium">
                            {videoPurchaseSuccess || profile?.video_feature_unlocked 
                              ? "Video Credit Available ✓" 
                              : videoError
                              ? "Video Expired - Regenerate"
                              : "Generate Video"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {videoPurchaseSuccess || profile?.video_feature_unlocked
                              ? "Ready to create your cinematic dream video"
                              : videoError
                              ? "Your previous video has expired. Generate a new one."
                              : tier === "ultra" && (profile?.free_videos_remaining ?? 0) > 0
                              ? `${profile?.free_videos_remaining} free video${(profile?.free_videos_remaining ?? 0) !== 1 ? 's' : ''} remaining`
                              : `£${videoInfo.price.toFixed(2)} per cinematic video`}
                          </p>
                        </div>
                      </div>
                      {!showVideoOptions && (
                        <Button 
                          size="sm"
                          variant={videoPurchaseSuccess || profile?.video_feature_unlocked ? "default" : "secondary"}
                          onClick={() => setShowVideoOptions(true)}
                          className={videoPurchaseSuccess || profile?.video_feature_unlocked ? "bg-green-600 hover:bg-green-700" : ""}
                        >
                          {videoPurchaseSuccess || profile?.video_feature_unlocked
                            ? "Generate Now"
                            : tier === "ultra" && (profile?.free_videos_remaining ?? 0) > 0 
                            ? "Free" 
                            : `£${videoInfo.price.toFixed(2)}`}
                        </Button>
                      )}
                    </div>
                    
                    {showVideoOptions && (
                      <div className="space-y-4 pt-2 border-t border-border">
                        <div className="space-y-3">
                          <Label className="text-sm">Video Duration</Label>
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              onClick={() => setVideoLength(5)}
                              className={`p-3 rounded-lg border-2 transition-all ${
                                videoLength === 5 
                                  ? 'border-primary bg-primary/10' 
                                  : 'border-border hover:border-primary/50'
                              }`}
                            >
                              <div className="text-lg font-semibold">5 seconds</div>
                              <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mt-1">
                                <Clock className="h-3 w-3" />
                                ~2-3 min to generate
                              </div>
                            </button>
                            <button
                              onClick={() => setVideoLength(10)}
                              className={`p-3 rounded-lg border-2 transition-all ${
                                videoLength === 10 
                                  ? 'border-primary bg-primary/10' 
                                  : 'border-border hover:border-primary/50'
                              }`}
                            >
                              <div className="text-lg font-semibold">10 seconds</div>
                              <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mt-1">
                                <Clock className="h-3 w-3" />
                                ~4-5 min to generate
                              </div>
                            </button>
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setShowVideoOptions(false);
                              setVideoPurchaseSuccess(false);
                            }}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                          <Button 
                            size="sm"
                            variant={videoPurchaseSuccess || profile?.video_feature_unlocked ? "default" : "secondary"}
                            disabled={generatingVideo || isPollingVideo}
                            onClick={() => handleBoltOnPurchase("video_generation", videoInfo.priceId)}
                            className={`flex-1 ${videoPurchaseSuccess || profile?.video_feature_unlocked ? "bg-green-600 hover:bg-green-700" : ""}`}
                          >
                            {generatingVideo || isPollingVideo ? "Generating..." : "Generate Video"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                )}

                {/* Face Insertion (if not already applied) */}
                {!dream.has_face && tier !== "ultra" && (
                  <Card className="p-4 bg-accent/5 border-accent/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-start gap-3">
                        <User className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium">Add Your Face</p>
                          <p className="text-xs text-muted-foreground">
                            Regenerate this dream with your face
                          </p>
                        </div>
                      </div>
                      <Button 
                        size="sm"
                        variant="outline"
                        onClick={() => handleBoltOnPurchase("face_insertion", BOLT_ONS.faceInsertionSingle.priceId)}
                      >
                        £{BOLT_ONS.faceInsertionSingle.price.toFixed(2)}
                      </Button>
                    </div>
                  </Card>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
                {dream.ai_image_url && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        // Download based on what's currently being viewed
                        const isVideo = showVideo && dream.ai_video_url && !videoError;
                        const extension = isVideo ? "mp4" : "png";
                        const fileName = `dream-${dream.id}.${extension}`;
                        
                        try {
                          if (isVideo) {
                            // Video download - no watermark needed
                            const mediaUrl = dream.ai_video_url!;
                            if (isNative) {
                              const response = await fetch(mediaUrl);
                              const blob = await response.blob();
                              const reader = new FileReader();
                              
                              reader.onloadend = async () => {
                                const base64Data = (reader.result as string).split(',')[1];
                                
                                await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                const fileUri = await Filesystem.getUri({
                                  path: fileName,
                                  directory: Directory.Cache,
                                });
                                
                                const albumName = "dreamarAI";
                                let albums = await Media.getAlbums();
                                let album = albums.albums.find(a => a.name === albumName);
                                
                                if (!album) {
                                  await Media.createAlbum({ name: albumName });
                                  albums = await Media.getAlbums();
                                  album = albums.albums.find(a => a.name === albumName);
                                }
                                
                                await Media.saveVideo({
                                  path: fileUri.uri,
                                  albumIdentifier: album?.identifier
                                });
                                
                                toast({
                                  title: "Saved to camera roll!",
                                  description: "Video saved to dreamarAI album",
                                });
                              };
                              
                              reader.readAsDataURL(blob);
                            } else {
                              const response = await fetch(mediaUrl);
                              const blob = await response.blob();
                              const blobUrl = URL.createObjectURL(blob);
                              const link = document.createElement("a");
                              link.href = blobUrl;
                              link.download = fileName;
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                              URL.revokeObjectURL(blobUrl);
                              toast({
                                title: "Download started",
                                description: "Saving video to your device",
                              });
                            }
                          } else {
                            // Image download - apply watermark if needed
                            const sourceUrl = dream.ai_image_url_original || dream.ai_image_url!;
                            
                            if (dream.has_watermark) {
                              // Apply watermark client-side
                              if (isNative) {
                                const watermarkedBase64 = await getWatermarkedBase64(sourceUrl);
                                const base64Data = watermarkedBase64.split(',')[1];
                                
                                await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                const fileUri = await Filesystem.getUri({
                                  path: fileName,
                                  directory: Directory.Cache,
                                });
                                
                                const albumName = "dreamarAI";
                                let albums = await Media.getAlbums();
                                let album = albums.albums.find(a => a.name === albumName);
                                
                                if (!album) {
                                  await Media.createAlbum({ name: albumName });
                                  albums = await Media.getAlbums();
                                  album = albums.albums.find(a => a.name === albumName);
                                }
                                
                                await Media.savePhoto({
                                  path: fileUri.uri,
                                  albumIdentifier: album?.identifier
                                });
                                
                                toast({
                                  title: "Saved to camera roll!",
                                  description: "Image saved to dreamarAI album",
                                });
                              } else {
                                const watermarkedBlob = await applyWatermark(sourceUrl);
                                const blobUrl = URL.createObjectURL(watermarkedBlob);
                                const link = document.createElement("a");
                                link.href = blobUrl;
                                link.download = fileName;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(blobUrl);
                                toast({
                                  title: "Download started",
                                  description: "Saving image to your device",
                                });
                              }
                            } else {
                              // No watermark - download original
                              if (isNative) {
                                const response = await fetch(sourceUrl);
                                const blob = await response.blob();
                                const reader = new FileReader();
                                
                                reader.onloadend = async () => {
                                  const base64Data = (reader.result as string).split(',')[1];
                                  
                                  await Filesystem.writeFile({
                                    path: fileName,
                                    data: base64Data,
                                    directory: Directory.Cache,
                                  });
                                  
                                  const fileUri = await Filesystem.getUri({
                                    path: fileName,
                                    directory: Directory.Cache,
                                  });
                                  
                                  const albumName = "dreamarAI";
                                  let albums = await Media.getAlbums();
                                  let album = albums.albums.find(a => a.name === albumName);
                                  
                                  if (!album) {
                                    await Media.createAlbum({ name: albumName });
                                    albums = await Media.getAlbums();
                                    album = albums.albums.find(a => a.name === albumName);
                                  }
                                  
                                  await Media.savePhoto({
                                    path: fileUri.uri,
                                    albumIdentifier: album?.identifier
                                  });
                                  
                                  toast({
                                    title: "Saved to camera roll!",
                                    description: "Image saved to dreamarAI album",
                                  });
                                };
                                
                                reader.readAsDataURL(blob);
                              } else {
                                const response = await fetch(sourceUrl);
                                const blob = await response.blob();
                                const blobUrl = URL.createObjectURL(blob);
                                const link = document.createElement("a");
                                link.href = blobUrl;
                                link.download = fileName;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(blobUrl);
                                toast({
                                  title: "Download started",
                                  description: "Saving image to your device",
                                });
                              }
                            }
                          }
                        } catch (error) {
                          console.error("Download error:", error);
                          toast({
                            title: "Download failed",
                            description: "Could not save to device",
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Share2 className="h-4 w-4 mr-2" />
                          Share
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-48">
                        <DropdownMenuItem
                          onClick={async () => {
                            const shareText = `Check out my dream: "${dream.title}"`;
                            const isVideo = showVideo && dream.ai_video_url && !videoError;
                            
                            if (isNative) {
                              try {
                                let base64Data: string;
                                let fileName: string;
                                
                                if (isVideo && dream.ai_video_url) {
                                  const response = await fetch(dream.ai_video_url);
                                  const blob = await response.blob();
                                  base64Data = await new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.readAsDataURL(blob);
                                  });
                                  fileName = `dream-${dream.id}.mp4`;
                                } else {
                                  base64Data = await getImageBase64ForShare();
                                  fileName = `dream-${dream.id}.png`;
                                }
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  dream.title,
                                  shareText,
                                  "Share your dream",
                                  "native"
                                );
                              } catch (error: any) {
                                if (error.message !== 'Share canceled') {
                                  console.error("Share error:", error);
                                  toast({
                                    title: "Share failed",
                                    description: "Could not share file",
                                    variant: "destructive",
                                  });
                                }
                              }
                            } else if (navigator.share) {
                              try {
                                if (isVideo && dream.ai_video_url) {
                                  await navigator.share({
                                    title: dream.title,
                                    text: shareText,
                                    url: dream.ai_video_url,
                                  });
                                } else {
                                  const base64Data = await getImageBase64ForShare();
                                  const blob = await fetch(base64Data).then(r => r.blob());
                                  const file = new File([blob], "dream.png", { type: "image/png" });
                                  await navigator.share({
                                    title: dream.title,
                                    text: shareText,
                                    files: [file],
                                  });
                                }
                              } catch (error) {
                                console.log("Share cancelled:", error);
                              }
                            }
                          }}
                        >
                          <Share2 className="h-4 w-4 mr-2" />
                          Share via...
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={async () => {
                            const isVideo = showVideo && dream.ai_video_url && !videoError;
                            const shareText = `Check out my dream: "${dream.title}"`;
                            
                            if (isNative) {
                              try {
                                let base64Data: string;
                                let fileName: string;
                                
                                if (isVideo && dream.ai_video_url) {
                                  const response = await fetch(dream.ai_video_url);
                                  const blob = await response.blob();
                                  base64Data = await new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.readAsDataURL(blob);
                                  });
                                  fileName = `dream-${dream.id}.mp4`;
                                } else {
                                  base64Data = await getImageBase64ForShare();
                                  fileName = `dream-${dream.id}.png`;
                                }
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  dream.title,
                                  shareText,
                                  "Share to WhatsApp",
                                  "whatsapp"
                                );
                              } catch (error: any) {
                                if (error.message !== 'Share canceled') {
                                  console.error("WhatsApp share error:", error);
                                  toast({
                                    title: "Share failed",
                                    variant: "destructive",
                                  });
                                }
                              }
                            } else {
                              const mediaUrl = isVideo ? dream.ai_video_url : dream.ai_image_url;
                              window.open(`https://wa.me/?text=${encodeURIComponent(shareText + " " + mediaUrl)}`, "_blank");
                            }
                          }}
                        >
                          <MessageCircle className="h-4 w-4 mr-2" />
                          WhatsApp
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={async () => {
                            const shareText = `Check out my dream: "${dream.title}"`;
                            const isVideo = showVideo && dream.ai_video_url && !videoError;
                            
                            if (isNative) {
                              try {
                                let base64Data: string;
                                let fileName: string;
                                
                                if (isVideo && dream.ai_video_url) {
                                  const response = await fetch(dream.ai_video_url);
                                  const blob = await response.blob();
                                  base64Data = await new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.readAsDataURL(blob);
                                  });
                                  fileName = `dream-${dream.id}.mp4`;
                                } else {
                                  base64Data = await getImageBase64ForShare();
                                  fileName = `dream-${dream.id}.png`;
                                }
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  dream.title,
                                  shareText,
                                  "Share to Facebook",
                                  "facebook"
                                );
                              } catch (error: any) {
                                if (error.message !== 'Share canceled') {
                                  console.error("Facebook share error:", error);
                                  toast({
                                    title: "Share failed",
                                    variant: "destructive",
                                  });
                                }
                              }
                            } else {
                              const mediaUrl = isVideo ? dream.ai_video_url : dream.ai_image_url;
                              window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(mediaUrl!)}&quote=${encodeURIComponent(shareText)}`, "_blank");
                            }
                          }}
                        >
                          <span className="h-4 w-4 mr-2 text-center">f</span>
                          Facebook
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={async () => {
                            const isVideo = showVideo && dream.ai_video_url && !videoError;
                            const shareText = `Check out my dream: "${dream.title}"`;
                            
                            if (isNative) {
                              try {
                                let base64Data: string;
                                let fileName: string;
                                
                                if (isVideo && dream.ai_video_url) {
                                  const response = await fetch(dream.ai_video_url);
                                  const blob = await response.blob();
                                  base64Data = await new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.readAsDataURL(blob);
                                  });
                                  fileName = `dream-${dream.id}.mp4`;
                                } else {
                                  base64Data = await getImageBase64ForShare();
                                  fileName = `dream-${dream.id}.png`;
                                }
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  dream.title,
                                  shareText,
                                  "Share to X",
                                  "twitter"
                                );
                              } catch (error: any) {
                                if (error.message !== 'Share canceled') {
                                  console.error("Twitter share error:", error);
                                  toast({
                                    title: "Share failed",
                                    variant: "destructive",
                                  });
                                }
                              }
                            } else {
                              const mediaUrl = isVideo ? dream.ai_video_url : dream.ai_image_url;
                              window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText + " " + mediaUrl)}`, "_blank");
                            }
                          }}
                        >
                          <span className="h-4 w-4 mr-2 text-center">𝕏</span>
                          X (Twitter)
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={async () => {
                            const isVideo = showVideo && dream.ai_video_url && !videoError;
                            
                            if (isNative) {
                              try {
                                let base64Data: string;
                                let fileName: string;
                                
                                if (isVideo && dream.ai_video_url) {
                                  const response = await fetch(dream.ai_video_url);
                                  const blob = await response.blob();
                                  base64Data = await new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.readAsDataURL(blob);
                                  });
                                  fileName = `dream-${dream.id}.mp4`;
                                } else {
                                  base64Data = await getImageBase64ForShare();
                                  fileName = `dream-${dream.id}.png`;
                                }
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Save to photo library so user doesn't lose it
                                try {
                                  if (isVideo) {
                                    await Media.saveVideo({ path: fileUri.uri });
                                  } else {
                                    await Media.savePhoto({ path: fileUri.uri });
                                  }
                                  toast({
                                    title: "Saved to Photos!",
                                    description: "Image saved and ready to share",
                                  });
                                } catch (saveError) {
                                  console.log("Could not save to photos:", saveError);
                                }
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  dream.title,
                                  "",
                                  "Share to Instagram",
                                  "instagram"
                                );
                              } catch (error: any) {
                                if (error.message !== 'Share canceled') {
                                  console.error("Instagram share error:", error);
                                  toast({
                                    title: "Share failed",
                                    variant: "destructive",
                                  });
                                }
                              }
                            } else {
                              const mediaUrl = isVideo ? dream.ai_video_url : dream.ai_image_url;
                              window.open(`https://www.instagram.com/`, "_blank");
                              navigator.clipboard.writeText(mediaUrl!);
                              toast({
                                title: "Link copied!",
                                description: "Paste it in Instagram to share",
                              });
                            }
                          }}
                        >
                          <span className="h-4 w-4 mr-2 text-center">📷</span>
                          Instagram
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={async () => {
                            toast({
                              title: "Creating Stories format...",
                              description: "Optimizing for Instagram & TikTok",
                            });
                            
                            try {
                              const sourceUrl = dream.ai_image_url_original || dream.ai_image_url;
                              
                              if (isNative) {
                                const storiesBase64 = await getStoriesBase64(sourceUrl!, dream.title);
                                const fileName = `dream-story-${dream.id}.png`;
                                const base64Data = storiesBase64.split(',')[1];
                                
                                const fileUri = await Filesystem.writeFile({
                                  path: fileName,
                                  data: base64Data,
                                  directory: Directory.Cache,
                                });
                                
                                // Save to photo library so user doesn't lose it
                                try {
                                  await Media.savePhoto({ path: fileUri.uri });
                                  toast({
                                    title: "Saved to Photos!",
                                    description: "Story image saved and ready to share",
                                  });
                                } catch (saveError) {
                                  console.log("Could not save to photos:", saveError);
                                }
                                
                                // Use shareWithBonus to track and award bonus images
                                await handleShareWithBonus(
                                  fileUri.uri,
                                  "Share to Stories",
                                  "",
                                  "Share to Instagram/TikTok Stories",
                                  "stories"
                                );
                              } else {
                                const storiesBlob = await createStoriesImage(sourceUrl!, dream.title);
                                
                                if (navigator.share) {
                                  const file = new File([storiesBlob], "dream-story.png", { type: "image/png" });
                                  await navigator.share({
                                    title: "My Dream",
                                    files: [file],
                                  });
                                } else {
                                  // Fallback: download the stories image
                                  const blobUrl = URL.createObjectURL(storiesBlob);
                                  const link = document.createElement("a");
                                  link.href = blobUrl;
                                  link.download = `dream-story-${dream.id}.png`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                  URL.revokeObjectURL(blobUrl);
                                  toast({
                                    title: "Stories image downloaded!",
                                    description: "Upload to Instagram or TikTok Stories",
                                  });
                                }
                              }
                            } catch (error) {
                              console.error("Stories share error:", error);
                              toast({
                                title: "Share failed",
                                description: "Could not create stories format",
                                variant: "destructive",
                              });
                            }
                          }}
                        >
                          <Smartphone className="h-4 w-4 mr-2" />
                          Share to Stories
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            const mediaUrl = dream.ai_video_url || dream.ai_image_url;
                            window.open(`sms:?body=${encodeURIComponent(`Check out my dream: "${dream.title}" ${mediaUrl}`)}`, "_blank");
                          }}
                        >
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Text Message
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            const mediaUrl = dream.ai_video_url || dream.ai_image_url;
                            navigator.clipboard.writeText(mediaUrl);
                            toast({
                              title: "Link copied!",
                              description: "Share it anywhere you like",
                            });
                          }}
                        >
                          <span className="h-4 w-4 mr-2 text-center">📋</span>
                          Copy Link
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const emotionMap: Record<string, number> = {
                      happy: 100, calm: 75, neutral: 50, sad: 25, scary: 0,
                    };
                    navigate("/journal", {
                      state: {
                        description: dream.description,
                        emotion: dream.emotion ? emotionMap[dream.emotion] ?? 50 : 50,
                        imageStyle: "animated" as "animated" | "real",
                      },
                    });
                  }}
                >
                  <RefreshCw className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">Recreate</span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">Delete</span>
                </Button>
              </div>
            </div>
          </Card>

          <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this dream?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete your dream from your journal.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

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
                    const mediaUrl = (showVideo && dream.ai_video_url && !videoError) ? dream.ai_video_url : dream.ai_image_url;
                    const shareText = `Check out my dream: "${dream.title}"`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(shareText + " " + mediaUrl)}`, "_blank");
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
                    const mediaUrl = (showVideo && dream.ai_video_url && !videoError) ? dream.ai_video_url : dream.ai_image_url;
                    const shareText = `Check out my dream: "${dream.title}"`;
                    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(mediaUrl!)}&quote=${encodeURIComponent(shareText)}`, "_blank");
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
                    const mediaUrl = (showVideo && dream.ai_video_url && !videoError) ? dream.ai_video_url : dream.ai_image_url;
                    const shareText = `Check out my dream: "${dream.title}"`;
                    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText + " " + mediaUrl)}`, "_blank");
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
                    const mediaUrl = (showVideo && dream.ai_video_url && !videoError) ? dream.ai_video_url : dream.ai_image_url;
                    window.open(`https://www.instagram.com/`, "_blank");
                    navigator.clipboard.writeText(mediaUrl!);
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
                    const mediaUrl = dream.ai_video_url || dream.ai_image_url;
                    window.open(`sms:?body=${encodeURIComponent(`Check out my dream: "${dream.title}" ${mediaUrl}`)}`, "_blank");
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
                    const mediaUrl = dream.ai_video_url || dream.ai_image_url;
                    const shareText = `Check out my dream: "${dream.title}"`;
                    window.open(`mailto:?subject=${encodeURIComponent(dream.title)}&body=${encodeURIComponent(shareText + " " + mediaUrl)}`, "_blank");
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
                    const mediaUrl = dream.ai_video_url || dream.ai_image_url;
                    navigator.clipboard.writeText(mediaUrl!);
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
        </motion.div>
      </div>
    </div>
  );
};

export default DreamDetail;
