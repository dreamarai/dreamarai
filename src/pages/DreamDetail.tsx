import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ArrowLeft, Calendar, Trash2, Download, Share2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct, IAP_PRODUCTS } from "@/lib/iap";

const DreamDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isNative } = usePlatform();
  const [dream, setDream] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDream();
  }, [id]);

  const fetchDream = async () => {
    try {
      const { data, error } = await supabase
        .from("dreams")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      setDream(data);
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

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this dream?")) return;

    try {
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

  const handleRemoveWatermark = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Not authenticated",
          description: "Please log in to remove watermark",
          variant: "destructive",
        });
        navigate("/auth");
        return;
      }

      // Use native IAP on mobile, Stripe on web
      if (isNative) {
        // Native in-app purchase
        const result = await purchaseProduct(IAP_PRODUCTS.watermarkRemoval.ios);
        
        if (result) {
          toast({
            title: "Purchase successful!",
            description: "Watermark has been removed from your dream",
          });
          // Refresh dream to show without watermark
          await fetchDream();
        }
      } else {
        // Web Stripe checkout
        const { data, error } = await supabase.functions.invoke("create-payment", {
          body: { 
            priceId: "price_1SZUKTApqtTDRZX8dTdnP52W",
            dreamId: id,
          },
        });

        if (error) throw error;

        if (data?.url) {
          window.open(data.url, "_blank");
        }
      }
    } catch (error) {
      console.error("Error creating payment:", error);
      toast({
        title: "Error",
        description: "Failed to start payment process",
        variant: "destructive",
      });
    }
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

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button variant="ghost" onClick={() => navigate("/dreams")} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dreams
          </Button>

          <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-border shadow-deep rounded-3xl">
            {(dream.ai_video_url || dream.ai_image_url) && (
              <div className="relative aspect-video rounded-t-3xl overflow-hidden">
                {dream.ai_video_url ? (
                  <video
                    src={dream.ai_video_url}
                    controls
                    autoPlay
                    loop
                    muted
                    className="w-full h-full object-cover"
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
                {dream.has_watermark && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/10 backdrop-blur-[2px] pointer-events-none">
                    <span className="text-white/50 text-2xl font-bold tracking-wider">DREAMARAI</span>
                  </div>
                )}
              </div>
            )}

            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-bold">{dream.title}</h1>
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

              <div className="prose prose-invert max-w-none">
                <p className="text-foreground whitespace-pre-wrap">{dream.description}</p>
              </div>

              {dream.tags && dream.tags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap pt-2">
                  {dream.tags.map((tag: string, idx: number) => (
                    <Badge key={idx} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}

              {dream.has_watermark && (
                <Card className="p-4 bg-primary/10 border-primary/20">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Sparkles className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium mb-1">This dream has a watermark</p>
                        <p className="text-xs text-muted-foreground">
                          Upgrade to Premium or Ultra to remove watermarks from your dream images
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={handleRemoveWatermark}
                        className="flex-1"
                      >
                        Remove Watermark (£0.49)
                      </Button>
                      <Button 
                        size="sm"
                        onClick={() => navigate("/subscriptions")}
                        className="flex-1 bg-primary hover:bg-primary/90"
                      >
                        Upgrade to Remove Permanently
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              <div className="flex gap-2 pt-4 border-t border-border">
                {dream.ai_image_url && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = dream.ai_image_url;
                        link.download = `dream-${dream.id}.png`;
                        link.click();
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    <Button variant="outline" size="sm">
                      <Share2 className="h-4 w-4 mr-2" />
                      Share
                    </Button>
                  </>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  className="ml-auto"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default DreamDetail;
