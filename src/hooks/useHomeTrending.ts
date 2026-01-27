import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface TrendingSnippet {
  type: 'tag' | 'mood';
  label: string;
  emoji: string;
  percentageChange?: number;
  isNew?: boolean;
}

// Emoji mappings for common dream themes
const tagEmojis: Record<string, string> = {
  flying: '✈️',
  falling: '🪂',
  water: '🌊',
  ocean: '🌊',
  sea: '🌊',
  chase: '🏃',
  chased: '🏃',
  running: '🏃',
  death: '💀',
  teeth: '🦷',
  snake: '🐍',
  snakes: '🐍',
  spider: '🕷️',
  spiders: '🕷️',
  nightmare: '😱',
  lucid: '✨',
  love: '❤️',
  family: '👨‍👩‍👧',
  house: '🏠',
  home: '🏠',
  car: '🚗',
  driving: '🚗',
  school: '🎒',
  work: '💼',
  money: '💰',
  animal: '🐾',
  animals: '🐾',
  dog: '🐕',
  cat: '🐈',
  baby: '👶',
  wedding: '💒',
  fire: '🔥',
  forest: '🌲',
  mountain: '⛰️',
  space: '🚀',
  moon: '🌙',
  sun: '☀️',
  rain: '🌧️',
  storm: '⛈️',
  ghost: '👻',
  monster: '👹',
  celebrity: '⭐',
  travel: '🗺️',
  beach: '🏖️',
  fight: '🥊',
  war: '⚔️',
  naked: '😳',
  exam: '📝',
  test: '📝',
  lost: '🧭',
  trapped: '🔒',
  pregnancy: '🤰',
  default: '🔮',
};

// Mood emoji mappings
const moodEmojis: Record<string, string> = {
  peaceful: '😌',
  anxious: '😰',
  happy: '😊',
  sad: '😢',
  scared: '😨',
  confused: '😕',
  excited: '🤩',
  angry: '😠',
  nostalgic: '🥹',
  curious: '🤔',
  adventurous: '🧗',
  romantic: '💕',
  mysterious: '🔮',
  empowered: '💪',
  default: '💭',
};

const getTagEmoji = (tag: string): string => {
  const lowerTag = tag.toLowerCase();
  for (const [key, emoji] of Object.entries(tagEmojis)) {
    if (lowerTag.includes(key)) return emoji;
  }
  return tagEmojis.default;
};

const getMoodEmoji = (mood: string): string => {
  const lowerMood = mood.toLowerCase();
  return moodEmojis[lowerMood] || moodEmojis.default;
};

export const useHomeTrending = () => {
  const { data: trendingSnippet, isLoading } = useQuery({
    queryKey: ['home-trending-snippet'],
    queryFn: async () => {
      // Try to get velocity trending tags first
      const { data: tagData, error: tagError } = await supabase.rpc('get_velocity_trending_tags', { 
        country_filter: null 
      });

      if (!tagError && tagData && tagData.length > 0) {
        // Find a tag with meaningful velocity (not just new)
        const topTag = tagData[0];
        
        // Only use tag if it has some traction
        if (topTag.current_count >= 2 || topTag.velocity_score > 1) {
          const snippet: TrendingSnippet = {
            type: 'tag',
            label: topTag.tag,
            emoji: getTagEmoji(topTag.tag),
            percentageChange: Math.round(topTag.percentage_change || 0),
            isNew: topTag.baseline_avg <= 0.1 && topTag.current_count > 0,
          };
          return snippet;
        }
      }

      // Fallback to mood trends
      const { data: moodData, error: moodError } = await supabase.rpc('get_mood_trends', { 
        country_filter: null 
      });

      if (!moodError && moodData && moodData.length > 0) {
        const topMood = moodData[0];
        const snippet: TrendingSnippet = {
          type: 'mood',
          label: topMood.mood,
          emoji: getMoodEmoji(topMood.mood),
        };
        return snippet;
      }

      // Default fallback
      return null;
    },
    staleTime: 60000, // 1 minute
    refetchInterval: 120000, // Refetch every 2 minutes
  });

  // Generate dynamic description based on trending data
  const getTrendingDescription = (): string => {
    if (isLoading) return "Global dream insights";
    
    if (!trendingSnippet) {
      return "Explore global dreams";
    }

    if (trendingSnippet.type === 'tag') {
      const tag = trendingSnippet.label;
      const emoji = trendingSnippet.emoji;
      
      if (trendingSnippet.isNew) {
        return `${tag} dreams emerging ${emoji}`;
      }
      
      if (trendingSnippet.percentageChange && trendingSnippet.percentageChange > 50) {
        return `${tag} dreams trending ${emoji}`;
      }
      
      return `${tag} dreams popular ${emoji}`;
    }

    // Mood type
    const mood = trendingSnippet.label;
    const emoji = trendingSnippet.emoji;
    return `${mood} dreams trending ${emoji}`;
  };

  return {
    trendingSnippet,
    trendingDescription: getTrendingDescription(),
    isLoading,
  };
};
