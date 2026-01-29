import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Film, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useEpisodeNotifications } from "@/hooks/useEpisodeNotifications";

export const PendingEpisodesBanner = () => {
  const { pendingEpisodes, isLoading } = useEpisodeNotifications();
  const [dismissed, setDismissed] = useState(false);

  if (isLoading || pendingEpisodes.length === 0 || dismissed) {
    return null;
  }

  const getStatusMessage = () => {
    const processingCount = pendingEpisodes.filter(e => e.status === "processing").length;
    const pendingCount = pendingEpisodes.filter(e => e.status === "pending").length;
    
    if (processingCount > 0) {
      return `Generating ${processingCount} episode${processingCount > 1 ? 's' : ''}...`;
    }
    return `${pendingCount} episode${pendingCount > 1 ? 's' : ''} queued`;
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="bg-gradient-to-r from-purple-500/20 via-primary/20 to-purple-500/20 border border-purple-500/30 rounded-lg p-3 mb-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Loader2 className="h-5 w-5 animate-spin text-purple-400" />
              <Film className="h-3 w-3 text-purple-300 absolute -top-1 -right-1" />
            </div>
            <div>
              <p className="text-sm font-medium">
                {getStatusMessage()}
              </p>
              <p className="text-xs text-muted-foreground">
                This may take 2-5 minutes. We'll notify you when ready!
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setDismissed(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
