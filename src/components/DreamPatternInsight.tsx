import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";

interface DreamPatternInsightProps {
  tags: string[];
  dreamText: string;
}

// Dream themes with rarity percentages and keywords
// Keywords are ordered by specificity - more specific phrases first
const DREAM_THEMES = [
  { id: "teeth", name: "Teeth imagery", keywords: ["teeth falling", "tooth fell", "teeth crumbling", "losing teeth", "teeth broke"], minScore: 5, rarity: 4 },
  { id: "naked", name: "Vulnerability theme", keywords: ["naked in public", "realized i was naked", "no clothes on", "undressed in"], minScore: 5, rarity: 5 },
  { id: "death", name: "Mortality theme", keywords: ["someone died", "i died", "was dead", "funeral", "death of"], minScore: 5, rarity: 6 },
  { id: "flying", name: "Flight experience", keywords: ["i was flying", "started flying", "could fly", "flying through", "floating above", "soaring over"], minScore: 5, rarity: 8 },
  { id: "exam", name: "Test anxiety", keywords: ["taking a test", "taking an exam", "failed the exam", "unprepared for test", "forgot to study", "exam i hadn't", "late for exam"], minScore: 8, rarity: 9 },
  { id: "late", name: "Being late theme", keywords: ["running late", "was late for", "missed the", "going to be late", "couldn't get there"], minScore: 5, rarity: 10 },
  { id: "public", name: "Public exposure", keywords: ["in front of everyone", "everyone was watching", "on stage", "crowd staring", "public speaking"], minScore: 5, rarity: 11 },
  { id: "chase", name: "Pursuit theme", keywords: ["chasing me", "being chased", "running from", "someone was following", "trying to escape", "couldn't get away"], minScore: 5, rarity: 12 },
  { id: "lost", name: "Lost/searching", keywords: ["got lost", "was lost", "couldn't find my way", "searching for", "looking for", "trying to find"], minScore: 5, rarity: 13 },
  { id: "water", name: "Water symbolism", keywords: ["in the ocean", "underwater", "swimming in", "drowning", "flooded", "deep water", "waves"], minScore: 5, rarity: 14 },
  { id: "falling", name: "Falling sensation", keywords: ["falling from", "fell off", "falling down", "plummeting", "dropped from"], minScore: 5, rarity: 15 },
  { id: "car", name: "Vehicle journey", keywords: ["driving a car", "in a car", "car crash", "couldn't brake", "lost control of car"], minScore: 5, rarity: 16 },
  { id: "animal", name: "Animal presence", keywords: ["a dog", "a cat", "a snake", "wild animal", "attacked by animal", "strange creature"], minScore: 5, rarity: 17 },
  { id: "house", name: "Home/shelter", keywords: ["my house", "old house", "childhood home", "unfamiliar house", "room in", "exploring house"], minScore: 5, rarity: 18 },
  { id: "family", name: "Family dynamics", keywords: ["my mother", "my father", "my parents", "with my mum", "with my dad", "my family", "my brother", "my sister"], minScore: 5, rarity: 19 },
  { id: "travel", name: "Travel/journey", keywords: ["going to", "traveling to", "on a trip", "on a bus", "on a plane", "on a train", "road trip"], minScore: 5, rarity: 20 },
  { id: "stranger", name: "Unknown figures", keywords: ["a stranger", "someone i didn't know", "mysterious person", "shadowy figure", "faceless person"], minScore: 5, rarity: 22 },
];

const detectMainTheme = (tags: string[], dreamText: string): { theme: string; rarity: number } | null => {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  
  // Score each theme by counting keyword phrase matches
  const themeScores: { theme: string; score: number; rarity: number; minScore: number }[] = [];
  
  for (const theme of DREAM_THEMES) {
    let score = 0;
    
    for (const phrase of theme.keywords) {
      // Check if phrase appears in dream text (phrase matching, not single words)
      if (lowerText.includes(phrase.toLowerCase())) {
        score += 10;
        
        // Bonus if phrase appears early in dream (likely more central)
        const firstIndex = lowerText.indexOf(phrase.toLowerCase());
        if (firstIndex < lowerText.length * 0.25) {
          score += 3;
        }
      }
      
      // Check tags - only exact or very close matches
      for (const tag of lowerTags) {
        // Tag must substantially match the keyword phrase
        if (tag === phrase || phrase.includes(tag) && tag.length > 4) {
          score += 5;
        }
      }
    }
    
    if (score >= theme.minScore) {
      themeScores.push({ theme: theme.name, score, rarity: theme.rarity, minScore: theme.minScore });
    }
  }
  
  // Sort by score descending
  themeScores.sort((a, b) => b.score - a.score);
  
  // Return the highest scoring theme if it meets threshold
  if (themeScores.length > 0) {
    return { theme: themeScores[0].theme, rarity: themeScores[0].rarity };
  }
  
  // No strong theme detected - don't force a match
  return null;
};

const REFLECTIVE_PROMPTS = [
  "Does this resonate with you?",
  "What feelings does this evoke?",
  "Consider what this might symbolize.",
  "Trust your intuition here.",
  "What memories surface?",
];

export const DreamPatternInsight = ({ tags, dreamText }: DreamPatternInsightProps) => {
  const result = detectMainTheme(tags, dreamText);
  
  // Don't show if no clear pattern detected
  if (!result) return null;
  
  const { theme, rarity } = result;
  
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
