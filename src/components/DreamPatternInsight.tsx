import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";

interface DreamPatternInsightProps {
  tags: string[];
  dreamText: string;
}

// Dream themes with rarity percentages and keywords (ordered by specificity)
const DREAM_THEMES = [
  { id: "teeth", name: "Teeth imagery", keywords: ["teeth", "tooth", "falling out", "crumbling"], rarity: 4 },
  { id: "naked", name: "Vulnerability theme", keywords: ["naked", "nude", "undressed", "exposed in public"], rarity: 5 },
  { id: "death", name: "Mortality theme", keywords: ["died", "death", "dead", "dying", "killed", "funeral"], rarity: 6 },
  { id: "flying", name: "Flight experience", keywords: ["flying", "float", "soar", "levitat", "wings", "hovering"], rarity: 8 },
  { id: "exam", name: "Test anxiety", keywords: ["exam", "test", "school", "unprepared", "class", "teacher", "failed"], rarity: 9 },
  { id: "late", name: "Being late theme", keywords: ["late", "missed", "hurry", "rushing", "deadline", "behind"], rarity: 10 },
  { id: "public", name: "Public exposure", keywords: ["embarrass", "crowd", "audience", "stage", "spotlight", "staring"], rarity: 11 },
  { id: "chase", name: "Pursuit theme", keywords: ["chase", "running from", "pursued", "escaping", "following", "hunted", "fleeing"], rarity: 12 },
  { id: "lost", name: "Lost/searching", keywords: ["lost", "searching", "couldn't find", "looking for", "maze", "wandering"], rarity: 13 },
  { id: "water", name: "Water symbolism", keywords: ["water", "ocean", "swim", "drown", "flood", "river", "lake", "sea", "waves"], rarity: 14 },
  { id: "falling", name: "Falling sensation", keywords: ["falling", "dropped", "plummet", "cliff", "edge", "slipping"], rarity: 15 },
  { id: "car", name: "Vehicle journey", keywords: ["car", "driving", "vehicle", "road", "highway", "crash", "brake"], rarity: 16 },
  { id: "animal", name: "Animal presence", keywords: ["dog", "cat", "bird", "snake", "spider", "animal", "creature", "wolf", "bear"], rarity: 17 },
  { id: "house", name: "Home/shelter", keywords: ["house", "home", "room", "door", "building", "apartment", "mansion"], rarity: 18 },
  { id: "family", name: "Family dynamics", keywords: ["mother", "father", "parent", "sibling", "brother", "sister", "family", "child", "baby"], rarity: 19 },
  { id: "stranger", name: "Unknown figures", keywords: ["stranger", "unknown person", "mysterious", "shadow figure", "faceless"], rarity: 20 },
];

// Emotional/abstract themes as fallback
const ABSTRACT_THEMES = [
  { name: "Transformation theme", keywords: ["change", "transform", "becoming", "morphing", "turning into"], rarity: 22 },
  { name: "Freedom theme", keywords: ["free", "escape", "breaking", "liberation", "release"], rarity: 23 },
  { name: "Journey theme", keywords: ["travel", "journey", "adventure", "destination", "path", "walking"], rarity: 24 },
  { name: "Connection theme", keywords: ["friend", "love", "together", "meeting", "reunion"], rarity: 25 },
  { name: "Discovery theme", keywords: ["discover", "find", "hidden", "secret", "treasure", "mystery"], rarity: 26 },
];

const detectMainTheme = (tags: string[], dreamText: string): { theme: string; rarity: number } => {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  
  // Score each theme by counting keyword matches and their positions
  const themeScores: { theme: string; score: number; rarity: number }[] = [];
  
  for (const theme of DREAM_THEMES) {
    let score = 0;
    let matchCount = 0;
    
    for (const keyword of theme.keywords) {
      // Check tags first (higher weight - tags represent main themes)
      if (lowerTags.some(tag => tag.includes(keyword) || keyword.includes(tag))) {
        score += 10;
        matchCount++;
      }
      
      // Check dream text
      const regex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
      const matches = lowerText.match(regex);
      if (matches) {
        // Weight by number of occurrences
        score += matches.length * 3;
        matchCount++;
        
        // Bonus if keyword appears early in dream (likely more important)
        const firstIndex = lowerText.indexOf(keyword);
        if (firstIndex < lowerText.length * 0.3) {
          score += 2;
        }
      }
    }
    
    if (matchCount > 0) {
      themeScores.push({ theme: theme.name, score, rarity: theme.rarity });
    }
  }
  
  // Sort by score descending
  themeScores.sort((a, b) => b.score - a.score);
  
  // Return the highest scoring theme
  if (themeScores.length > 0) {
    return { theme: themeScores[0].theme, rarity: themeScores[0].rarity };
  }
  
  // Fallback to abstract themes
  for (const theme of ABSTRACT_THEMES) {
    for (const keyword of theme.keywords) {
      if (lowerText.includes(keyword) || lowerTags.some(tag => tag.includes(keyword))) {
        return { theme: theme.name, rarity: theme.rarity };
      }
    }
  }
  
  // Ultimate fallback - analyze dream content for general theme
  const wordCount = dreamText.split(/\s+/).length;
  if (wordCount > 100) {
    return { theme: "Vivid narrative dream", rarity: 28 };
  } else if (wordCount > 50) {
    return { theme: "Symbolic dream", rarity: 30 };
  }
  
  return { theme: "Personal dream imagery", rarity: 35 };
};

const REFLECTIVE_PROMPTS = [
  "Does this resonate with you?",
  "What feelings does this evoke?",
  "Consider what this might symbolize.",
  "Trust your intuition here.",
  "What memories surface?",
];

export const DreamPatternInsight = ({ tags, dreamText }: DreamPatternInsightProps) => {
  const { theme, rarity } = detectMainTheme(tags, dreamText);
  
  // Use a stable reflective prompt based on dream text length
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
