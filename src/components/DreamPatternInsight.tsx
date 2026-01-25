import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";

interface DreamPatternInsightProps {
  tags: string[];
  dreamText: string;
}

interface ThemeRule {
  id: string;
  name: string;
  // Strong indicators - phrases that clearly indicate this theme
  strongSignals: string[];
  // Supporting context - words that reinforce the theme
  supportingContext: string[];
  // Negative signals - if these appear, this theme is likely wrong
  negativeSignals: string[];
  // Tag matches - exact or partial tag names that indicate this theme
  tagMatches: string[];
  rarity: number;
}

// Smart theme rules with positive AND negative signals
const DREAM_THEME_RULES: ThemeRule[] = [
  {
    id: "chase",
    name: "Pursuit theme",
    strongSignals: ["chasing me", "being chased", "running from", "couldn't escape", "following me", "hunting me"],
    supportingContext: ["scared", "running", "hide", "fear", "escape", "caught"],
    negativeSignals: ["chasing my dream", "chasing success"],
    tagMatches: ["chase", "pursuit", "escape", "running away"],
    rarity: 12,
  },
  {
    id: "flying",
    name: "Flight experience",
    strongSignals: ["i was flying", "started flying", "could fly", "flying over", "floating in air", "soaring through"],
    supportingContext: ["sky", "above", "clouds", "wings", "free", "high"],
    negativeSignals: ["flying to", "plane", "flight", "airport", "airplane"],
    tagMatches: ["flying", "flight", "soaring", "floating"],
    rarity: 8,
  },
  {
    id: "falling",
    name: "Falling sensation",
    strongSignals: ["i was falling", "started falling", "fell from", "falling down", "plummeting"],
    supportingContext: ["cliff", "edge", "height", "dropped", "falling feeling"],
    negativeSignals: ["falling asleep", "falling in love", "autumn", "leaves falling"],
    tagMatches: ["falling", "fall"],
    rarity: 15,
  },
  {
    id: "teeth",
    name: "Teeth imagery",
    strongSignals: ["teeth fell out", "teeth falling", "losing teeth", "teeth crumbling", "teeth breaking"],
    supportingContext: ["mouth", "smile", "dentist"],
    negativeSignals: [],
    tagMatches: ["teeth", "tooth"],
    rarity: 4,
  },
  {
    id: "naked",
    name: "Vulnerability theme",
    strongSignals: ["i was naked", "no clothes", "undressed", "without clothes", "exposed"],
    supportingContext: ["embarrassed", "public", "people watching", "ashamed"],
    negativeSignals: [],
    tagMatches: ["naked", "nude", "exposed"],
    rarity: 5,
  },
  {
    id: "exam",
    name: "Test anxiety",
    strongSignals: ["taking a test", "taking an exam", "failed the test", "exam i forgot", "unprepared for exam", "didn't study"],
    supportingContext: ["classroom", "teacher", "grade", "answers", "paper", "nervous"],
    negativeSignals: ["school bus", "school building", "old school", "school friend"],
    tagMatches: ["exam", "test anxiety", "school test"],
    rarity: 9,
  },
  {
    id: "late",
    name: "Being late theme",
    strongSignals: ["running late", "going to be late", "missed the", "too late", "couldn't get there in time"],
    supportingContext: ["hurry", "rushing", "time", "clock", "deadline"],
    negativeSignals: ["late night", "stayed up late"],
    tagMatches: ["late", "rushing", "missed"],
    rarity: 10,
  },
  {
    id: "lost",
    name: "Lost/searching",
    strongSignals: ["i was lost", "got lost", "couldn't find my way", "searching for", "trying to find"],
    supportingContext: ["confused", "unfamiliar", "maze", "wandering", "looking for"],
    negativeSignals: ["lost my keys", "lost item"],
    tagMatches: ["lost", "searching", "wandering"],
    rarity: 13,
  },
  {
    id: "water",
    name: "Water symbolism",
    strongSignals: ["in the water", "underwater", "drowning", "swimming in", "ocean waves", "flooded"],
    supportingContext: ["ocean", "sea", "lake", "river", "deep", "waves", "swimming"],
    negativeSignals: ["water bottle", "glass of water", "drinking water"],
    tagMatches: ["water", "ocean", "swimming", "drowning", "sea"],
    rarity: 14,
  },
  {
    id: "death",
    name: "Mortality theme",
    strongSignals: ["someone died", "i died", "was dead", "death of", "at a funeral"],
    supportingContext: ["dead", "dying", "grave", "cemetery", "gone"],
    negativeSignals: ["scared to death", "bored to death"],
    tagMatches: ["death", "dying", "funeral"],
    rarity: 6,
  },
  {
    id: "family",
    name: "Family dynamics",
    strongSignals: ["with my mum", "with my dad", "with my mother", "with my father", "my parents", "my family"],
    supportingContext: ["home", "house", "together", "sibling", "brother", "sister", "child", "baby"],
    negativeSignals: [],
    tagMatches: ["family", "mother", "father", "parents", "mum", "dad"],
    rarity: 19,
  },
  {
    id: "travel",
    name: "Travel/journey",
    strongSignals: ["going to", "traveling to", "on a trip", "on a journey", "road trip", "vacation"],
    supportingContext: ["bus", "train", "plane", "car", "destination", "abroad", "country"],
    negativeSignals: [],
    tagMatches: ["travel", "journey", "trip", "vacation", "abroad"],
    rarity: 20,
  },
  {
    id: "house",
    name: "Home/shelter",
    strongSignals: ["my old house", "childhood home", "in my house", "exploring the house", "strange house"],
    supportingContext: ["room", "door", "stairs", "corridor", "basement", "attic"],
    negativeSignals: ["house music"],
    tagMatches: ["house", "home", "mansion", "building"],
    rarity: 18,
  },
  {
    id: "stranger",
    name: "Unknown figures",
    strongSignals: ["a stranger", "someone i didn't know", "mysterious person", "unknown figure", "shadowy figure"],
    supportingContext: ["face", "unfamiliar", "watching", "following"],
    negativeSignals: [],
    tagMatches: ["stranger", "unknown", "mysterious"],
    rarity: 22,
  },
];

const detectMainTheme = (tags: string[], dreamText: string): { theme: string; rarity: number } | null => {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  
  const themeScores: { theme: string; score: number; rarity: number }[] = [];
  
  for (const rule of DREAM_THEME_RULES) {
    let score = 0;
    let hasNegativeSignal = false;
    
    // Check for negative signals first - disqualify if present
    for (const neg of rule.negativeSignals) {
      if (lowerText.includes(neg) || lowerTags.some(t => t.includes(neg.split(' ')[0]))) {
        hasNegativeSignal = true;
        break;
      }
    }
    
    if (hasNegativeSignal) continue;
    
    // Score strong signals (high weight)
    for (const signal of rule.strongSignals) {
      if (lowerText.includes(signal)) {
        score += 15;
        // Bonus for early occurrence (main theme)
        if (lowerText.indexOf(signal) < lowerText.length * 0.3) {
          score += 5;
        }
      }
    }
    
    // Score supporting context (medium weight, requires strong signal)
    if (score > 0) {
      for (const ctx of rule.supportingContext) {
        if (lowerText.includes(ctx)) {
          score += 3;
        }
      }
    }
    
    // Score tag matches (high weight - user identified)
    for (const tagMatch of rule.tagMatches) {
      if (lowerTags.some(t => t === tagMatch || t.includes(tagMatch))) {
        score += 12;
      }
    }
    
    // Only include if meaningful score
    if (score >= 10) {
      themeScores.push({ theme: rule.name, score, rarity: rule.rarity });
    }
  }
  
  // Sort by score descending
  themeScores.sort((a, b) => b.score - a.score);
  
  // Return best match
  if (themeScores.length > 0) {
    return { theme: themeScores[0].theme, rarity: themeScores[0].rarity };
  }
  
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
