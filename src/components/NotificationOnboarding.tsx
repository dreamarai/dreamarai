import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { 
  Bell, 
  Moon, 
  AlertCircle, 
  Sparkles, 
  Flame,
  Info,
  Check,
  ChevronRight
} from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NotificationOnboardingProps {
  onComplete: () => void;
  onSkip?: () => void;
}

interface NotificationOption {
  id: keyof typeof defaultToggles;
  name: string;
  description: string;
  icon: React.ReactNode;
  tooltip?: string;
  iconColor: string;
}

const defaultToggles = {
  preWakeEnabled: true,
  dreamFadingEnabled: true,
  continueEnabled: true,
  streakEnabled: true,
};

const notificationOptions: NotificationOption[] = [
  {
    id: "preWakeEnabled",
    name: "Morning Dream Reminder",
    description: "Appears before you wake to help capture your dream early.",
    icon: <Moon className="h-5 w-5" />,
    tooltip: "Research shows we forget 50% of dreams within 5 minutes of waking. This gentle reminder helps you capture dreams at peak recall.",
    iconColor: "text-indigo-400",
  },
  {
    id: "dreamFadingEnabled",
    name: "Dream Fading Alert",
    description: "Midday reminder if you haven't logged your dream yet.",
    icon: <AlertCircle className="h-5 w-5" />,
    tooltip: "Even dream fragments logged later can reveal important patterns over time.",
    iconColor: "text-amber-400",
  },
  {
    id: "continueEnabled",
    name: "Continue Your Dream",
    description: "24h after visualisation to help you expand your dream log.",
    icon: <Sparkles className="h-5 w-5" />,
    tooltip: "Revisiting your dream the next day often reveals new details and connections.",
    iconColor: "text-primary",
  },
  {
    id: "streakEnabled",
    name: "Streak Milestones",
    description: "Celebrate your streaks and earn free face insertions.",
    icon: <Flame className="h-5 w-5" />,
    tooltip: "Free users who log dreams 3+ days in a row earn 1 free face insertion daily!",
    iconColor: "text-orange-500",
  },
];

export const NotificationOnboarding = ({ onComplete, onSkip }: NotificationOnboardingProps) => {
  const [step, setStep] = useState<"intro" | "customize">("intro");
  const [toggles, setToggles] = useState(defaultToggles);
  const [wakeTime, setWakeTime] = useState("07:00");
  const [isProcessing, setIsProcessing] = useState(false);
  
  const { 
    enableNotifications, 
    saveWakeTime, 
    updateSettings 
  } = useNotifications();

  const handleAllowNotifications = async () => {
    setIsProcessing(true);
    const granted = await enableNotifications();
    setIsProcessing(false);
    
    if (granted) {
      setStep("customize");
    } else {
      // Permission denied - still allow customization for later
      setStep("customize");
    }
  };

  const handleComplete = async () => {
    setIsProcessing(true);
    
    // Save wake time
    await saveWakeTime(wakeTime);
    
    // Save toggle preferences
    await updateSettings({
      ...toggles,
      enabled: true,
    });
    
    setIsProcessing(false);
    onComplete();
  };

  const handleToggle = (id: keyof typeof toggles) => {
    setToggles(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5 flex flex-col">
      <AnimatePresence mode="wait">
        {step === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex flex-col items-center justify-center px-6 py-12"
          >
            {/* Hero illustration */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="relative mb-8"
            >
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                <Bell className="h-16 w-16 text-primary" />
              </div>
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5, type: "spring" }}
                className="absolute -top-2 -right-2 w-10 h-10 rounded-full bg-gradient-to-br from-accent to-primary flex items-center justify-center"
              >
                <Moon className="h-5 w-5 text-white" />
              </motion.div>
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-2xl md:text-3xl font-bold text-center mb-4"
            >
              Never Miss a Dream
            </motion.h1>

            {/* Persuasive text */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="text-center text-muted-foreground max-w-sm mb-8 leading-relaxed"
            >
              Allow dreamarAI to send notifications to help you capture and track your dreams before they fade away.
            </motion.p>

            {/* Benefits list */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="w-full max-w-sm space-y-3 mb-8"
            >
              {[
                "Gentle morning reminders at your ideal time",
                "Celebrate milestones and earn rewards",
                "Build a consistent dream journaling habit",
              ].map((benefit, index) => (
                <div key={index} className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <Check className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="text-sm text-foreground/90">{benefit}</span>
                </div>
              ))}
            </motion.div>

            {/* CTA buttons */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="w-full max-w-sm space-y-3"
            >
              <Button
                onClick={handleAllowNotifications}
                disabled={isProcessing}
                className="w-full h-14 text-lg font-semibold rounded-2xl bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70"
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    />
                    Requesting...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Enable Notifications
                    <ChevronRight className="h-5 w-5" />
                  </span>
                )}
              </Button>
              
              {onSkip && (
                <Button
                  variant="ghost"
                  onClick={onSkip}
                  className="w-full text-muted-foreground hover:text-foreground"
                >
                  Maybe Later
                </Button>
              )}
            </motion.div>

            {/* Privacy note */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="text-xs text-muted-foreground text-center mt-6 max-w-xs"
            >
              You can customize or disable notifications anytime in Settings. We respect your sleep.
            </motion.p>
          </motion.div>
        )}

        {step === "customize" && (
          <motion.div
            key="customize"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex flex-col px-6 py-8"
          >
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-6"
            >
              <h2 className="text-xl font-bold mb-2">Customize Your Reminders</h2>
              <p className="text-sm text-muted-foreground">
                Choose which notifications work best for your routine
              </p>
            </motion.div>

            {/* Wake time setting */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="p-4 bg-card/80 backdrop-blur-sm border border-border rounded-2xl mb-4"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Bell className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">Your Wake-Up Time</p>
                  <p className="text-xs text-muted-foreground">
                    We'll remind you 30 minutes before
                  </p>
                </div>
              </div>
              <Input
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="w-full bg-background h-12 text-lg rounded-xl"
              />
            </motion.div>

            {/* Notification toggles */}
            <div className="flex-1 space-y-3">
              <p className="text-sm font-medium text-muted-foreground px-1 mb-2">
                Optional Notifications
              </p>
              
              <TooltipProvider>
                {notificationOptions.map((option, index) => (
                  <motion.div
                    key={option.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + index * 0.05 }}
                    className="p-4 bg-card/80 backdrop-blur-sm border border-border rounded-2xl"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center flex-shrink-0 ${option.iconColor}`}>
                        {option.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{option.name}</p>
                          {option.tooltip && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button className="text-muted-foreground hover:text-foreground transition-colors">
                                  <Info className="h-3.5 w-3.5" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-[250px] text-xs">
                                {option.tooltip}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                          {option.description}
                        </p>
                      </div>
                      <Switch
                        checked={toggles[option.id]}
                        onCheckedChange={() => handleToggle(option.id)}
                        className="flex-shrink-0"
                      />
                    </div>
                  </motion.div>
                ))}
              </TooltipProvider>
            </div>

            {/* Compliance note */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-4 p-3 bg-muted/30 rounded-xl"
            >
              <p className="text-xs text-muted-foreground text-center">
                These are all optional notifications. You can change these preferences anytime in Settings.
              </p>
            </motion.div>

            {/* Complete button */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mt-6"
            >
              <Button
                onClick={handleComplete}
                disabled={isProcessing}
                className="w-full h-14 text-lg font-semibold rounded-2xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    />
                    Saving...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Check className="h-5 w-5" />
                    All Set!
                  </span>
                )}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
