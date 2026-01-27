import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { BookOpen, Map, Settings, Crown, Sparkles, Eye, TrendingUp, Brain, Film, Lock } from "lucide-react";
import { HomeDashboard } from "@/components/dashboard/HomeDashboard";
import { ProfileCompletionBanner } from "@/components/ProfileCompletionBanner";
import { CloudEyeLogo } from "@/components/CloudEyeLogo";
import { Session } from "@supabase/supabase-js";
import { shouldShowAds } from "@/lib/pricing";
import { useHomeTrending } from "@/hooks/useHomeTrending";

const Index = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string>("free");
  const [dreamCount, setDreamCount] = useState<number | null>(null);
  const navigate = useNavigate();
  const { trendingDescription } = useHomeTrending();
  
  const showAds = shouldShowAds(subscriptionTier);

  // Safety timeout to prevent infinite loading
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (loading) {
        console.warn("Index: Loading timeout - forcing load complete");
        setLoading(false);
      }
    }, 5000);
    return () => clearTimeout(timeout);
  }, [loading]);

  useEffect(() => {
    let mounted = true;

    // Check for existing session FIRST
    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      if (!mounted) return;
      
      setSession(currentSession);
      setLoading(false);
      
      // Fetch subscription tier and dream count
      if (currentSession?.user) {
        const [profileResult, dreamCountResult] = await Promise.all([
          supabase
            .from("profiles")
            .select("subscription_tier")
            .eq("id", currentSession.user.id)
            .maybeSingle(),
          supabase
            .from("dreams")
            .select("id", { count: "exact", head: true })
            .eq("user_id", currentSession.user.id)
        ]);
        
        if (mounted) {
          if (profileResult.data?.subscription_tier) {
            setSubscriptionTier(profileResult.data.subscription_tier);
          }
          if (dreamCountResult.count !== null) {
            setDreamCount(dreamCountResult.count);
          }
        }
      }
    });

    // Set up auth state listener for future changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, currentSession) => {
        if (!mounted) return;
        
        setSession(currentSession);
        setLoading(false);
        
        // Defer profile fetch to avoid deadlock
        if (currentSession?.user) {
          setTimeout(async () => {
            if (!mounted) return;
            const [profileResult, dreamCountResult] = await Promise.all([
              supabase
                .from("profiles")
                .select("subscription_tier")
                .eq("id", currentSession.user.id)
                .maybeSingle(),
              supabase
                .from("dreams")
                .select("id", { count: "exact", head: true })
                .eq("user_id", currentSession.user.id)
            ]);
            
            if (mounted) {
              if (profileResult.data?.subscription_tier) {
                setSubscriptionTier(profileResult.data.subscription_tier);
              }
              if (dreamCountResult.count !== null) {
                setDreamCount(dreamCountResult.count);
              }
            }
          }, 0);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-pulse">
            <CloudEyeLogo size="lg" animate={false} />
          </div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-starfield opacity-50" />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7 }}
          className="relative text-center space-y-8 max-w-2xl"
        >
          <CloudEyeLogo size="xl" className="mx-auto" />
          
          <div className="space-y-4">
            <h1 className="text-6xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
              dreamarAI
            </h1>
            <p className="text-xl text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Transform your dreams into stunning visual art with AI. Record, visualize, and explore the cosmos of your subconscious.
            </p>
          </div>

          <div className="flex justify-center">
            <Button
              size="lg"
              onClick={() => navigate("/auth")}
              className="bg-primary hover:bg-primary/90 shadow-glow text-lg px-8"
            >
              <Eye className="mr-2 h-5 w-5" />
              Start Dreaming
            </Button>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 pt-8">
            <Card className="p-4 bg-card/40 backdrop-blur-sm border-border/50">
              <Sparkles className="h-8 w-8 text-primary mb-2 mx-auto" />
              <p className="text-sm font-medium">AI Dream Art</p>
            </Card>
            <Card className="p-4 bg-card/40 backdrop-blur-sm border-border/50">
              <BookOpen className="h-8 w-8 text-accent mb-2 mx-auto" />
              <p className="text-sm font-medium">Dream Journal</p>
            </Card>
            <Card className="p-4 bg-card/40 backdrop-blur-sm border-border/50">
              <TrendingUp className="h-8 w-8 text-secondary mb-2 mx-auto" />
              <p className="text-sm font-medium">Global Trends</p>
            </Card>
          </div>
        </motion.div>
      </div>
    );
  }

  const features = [
    {
      icon: Sparkles,
      title: "Record Dream",
      description: "Capture your latest vision",
      path: "/journal",
      gradient: "from-primary via-accent to-primary",
      primary: true,
    },
    {
      icon: BookOpen,
      title: "My Journal",
      description: dreamCount !== null 
        ? `${dreamCount} dream${dreamCount !== 1 ? 's' : ''} saved`
        : "View your collection",
      path: "/dreams",
      gradient: "from-accent to-secondary",
    },
    {
      icon: Map,
      title: "Trending Map",
      description: trendingDescription,
      path: "/map",
      gradient: "from-secondary to-primary",
    },
    {
      icon: Crown,
      title: "Subscriptions",
      description: "Go deeper into your subconscious",
      path: "/subscriptions",
      gradient: "from-primary to-accent",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-nebula p-4 pt-safe relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-starfield opacity-30" />
      
      <div className="max-w-6xl mx-auto relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex items-center justify-between mb-12">
            <CloudEyeLogo size="sm" animate={false} className="md:w-16 md:h-16" />
            <div className="text-center">
              <h1 className="text-2xl md:text-4xl font-bold">dreamarAI</h1>
              <p className="text-sm md:text-base text-muted-foreground">Welcome back, dreamer</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/settings")}
              className="hover:bg-primary/10"
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.path}
                  initial={{ opacity: 0, y: 20 }}
                  animate={feature.primary ? {
                    opacity: 1,
                    y: 0,
                    scale: [1, 1.03, 1],
                    boxShadow: [
                      "0 0 0px hsl(271 100% 68% / 0)",
                      "0 0 20px hsl(271 100% 68% / 0.4)",
                      "0 0 0px hsl(271 100% 68% / 0)"
                    ]
                  } : { opacity: 1, y: 0 }}
                  transition={feature.primary ? {
                    opacity: { duration: 0.5, delay: index * 0.1 },
                    y: { duration: 0.5, delay: index * 0.1 },
                    scale: { duration: 1.2, delay: 2, repeat: Infinity, repeatDelay: 6, ease: "easeInOut" },
                    boxShadow: { duration: 1.2, delay: 2, repeat: Infinity, repeatDelay: 6, ease: "easeInOut" }
                  } : { duration: 0.5, delay: index * 0.1 }}
                  className="h-full"
                >
                  <Card
                    className={`p-4 md:p-6 backdrop-blur-sm cursor-pointer transition-all group relative overflow-hidden h-full ${
                      feature.primary
                        ? "bg-primary/10 border-primary shadow-glow"
                        : "bg-card/80 border-border hover:border-primary/50 hover:shadow-glow"
                    }`}
                    onClick={() => navigate(feature.path)}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-10 transition-opacity`} />
                    <div className="relative">
                      <div className={`bg-gradient-to-br ${feature.gradient} p-3 rounded-lg w-fit mb-4 group-hover:scale-110 transition-transform`}>
                        <Icon className="h-6 w-6 text-foreground" />
                      </div>
                      <h3 className="text-xl font-semibold mb-1">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Ultra-Exclusive Features */}
          <div className="grid grid-cols-2 gap-4 md:gap-6 mb-8">
            {[
              {
                icon: Brain,
                title: "Dream Coach",
                description: "AI-powered dream analysis",
                path: "/dream-coach",
                gradient: "from-violet-500 to-purple-600",
              },
              {
                icon: Film,
                title: "Dreamflix",
                description: "Stream your dream videos",
                path: "/dreamflix",
                gradient: "from-rose-500 to-pink-600",
              },
            ].map((feature, index) => {
              const Icon = feature.icon;
              const isUltra = subscriptionTier === "ultra";
              // Dream Coach is available for all users (free gets 3/month), Dreamflix is ultra only
              const hasAccess = feature.path === "/dream-coach" ? true : isUltra;
              const lockLabel = "Ultra Only";
              return (
                <motion.div
                  key={feature.path}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
                  className="h-full"
                >
                  <Card
                    className={`p-4 md:p-6 backdrop-blur-sm cursor-pointer transition-all group relative overflow-hidden h-full bg-card/80 border-border ${
                      hasAccess ? "hover:border-primary/50 hover:shadow-glow" : ""
                    }`}
                    onClick={() => hasAccess ? navigate(feature.path) : navigate("/subscriptions")}
                  >
                    {/* Blur overlay for users without access */}
                    {!hasAccess && (
                      <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
                        <Lock className="h-6 w-6 text-muted-foreground mb-2" />
                        <span className="text-xs text-muted-foreground font-medium">{lockLabel}</span>
                      </div>
                    )}
                    <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-10 transition-opacity`} />
                    {/* Free tier indicator for Dream Coach */}
                    {feature.path === "/dream-coach" && subscriptionTier === "free" && (
                      <div className="absolute top-2 right-2 z-20">
                        <span className="text-[10px] font-medium bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                          3 free/month
                        </span>
                      </div>
                    )}
                    <div className="relative">
                      <div className={`bg-gradient-to-br ${feature.gradient} p-3 rounded-lg w-fit mb-4 group-hover:scale-110 transition-transform`}>
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                      <h3 className="text-xl font-semibold mb-1">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Ad Banner - Free Tier Only */}
          {showAds && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mb-6"
            >
              <Card className="relative overflow-hidden bg-gradient-to-r from-muted/50 via-muted/30 to-muted/50 border-border/50">
                <div className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="bg-muted/50 px-2 py-0.5 rounded text-[10px] text-muted-foreground uppercase tracking-wider">
                      Ad
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                      {/* AdSense/AdMob banner will be inserted here */}
                      <div className="text-center py-4">
                        <p className="text-sm text-muted-foreground">Advertisement</p>
                        <p className="text-xs text-muted-foreground/60 mt-1">
                          Upgrade to Premium to remove ads
                        </p>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => navigate("/subscriptions")}
                  >
                    <Crown className="h-3 w-3 mr-1" />
                    Remove Ads
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {/* Personalized Dashboard */}
          <HomeDashboard subscriptionTier={subscriptionTier} />
        </motion.div>
      </div>

      {/* Profile Completion Banner */}
      {session?.user?.id && (
        <ProfileCompletionBanner userId={session.user.id} />
      )}
    </div>
  );
};

export default Index;
