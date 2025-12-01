import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Share2, Sparkles, Plus, Pencil, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePlatform } from "@/hooks/usePlatform";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { purchaseProduct } from "@/lib/iap";

const DreamResult = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const { isNative } = usePlatform();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [currentTags, setCurrentTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [showAddTag, setShowAddTag] = useState(false);

  const dreamData = location.state as {
    imageUrl: string;
    imageUrlOriginal: string;
    videoUrl?: string;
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

  // Initialize states
  if (!isEditingTitle && !editedTitle) {
    setEditedTitle(dreamData.title);
  }
  if (currentTags.length === 0 && dreamData.tags.length > 0) {
    setCurrentTags(dreamData.tags);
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
        title: editedTitle || dreamData.title,
        description: dreamData.dreamText,
        emotion: emotionMap[parseInt(dreamData.emotion)],
        tags: currentTags,
        ai_image_url: dreamData.imageUrl,
        ai_image_url_original: dreamData.imageUrlOriginal,
        ai_video_url: dreamData.videoUrl || null,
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

  const handleShare = async () => {
    // Try native Web Share API first
    if (navigator.share) {
      try {
        const blob = await fetch(dreamData.imageUrl).then(r => r.blob());
        const file = new File([blob], "dream.png", { type: "image/png" });
        
        await navigator.share({
          title: dreamData.title,
          text: dreamData.dreamText,
          files: [file],
        });
      } catch (error) {
        console.log("Share cancelled or failed:", error);
      }
    } else {
      toast({
        title: "Share",
        description: "Use the menu below to share to your favorite platform",
      });
    }
  };

  const shareToInstagram = () => {
    handleDownload();
    toast({
      title: "Downloaded!",
      description: "Open Instagram and upload the image from your gallery",
    });
  };

  const shareToFacebook = () => {
    const url = encodeURIComponent(window.location.href);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank");
  };

  const shareToTwitter = () => {
    const text = encodeURIComponent(`Just visualized my dream: "${dreamData.title}"`);
    const url = encodeURIComponent(window.location.href);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank");
  };

  const copyToClipboard = async () => {
    try {
      const blob = await fetch(dreamData.imageUrl).then(r => r.blob());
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
    // Always use watermarked version if it exists
    const downloadUrl = dreamData.hasWatermark ? dreamData.imageUrl : dreamData.imageUrlOriginal;
    
    if (isNative) {
      // Native: Save to camera roll
      try {
        const base64Data = downloadUrl.split(',')[1];
        const fileName = `dream-${Date.now()}.png`;
        
        await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Documents,
        });

        toast({
          title: "Saved!",
          description: "Image saved to your photo gallery",
        });
      } catch (error) {
        console.error("Error saving to gallery:", error);
        toast({
          title: "Error",
          description: "Could not save to photo gallery",
          variant: "destructive",
        });
      }
    } else {
      // Web: Download as file
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `dream-${Date.now()}.png`;
      link.click();
    }
  };

  const handleWatermarkRemoval = async () => {
    try {
      const platform = isNative ? (usePlatform().isIOS ? 'ios' : 'android') : 'web';
      
      if (isNative) {
        // Trigger IAP for watermark removal
        await purchaseProduct('com.dreamarai.watermark.removal');
        toast({
          title: "Purchase successful!",
          description: "Watermark removed from this dream",
        });
        // Save the dream with watermark removed
        await handleSave();
      } else {
        // Web users go to subscription page
        await handleSave();
        navigate("/subscriptions");
      }
    } catch (error) {
      console.error("Purchase error:", error);
      toast({
        title: "Purchase failed",
        description: "Could not complete watermark removal",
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
              {dreamData.videoUrl ? (
                <video
                  src={dreamData.videoUrl}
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
              {dreamData.hasWatermark && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/10 backdrop-blur-[2px] pointer-events-none">
                  <span className="text-white/50 text-2xl font-bold tracking-wider">DREAMARAI</span>
                </div>
              )}
            </div>

            <div className="p-6 space-y-4">
              <div>
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 mb-2">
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
                  <div className="flex items-center gap-2 mb-2 group">
                    <h2 className="text-2xl font-bold">{editedTitle || dreamData.title}</h2>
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
                <p className="text-muted-foreground mb-3">{dreamData.dreamText}</p>
                
                {/* Tags Section */}
                <div className="flex flex-wrap gap-2 items-center">
                  {currentTags.map((tag, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="cursor-pointer hover:bg-destructive/20"
                      onClick={() => handleRemoveTag(tag)}
                    >
                      {tag} ×
                    </Badge>
                  ))}
                  
                  {showAddTag ? (
                    <div className="flex items-center gap-2">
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

              {dreamData.hasWatermark && (
                <Card className="p-4 bg-primary/10 border-primary/20 overflow-hidden">
                  <div className="space-y-3 w-full">
                    <div className="flex items-start gap-3">
                      <Sparkles className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium mb-1">Free Tier Watermark</p>
                        <p className="text-xs text-muted-foreground">
                          Upgrade to Premium or Ultra to remove watermarks from your dream images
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
                        Save & Remove Watermark (£0.49)
                      </Button>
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
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      <Share2 className="h-4 w-4 mr-2" />
                      Share
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={shareToInstagram}>
                      Instagram
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={shareToFacebook}>
                      Facebook
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={shareToTwitter}>
                      Twitter/X
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={copyToClipboard}>
                      Copy Image
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleShare}>
                      More...
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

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
