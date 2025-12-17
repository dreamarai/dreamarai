import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bell, Clock, Moon, Sparkles, AlertCircle, Flame, Gift } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { toast } from "sonner";

export const NotificationSettings = () => {
  const {
    permissionGranted,
    settings,
    loading,
    enableNotifications,
    disableNotifications,
    saveWakeTime,
    updateSettings,
  } = useNotifications();

  const [wakeTime, setWakeTime] = useState(settings.wakeTime);

  const handleEnableToggle = async (enabled: boolean) => {
    if (enabled) {
      const granted = await enableNotifications();
      if (granted) {
        toast.success("Dream notifications enabled!");
      } else {
        toast.error("Please allow notifications in your device settings");
      }
    } else {
      await disableNotifications();
      toast.success("Notifications disabled");
    }
  };

  const handleWakeTimeChange = async (time: string) => {
    setWakeTime(time);
    await saveWakeTime(time);
    toast.success("Wake time updated");
  };

  if (loading) {
    return (
      <Card className="p-6 bg-card/80 backdrop-blur-sm border-border animate-pulse">
        <div className="h-24 bg-muted rounded" />
      </Card>
    );
  }

  return (
    <Card className="p-6 bg-card/80 backdrop-blur-sm border-border">
      <div className="flex items-start gap-4 mb-6">
        <Bell className="h-6 w-6 text-primary mt-1 flex-shrink-0" />
        <div className="flex-1">
          <h3 className="text-lg font-semibold mb-1">Dream Notifications</h3>
          <p className="text-sm text-muted-foreground">
            Gentle reminders to capture your dreams before they fade
          </p>
        </div>
      </div>

      {/* Main toggle */}
      <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${settings.enabled ? "bg-primary/20" : "bg-muted"}`}>
            <Bell className={`h-5 w-5 ${settings.enabled ? "text-primary" : "text-muted-foreground"}`} />
          </div>
          <div>
            <p className="font-medium">Enable Notifications</p>
            <p className="text-xs text-muted-foreground">
              {settings.enabled ? "Active" : "Disabled"}
            </p>
          </div>
        </div>
        <Switch
          checked={settings.enabled}
          onCheckedChange={handleEnableToggle}
        />
      </div>

      {/* Wake time setting */}
      <div className="p-4 bg-muted/30 rounded-xl mb-4">
        <div className="flex items-center gap-3 mb-3">
          <Clock className="h-5 w-5 text-accent" />
          <div className="flex-1">
            <p className="font-medium">Your Wake-Up Time</p>
            <p className="text-xs text-muted-foreground">
              We'll notify you 30 minutes before
            </p>
          </div>
        </div>
        <Input
          type="time"
          value={wakeTime}
          onChange={(e) => handleWakeTimeChange(e.target.value)}
          className="w-full bg-background"
          disabled={!settings.enabled}
        />
      </div>

      {/* Notification types */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground mb-2">Notification Types</p>
        
        <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
          <div className="flex items-center gap-3">
            <Moon className="h-4 w-4 text-secondary" />
            <div>
              <p className="text-sm font-medium">Morning Dream Reminder</p>
              <p className="text-xs text-muted-foreground">
                Appears before you wake
              </p>
            </div>
          </div>
          <Switch
            checked={settings.preWakeEnabled}
            onCheckedChange={(checked) => updateSettings({ preWakeEnabled: checked })}
            disabled={!settings.enabled}
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-4 w-4 text-accent" />
            <div>
              <p className="text-sm font-medium">Dream Fading Alert</p>
              <p className="text-xs text-muted-foreground">
                Midday reminder if no log yet
              </p>
            </div>
          </div>
          <Switch
            checked={settings.dreamFadingEnabled}
            onCheckedChange={(checked) => updateSettings({ dreamFadingEnabled: checked })}
            disabled={!settings.enabled}
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
          <div className="flex items-center gap-3">
            <Sparkles className="h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-medium">Continue Your Dream</p>
              <p className="text-xs text-muted-foreground">
                24h after visualisation
              </p>
            </div>
          </div>
          <Switch
            checked={settings.continueEnabled}
            onCheckedChange={(checked) => updateSettings({ continueEnabled: checked })}
            disabled={!settings.enabled}
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
          <div className="flex items-center gap-3">
            <Flame className="h-4 w-4 text-orange-500" />
            <div>
              <p className="text-sm font-medium">Streak Milestones</p>
              <p className="text-xs text-muted-foreground">
                Celebrate your dream streak
              </p>
            </div>
          </div>
          <Switch
            checked={settings.streakEnabled}
            onCheckedChange={(checked) => updateSettings({ streakEnabled: checked })}
            disabled={!settings.enabled}
          />
        </div>
      </div>

      {/* Info box */}
      <div className="mt-4 p-3 bg-primary/10 border border-primary/20 rounded-lg">
        <p className="text-xs text-muted-foreground">
          💡 <strong>Why the timing?</strong> Research shows we forget 50% of dreams within 5 minutes of waking and 90% within 10 minutes. Capturing them early preserves the memory.
        </p>
      </div>

      {/* Streak info for free users */}
      <div className="mt-3 p-3 bg-orange-500/10 border border-orange-500/20 rounded-lg">
        <p className="text-xs text-muted-foreground">
          🔥 <strong>Free users:</strong> Log dreams for 3+ consecutive days to earn 1 free face insertion daily! You'll get notified when you unlock this reward.
        </p>
      </div>
    </Card>
  );
};
