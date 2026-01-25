/**
 * Shared dream theme detection logic
 * Used by DreamPatternInsight (individual dream) and Dreamflix (grouping dreams)
 */

export interface ThemeRule {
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
  // Broader category for world grouping
  worldCategory: string;
  rarity: number;
}

export interface ThemeScore {
  themeId: string;
  themeName: string;
  score: number;
  rarity: number;
  worldCategory: string;
}

// Smart theme rules with positive AND negative signals
export const DREAM_THEME_RULES: ThemeRule[] = [
  {
    id: "chase",
    name: "Pursuit theme",
    strongSignals: ["chasing me", "being chased", "running from", "couldn't escape", "following me", "hunting me"],
    supportingContext: ["scared", "running", "hide", "fear", "escape", "caught"],
    negativeSignals: ["chasing my dream", "chasing success"],
    tagMatches: ["chase", "pursuit", "escape", "running away"],
    worldCategory: "Action & Conflict",
    rarity: 12,
  },
  {
    id: "flying",
    name: "Flight experience",
    strongSignals: ["i was flying", "started flying", "could fly", "flying over", "floating in air", "soaring through"],
    supportingContext: ["sky", "above", "clouds", "wings", "free", "high"],
    negativeSignals: ["flying to", "plane", "flight", "airport", "airplane"],
    tagMatches: ["flying", "flight", "soaring", "floating"],
    worldCategory: "Flying & Freedom",
    rarity: 8,
  },
  {
    id: "falling",
    name: "Falling sensation",
    strongSignals: ["i was falling", "started falling", "fell from", "falling down", "plummeting"],
    supportingContext: ["cliff", "edge", "height", "dropped", "falling feeling"],
    negativeSignals: ["falling asleep", "falling in love", "autumn", "leaves falling"],
    tagMatches: ["falling", "fall"],
    worldCategory: "Fear & Nightmares",
    rarity: 15,
  },
  {
    id: "teeth",
    name: "Teeth imagery",
    strongSignals: ["teeth fell out", "teeth falling", "losing teeth", "teeth crumbling", "teeth breaking"],
    supportingContext: ["mouth", "smile", "dentist"],
    negativeSignals: [],
    tagMatches: ["teeth", "tooth"],
    worldCategory: "Transformation & Change",
    rarity: 4,
  },
  {
    id: "naked",
    name: "Vulnerability theme",
    strongSignals: ["i was naked", "no clothes", "undressed", "without clothes", "exposed"],
    supportingContext: ["embarrassed", "public", "people watching", "ashamed"],
    negativeSignals: [],
    tagMatches: ["naked", "nude", "exposed"],
    worldCategory: "Fear & Nightmares",
    rarity: 5,
  },
  {
    id: "exam",
    name: "Test anxiety",
    strongSignals: ["taking a test", "taking an exam", "failed the test", "exam i forgot", "unprepared for exam", "didn't study"],
    supportingContext: ["classroom", "teacher", "grade", "answers", "paper", "nervous"],
    negativeSignals: ["school bus", "school building", "old school", "school friend"],
    tagMatches: ["exam", "test anxiety", "school test"],
    worldCategory: "School & Learning",
    rarity: 9,
  },
  {
    id: "late",
    name: "Being late theme",
    strongSignals: ["running late", "going to be late", "missed the", "too late", "couldn't get there in time"],
    supportingContext: ["hurry", "rushing", "time", "clock", "deadline"],
    negativeSignals: ["late night", "stayed up late"],
    tagMatches: ["late", "rushing", "missed"],
    worldCategory: "Urban & City Life",
    rarity: 10,
  },
  {
    id: "lost",
    name: "Lost/searching",
    strongSignals: ["i was lost", "got lost", "couldn't find my way", "searching for", "trying to find"],
    supportingContext: ["confused", "unfamiliar", "maze", "wandering", "looking for"],
    negativeSignals: ["lost my keys", "lost item"],
    tagMatches: ["lost", "searching", "wandering"],
    worldCategory: "Mystery & Unknown",
    rarity: 13,
  },
  {
    id: "water",
    name: "Water symbolism",
    strongSignals: ["in the water", "underwater", "drowning", "swimming in", "ocean waves", "flooded"],
    supportingContext: ["ocean", "sea", "lake", "river", "deep", "waves", "swimming"],
    negativeSignals: ["water bottle", "glass of water", "drinking water"],
    tagMatches: ["water", "ocean", "swimming", "drowning", "sea"],
    worldCategory: "Nature & Outdoors",
    rarity: 14,
  },
  {
    id: "death",
    name: "Mortality theme",
    strongSignals: ["someone died", "i died", "was dead", "death of", "at a funeral"],
    supportingContext: ["dead", "dying", "grave", "cemetery", "gone"],
    negativeSignals: ["scared to death", "bored to death"],
    tagMatches: ["death", "dying", "funeral"],
    worldCategory: "Fear & Nightmares",
    rarity: 6,
  },
  {
    id: "family",
    name: "Family dynamics",
    strongSignals: ["with my mum", "with my dad", "with my mother", "with my father", "my parents", "my family"],
    supportingContext: ["home", "house", "together", "sibling", "brother", "sister", "child", "baby"],
    negativeSignals: [],
    tagMatches: ["family", "mother", "father", "parents", "mum", "dad"],
    worldCategory: "Home & Family",
    rarity: 19,
  },
  {
    id: "travel",
    name: "Travel/journey",
    strongSignals: ["going to", "traveling to", "on a trip", "on a journey", "road trip", "vacation"],
    supportingContext: ["bus", "train", "plane", "car", "destination", "abroad", "country"],
    negativeSignals: [],
    tagMatches: ["travel", "journey", "trip", "vacation", "abroad"],
    worldCategory: "Adventure & Exploration",
    rarity: 20,
  },
  {
    id: "house",
    name: "Home/shelter",
    strongSignals: ["my old house", "childhood home", "in my house", "exploring the house", "strange house"],
    supportingContext: ["room", "door", "stairs", "corridor", "basement", "attic"],
    negativeSignals: ["house music"],
    tagMatches: ["house", "home", "mansion", "building"],
    worldCategory: "Home & Family",
    rarity: 18,
  },
  {
    id: "stranger",
    name: "Unknown figures",
    strongSignals: ["a stranger", "someone i didn't know", "mysterious person", "unknown figure", "shadowy figure"],
    supportingContext: ["face", "unfamiliar", "watching", "following"],
    negativeSignals: [],
    tagMatches: ["stranger", "unknown", "mysterious"],
    worldCategory: "Mystery & Unknown",
    rarity: 22,
  },
  {
    id: "magic",
    name: "Magical elements",
    strongSignals: ["cast a spell", "using magic", "magical powers", "supernatural", "enchanted"],
    supportingContext: ["wizard", "witch", "wand", "powers", "mystical", "fairy"],
    negativeSignals: [],
    tagMatches: ["magic", "magical", "fantasy", "supernatural", "spell"],
    worldCategory: "Fantasy & Magic",
    rarity: 11,
  },
  {
    id: "monster",
    name: "Creature encounter",
    strongSignals: ["monster", "creature", "beast", "demon", "ghost", "haunted"],
    supportingContext: ["scary", "dark", "night", "attack", "fear"],
    negativeSignals: ["monster truck", "cookie monster"],
    tagMatches: ["monster", "demon", "ghost", "creature", "beast"],
    worldCategory: "Fear & Nightmares",
    rarity: 7,
  },
  {
    id: "romance",
    name: "Romantic theme",
    strongSignals: ["fell in love", "kissing", "my crush", "romantic", "making love", "holding hands"],
    supportingContext: ["love", "heart", "together", "relationship", "dating", "partner"],
    negativeSignals: [],
    tagMatches: ["romance", "love", "crush", "dating", "relationship"],
    worldCategory: "Romance & Relationships",
    rarity: 16,
  },
  {
    id: "fight",
    name: "Combat/conflict",
    strongSignals: ["fighting", "in a battle", "war", "attacked", "defending", "combat"],
    supportingContext: ["weapon", "enemy", "soldier", "army", "punch", "kick"],
    negativeSignals: ["fighting for", "fighting against injustice"],
    tagMatches: ["fight", "battle", "war", "combat", "conflict"],
    worldCategory: "Action & Conflict",
    rarity: 13,
  },
  {
    id: "ocean",
    name: "Ocean depths",
    strongSignals: ["deep ocean", "at sea", "on a boat", "beach", "waves crashing"],
    supportingContext: ["fish", "whale", "shark", "underwater", "sand", "surf"],
    negativeSignals: [],
    tagMatches: ["ocean", "sea", "beach", "boat", "marine"],
    worldCategory: "Nature & Outdoors",
    rarity: 15,
  },
  {
    id: "forest",
    name: "Forest/nature",
    strongSignals: ["in the forest", "through the woods", "among trees", "jungle"],
    supportingContext: ["trees", "leaves", "path", "animals", "nature", "wild"],
    negativeSignals: [],
    tagMatches: ["forest", "woods", "jungle", "nature", "trees"],
    worldCategory: "Nature & Outdoors",
    rarity: 17,
  },
];

// World categories with their associated colors
export const WORLD_CATEGORIES: Record<string, { color: string; emoji: string }> = {
  "Action & Conflict": { color: "from-red-600 to-orange-800", emoji: "⚔️" },
  "Flying & Freedom": { color: "from-sky-600 to-blue-800", emoji: "🦅" },
  "Fear & Nightmares": { color: "from-purple-900 to-slate-800", emoji: "😱" },
  "Transformation & Change": { color: "from-amber-600 to-yellow-800", emoji: "🦋" },
  "School & Learning": { color: "from-green-600 to-emerald-800", emoji: "📚" },
  "Urban & City Life": { color: "from-gray-600 to-slate-800", emoji: "🏙️" },
  "Mystery & Unknown": { color: "from-indigo-600 to-violet-800", emoji: "🔮" },
  "Nature & Outdoors": { color: "from-emerald-600 to-teal-800", emoji: "🌲" },
  "Home & Family": { color: "from-pink-600 to-rose-800", emoji: "🏠" },
  "Adventure & Exploration": { color: "from-cyan-600 to-blue-800", emoji: "🗺️" },
  "Fantasy & Magic": { color: "from-violet-600 to-purple-800", emoji: "✨" },
  "Romance & Relationships": { color: "from-rose-600 to-pink-800", emoji: "💕" },
  "Other Dreams": { color: "from-gray-500 to-gray-700", emoji: "🌙" },
};

/**
 * Score a single dream against all theme rules
 */
export function scoreDreamThemes(
  dreamText: string,
  tags: string[]
): ThemeScore[] {
  const lowerText = dreamText.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());
  
  const themeScores: ThemeScore[] = [];
  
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
    if (score >= 5) {
      themeScores.push({
        themeId: rule.id,
        themeName: rule.name,
        score,
        rarity: rule.rarity,
        worldCategory: rule.worldCategory,
      });
    }
  }
  
  // Sort by score descending
  return themeScores.sort((a, b) => b.score - a.score);
}

/**
 * Get the primary theme for a single dream (used by DreamPatternInsight)
 */
export function detectMainTheme(
  tags: string[],
  dreamText: string
): { theme: string; rarity: number } | null {
  const scores = scoreDreamThemes(dreamText, tags);
  
  // Return best match if score >= 10
  if (scores.length > 0 && scores[0].score >= 10) {
    return { theme: scores[0].themeName, rarity: scores[0].rarity };
  }
  
  return null;
}

/**
 * Get all significant themes for a dream (used for grouping)
 */
export function getDreamThemes(
  dreamText: string,
  tags: string[],
  minScore: number = 5
): ThemeScore[] {
  return scoreDreamThemes(dreamText, tags).filter(s => s.score >= minScore);
}

/**
 * Get the world categories a dream belongs to (used for Dreamflix Worlds)
 */
export function getDreamWorldCategories(
  dreamText: string,
  tags: string[]
): string[] {
  const themes = getDreamThemes(dreamText, tags, 8);
  const categories = new Set<string>();
  
  themes.forEach(theme => {
    categories.add(theme.worldCategory);
  });
  
  return Array.from(categories);
}

export interface DreamWithThemes {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  ai_video_url: string | null;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
  has_face?: boolean | null;
  face_id?: string | null;
  themes?: ThemeScore[];
  worldCategories?: string[];
}

/**
 * Analyze a list of dreams and group them by thematic worlds
 */
export function groupDreamsByWorld(
  dreams: DreamWithThemes[]
): Record<string, { dreams: DreamWithThemes[]; thumbnail: string | null; score: number }> {
  const worldGroups: Record<string, { 
    dreams: Set<string>; 
    dreamsList: DreamWithThemes[]; 
    thumbnail: string | null;
    totalScore: number;
  }> = {};
  
  // Initialize all world categories
  Object.keys(WORLD_CATEGORIES).forEach(category => {
    worldGroups[category] = { dreams: new Set(), dreamsList: [], thumbnail: null, totalScore: 0 };
  });
  
  // Score and assign each dream to world categories
  dreams.forEach(dream => {
    const text = dream.description || "";
    const tags = dream.tags || [];
    
    // Get theme scores for this dream
    const themes = scoreDreamThemes(text, tags);
    
    // Assign to relevant world categories based on themes
    let assigned = false;
    themes.forEach(theme => {
      const category = theme.worldCategory;
      if (!worldGroups[category].dreams.has(dream.id)) {
        worldGroups[category].dreams.add(dream.id);
        worldGroups[category].dreamsList.push({ ...dream, themes });
        worldGroups[category].totalScore += theme.score;
        if (!worldGroups[category].thumbnail && dream.ai_image_url) {
          worldGroups[category].thumbnail = dream.ai_image_url;
        }
        assigned = true;
      }
    });
    
    // Fallback: assign by tags if no strong theme match
    if (!assigned) {
      tags.forEach(tag => {
        const tagLower = tag.toLowerCase();
        for (const rule of DREAM_THEME_RULES) {
          if (rule.tagMatches.some(t => tagLower.includes(t) || t.includes(tagLower))) {
            const category = rule.worldCategory;
            if (!worldGroups[category].dreams.has(dream.id)) {
              worldGroups[category].dreams.add(dream.id);
              worldGroups[category].dreamsList.push({ ...dream, themes: [] });
              worldGroups[category].totalScore += 5; // Lower score for tag-only match
              if (!worldGroups[category].thumbnail && dream.ai_image_url) {
                worldGroups[category].thumbnail = dream.ai_image_url;
              }
              assigned = true;
            }
          }
        }
      });
    }
    
    // Last fallback: Other Dreams
    if (!assigned) {
      if (!worldGroups["Other Dreams"].dreams.has(dream.id)) {
        worldGroups["Other Dreams"].dreams.add(dream.id);
        worldGroups["Other Dreams"].dreamsList.push({ ...dream, themes: [] });
        if (!worldGroups["Other Dreams"].thumbnail && dream.ai_image_url) {
          worldGroups["Other Dreams"].thumbnail = dream.ai_image_url;
        }
      }
    }
  });
  
  // Convert to output format
  const result: Record<string, { dreams: DreamWithThemes[]; thumbnail: string | null; score: number }> = {};
  
  Object.entries(worldGroups)
    .filter(([_, data]) => data.dreamsList.length > 0)
    .forEach(([name, data]) => {
      result[name] = {
        dreams: data.dreamsList,
        thumbnail: data.thumbnail,
        score: data.totalScore,
      };
    });
  
  return result;
}

/**
 * Generate story arcs from dreams based on thematic connections
 */
export function generateStoryArcs(
  dreams: DreamWithThemes[],
  maxArcs: number = 5
): { id: string; name: string; theme: string; dreams: DreamWithThemes[]; color: string; score: number }[] {
  // Group dreams by their strongest theme
  const themeGroups: Record<string, { 
    dreams: DreamWithThemes[]; 
    totalScore: number;
    worldCategory: string;
  }> = {};
  
  dreams.forEach(dream => {
    const text = dream.description || "";
    const tags = dream.tags || [];
    const themes = scoreDreamThemes(text, tags);
    
    if (themes.length > 0) {
      // Use the strongest theme as the primary grouping
      const primaryTheme = themes[0];
      
      if (!themeGroups[primaryTheme.themeId]) {
        themeGroups[primaryTheme.themeId] = {
          dreams: [],
          totalScore: 0,
          worldCategory: primaryTheme.worldCategory,
        };
      }
      
      themeGroups[primaryTheme.themeId].dreams.push({ ...dream, themes });
      themeGroups[primaryTheme.themeId].totalScore += primaryTheme.score;
    }
  });
  
  // Convert to story arcs (only groups with 2+ dreams)
  const arcs = Object.entries(themeGroups)
    .filter(([_, data]) => data.dreams.length >= 2)
    .map(([themeId, data]) => {
      const rule = DREAM_THEME_RULES.find(r => r.id === themeId);
      const categoryInfo = WORLD_CATEGORIES[data.worldCategory] || WORLD_CATEGORIES["Other Dreams"];
      
      return {
        id: themeId,
        name: `The ${rule?.name || themeId} Saga`,
        theme: rule?.name || themeId,
        dreams: data.dreams.sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        ),
        color: categoryInfo.color,
        score: data.totalScore,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxArcs);
  
  return arcs;
}
