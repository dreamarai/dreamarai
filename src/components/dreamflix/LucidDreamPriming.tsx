import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Moon, Sparkles, Eye, Brain } from "lucide-react";
import { motion } from "framer-motion";
import { scoreDreamThemes, DREAM_THEME_RULES } from "@/lib/dreamThemes";

interface Dream {
  id: string;
  title: string;
  description: string;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
  ai_image_url?: string | null;
}

interface LucidDreamPrimingProps {
  dreams: Dream[];
}

interface PrimingContent {
  title: string;
  seed: string;
  whisper: string;
  tonightPrompt: string;
  linkedDreamsCount: number;
  dreamReview: string; // 4-5 sentence coach review
}

// Known dream location vocabulary for reliable extraction
const KNOWN_LOCATIONS = [
  // Buildings & Structures
  "house", "home", "building", "room", "bedroom", "bathroom", "kitchen", "basement", "attic",
  "hallway", "corridor", "staircase", "elevator", "tower", "castle", "mansion", "cabin",
  "apartment", "hotel", "motel", "hospital", "school", "classroom", "office", "church",
  "temple", "library", "museum", "mall", "store", "shop", "restaurant", "bar", "cafe",
  "warehouse", "factory", "prison", "jail", "bunker", "shelter",
  // Nature
  "forest", "woods", "jungle", "mountain", "hill", "valley", "cave", "cavern", "cliff",
  "beach", "shore", "ocean", "sea", "lake", "river", "stream", "waterfall", "pond",
  "desert", "field", "meadow", "garden", "park", "island", "swamp", "marsh",
  // Urban
  "city", "town", "village", "street", "road", "highway", "bridge", "tunnel", "subway",
  "train station", "airport", "bus stop", "parking lot", "alley", "plaza", "square",
  // Celestial/Abstract
  "space", "planet", "moon", "stars", "sky", "clouds", "universe", "void", "dimension",
  "world", "realm", "kingdom", "land", "country", "border",
  // Camp/Travel
  "camp", "campsite", "base camp", "tent", "campfire", "trail", "path",
];

// Known people/relationship vocabulary
const KNOWN_PEOPLE = [
  "mother", "mom", "mum", "father", "dad", "parent", "parents",
  "brother", "sister", "sibling", "grandmother", "grandma", "grandfather", "grandpa",
  "aunt", "uncle", "cousin", "nephew", "niece", "wife", "husband", "spouse", "partner",
  "girlfriend", "boyfriend", "fiancé", "fiancee", "ex", "child", "son", "daughter", "baby",
  "friend", "best friend", "stranger", "neighbor", "boss", "coworker", "colleague",
  "teacher", "professor", "student", "doctor", "nurse", "therapist", "guide",
];

// Known significant objects
const KNOWN_OBJECTS = [
  "door", "doorway", "gate", "key", "lock", "window", "mirror", "glass",
  "car", "vehicle", "bus", "train", "plane", "airplane", "boat", "ship",
  "phone", "computer", "book", "letter", "map", "compass", "clock", "watch",
  "knife", "sword", "gun", "weapon", "shield", "armor",
  "wormhole", "portal", "vortex", "tunnel", "passage", "gateway",
  "light", "shadow", "darkness", "fire", "flame", "water", "ice", "snow",
  "box", "chest", "bag", "suitcase", "package",
  "animal", "dog", "cat", "bird", "snake", "spider", "wolf", "bear", "horse",
];

// Known dream actions
const KNOWN_ACTIONS = [
  { verb: "flying", present: "flying", context: "through the air" },
  { verb: "flew", present: "flying", context: "through the air" },
  { verb: "falling", present: "falling", context: "downward" },
  { verb: "fell", present: "falling", context: "downward" },
  { verb: "running", present: "running", context: "from or toward something" },
  { verb: "ran", present: "running", context: "from or toward something" },
  { verb: "swimming", present: "swimming", context: "through water" },
  { verb: "swam", present: "swimming", context: "through water" },
  { verb: "climbing", present: "climbing", context: "upward" },
  { verb: "climbed", present: "climbing", context: "upward" },
  { verb: "hiding", present: "hiding", context: "from something" },
  { verb: "hid", present: "hiding", context: "from something" },
  { verb: "chasing", present: "chasing", context: "after something" },
  { verb: "chased", present: "being chased", context: "by something" },
  { verb: "searching", present: "searching", context: "for something" },
  { verb: "exploring", present: "exploring", context: "new places" },
  { verb: "escaping", present: "escaping", context: "from danger" },
  { verb: "escaped", present: "escaping", context: "from danger" },
  { verb: "drowning", present: "drowning", context: "in water" },
  { verb: "driving", present: "driving", context: "a vehicle" },
  { verb: "fighting", present: "fighting", context: "with someone" },
  { verb: "dancing", present: "dancing", context: "with movement" },
  { verb: "singing", present: "singing", context: "with voice" },
  { verb: "floating", present: "floating", context: "weightlessly" },
];

// Extract key elements from dream text using vocabulary matching
function extractDreamElements(text: string): {
  locations: string[];
  people: string[];
  objects: string[];
  actions: Array<{ present: string; context: string }>;
} {
  const lowerText = text.toLowerCase();
  
  // Find locations - match whole words only
  const locations = KNOWN_LOCATIONS.filter(loc => {
    const regex = new RegExp(`\\b${loc.replace(/\s+/g, '\\s+')}\\b`, 'i');
    return regex.test(lowerText);
  });
  
  // Find people - match whole words only
  const people = KNOWN_PEOPLE.filter(person => {
    const regex = new RegExp(`\\b${person}\\b`, 'i');
    return regex.test(lowerText);
  });
  
  // Find objects - match whole words only
  const objects = KNOWN_OBJECTS.filter(obj => {
    const regex = new RegExp(`\\b${obj}\\b`, 'i');
    return regex.test(lowerText);
  });
  
  // Find actions with context
  const actions = KNOWN_ACTIONS.filter(action => {
    const regex = new RegExp(`\\b${action.verb}\\b`, 'i');
    return regex.test(lowerText);
  }).map(a => ({ present: a.present, context: a.context }));
  
  // Deduplicate actions by present tense
  const uniqueActions = actions.filter((action, index, self) =>
    index === self.findIndex(a => a.present === action.present)
  );
  
  return {
    locations: locations.slice(0, 3),
    people: people.slice(0, 3),
    objects: objects.slice(0, 3),
    actions: uniqueActions.slice(0, 3),
  };
}

// Find dreams that share themes with the anchor dream
function findLinkedDreams(anchorDream: Dream, allDreams: Dream[]): Dream[] {
  const anchorThemes = scoreDreamThemes(
    anchorDream.description,
    anchorDream.tags || []
  );
  const anchorThemeIds = new Set(anchorThemes.slice(0, 3).map(t => t.themeId));
  const anchorTags = new Set((anchorDream.tags || []).map(t => t.toLowerCase()));
  
  return allDreams
    .filter(d => d.id !== anchorDream.id)
    .filter(dream => {
      const dreamThemes = scoreDreamThemes(dream.description, dream.tags || []);
      const dreamThemeIds = dreamThemes.map(t => t.themeId);
      const dreamTags = (dream.tags || []).map(t => t.toLowerCase());
      
      // Check for theme overlap
      const themeOverlap = dreamThemeIds.some(id => anchorThemeIds.has(id));
      
      // Check for tag overlap
      const tagOverlap = dreamTags.some(tag => anchorTags.has(tag));
      
      return themeOverlap || tagOverlap;
    })
    .slice(0, 5);
}

// Generate intriguing titles (not instructional)
const INTRIGUING_TITLES = [
  "The Thread Continues",
  "Echoes Await",
  "The Door Reopens",
  "Unfinished Corridors",
  "Whispers from Last Night",
  "The Dream Returns",
  "Where You Left Off",
  "The Story Deepens",
  "Night's Invitation",
  "The Veil Lifts Again",
];

// Seed prompts based on dream elements
const SEED_TEMPLATES = {
  wormhole: "If you see a wormhole, pause before diving in",
  portal: "If a portal opens, notice what's on the other side first",
  door: "If you find a door, try the handle slowly",
  person: "If you see {person}, ask them something you've always wanted to know",
  sky: "Notice the sky — does it look familiar?",
  water: "If you reach water, dip your hand in and feel its temperature",
  animal: "If an animal appears, follow where it leads",
  mirror: "If you see a mirror, look closely at your reflection",
  light: "If you see a light, walk toward it without rushing",
  falling: "If you start falling, spread your arms and feel the air",
  flying: "If you begin to fly, look down at what you're leaving behind",
  chase: "If something chases you, try stopping and turning around",
  location: "When you arrive at {location}, explore the edges first",
  general: "Notice your hands — are they yours?",
};

// Whispers (mindset reminders)
const WHISPERS = [
  "You're not trying to control the dream. You're just noticing it more closely.",
  "The dream already knows where it wants to take you.",
  "Curiosity, not force.",
  "Every detail is a doorway.",
  "The strange things are the most interesting.",
  "You don't need to change anything. Just observe.",
  "Trust what appears.",
  "The dream is telling you something. Listen.",
];

// Tonight prompt templates
const TONIGHT_TEMPLATES = {
  location: "Tonight, if you return to {location}... explore what lies beyond the familiar",
  newPlace: "Tonight, if {location} appears again... look for what you missed before",
  person: "Tonight, if {person} appears... ask them something only they would know",
  action: "Tonight, if you find yourself {action} again... notice where it leads",
  continuation: "Tonight's seed: Pick up where {title} left off",
  explore: "Tonight, if the {element} returns... go closer",
};

function generatePrimingContent(
  latestDream: Dream,
  linkedDreams: Dream[]
): PrimingContent {
  const elements = extractDreamElements(latestDream.description);
  const hasLinkedDreams = linkedDreams.length > 0;
  
  // Combine elements from linked dreams for richer context
  const linkedElements = linkedDreams.map(d => extractDreamElements(d.description));
  const recurringLocations = new Set<string>();
  const recurringPeople = new Set<string>();
  
  linkedElements.forEach(el => {
    el.locations.forEach(loc => {
      if (elements.locations.includes(loc)) recurringLocations.add(loc);
    });
    el.people.forEach(person => {
      if (elements.people.includes(person)) recurringPeople.add(person);
    });
  });
  
  // Select intriguing title
  const titleIndex = Math.abs(latestDream.description.length % INTRIGUING_TITLES.length);
  const title = INTRIGUING_TITLES[titleIndex];
  
  // Generate seed based on dream elements
  let seed = SEED_TEMPLATES.general;
  const descLower = latestDream.description.toLowerCase();
  
  if (descLower.includes("wormhole")) {
    seed = SEED_TEMPLATES.wormhole;
  } else if (descLower.includes("portal")) {
    seed = SEED_TEMPLATES.portal;
  } else if (descLower.includes("door")) {
    seed = SEED_TEMPLATES.door;
  } else if (elements.people.length > 0 && elements.people[0]) {
    const person = elements.people[0];
    seed = SEED_TEMPLATES.person.replace("{person}", person);
  } else if (descLower.includes("sky") || descLower.includes("cloud")) {
    seed = SEED_TEMPLATES.sky;
  } else if (descLower.includes("water") || descLower.includes("ocean") || descLower.includes("sea")) {
    seed = SEED_TEMPLATES.water;
  } else if (descLower.includes("mirror")) {
    seed = SEED_TEMPLATES.mirror;
  } else if (descLower.includes("flying") || descLower.includes("flew")) {
    seed = SEED_TEMPLATES.flying;
  } else if (descLower.includes("falling") || descLower.includes("fell")) {
    seed = SEED_TEMPLATES.falling;
  } else if (descLower.includes("chasing") || descLower.includes("chased")) {
    seed = SEED_TEMPLATES.chase;
  } else if (elements.locations.length > 0) {
    seed = SEED_TEMPLATES.location.replace("{location}", elements.locations[0]);
  }
  
  // Select whisper
  const whisperIndex = Math.abs((latestDream.id.charCodeAt(0) || 0) % WHISPERS.length);
  const whisper = WHISPERS[whisperIndex];
  
  // Generate tonight's personalized prompt based on dream content
  let tonightPrompt = "";
  
  // Priority 1: Recurring location from linked dreams (strongest signal)
  if (recurringLocations.size > 0) {
    const location = Array.from(recurringLocations)[0];
    tonightPrompt = `Tonight, if you return to the ${location}... notice what's different`;
  }
  // Priority 2: Recurring person from linked dreams
  else if (recurringPeople.size > 0) {
    const person = Array.from(recurringPeople)[0];
    tonightPrompt = `Tonight, if your ${person} appears... ask what they're trying to tell you`;
  }
  // Priority 3: Key location from latest dream
  else if (elements.locations.length > 0) {
    const location = elements.locations[0];
    if (hasLinkedDreams) {
      tonightPrompt = `Tonight, if you find yourself in the ${location} again... explore beyond where you've been`;
    } else {
      tonightPrompt = `Tonight, if the ${location} appears... take your time to look around`;
    }
  }
  // Priority 4: Key action from latest dream
  else if (elements.actions.length > 0) {
    const action = elements.actions[0];
    tonightPrompt = `Tonight, if you find yourself ${action.present}... let it carry you somewhere new`;
  }
  // Priority 5: Key object from latest dream
  else if (elements.objects.length > 0) {
    const object = elements.objects[0];
    tonightPrompt = `Tonight, if you see the ${object} again... look at it more closely`;
  }
  // Priority 6: Based on dream title as fallback
  else {
    const shortTitle = latestDream.title.length > 30 
      ? latestDream.title.slice(0, 30).trim() + "..." 
      : latestDream.title;
    tonightPrompt = `Tonight: See if "${shortTitle}" continues`;
  }
  
  // Generate 4-5 sentence dream coach review based on elements
  const dreamReview = generateDreamReview(latestDream, elements, linkedDreams, hasLinkedDreams);
  
  return {
    title,
    seed,
    whisper,
    tonightPrompt,
    linkedDreamsCount: linkedDreams.length,
    dreamReview,
  };
}

// Generate a 4-5 sentence dream coach review
function generateDreamReview(
  dream: Dream,
  elements: ReturnType<typeof extractDreamElements>,
  linkedDreams: Dream[],
  hasLinkedDreams: boolean
): string {
  const sentences: string[] = [];
  const emotion = dream.emotion?.toLowerCase();
  
  // Sentence 1: Opening observation about the dream's emotional/thematic core
  if (emotion) {
    const emotionContexts: Record<string, string> = {
      happy: "This dream carries a sense of joy and lightness",
      peaceful: "There's a calm, grounded quality to this dream",
      anxious: "Your subconscious seems to be processing tension or uncertainty",
      scared: "This dream reflects something your mind is working through with heightened awareness",
      sad: "There's a reflective, perhaps melancholic undercurrent here",
      confused: "Your dream mind appears to be sorting through complexity",
      excited: "This dream buzzes with anticipation and possibility",
      neutral: "This dream presents itself with quiet observation",
    };
    sentences.push(emotionContexts[emotion] || "Your dream holds meaningful threads worth exploring.");
  } else {
    sentences.push("Your dream holds meaningful threads worth exploring.");
  }
  
  // Sentence 2: Key setting/location insight
  if (elements.locations.length > 0) {
    const loc = elements.locations[0];
    const locationInsights: Record<string, string> = {
      house: "The house often represents your sense of self—each room a different aspect of your psyche.",
      home: "Home in dreams typically reflects your inner foundation and core identity.",
      ocean: "Water, especially vast bodies like the ocean, often symbolizes the depths of emotion and the unconscious.",
      sea: "The sea represents the vast unknown within you—emotions not yet fully understood.",
      forest: "Forests in dreams can symbolize the unknown parts of yourself waiting to be discovered.",
      mountain: "Mountains often represent challenges, aspirations, or the journey toward a goal.",
      city: "Urban settings may reflect your social self and how you navigate complexity.",
      school: "School settings often surface when your mind is processing learning or feeling evaluated.",
      sky: "The sky represents boundless potential and your higher perspective.",
      space: "Space and cosmic settings often appear when you're contemplating life's bigger questions.",
    };
    sentences.push(locationInsights[loc] || `The ${loc} setting is worth paying attention to—it may represent something familiar yet unexplored.`);
  }
  
  // Sentence 3: People/relationship insight or action insight
  if (elements.people.length > 0) {
    const person = elements.people[0];
    sentences.push(`The presence of your ${person} suggests this dream may be touching on themes of connection, memory, or unresolved feelings in that relationship.`);
  } else if (elements.actions.length > 0) {
    const action = elements.actions[0];
    const actionInsights: Record<string, string> = {
      flying: "Flying dreams often emerge when you're experiencing freedom, ambition, or a desire to rise above limitations.",
      falling: "Falling typically reflects moments of transition, letting go, or feeling out of control in waking life.",
      running: "Running can indicate pursuit—either chasing something you want or avoiding something unresolved.",
      chasing: "Chase dynamics often reflect goals you're pursuing or anxieties you're working to outpace.",
      "being chased": "Being chased may point to something in your life you're avoiding or not ready to face directly.",
      swimming: "Swimming suggests you're navigating emotions—how easily you move may reflect how you're handling feelings.",
      climbing: "Climbing represents effort and progress—your subconscious is tracking your journey upward.",
      hiding: "Hiding in dreams can reflect a desire for protection or parts of yourself you're keeping private.",
      escaping: "Escape themes often surface when you're processing stress or seeking freedom from constraints.",
    };
    sentences.push(actionInsights[action.present] || `The act of ${action.present} in your dream suggests movement and transformation.`);
  }
  
  // Sentence 4: Pattern/continuity insight
  if (hasLinkedDreams) {
    sentences.push(`This dream connects to ${linkedDreams.length} previous dream${linkedDreams.length > 1 ? 's' : ''} through shared themes—your subconscious is building a narrative across nights.`);
  } else if (elements.objects.length > 0) {
    const obj = elements.objects[0];
    sentences.push(`The ${obj} appearing here may be a symbol worth tracking—recurring objects often carry personal significance.`);
  } else {
    sentences.push("Each dream adds to your personal mythology. Pay attention to what repeats over time.");
  }
  
  // Sentence 5: Forward-looking/application prompt
  const closings = [
    "Consider what aspect of your waking life this dream might be reflecting back to you.",
    "The elements here are your subconscious vocabulary—learning them deepens self-understanding.",
    "Dreams like this are invitations to notice what matters to you beneath the surface.",
    "There's wisdom in this dream if you stay curious about its symbols.",
    "Your dreams are speaking—this one asks you to listen with openness.",
  ];
  const closingIndex = Math.abs(dream.title.length % closings.length);
  sentences.push(closings[closingIndex]);
  
  return sentences.join(" ");
}

export const LucidDreamPriming = ({ dreams }: LucidDreamPrimingProps) => {
  const primingContent = useMemo(() => {
    if (dreams.length === 0) return null;
    
    const latestDream = dreams[0];
    const linkedDreams = findLinkedDreams(latestDream, dreams.slice(1));
    
    return generatePrimingContent(latestDream, linkedDreams);
  }, [dreams]);
  
  if (!primingContent || dreams.length === 0) return null;
  
  return (
    <div className="space-y-4">
      {/* Dream Coach Review - Above Lucid Priming */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-5 bg-gradient-to-br from-primary/20 via-accent/10 to-primary/10 border-primary/30 backdrop-blur-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-8 w-8 rounded-full bg-primary/30 flex items-center justify-center">
              <Brain className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-primary">Dream Assessment</h3>
              <p className="text-xs text-muted-foreground">Based on your latest dream</p>
            </div>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {primingContent.dreamReview}
          </p>
        </Card>
      </motion.div>

      {/* Lucid Priming Section */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card className="p-5 bg-gradient-to-br from-indigo-950/60 via-violet-950/40 to-slate-950/60 border-indigo-500/20 backdrop-blur-sm">
          {/* Header */}
          <div className="flex items-center gap-2 mb-4">
            <div className="h-8 w-8 rounded-full bg-indigo-500/20 flex items-center justify-center">
              <Moon className="h-4 w-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-indigo-200">Lucid Priming</h3>
              {primingContent.linkedDreamsCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  Connected to {primingContent.linkedDreamsCount} previous dream{primingContent.linkedDreamsCount > 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
          
          {/* Intriguing Title */}
          <h2 className="text-xl font-bold text-foreground mb-3 tracking-wide">
            {primingContent.title}
          </h2>
          
          {/* Seed Prompt */}
          <div className="flex items-start gap-2 mb-4 p-3 rounded-lg bg-white/5 border border-white/10">
            <Eye className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-amber-200/90 italic">
              "{primingContent.seed}"
            </p>
          </div>
          
          {/* Tonight's Personalized Prompt */}
          <div className="p-3 rounded-lg bg-gradient-to-r from-violet-500/10 to-indigo-500/10 border border-violet-500/20 mb-3">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              <span className="text-xs font-medium text-violet-300 uppercase tracking-wider">Tonight</span>
            </div>
            <p className="text-sm text-foreground/90">
              {primingContent.tonightPrompt}
            </p>
          </div>
          
          {/* Whisper */}
          <p className="text-xs text-muted-foreground italic text-center mt-4 px-4">
            {primingContent.whisper}
          </p>
        </Card>
      </motion.div>
    </div>
  );
};
