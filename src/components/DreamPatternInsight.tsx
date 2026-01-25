import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { detectMainTheme } from "@/lib/dreamThemes";

interface DreamPatternInsightProps {
  tags: string[];
  dreamText: string;
}

const REFLECTIVE_PROMPTS = [
  "Does this resonate with you?",
  "What feelings does this evoke?",
  "Consider what this might symbolize.",
  "Trust your intuition here.",
  "What memories surface?",
];

export const DreamPatternInsight = ({ tags, dreamText }: DreamPatternInsightProps) => {
  const result = detectMainTheme(tags, dreamText);
  
  if (!result) return null;
  
  const { theme, rarity } = result;
  const promptIndex = dreamText.length % REFLECTIVE_PROMPTS.length;
  const reflectivePrompt = REFLECTIVE_PROMPTS[promptIndex];

  return (
    <Card className="p-4 bg-accent/5 border-accent/20">
      <div className="flex items-start gap-3">
        <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center flex-shrink-0">
          <Sparkles className="h-4 w-4 text-accent" />
        </div>
        <div className="space-y-1.5 flex-1">
          <p className="text-xs font-medium text-accent uppercase tracking-wide">
            Dream Pattern Detected
          </p>
          <p className="text-sm font-medium text-foreground">
            {theme}
          </p>
          <p className="text-xs text-muted-foreground">
            ~{rarity}% of DreamarAI users report similar dreams
          </p>
          <p className="text-xs text-muted-foreground/70 italic pt-1">
            {reflectivePrompt}
          </p>
        </div>
      </div>
    </Card>
  );
};
