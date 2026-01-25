import { Info } from "lucide-react";

interface DreamSafetyFooterProps {
  dreamText: string;
  tags: string[];
}

// Keywords that might indicate intense or potentially distressing content
const INTENSE_KEYWORDS = [
  "death", "dying", "dead", "kill", "murder", "blood", "attack",
  "violence", "violent", "scary", "terrifying", "nightmare", "horror",
  "panic", "terror", "scream", "cry", "crying", "hurt", "pain",
  "accident", "crash", "fall", "falling", "drown", "suffocate",
  "chase", "chased", "trapped", "escape", "dark", "darkness"
];

const shouldShowSafetyNote = (dreamText: string, tags: string[]): boolean => {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  
  // Check text for intense keywords
  const hasIntenseContent = INTENSE_KEYWORDS.some(keyword => 
    lowerText.includes(keyword) || lowerTags.includes(keyword)
  );
  
  return hasIntenseContent;
};

export const DreamSafetyFooter = ({ dreamText, tags }: DreamSafetyFooterProps) => {
  if (!shouldShowSafetyNote(dreamText, tags)) return null;

  return (
    <div className="flex items-center gap-2 pt-4 border-t border-border/50">
      <Info className="h-3.5 w-3.5 text-muted-foreground/60 flex-shrink-0" />
      <p className="text-xs text-muted-foreground/60">
        Dream imagery may be symbolic and non-literal.
      </p>
    </div>
  );
};
