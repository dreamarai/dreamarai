import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface TrendingTag {
  tag: string;
  percentage: number;
  count: number;
}

interface CountryDreamData {
  countryCode: string;
  percentage: number;
}

export const useCountryTrends = (selectedCountry: string | null) => {
  // Fetch dream counts by country for heatmap
  const { data: countryData, isLoading: loadingCountries } = useQuery({
    queryKey: ['dream-country-distribution'],
    queryFn: async () => {
      const { data: dreams, error } = await supabase
        .from('dreams')
        .select('country')
        .not('country', 'is', null);

      if (error) throw error;

      // Count dreams per country
      const countryCounts: Record<string, number> = {};
      let total = 0;

      dreams?.forEach((dream) => {
        if (dream.country) {
          // Convert country name to code (simplified mapping)
          const code = countryNameToCode(dream.country);
          countryCounts[code] = (countryCounts[code] || 0) + 1;
          total++;
        }
      });

      // Convert to percentages
      const countryPercentages: Record<string, number> = {};
      Object.entries(countryCounts).forEach(([code, count]) => {
        countryPercentages[code] = total > 0 ? (count / total) * 100 : 0;
      });

      return countryPercentages;
    },
  });

  // Fetch trending tags for selected country or globally
  const { data: trendingTags, isLoading: loadingTags } = useQuery({
    queryKey: ['trending-tags', selectedCountry],
    queryFn: async () => {
      let query = supabase
        .from('dreams')
        .select('tags')
        .not('tags', 'is', null);

      if (selectedCountry) {
        const countryName = codeToCountryName(selectedCountry);
        query = query.eq('country', countryName);
      }

      const { data: dreams, error } = await query;
      if (error) throw error;

      // Count all tags
      const tagCounts: Record<string, number> = {};
      let totalTags = 0;

      dreams?.forEach((dream) => {
        dream.tags?.forEach((tag: string) => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
          totalTags++;
        });
      });

      // Convert to sorted array with percentages
      const sortedTags: TrendingTag[] = Object.entries(tagCounts)
        .map(([tag, count]) => ({
          tag,
          count,
          percentage: totalTags > 0 ? (count / totalTags) * 100 : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return sortedTags;
    },
  });

  // Fetch global trending tags
  const { data: globalTrends, isLoading: loadingGlobal } = useQuery({
    queryKey: ['global-trending-tags'],
    queryFn: async () => {
      const { data: dreams, error } = await supabase
        .from('dreams')
        .select('tags')
        .not('tags', 'is', null);

      if (error) throw error;

      const tagCounts: Record<string, number> = {};
      let totalTags = 0;

      dreams?.forEach((dream) => {
        dream.tags?.forEach((tag: string) => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
          totalTags++;
        });
      });

      const sortedTags: TrendingTag[] = Object.entries(tagCounts)
        .map(([tag, count]) => ({
          tag,
          count,
          percentage: totalTags > 0 ? (count / totalTags) * 100 : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return sortedTags;
    },
  });

  return {
    countryData: countryData || {},
    trendingTags: trendingTags || [],
    globalTrends: globalTrends || [],
    isLoading: loadingCountries || loadingTags || loadingGlobal,
  };
};

// Helper functions to convert between country names and codes
const countryNameToCode = (name: string): string => {
  const mapping: Record<string, string> = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Canada': 'CA',
    'Australia': 'AU',
    'Germany': 'DE',
    'France': 'FR',
    'Japan': 'JP',
    'China': 'CN',
    'India': 'IN',
    'Brazil': 'BR',
    'Mexico': 'MX',
    'Spain': 'ES',
    'Italy': 'IT',
    'Russia': 'RU',
    'South Korea': 'KR',
    'Netherlands': 'NL',
    'Sweden': 'SE',
    'Norway': 'NO',
    'Finland': 'FI',
    'Poland': 'PL',
    'Ukraine': 'UA',
    'Turkey': 'TR',
    'Saudi Arabia': 'SA',
    'UAE': 'AE',
    'Egypt': 'EG',
    'South Africa': 'ZA',
    'Nigeria': 'NG',
    'Kenya': 'KE',
    'Argentina': 'AR',
    'Colombia': 'CO',
    'Chile': 'CL',
    'Peru': 'PE',
    'Indonesia': 'ID',
    'Philippines': 'PH',
    'Thailand': 'TH',
    'Vietnam': 'VN',
    'Malaysia': 'MY',
    'Singapore': 'SG',
    'New Zealand': 'NZ',
    'Ireland': 'IE',
    'Belgium': 'BE',
    'Switzerland': 'CH',
    'Austria': 'AT',
    'Portugal': 'PT',
    'Greece': 'GR',
    'Iran': 'IR',
    'Pakistan': 'PK',
    'Bangladesh': 'BD',
  };
  return mapping[name] || name.slice(0, 2).toUpperCase();
};

const codeToCountryName = (code: string): string => {
  const mapping: Record<string, string> = {
    'US': 'United States',
    'GB': 'United Kingdom',
    'CA': 'Canada',
    'AU': 'Australia',
    'DE': 'Germany',
    'FR': 'France',
    'JP': 'Japan',
    'CN': 'China',
    'IN': 'India',
    'BR': 'Brazil',
    'MX': 'Mexico',
    'ES': 'Spain',
    'IT': 'Italy',
    'RU': 'Russia',
    'KR': 'South Korea',
    'NL': 'Netherlands',
    'SE': 'Sweden',
    'NO': 'Norway',
    'FI': 'Finland',
    'PL': 'Poland',
    'UA': 'Ukraine',
    'TR': 'Turkey',
    'SA': 'Saudi Arabia',
    'AE': 'UAE',
    'EG': 'Egypt',
    'ZA': 'South Africa',
    'NG': 'Nigeria',
    'KE': 'Kenya',
    'AR': 'Argentina',
    'CO': 'Colombia',
    'CL': 'Chile',
    'PE': 'Peru',
    'ID': 'Indonesia',
    'PH': 'Philippines',
    'TH': 'Thailand',
    'VN': 'Vietnam',
    'MY': 'Malaysia',
    'SG': 'Singapore',
    'NZ': 'New Zealand',
    'IE': 'Ireland',
    'BE': 'Belgium',
    'CH': 'Switzerland',
    'AT': 'Austria',
    'PT': 'Portugal',
    'GR': 'Greece',
    'IR': 'Iran',
    'PK': 'Pakistan',
    'BD': 'Bangladesh',
  };
  return mapping[code] || code;
};

export { countryNameToCode, codeToCountryName };
