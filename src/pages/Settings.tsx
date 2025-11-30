import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { ArrowLeft, Bell, Crown, Lock } from "lucide-react";

const Settings = () => {
  const navigate = useNavigate();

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

          <div className="space-y-4">
            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border">
              <div className="flex items-start gap-4">
                <Bell className="h-6 w-6 text-primary mt-1" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Push Notifications</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Get reminded every morning to record your dreams
                  </p>
                  <Button variant="outline" size="sm">
                    Configure
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="p-6 bg-card/80 backdrop-blur-sm border-border">
              <div className="flex items-start gap-4">
                <Crown className="h-6 w-6 text-accent mt-1" />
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
              <div className="flex items-start gap-4">
                <Lock className="h-6 w-6 text-secondary mt-1" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-1">Privacy</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Control who can see your dreams
                  </p>
                  <Button variant="outline" size="sm">
                    Manage
                  </Button>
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
