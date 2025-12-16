import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface TrendingTag {
  tag: string;
  percentage: number;
  count: number;
  percentageChange: number;
  isNew: boolean;
}

interface MoodTrend {
  mood: string;
  percentage: number;
  count: number;
}

export const useCountryTrends = (selectedCountry: string | null) => {
  // Fetch dream counts by country for heatmap using RPC (bypasses RLS for aggregation)
  const { data: countryData, isLoading: loadingCountries, refetch: refetchCountries } = useQuery({
    queryKey: ['dream-country-distribution'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_dream_country_stats');

      if (error) throw error;

      // Calculate total for percentages
      const total = data?.reduce((sum: number, row: { dream_count: number }) => sum + row.dream_count, 0) || 0;

      // Convert to percentages by country code
      const countryPercentages: Record<string, number> = {};
      data?.forEach((row: { country: string; dream_count: number }) => {
        const code = countryNameToCode(row.country);
        countryPercentages[code] = total > 0 ? (row.dream_count / total) * 100 : 0;
      });

      return countryPercentages;
    },
    staleTime: 30000, // Consider data stale after 30 seconds
  });

  // Fetch velocity-based trending tags for selected country
  const { data: trendingTags, isLoading: loadingTags, refetch: refetchTags } = useQuery({
    queryKey: ['trending-tags-velocity', selectedCountry],
    queryFn: async () => {
      const countryName = selectedCountry ? codeToCountryName(selectedCountry) : null;
      const { data, error } = await supabase.rpc('get_velocity_trending_tags', { 
        country_filter: countryName 
      });

      if (error) throw error;

      // Calculate relative percentage for bar display
      const maxVelocity = Math.max(...(data || []).map((row: any) => row.velocity_score || 0), 1);

      const sortedTags: TrendingTag[] = (data || []).map((row: any) => ({
        tag: row.tag,
        count: Number(row.current_count) || 0,
        percentage: maxVelocity > 0 ? ((row.velocity_score || 0) / maxVelocity) * 100 : 0,
        percentageChange: Math.round(row.percentage_change || 0),
        isNew: row.baseline_avg <= 0.1 && row.current_count > 0,
      }));

      return sortedTags;
    },
    staleTime: 30000,
  });

  // Fetch global velocity-based trending tags
  const { data: globalTrends, isLoading: loadingGlobal, refetch: refetchGlobalTrends } = useQuery({
    queryKey: ['global-trending-tags-velocity'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_velocity_trending_tags', { 
        country_filter: null 
      });

      if (error) throw error;

      const maxVelocity = Math.max(...(data || []).map((row: any) => row.velocity_score || 0), 1);

      const sortedTags: TrendingTag[] = (data || []).map((row: any) => ({
        tag: row.tag,
        count: Number(row.current_count) || 0,
        percentage: maxVelocity > 0 ? ((row.velocity_score || 0) / maxVelocity) * 100 : 0,
        percentageChange: Math.round(row.percentage_change || 0),
        isNew: row.baseline_avg <= 0.1 && row.current_count > 0,
      }));

      return sortedTags;
    },
    staleTime: 30000,
  });

  // Fetch mood trends for selected country using RPC
  const { data: moodTrends, isLoading: loadingMoods, refetch: refetchMoods } = useQuery({
    queryKey: ['mood-trends', selectedCountry],
    queryFn: async () => {
      const countryName = selectedCountry ? codeToCountryName(selectedCountry) : null;
      const { data, error } = await supabase.rpc('get_mood_trends', { 
        country_filter: countryName 
      });

      if (error) throw error;

      const totalMoods = data?.reduce((sum: number, row: { mood_count: number }) => sum + row.mood_count, 0) || 0;

      const sortedMoods: MoodTrend[] = (data || []).map((row: { mood: string; mood_count: number }) => ({
        mood: row.mood,
        count: row.mood_count,
        percentage: totalMoods > 0 ? (row.mood_count / totalMoods) * 100 : 0,
      }));

      return sortedMoods;
    },
    staleTime: 30000,
  });

  // Fetch global mood trends using RPC
  const { data: globalMoodTrends, isLoading: loadingGlobalMoods, refetch: refetchGlobalMoods } = useQuery({
    queryKey: ['global-mood-trends'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_mood_trends', { 
        country_filter: null 
      });

      if (error) throw error;

      const totalMoods = data?.reduce((sum: number, row: { mood_count: number }) => sum + row.mood_count, 0) || 0;

      const sortedMoods: MoodTrend[] = (data || []).map((row: { mood: string; mood_count: number }) => ({
        mood: row.mood,
        count: row.mood_count,
        percentage: totalMoods > 0 ? (row.mood_count / totalMoods) * 100 : 0,
      }));

      return sortedMoods;
    },
    staleTime: 30000,
  });

  // Combined refetch function
  const refetchAll = async () => {
    await Promise.all([
      refetchCountries(),
      refetchTags(),
      refetchGlobalTrends(),
      refetchMoods(),
      refetchGlobalMoods(),
    ]);
  };

  return {
    countryData: countryData || {},
    trendingTags: trendingTags || [],
    globalTrends: globalTrends || [],
    moodTrends: moodTrends || [],
    globalMoodTrends: globalMoodTrends || [],
    isLoading: loadingCountries || loadingTags || loadingGlobal || loadingMoods || loadingGlobalMoods,
    refetchAll,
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
