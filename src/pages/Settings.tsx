import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { ArrowLeft, Bell, Crown, Lock, User, Zap } from "lucide-react";

const Settings = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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

  const tierInfo = {
    free: { name: "Free", color: "text-muted-foreground", limit: 3 },
    premium: { name: "Premium", color: "text-secondary", limit: 15 },
    ultra: { name: "Ultra", color: "text-primary", limit: "∞" },
  };

  const currentTier = profile?.subscription_tier || "free";
  const tierData = tierInfo[currentTier as keyof typeof tierInfo];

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
            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border mb-4 shadow-deep">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm text-muted-foreground">Current Plan</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <h3 className={`text-xl font-bold ${tierData.color}`}>
                      {tierData.name}
                    </h3>
                    <Badge variant="secondary">
                      {profile.weekly_generations_used}/{tierData.limit} this week
                    </Badge>
                  </div>
                </div>
                <Zap className={`h-8 w-8 ${tierData.color}`} />
              </div>
            </Card>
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
            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors">
              <div className="flex items-start gap-4">
                <Bell className="h-6 w-6 text-primary mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Push Notifications</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Get reminded every morning to record your dreams
                  </p>
                  <Badge variant="secondary">Requires native app</Badge>
                </div>
              </div>
            </Card>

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

            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border hover:border-primary/30 transition-colors">
              <div className="flex items-start gap-4">
                <Lock className="h-6 w-6 text-secondary mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Privacy</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Control who can see your dreams
                  </p>
                  <p className="text-xs text-muted-foreground">
                    All dreams are private by default
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
