import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { BookOpen, Map, Settings, User, Sparkles, Moon } from "lucide-react";

const Index = () => {
  const [user, setUser] = useState<any>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-starfield animate-pulse" />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8 }}
          className="text-center relative z-10"
        >
          <motion.div
            initial={{ y: -20 }}
            animate={{ y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <Moon className="h-24 w-24 mx-auto mb-6 text-primary animate-pulse" />
            <h1 className="text-6xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent mb-4">
              Dreamarai
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-md mx-auto">
              Capture your dreams. Visualize your subconscious. Explore the collective dreamscape.
            </p>
          </motion.div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            <Button
              onClick={() => navigate("/auth")}
              size="lg"
              className="bg-primary hover:bg-primary/90 shadow-glow text-lg px-8"
            >
              Begin Your Journey
            </Button>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-center mb-12 pt-8">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent mb-2">
              Dreamarai
            </h1>
            <p className="text-muted-foreground">Welcome back, dreamer</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/journal")}
              className="bg-card border border-border rounded-2xl p-6 shadow-deep hover:border-primary transition-all text-left"
            >
              <Sparkles className="h-8 w-8 text-primary mb-3" />
              <h2 className="text-2xl font-semibold mb-2">Record Dream</h2>
              <p className="text-muted-foreground">
                Capture your latest dream and generate AI visuals
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/dreams")}
              className="bg-card border border-border rounded-2xl p-6 shadow-deep hover:border-primary transition-all text-left"
            >
              <BookOpen className="h-8 w-8 text-secondary mb-3" />
              <h2 className="text-2xl font-semibold mb-2">Dream Log</h2>
              <p className="text-muted-foreground">
                View and explore your dream history
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/map")}
              className="bg-card border border-border rounded-2xl p-6 shadow-deep hover:border-primary transition-all text-left"
            >
              <Map className="h-8 w-8 text-accent mb-3" />
              <h2 className="text-2xl font-semibold mb-2">Dream Map</h2>
              <p className="text-muted-foreground">
                Explore global dream trends
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/profile")}
              className="bg-card border border-border rounded-2xl p-6 shadow-deep hover:border-primary transition-all text-left"
            >
              <User className="h-8 w-8 text-primary mb-3" />
              <h2 className="text-2xl font-semibold mb-2">Profile</h2>
              <p className="text-muted-foreground">
                Manage your account and settings
              </p>
            </motion.button>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="text-center"
          >
            <Button
              variant="ghost"
              onClick={() => navigate("/settings")}
              className="text-muted-foreground"
            >
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default Index;
