import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { User, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ProfileCompletionBannerProps {
  userId: string;
}

export const ProfileCompletionBanner = ({ userId }: ProfileCompletionBannerProps) => {
  const [showBanner, setShowBanner] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkProfileCompletion = async () => {
      // Check if user has dismissed this session
      const dismissedKey = `profile_banner_dismissed_${userId}`;
      if (sessionStorage.getItem(dismissedKey)) {
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, date_of_birth, sex, ethnicity")
        .eq("id", userId)
        .maybeSingle();

      // Show banner if profile is incomplete
      const isIncomplete = !profile?.first_name || !profile?.date_of_birth || !profile?.sex || !profile?.ethnicity;
      setShowBanner(isIncomplete);
    };

    checkProfileCompletion();
  }, [userId]);

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem(`profile_banner_dismissed_${userId}`, "true");
    setTimeout(() => setShowBanner(false), 300);
  };

  const handleCompleteProfile = () => {
    navigate("/profile");
  };

  return (
    <AnimatePresence>
      {showBanner && !dismissed && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-safe"
        >
          <div className="max-w-2xl mx-auto">
            <div className="bg-gradient-to-r from-primary/90 via-accent/90 to-primary/90 backdrop-blur-md rounded-2xl p-4 shadow-glow border border-primary/30">
              <div className="flex items-center gap-4">
                <div className="bg-background/20 p-2.5 rounded-xl shrink-0">
                  <User className="h-5 w-5 text-foreground" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground text-sm md:text-base">
                    Complete your profile
                  </h3>
                  <p className="text-foreground/80 text-xs md:text-sm">
                    Add details for more personalized dream imagery
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={handleCompleteProfile}
                    className="bg-background/20 hover:bg-background/30 text-foreground border-0 shadow-none"
                  >
                    <span className="hidden sm:inline">Complete</span>
                    <ArrowRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                  
                  <button
                    onClick={handleDismiss}
                    className="p-1.5 rounded-lg hover:bg-background/20 transition-colors text-foreground/70 hover:text-foreground"
                    aria-label="Dismiss"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
