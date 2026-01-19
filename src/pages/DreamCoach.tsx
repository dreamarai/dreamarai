import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Brain, 
  ArrowLeft, 
  Sparkles, 
  Eye, 
  Compass, 
  Moon, 
  Film,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Lock,
  CreditCard
} from "lucide-react";
import { toast } from "sonner";
import logo from "@/assets/logo.png";
import { Session } from "@supabase/supabase-js";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { triggerPurchaseConfetti } from "@/lib/confetti";
import { STRIPE_PRICES } from "@/lib/pricing";

interface Dream {
  id: string;
  title: string;
  description: string;
  emotion: string | null;
  tags: string[] | null;
  created_at: string;
  ai_image_url: string | null;
}

interface DreamAnalysis {
  id?: string;
  dreamMeaning: string;
  dreamSignals: string[];
  coachGuidance: string[];
  lucidPrimingCue: string;
  dreamflixStitch: {
    episodeTitle: string;
    concept: string;
  };
}

const DreamCoach = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState<string>("free");
  const [coachUsed, setCoachUsed] = useState(0);
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [selectedDream, setSelectedDream] = useState<Dream | null>(null);
  const [analysis, setAnalysis] = useState<DreamAnalysis | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    meaning: true,
    signals: true,
    guidance: true,
    lucid: true,
    dreamflix: true,
  });
  
  // Scroll state for Apple-style arrows
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScrollButtons = () => {
    const el = scrollRef.current;
    if (el) {
      setCanScrollLeft(el.scrollLeft > 0);
      setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
    }
  };

  useEffect(() => {
    checkScrollButtons();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScrollButtons);
      window.addEventListener("resize", checkScrollButtons);
      const timer = setTimeout(checkScrollButtons, 100);
      return () => {
        el.removeEventListener("scroll", checkScrollButtons);
        window.removeEventListener("resize", checkScrollButtons);
        clearTimeout(timer);
      };
    }
  }, [dreams]);

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (el) {
      const scrollAmount = el.clientWidth * 0.8;
      el.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      setSession(currentSession);
      if (!currentSession) {
        navigate("/auth");
        return;
      }
      
      // Check subscription tier and usage
      const { data: profile } = await supabase
        .from("profiles")
        .select("subscription_tier, monthly_coach_analyses_used")
        .eq("id", currentSession.user.id)
        .maybeSingle();
      
      if (profile) {
        setSubscriptionTier(profile.subscription_tier || "free");
        setCoachUsed(profile.monthly_coach_analyses_used || 0);
      }

      // Check if returning from a coach purchase
      const coachPurchased = searchParams.get("coach_purchased");
      const dreamIdParam = searchParams.get("dream_id");
      if (coachPurchased === "true") {
        toast.success("Dream Coach analysis purchased! Generating now...");
        triggerPurchaseConfetti();
      }

      // Fetch recent dreams
      const { data: dreamsData } = await supabase
        .from("dreams")
        .select("id, title, description, emotion, tags, created_at, ai_image_url")
        .eq("user_id", currentSession.user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (dreamsData && dreamsData.length > 0) {
        setDreams(dreamsData);
        
        // If returning from purchase with a specific dream, select it
        const dreamIdParam = searchParams.get("dream_id");
        const targetDream = dreamIdParam 
          ? dreamsData.find(d => d.id === dreamIdParam) || dreamsData[0]
          : dreamsData[0];
        
        setSelectedDream(targetDream);
        
        // Check for existing analysis
        const { data: existingAnalysis } = await supabase
          .from("dream_coach_analyses")
          .select("*")
          .eq("dream_id", targetDream.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingAnalysis) {
          setAnalysis({
            id: existingAnalysis.id,
            dreamMeaning: existingAnalysis.dream_meaning,
            dreamSignals: existingAnalysis.dream_signals as string[],
            coachGuidance: existingAnalysis.coach_guidance as string[],
            lucidPrimingCue: existingAnalysis.lucid_priming_cue || "",
            dreamflixStitch: existingAnalysis.dreamflix_stitch as { episodeTitle: string; concept: string },
          });
        } else if (searchParams.get("coach_purchased") === "true" || profile?.subscription_tier !== "free" || (profile?.monthly_coach_analyses_used || 0) < 3) {
          // Auto-generate if purchased, or if not free tier, or if free tier with uses remaining
          generateAnalysis(targetDream, dreamsData.filter(d => d.id !== targetDream.id));
        }
      }
      
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      if (!currentSession) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, searchParams]);

  // Check if user can analyze (free tier limit check)
  const canAnalyze = subscriptionTier !== "free" || coachUsed < 3;
  const analysesRemaining = subscriptionTier === "free" ? Math.max(0, 3 - coachUsed) : Infinity;

  const purchaseAnalysis = async (dreamId: string) => {
    setPurchasing(true);
    try {
      const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
        body: {
          priceId: STRIPE_PRICES.DREAM_COACH_ANALYSIS,
          dreamId,
          boltOnType: "dream_coach",
        },
      });

      if (error) throw error;

      if (data?.url) {
        const opened = window.open(data.url, "_blank", "noopener,noreferrer");
        if (!opened) {
          window.location.href = data.url;
        } else {
          toast.success("Checkout opened in new tab");
        }
      }
    } catch (error) {
      console.error("Purchase error:", error);
      toast.error("Failed to start purchase. Please try again.");
    } finally {
      setPurchasing(false);
    }
  };

  const generateAnalysis = async (dream: Dream, pastDreams: Dream[]) => {
    setAnalyzing(true);
    setAnalysis(null);
    
    try {
      const { data, error } = await supabase.functions.invoke("dream-coach-analysis", {
        body: {
          dreamId: dream.id,
          dream: {
            title: dream.title,
            description: dream.description,
            emotion: dream.emotion,
            tags: dream.tags,
          },
          pastDreams: pastDreams.slice(0, 5).map(d => ({
            title: d.title,
            emotion: d.emotion,
            tags: d.tags,
          })),
        },
      });

      if (error) throw error;
      
      if (data?.analysis) {
        setAnalysis(data.analysis);
        toast.success("Dream analysis complete!");
      }
    } catch (error) {
      console.error("Analysis error:", error);
      toast.error("Failed to generate analysis. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDreamSelect = async (dream: Dream) => {
    setSelectedDream(dream);
    setAnalysis(null);
    
    // Check for existing analysis
    const { data: existingAnalysis } = await supabase
      .from("dream_coach_analyses")
      .select("*")
      .eq("dream_id", dream.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingAnalysis) {
      setAnalysis({
        id: existingAnalysis.id,
        dreamMeaning: existingAnalysis.dream_meaning,
        dreamSignals: existingAnalysis.dream_signals as string[],
        coachGuidance: existingAnalysis.coach_guidance as string[],
        lucidPrimingCue: existingAnalysis.lucid_priming_cue || "",
        dreamflixStitch: existingAnalysis.dreamflix_stitch as { episodeTitle: string; concept: string },
      });
    }
    // Don't auto-generate - let user click analyze or purchase
  };

  const handleAnalyzeClick = () => {
    if (!selectedDream) return;
    
    if (!canAnalyze) {
      // Offer purchase option
      return;
    }
    
    generateAnalysis(selectedDream, dreams.filter(d => d.id !== selectedDream.id));
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="dreamarAI" className="h-24 w-24 animate-pulse rounded-3xl" />
          <p className="text-muted-foreground">Loading Dream Coach...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-nebula p-4 pt-safe relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-starfield opacity-30" />
      
      <div className="max-w-4xl mx-auto relative">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/")}
            className="hover:bg-primary/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-violet-500 to-purple-600 p-2 rounded-xl">
              <Brain className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Dream Coach</h1>
              <p className="text-xs text-muted-foreground">
                {subscriptionTier === "free" ? `${analysesRemaining} of 3 left` : "Unlimited"}
              </p>
            </div>
          </div>
          
          {subscriptionTier === "free" && (
            <Badge variant="outline" className="text-xs border-primary/50 text-primary">
              Free Tier
            </Badge>
          )}
        </motion.header>

        {/* Dream Selector */}
        {dreams.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-6"
          >
            <p className="text-sm text-muted-foreground mb-2">Select a dream to analyze:</p>
            <div className="relative">
              {/* Left Arrow */}
              <AnimatePresence>
                {canScrollLeft && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => scroll("left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 flex items-center justify-center shadow-lg hover:bg-background hover:scale-105 transition-all duration-200"
                    aria-label="Scroll left"
                  >
                    <ChevronLeft className="h-4 w-4 text-foreground" />
                  </motion.button>
                )}
              </AnimatePresence>

              <div
                ref={scrollRef}
                className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide scroll-smooth px-1"
              >
                {dreams.map((dream) => (
                  <Button
                    key={dream.id}
                    variant={selectedDream?.id === dream.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleDreamSelect(dream)}
                    className={`whitespace-nowrap flex-shrink-0 ${
                      selectedDream?.id === dream.id 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-card/50 border-border/50"
                    }`}
                  >
                    {dream.title.length > 20 ? `${dream.title.slice(0, 20)}...` : dream.title}
                  </Button>
                ))}
              </div>

              {/* Right Arrow */}
              <AnimatePresence>
                {canScrollRight && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => scroll("right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 flex items-center justify-center shadow-lg hover:bg-background hover:scale-105 transition-all duration-200"
                    aria-label="Scroll right"
                  >
                    <ChevronRight className="h-4 w-4 text-foreground" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* Selected Dream Card */}
        {selectedDream && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <Card className="p-4 bg-card/80 backdrop-blur-sm border-border/50">
              <div className="flex items-start gap-4">
                {/* Dream Image */}
                {selectedDream.ai_image_url ? (
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 rounded-xl overflow-hidden border border-border/50">
                    <img 
                      src={selectedDream.ai_image_url} 
                      alt={selectedDream.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 rounded-xl bg-muted/30 border border-border/50 flex items-center justify-center">
                    <Moon className="h-8 w-8 text-muted-foreground/50" />
                  </div>
                )}
                
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-semibold">{selectedDream.title}</h2>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                    {selectedDream.description}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {selectedDream.emotion && (
                      <span className="text-xs px-2 py-1 bg-primary/20 rounded-full">
                        {selectedDream.emotion}
                      </span>
                    )}
                    {selectedDream.tags?.slice(0, 3).map(tag => (
                      <span key={tag} className="text-xs px-2 py-1 bg-accent/20 rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                {analysis ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleAnalyzeClick}
                    disabled={analyzing || (!canAnalyze && !analysis)}
                    className="hover:bg-primary/10"
                  >
                    <RefreshCw className={`h-4 w-4 ${analyzing ? 'animate-spin' : ''}`} />
                  </Button>
                ) : canAnalyze ? (
                  <Button
                    size="sm"
                    onClick={handleAnalyzeClick}
                    disabled={analyzing}
                    className="bg-primary"
                  >
                    <Brain className="h-4 w-4 mr-1" />
                    Analyze
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => purchaseAnalysis(selectedDream.id)}
                    disabled={purchasing}
                    className="bg-gradient-to-r from-violet-500 to-purple-600"
                  >
                    <CreditCard className="h-4 w-4 mr-1" />
                    {purchasing ? "..." : "£0.99"}
                  </Button>
                )}
              </div>
            </Card>

            {/* Purchase prompt for free users at limit */}
            {!canAnalyze && !analysis && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4"
              >
                <Card className="p-4 bg-gradient-to-br from-violet-500/10 to-purple-600/10 border-violet-500/30">
                  <div className="flex items-start gap-3">
                    <Lock className="h-5 w-5 text-violet-400 mt-0.5" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-sm">Monthly Limit Reached</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        You've used all 3 free Dream Coach analyses this month.
                      </p>
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          onClick={() => purchaseAnalysis(selectedDream.id)}
                          disabled={purchasing}
                          className="bg-gradient-to-r from-violet-500 to-purple-600"
                        >
                          <CreditCard className="h-4 w-4 mr-1" />
                          {purchasing ? "Processing..." : "Buy for £0.99"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate("/subscriptions")}
                        >
                          <Sparkles className="h-4 w-4 mr-1" />
                          Upgrade
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Analysis Loading State */}
        {analyzing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="p-4 bg-card/60 backdrop-blur-sm border-border/50">
                <div className="flex items-center gap-3 mb-3">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-5 w-40" />
                </div>
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-3/4" />
              </Card>
            ))}
          </motion.div>
        )}

        {/* Analysis Results */}
        <AnimatePresence mode="wait">
          {analysis && !analyzing && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              {/* Dream Meaning */}
              <AnalysisSection
                icon={<Sparkles className="h-5 w-5 text-yellow-400" />}
                title="Dream Meaning: What Your Mind Might Be Exploring"
                expanded={expandedSections.meaning}
                onToggle={() => toggleSection("meaning")}
                gradient="from-yellow-500/20 to-orange-500/20"
              >
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {analysis.dreamMeaning}
                </p>
              </AnalysisSection>

              {/* Dream Signals */}
              <AnalysisSection
                icon={<Eye className="h-5 w-5 text-cyan-400" />}
                title="Your Dream Signals Tonight"
                expanded={expandedSections.signals}
                onToggle={() => toggleSection("signals")}
                gradient="from-cyan-500/20 to-blue-500/20"
              >
                <ul className="space-y-2">
                  {analysis.dreamSignals.map((signal, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="text-cyan-400 mt-1">✦</span>
                      <span>{signal}</span>
                    </li>
                  ))}
                </ul>
              </AnalysisSection>

              {/* Coach Guidance */}
              <AnalysisSection
                icon={<Compass className="h-5 w-5 text-green-400" />}
                title="Dream Coach Guidance (Ultra Level)"
                expanded={expandedSections.guidance}
                onToggle={() => toggleSection("guidance")}
                gradient="from-green-500/20 to-emerald-500/20"
              >
                <ul className="space-y-3">
                  {analysis.coachGuidance.map((guidance, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="bg-green-500/20 text-green-400 rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{guidance}</span>
                    </li>
                  ))}
                </ul>
              </AnalysisSection>

              {/* Lucid Priming Cue */}
              <AnalysisSection
                icon={<Moon className="h-5 w-5 text-purple-400" />}
                title="Your Lucid Dream Priming Cue"
                expanded={expandedSections.lucid}
                onToggle={() => toggleSection("lucid")}
                gradient="from-purple-500/20 to-violet-500/20"
              >
                <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-4">
                  <p className="text-sm italic text-center">
                    "{analysis.lucidPrimingCue}"
                  </p>
                </div>
              </AnalysisSection>

              {/* Dreamflix Stitch */}
              <AnalysisSection
                icon={<Film className="h-5 w-5 text-rose-400" />}
                title="Dreamflix Stitch Suggestion (Ultra Feature)"
                expanded={expandedSections.dreamflix}
                onToggle={() => toggleSection("dreamflix")}
                gradient="from-rose-500/20 to-pink-500/20"
              >
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg p-4">
                  <h4 className="font-semibold text-rose-300 mb-2">
                    🎬 {analysis.dreamflixStitch?.episodeTitle || "Episode Title"}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {analysis.dreamflixStitch?.concept || "Episode concept"}
                  </p>
                </div>
              </AnalysisSection>
            </motion.div>
          )}
        </AnimatePresence>

        {/* No Dreams State */}
        {!loading && dreams.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <Brain className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h2 className="text-xl font-semibold mb-2">No Dreams Yet</h2>
            <p className="text-muted-foreground mb-6">
              Record your first dream to receive personalized insights from your Dream Coach.
            </p>
            <Button onClick={() => navigate("/journal")} className="bg-primary">
              <Sparkles className="h-4 w-4 mr-2" />
              Record a Dream
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
};

interface AnalysisSectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  gradient: string;
}

const AnalysisSection = ({ icon, title, children, expanded, onToggle, gradient }: AnalysisSectionProps) => (
  <Card className={`overflow-hidden bg-card/80 backdrop-blur-sm border-border/50`}>
    <button
      onClick={onToggle}
      className={`w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors`}
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg bg-gradient-to-br ${gradient}`}>
          {icon}
        </div>
        <h3 className="font-semibold text-sm md:text-base text-left">{title}</h3>
      </div>
      {expanded ? (
        <ChevronUp className="h-4 w-4 text-muted-foreground" />
      ) : (
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      )}
    </button>
    <AnimatePresence>
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-4">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  </Card>
);

export default DreamCoach;
