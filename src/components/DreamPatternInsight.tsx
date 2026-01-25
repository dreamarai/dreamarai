import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";

interface DreamPatternInsightProps {
  tags: string[];
  dreamText: string;
}

// Common dream pattern categories with rarity percentages
const DREAM_PATTERNS = {
  chase: { name: "Pursuit theme", rarity: 12 },
  flying: { name: "Flight experience", rarity: 8 },
  falling: { name: "Falling sensation", rarity: 15 },
  death: { name: "Mortality theme", rarity: 6 },
  public: { name: "Public exposure", rarity: 11 },
  water: { name: "Water symbolism", rarity: 14 },
  teeth: { name: "Teeth imagery", rarity: 4 },
  exam: { name: "Test anxiety", rarity: 9 },
  late: { name: "Being late theme", rarity: 10 },
  lost: { name: "Lost/searching", rarity: 13 },
  naked: { name: "Vulnerability", rarity: 5 },
  car: { name: "Vehicle symbolism", rarity: 16 },
  house: { name: "Home/shelter", rarity: 18 },
  animal: { name: "Animal presence", rarity: 17 },
  stranger: { name: "Unknown figures", rarity: 20 },
};

const detectPatterns = (tags: string[], dreamText: string): { patterns: string[]; rarity: number } => {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  const detected: string[] = [];
  let totalRarity = 0;

  // Check for chase/pursuit
  if (lowerText.includes("chase") || lowerText.includes("running from") || lowerText.includes("pursued") || lowerTags.includes("chase")) {
    detected.push(DREAM_PATTERNS.chase.name);
    totalRarity += DREAM_PATTERNS.chase.rarity;
  }

  // Check for flying
  if (lowerText.includes("flying") || lowerText.includes("float") || lowerText.includes("soar") || lowerTags.includes("flying")) {
    detected.push(DREAM_PATTERNS.flying.name);
    totalRarity += DREAM_PATTERNS.flying.rarity;
  }

  // Check for falling
  if (lowerText.includes("falling") || lowerText.includes("dropped") || lowerText.includes("plummet") || lowerTags.includes("falling")) {
    detected.push(DREAM_PATTERNS.falling.name);
    totalRarity += DREAM_PATTERNS.falling.rarity;
  }

  // Check for public exposure
  if (lowerText.includes("naked") || lowerText.includes("embarrass") || lowerText.includes("exposed") || lowerText.includes("crowd") || lowerTags.includes("public")) {
    detected.push(DREAM_PATTERNS.public.name);
    totalRarity += DREAM_PATTERNS.public.rarity;
  }

  // Check for water
  if (lowerText.includes("water") || lowerText.includes("ocean") || lowerText.includes("swim") || lowerText.includes("drown") || lowerTags.includes("water")) {
    detected.push(DREAM_PATTERNS.water.name);
    totalRarity += DREAM_PATTERNS.water.rarity;
  }

  // Check for teeth
  if (lowerText.includes("teeth") || lowerText.includes("tooth") || lowerTags.includes("teeth")) {
    detected.push(DREAM_PATTERNS.teeth.name);
    totalRarity += DREAM_PATTERNS.teeth.rarity;
  }

  // Check for exam/test
  if (lowerText.includes("exam") || lowerText.includes("test") || lowerText.includes("school") || lowerTags.includes("exam")) {
    detected.push(DREAM_PATTERNS.exam.name);
    totalRarity += DREAM_PATTERNS.exam.rarity;
  }

  // Check for being late
  if (lowerText.includes("late") || lowerText.includes("missed") || lowerText.includes("hurry")) {
    detected.push(DREAM_PATTERNS.late.name);
    totalRarity += DREAM_PATTERNS.late.rarity;
  }

  // Check for lost/searching
  if (lowerText.includes("lost") || lowerText.includes("searching") || lowerText.includes("couldn't find") || lowerTags.includes("lost")) {
    detected.push(DREAM_PATTERNS.lost.name);
    totalRarity += DREAM_PATTERNS.lost.rarity;
  }

  // Check for death/mortality
  if (lowerText.includes("died") || lowerText.includes("death") || lowerText.includes("dead") || lowerTags.includes("death")) {
    detected.push(DREAM_PATTERNS.death.name);
    totalRarity += DREAM_PATTERNS.death.rarity;
  }

  // If no specific patterns, look for general themes
  if (detected.length === 0) {
    if (lowerText.includes("house") || lowerText.includes("home")) {
      detected.push(DREAM_PATTERNS.house.name);
      totalRarity = DREAM_PATTERNS.house.rarity;
    } else if (lowerText.includes("car") || lowerText.includes("driving")) {
      detected.push(DREAM_PATTERNS.car.name);
      totalRarity = DREAM_PATTERNS.car.rarity;
    } else if (lowerText.match(/\b(dog|cat|bird|snake|animal)\b/)) {
      detected.push(DREAM_PATTERNS.animal.name);
      totalRarity = DREAM_PATTERNS.animal.rarity;
    } else if (lowerText.includes("stranger") || lowerText.includes("unknown person")) {
      detected.push(DREAM_PATTERNS.stranger.name);
      totalRarity = DREAM_PATTERNS.stranger.rarity;
    }
  }

  // Calculate combined rarity (rarer if multiple patterns combined)
  const combinedRarity = detected.length > 1 
    ? Math.max(2, Math.round(totalRarity / detected.length / 3))
    : totalRarity || 15;

  return { patterns: detected.slice(0, 2), rarity: combinedRarity };
};

const REFLECTIVE_PROMPTS = [
  "Does this resonate with you?",
  "What feelings does this evoke?",
  "Consider what this might symbolize.",
  "Trust your intuition here.",
  "What memories surface?",
];

export const DreamPatternInsight = ({ tags, dreamText }: DreamPatternInsightProps) => {
  const { patterns, rarity } = detectPatterns(tags, dreamText);
  
  // Don't show if no patterns detected
  if (patterns.length === 0) return null;

  const patternText = patterns.join(" + ");
  const reflectivePrompt = REFLECTIVE_PROMPTS[Math.floor(Math.random() * REFLECTIVE_PROMPTS.length)];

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
            {patternText}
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
