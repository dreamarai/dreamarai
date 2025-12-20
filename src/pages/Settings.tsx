import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { motion } from "framer-motion";
import { ArrowLeft, Crown, Lock, Globe, User, Zap, LogOut, Image } from "lucide-react";
import { NotificationSettings } from "@/components/NotificationSettings";
import { DreamStreak } from "@/components/DreamStreak";
import { FacePackCountdown } from "@/components/FacePackCountdown";
import { toast } from "sonner";
import { SUBSCRIPTION_TIERS } from "@/lib/pricing";

const Settings = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [defaultPublic, setDefaultPublic] = useState(false);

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
  
  const tierColors = {
    free: "text-muted-foreground",
    premium: "text-secondary",
    ultra: "text-primary",
  };
  
  const tierColor = tierColors[currentTier];
  const monthlyLimit = tierConfig.limits.imagesPerMonth >= 999999 ? "∞" : tierConfig.limits.imagesPerMonth;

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

          <h1 className="text-3xl font-bold mb-6">Settings</h1>

          {!loading && profile && (
            <>
              <Card className="p-6 bg-card/80 backdrop-blur-sm border-border mb-4 shadow-deep">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm text-muted-foreground">Current Plan</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <h3 className={`text-xl font-bold ${tierColor}`}>
                        {tierConfig.name}
                      </h3>
                      <Badge variant="secondary">
                        {profile.monthly_generations_used || 0}/{monthlyLimit} this month
                      </Badge>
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
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
