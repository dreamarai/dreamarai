import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { motion } from "framer-motion";
import { ArrowLeft, Crown, Lock, Globe, User, Zap, LogOut, Image, Share2, Gift, Sparkles, FlaskConical, BarChart3, Shield, FileText, ScrollText, Video } from "lucide-react";
import { NotificationSettings } from "@/components/NotificationSettings";
import { DreamStreak } from "@/components/DreamStreak";
import { FacePackCountdown } from "@/components/FacePackCountdown";
import { AnalyticsDashboard } from "@/components/dashboard/AnalyticsDashboard";
import { BannerAd } from "@/components/BannerAd";
import { toast } from "sonner";
import { SUBSCRIPTION_TIERS } from "@/lib/pricing";
import { useShareBonus } from "@/hooks/useShareBonus";
import { hasDashboardAccess } from "@/lib/pricing";

const Settings = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [defaultPublic, setDefaultPublic] = useState(false);
  const [researchConsent, setResearchConsent] = useState(true);
  const { BONUS_IMAGES_PER_SHARE, MAX_BONUS_SHARES_PER_MONTH } = useShareBonus();

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (data) {
        setProfile(data);
        setResearchConsent(data.research_consent ?? true);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const currentTier = (profile?.subscription_tier || "free") as keyof typeof SUBSCRIPTION_TIERS;
  const tierConfig = SUBSCRIPTION_TIERS[currentTier];
  const isFreeUser = currentTier === "free";
  const hasAnalytics = hasDashboardAccess(currentTier);
  const [showAnalytics, setShowAnalytics] = useState(false);
  
  const tierColors = {
    free: "text-muted-foreground",
    premium: "text-secondary",
    ultra: "text-primary",
  };
  
  const tierColor = tierColors[currentTier];
  const monthlyLimit = tierConfig.limits.imagesPerMonth >= 999999 ? "∞" : tierConfig.limits.imagesPerMonth;

  return (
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

          <h1 className="text-3xl font-bold mb-6">Settings</h1>

          {/* Banner ad for free users - top of settings */}
          {isFreeUser && (
            <BannerAd adSlot="settings-top" className="mb-6" />
          )}

          {!loading && profile && (
            <>
              <Card className="p-6 bg-card/80 backdrop-blur-sm border-border mb-4 shadow-deep">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm text-muted-foreground">Current Plan</Label>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <h3 className={`text-xl font-bold ${tierColor}`}>
                        {tierConfig.name}
                      </h3>
                      <Badge variant="secondary">
                        {profile.monthly_generations_used || 0}/{monthlyLimit} images
                      </Badge>
                      {currentTier === "ultra" && (
                        <Badge variant="outline" className="border-primary/50 text-primary">
                          <Video className="h-3 w-3 mr-1" />
                          {profile.free_videos_remaining || 0}/2 videos
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Zap className={`h-8 w-8 ${tierColor}`} />
                </div>
              </Card>

              {/* Extra Images Purchased - show if user has any */}
              {(profile.extra_images || 0) > 0 && (
                <Card className="p-4 bg-card/80 backdrop-blur-sm border-border mb-4 shadow-deep">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/20">
                        <Image className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Bonus Dreams</p>
                        <p className="text-xs text-muted-foreground">Purchased dream images</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-lg px-3 py-1">
                      {profile.extra_images}
                    </Badge>
                  </div>
                </Card>
              )}

              {/* Face Pack Countdown */}
              {profile.face_pack_expires_at && (
                <FacePackCountdown 
                  expiresAt={profile.face_pack_expires_at} 
                  className="mb-4"
                />
              )}
              {/* Share Bonus Section - Free tier only */}
              {isFreeUser && (
                <Card className="p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/30 mb-4 shadow-deep">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-green-500/20 rounded-full">
                      <Gift className="h-5 w-5 text-green-400" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-green-400 flex items-center gap-2">
                        Earn Free Images
                        <Badge variant="outline" className="text-green-400 border-green-500/30 bg-green-500/10 text-xs">
                          Share Bonus
                        </Badge>
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Share dreams to earn <span className="font-medium text-green-400">{BONUS_IMAGES_PER_SHARE} bonus images</span> per share
                      </p>
                      <div className="mt-2 flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Share2 className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">
                            <span className="font-medium text-foreground">{profile.monthly_shares_count || 0}</span>
                            <span className="text-muted-foreground"> / {MAX_BONUS_SHARES_PER_MONTH} shares</span>
                          </span>
                        </div>
                        {(profile.monthly_share_bonus_images || 0) > 0 && (
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-green-400" />
                            <span className="text-sm font-medium text-green-400">
                              +{profile.monthly_share_bonus_images} earned
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {isFreeUser && (
                <div className="mb-4">
                  <DreamStreak
                    streakCount={profile.dream_streak_count || 0}
                    streakFaceInsertions={profile.streak_face_insertions || 0}
                    lastDreamDate={profile.last_dream_date}
                    variant="full"
                  />
                </div>
              )}
            </>
          )}

          <Card 
            className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors cursor-pointer mb-4"
            onClick={() => navigate("/profile")}
          >
            <div className="flex items-start gap-4">
              <User className="h-6 w-6 text-primary mt-1 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-lg font-semibold mb-1">Profile</h3>
                <p className="text-sm text-muted-foreground">
                  View and edit your account details
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <NotificationSettings />

            <Card 
              className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors cursor-pointer"
              onClick={() => navigate("/subscriptions")}
            >
              <div className="flex items-start gap-4">
                <Crown className="h-6 w-6 text-accent mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Subscription</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Manage your premium tier and bolt-ons
                  </p>
                  <Button variant="outline" size="sm">
                    View Plans
                  </Button>
                </div>
              </div>
            </Card>

            {/* Analytics Dashboard - Premium/Ultra only */}
            {hasAnalytics && (
              <Card className="p-6 bg-card/80 backdrop-blur-sm border-border">
                <div 
                  className="flex items-start gap-4 cursor-pointer"
                  onClick={() => setShowAnalytics(!showAnalytics)}
                >
                  <BarChart3 className="h-6 w-6 text-primary mt-1 flex-shrink-0" />
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-1">Analytics Dashboard</h3>
                    <p className="text-sm text-muted-foreground">
                      Track ad performance, generation times & conversions
                    </p>
                  </div>
                  <Button variant="ghost" size="sm">
                    {showAnalytics ? "Hide" : "Show"}
                  </Button>
                </div>
                
                {showAnalytics && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 pt-4 border-t border-border"
                  >
                    <AnalyticsDashboard dateRange={7} />
                  </motion.div>
                )}
              </Card>
            )}

            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border">
              <div className="flex items-start gap-4 mb-4">
                <Lock className="h-6 w-6 text-secondary mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Privacy</h3>
                  <p className="text-sm text-muted-foreground">
                    Control who can see your dreams
                  </p>
                </div>
              </div>
              
              <div className={`flex items-center justify-between p-4 rounded-xl transition-all duration-300 ${
                defaultPublic 
                  ? "bg-primary/20 border border-primary/30" 
                  : "bg-muted/30 border border-transparent"
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg transition-colors ${
                    defaultPublic ? "bg-primary/30" : "bg-muted"
                  }`}>
                    {defaultPublic ? (
                      <Globe className={`h-5 w-5 text-primary`} />
                    ) : (
                      <Lock className={`h-5 w-5 text-muted-foreground`} />
                    )}
                  </div>
                  <div>
                    <p className={`font-medium transition-colors ${
                      defaultPublic ? "text-primary" : "text-muted-foreground"
                    }`}>
                      {defaultPublic ? "Public by Default" : "Private by Default"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {defaultPublic 
                        ? "New dreams visible on world map" 
                        : "Only you can see your dreams"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={defaultPublic}
                  onCheckedChange={(checked) => {
                    setDefaultPublic(checked);
                    toast.success(checked ? "Dreams now public by default" : "Dreams now private by default");
                  }}
                />
              </div>

              <div className={`flex items-center justify-between p-4 rounded-xl transition-all duration-300 ${
                researchConsent 
                  ? "bg-secondary/20 border border-secondary/30" 
                  : "bg-muted/30 border border-transparent"
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg transition-colors ${
                    researchConsent ? "bg-secondary/30" : "bg-muted"
                  }`}>
                    <FlaskConical className={`h-5 w-5 ${researchConsent ? "text-secondary" : "text-muted-foreground"}`} />
                  </div>
                  <div>
                    <p className={`font-medium transition-colors ${
                      researchConsent ? "text-secondary" : "text-muted-foreground"
                    }`}>
                      Contribute to Dream Research
                    </p>
                    <p className="text-xs text-muted-foreground max-w-[200px]">
                      {researchConsent 
                        ? "Anonymized data helps sleep science" 
                        : "Not contributing to research"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={researchConsent}
                  onCheckedChange={async (checked) => {
                    setResearchConsent(checked);
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user) {
                      await supabase
                        .from("profiles")
                        .update({ research_consent: checked })
                        .eq("id", user.id);
                    }
                    toast.success(checked 
                      ? "Thanks! Your anonymized dreams help advance sleep science" 
                      : "Research contribution disabled");
                  }}
                />
              </div>
            </Card>

            {/* Ethics & Approach Link */}
            <Card 
              className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors cursor-pointer"
              onClick={() => navigate("/ethics")}
            >
              <div className="flex items-start gap-4">
                <Shield className="h-6 w-6 text-green-500 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Ethics & Approach</h3>
                  <p className="text-sm text-muted-foreground">
                    How dreamarAI respects your wellbeing
                  </p>
                </div>
              </div>
            </Card>

            {/* Terms of Service Link */}
            <Card 
              className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors cursor-pointer"
              onClick={() => navigate("/terms")}
            >
              <div className="flex items-start gap-4">
                <ScrollText className="h-6 w-6 text-blue-500 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Terms of Service</h3>
                  <p className="text-sm text-muted-foreground">
                    Usage terms and conditions
                  </p>
                </div>
              </div>
            </Card>

            {/* Privacy Policy Link */}
            <Card 
              className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors cursor-pointer"
              onClick={() => navigate("/privacy")}
            >
              <div className="flex items-start gap-4">
                <FileText className="h-6 w-6 text-purple-500 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Privacy Policy</h3>
                  <p className="text-sm text-muted-foreground">
                    How we protect your data
                  </p>
                </div>
              </div>
            </Card>

            <Button 
              variant="outline" 
              className="w-full border-destructive/50 text-destructive hover:bg-destructive/10"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate("/auth");
                toast.success("Signed out successfully");
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>

            {/* App Version */}
            <div className="text-center pt-4 pb-8">
              <p className="text-xs text-muted-foreground">
                dreamarAI v1.0.0 (Build 1)
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
