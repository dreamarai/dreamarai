import { useMemo, useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Moon, Sparkles, Eye, Brain, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { scoreDreamThemes, DREAM_THEME_RULES } from "@/lib/dreamThemes";
import { supabase } from "@/integrations/supabase/client";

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

interface DreamCoachAnalysis {
  id: string;
  dream_id: string;
  dream_meaning: string;
  lucid_priming_cue: string | null;
  dreamflix_weave: {
    episodeTitle?: string;
    concept?: string;
    previouslyOn?: string[];
  } | null;
}

interface PrimingContent {
  title: string;
  seed: string;
  whisper: string;
  tonightPrompt: string;
  linkedDreamsCount: number;
  dreamReview: string[]; // "Previously on..." narrative beats
  dreamTitle: string; // Title for the "Previously on..." section
  isAIGenerated?: boolean; // Flag to indicate AI-generated content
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
  
  // Get a short title for "Previously on..."
  const shortTitle = latestDream.title.length > 25 
    ? latestDream.title.slice(0, 25).trim() + "..." 
    : latestDream.title;
  
  return {
    title,
    seed,
    whisper,
    tonightPrompt,
    linkedDreamsCount: linkedDreams.length,
    dreamReview,
    dreamTitle: shortTitle,
  };
}

// Generate a "Previously on..." style narrative recap
function generateDreamReview(
  dream: Dream,
  elements: ReturnType<typeof extractDreamElements>,
  linkedDreams: Dream[],
  hasLinkedDreams: boolean
): string[] {
  const sentences: string[] = [];
  const desc = dream.description;
  
  // Extract key narrative beats from the dream
  // Split into sentences and pick visually interesting ones
  const rawSentences = desc
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 10 && s.length < 150);
  
  // Build narrative sentences from extracted elements and description
  
  // Location-based opening
  if (elements.locations.length > 0) {
    const loc = elements.locations[0];
    const locationOpeners = [
      `You found yourself in ${loc === "house" || loc === "home" ? "the " : "a "}${loc}.`,
      `You returned to the ${loc}.`,
      `The ${loc} appeared again.`,
    ];
    const idx = Math.abs(dream.id.charCodeAt(0) % locationOpeners.length);
    sentences.push(locationOpeners[idx]);
  }
  
  // Person-based beat
  if (elements.people.length > 0) {
    const person = elements.people[0];
    const personBeats = [
      `Your ${person} was there.`,
      `Someone who looked like your ${person} appeared.`,
      `You saw your ${person} in the distance.`,
    ];
    const idx = Math.abs((dream.id.charCodeAt(1) || 0) % personBeats.length);
    sentences.push(personBeats[idx]);
  }
  
  // Action-based beat
  if (elements.actions.length > 0) {
    const action = elements.actions[0];
    const actionBeats: Record<string, string[]> = {
      flying: ["You were flying.", "You lifted off the ground."],
      falling: ["You started falling.", "The ground gave way beneath you."],
      running: ["You were running.", "Something made you run."],
      swimming: ["You swam through dark water.", "Water surrounded you."],
      climbing: ["You climbed higher.", "There was only one way: up."],
      hiding: ["You hid from something.", "You pressed yourself into the shadows."],
      "being chased": ["Something was following you.", "You couldn't see what was behind you."],
      chasing: ["You pursued something.", "It stayed just ahead of you."],
      escaping: ["You needed to escape.", "There had to be a way out."],
      floating: ["You floated weightlessly.", "Gravity had no hold on you."],
    };
    const beats = actionBeats[action.present] || [`You found yourself ${action.present}.`];
    const idx = Math.abs((dream.id.charCodeAt(2) || 0) % beats.length);
    sentences.push(beats[idx]);
  }
  
  // Object-based mystery beat
  if (elements.objects.length > 0) {
    const obj = elements.objects[0];
    const objectBeats = [
      `A ${obj} caught your attention.`,
      `There was something about the ${obj}.`,
      `The ${obj} was waiting.`,
    ];
    const idx = Math.abs((dream.id.charCodeAt(3) || 0) % objectBeats.length);
    sentences.push(objectBeats[idx]);
  }
  
  // If we have linked dreams, add a continuity beat
  if (hasLinkedDreams && linkedDreams.length > 0) {
    const linkedElements = extractDreamElements(linkedDreams[0].description);
    if (linkedElements.locations.length > 0 && elements.locations.includes(linkedElements.locations[0])) {
      sentences.push(`The ${linkedElements.locations[0]} felt familiar.`);
    }
  }
  
  // Add a cliffhanger ending if we don't have enough sentences
  if (sentences.length < 3) {
    const cliffhangers = [
      "Something was about to happen.",
      "You woke before you could see what came next.",
      "The dream ended there.",
      "Everything shifted.",
    ];
    const idx = Math.abs(dream.title.length % cliffhangers.length);
    sentences.push(cliffhangers[idx]);
  }
  
  // Limit to 4 sentences max
  return sentences.slice(0, 4);
}

export const LucidDreamPriming = ({ dreams }: LucidDreamPrimingProps) => {
  const [aiAnalysis, setAiAnalysis] = useState<DreamCoachAnalysis | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch AI-generated analysis for the latest dream
  useEffect(() => {
    const fetchAIAnalysis = async () => {
      if (dreams.length === 0) {
        setLoading(false);
        return;
      }

      const latestDreamId = dreams[0].id;
      
      try {
        const { data, error } = await supabase
          .from("dream_coach_analyses")
          .select("id, dream_id, dream_meaning, lucid_priming_cue, dreamflix_stitch")
          .eq("dream_id", latestDreamId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          // Map database column dreamflix_stitch to dreamflix_weave
          const analysisData: DreamCoachAnalysis = {
            id: data.id,
            dream_id: data.dream_id || "",
            dream_meaning: data.dream_meaning,
            lucid_priming_cue: data.lucid_priming_cue,
            dreamflix_weave: data.dreamflix_stitch as DreamCoachAnalysis["dreamflix_weave"],
          };
          setAiAnalysis(analysisData);
        }
      } catch (error) {
        console.error("Error fetching AI analysis:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAIAnalysis();
  }, [dreams]);

  const primingContent = useMemo(() => {
    if (dreams.length === 0) return null;
    
    const latestDream = dreams[0];
    const linkedDreams = findLinkedDreams(latestDream, dreams.slice(1));
    
    // Use AI-generated content if available
    if (aiAnalysis) {
      const weave = aiAnalysis.dreamflix_weave;
      
      // Get a short title for "Previously on..."
      const shortTitle = latestDream.title.length > 25 
        ? latestDream.title.slice(0, 25).trim() + "..." 
        : latestDream.title;
      
      // Generate AI-enhanced dream review from dreamflix_weave or dream_meaning
      let dreamReview: string[] = [];
      if (weave?.previouslyOn && Array.isArray(weave.previouslyOn)) {
        dreamReview = weave.previouslyOn;
      } else if (aiAnalysis.dream_meaning) {
        // Extract key sentences from AI dream meaning
        const sentences = aiAnalysis.dream_meaning
          .split(/[.!?]+/)
          .map(s => s.trim())
          .filter(s => s.length > 15 && s.length < 120)
          .slice(0, 4);
        dreamReview = sentences.length > 0 ? sentences : generateDreamReview(latestDream, extractDreamElements(latestDream.description), linkedDreams, linkedDreams.length > 0);
      }
      
      // Use AI lucid priming cue if available
      const tonightPrompt = aiAnalysis.lucid_priming_cue || generatePrimingContent(latestDream, linkedDreams).tonightPrompt;
      
      // Get the episode title from AI if available
      const title = weave?.episodeTitle || INTRIGUING_TITLES[Math.abs(latestDream.description.length % INTRIGUING_TITLES.length)];
      
      // Still use template-based seed and whisper for variety
      const templateContent = generatePrimingContent(latestDream, linkedDreams);
      
      return {
        title,
        seed: templateContent.seed,
        whisper: templateContent.whisper,
        tonightPrompt,
        linkedDreamsCount: linkedDreams.length,
        dreamReview: dreamReview.length > 0 ? dreamReview : templateContent.dreamReview,
        dreamTitle: shortTitle,
        isAIGenerated: true,
      };
    }
    
    // Fallback to template-based generation
    return generatePrimingContent(latestDream, linkedDreams);
  }, [dreams, aiAnalysis]);
  
  if (loading) {
    return (
      <div className="space-y-4">
        <Card className="p-5 bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80 border-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-white/50" />
            <span className="text-sm text-white/50">Loading dream insights...</span>
          </div>
        </Card>
      </div>
    );
  }

  if (!primingContent || dreams.length === 0) return null;
  
  return (
    <div className="space-y-4">
      {/* Dream Coach Review - Above Lucid Priming */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-5 bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80 border-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center">
              <Brain className="h-4 w-4 text-white/70" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white/90">Previously on...</h3>
              <p className="text-xs text-white/50 italic">{primingContent.dreamTitle}</p>
            </div>
          </div>
          <div className="space-y-2">
            {primingContent.dreamReview.map((sentence, idx) => (
              <p key={idx} className="text-sm text-white/80 leading-relaxed">
                {sentence}
              </p>
            ))}
          </div>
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
