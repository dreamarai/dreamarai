import { motion } from "framer-motion";
import { Cloud, Sparkles } from "lucide-react";
import { useMemo } from "react";

interface DreamDetailMeterProps {
  description: string;
}

export const DreamDetailMeter = ({ description }: DreamDetailMeterProps) => {
  const { level, label, percentage, color } = useMemo(() => {
    const wordCount = description.trim().split(/\s+/).filter(Boolean).length;
    const charCount = description.length;
    
    // Check for detail indicators (adjectives, sensory words, specifics)
    const detailIndicators = [
      /\b(vivid|bright|dark|loud|quiet|soft|hard|cold|hot|warm|smooth|rough)\b/gi,
      /\b(suddenly|slowly|quickly|carefully|gently)\b/gi,
      /\b(red|blue|green|yellow|purple|orange|pink|black|white|golden|silver)\b/gi,
      /\b(felt|saw|heard|smelled|touched|tasted)\b/gi,
      /\b(beautiful|strange|scary|peaceful|chaotic|mysterious)\b/gi,
    ];
    
    let detailScore = 0;
    detailIndicators.forEach(pattern => {
      const matches = description.match(pattern);
      if (matches) detailScore += matches.length;
    });
    
    // Calculate overall detail score
    // Words: 0-20 = hazy, 20-50 = faint, 50-100 = clear, 100+ = vivid
    // Also factor in descriptive words
    const baseScore = Math.min(wordCount / 100, 1) * 70;
    const detailBonus = Math.min(detailScore / 10, 1) * 30;
    const totalScore = baseScore + detailBonus;
    
    if (wordCount < 10) {
      return { level: 0, label: "Hazy", percentage: Math.max(5, totalScore), color: "text-muted-foreground" };
    } else if (wordCount < 30) {
      return { level: 1, label: "Faint", percentage: Math.max(25, totalScore), color: "text-amber-400" };
    } else if (wordCount < 70) {
      return { level: 2, label: "Clear", percentage: Math.max(50, totalScore), color: "text-emerald-400" };
    } else {
      return { level: 3, label: "Vivid", percentage: Math.min(100, totalScore), color: "text-primary" };
    }
  }, [description]);

  if (!description.trim()) {
    return null;
  }

  return (
    <div className="mt-2 px-1">
      <div className="flex items-center justify-between text-xs mb-1">
        <div className="flex items-center gap-1.5">
          {level < 2 ? (
            <Cloud className={`h-3.5 w-3.5 ${color}`} />
          ) : (
            <Sparkles className={`h-3.5 w-3.5 ${color}`} />
          )}
          <span className={`font-medium ${color}`}>{label}</span>
        </div>
        <span className="text-muted-foreground">
          {level < 2 ? "Add more detail for better results" : "Great detail for dream creation"}
        </span>
      </div>
      <div className="h-1.5 bg-muted/50 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${
            level === 0 ? "bg-muted-foreground/50" :
            level === 1 ? "bg-amber-400" :
            level === 2 ? "bg-emerald-400" :
            "bg-gradient-to-r from-primary to-primary/80"
          }`}
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
    </div>
  );
};
