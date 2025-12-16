import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Globe, MapPin, Loader2 } from 'lucide-react';
import { useInfiniteQuery, useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow, subHours } from 'date-fns';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface PublicDream {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  tags: string[] | null;
  country: string | null;
  created_at: string;
  user_id: string;
  likes_count: number;
  user_has_liked: boolean;
  relevance_score?: number;
}

interface PublicDreamsFeedProps {
  countryFilter: string | null;
  onCountryChange: (country: string | null) => void;
  onRefetchRef?: (refetch: () => Promise<void>) => void;
}

const PAGE_SIZE = 21; // 7 rows of 3

const PublicDreamsFeed: React.FC<PublicDreamsFeedProps> = ({ countryFilter, onCountryChange, onRefetchRef }) => {
  const queryClient = useQueryClient();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedDream, setSelectedDream] = useState<PublicDream | null>(null);
  const [doubleTapHeart, setDoubleTapHeart] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const [userCountry, setUserCountry] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserData = async () => {
      const { data: authData } = await supabase.auth.getUser();
      setCurrentUserId(authData.user?.id || null);
      
      if (authData.user?.id) {
        // Try to get user's country from their most recent dream
        const { data: recentDream } = await supabase
          .from('dreams')
          .select('country')
          .eq('user_id', authData.user.id)
          .not('country', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (recentDream?.country) {
          setUserCountry(recentDream.country);
        }
      }
    };
    fetchUserData();
  }, []);

  // Fetch user's tag preferences (most common + recent 24h)
  const { data: userTagPreferences } = useQuery({
    queryKey: ['user-tag-preferences', currentUserId],
    queryFn: async () => {
      if (!currentUserId) return { commonTags: [], recentTags: [] };

      // Get all user's dreams
      const { data: userDreams } = await supabase
        .from('dreams')
        .select('tags, created_at')
        .eq('user_id', currentUserId);

      if (!userDreams || userDreams.length === 0) {
        return { commonTags: [], recentTags: [] };
      }

      // Calculate tag frequency
      const tagCounts: Record<string, number> = {};
      const recentTagSet = new Set<string>();
      const twentyFourHoursAgo = subHours(new Date(), 24);

      userDreams.forEach(dream => {
        if (dream.tags) {
          dream.tags.forEach((tag: string) => {
            tagCounts[tag] = (tagCounts[tag] || 0) + 1;
            
            // Check if dream is from last 24 hours
            if (new Date(dream.created_at) > twentyFourHoursAgo) {
              recentTagSet.add(tag);
            }
          });
        }
      });

      // Sort by frequency and get top 10
      const commonTags = Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([tag]) => tag);

      return {
        commonTags,
        recentTags: Array.from(recentTagSet),
      };
    },
    enabled: !!currentUserId,
    staleTime: 60000,
  });

  // Calculate relevance score for a dream based on user's tag preferences
  const calculateRelevanceScore = useCallback((dream: PublicDream) => {
    if (!userTagPreferences || !dream.tags || dream.tags.length === 0) return 0;

    let score = 0;
    const { commonTags, recentTags } = userTagPreferences;

    dream.tags.forEach(tag => {
      // Recent tags get higher weight (3 points)
      if (recentTags.includes(tag)) {
        score += 3;
      }
      // Common tags get medium weight (2 points) 
      else if (commonTags.includes(tag)) {
        score += 2;
      }
    });

    return score;
  }, [userTagPreferences]);

  // Infinite query for dreams
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['public-dreams-infinite', countryFilter, userTagPreferences],
    queryFn: async ({ pageParam = 0 }) => {
      const from = pageParam * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from('dreams')
        .select('*')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (countryFilter) {
        query = query.eq('country', countryFilter);
      }

      const { data: dreamsData, error } = await query;
      if (error) throw error;

      const dreamIds = dreamsData?.map(d => d.id) || [];
      const { data: likesData } = await supabase
        .from('dream_likes')
        .select('dream_id, user_id')
        .in('dream_id', dreamIds);

      const dreamsWithLikes = dreamsData?.map(dream => {
        const dreamLikes = likesData?.filter(l => l.dream_id === dream.id) || [];
        return {
          ...dream,
          likes_count: dreamLikes.length,
          user_has_liked: dreamLikes.some(l => l.user_id === currentUserId),
        };
      }) as PublicDream[];

      // Calculate relevance scores and sort
      const scoredDreams = dreamsWithLikes.map(dream => ({
        ...dream,
        relevance_score: calculateRelevanceScore(dream),
      }));

      // Sort by relevance first, then by date (for dreams with same relevance)
      scoredDreams.sort((a, b) => {
        // Primary sort: relevance score (higher first)
        if (b.relevance_score !== a.relevance_score) {
          return b.relevance_score - a.relevance_score;
        }
        // Secondary sort: date (newer first)
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      return {
        dreams: scoredDreams,
        nextPage: dreamsData.length === PAGE_SIZE ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    initialPageParam: 0,
    enabled: true,
    staleTime: 30000,
  });

  // Flatten all pages into single array
  const allDreams = data?.pages.flatMap(page => page.dreams) || [];

  // Setup intersection observer for infinite scroll
  useEffect(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: '100px' }
    );

    if (loadMoreRef.current) {
      observerRef.current.observe(loadMoreRef.current);
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    if (onRefetchRef) {
      onRefetchRef(async () => {
        await refetch();
      });
    }
  }, [onRefetchRef, refetch]);

  const likeMutation = useMutation({
    mutationFn: async ({ dreamId, isLiked }: { dreamId: string; isLiked: boolean }) => {
      if (!currentUserId) {
        throw new Error('Must be logged in to like dreams');
      }

      if (isLiked) {
        await supabase
          .from('dream_likes')
          .delete()
          .eq('dream_id', dreamId)
          .eq('user_id', currentUserId);
      } else {
        await supabase
          .from('dream_likes')
          .insert({ dream_id: dreamId, user_id: currentUserId });
      }
    },
    onSuccess: (_, { dreamId, isLiked }) => {
      queryClient.invalidateQueries({ queryKey: ['public-dreams-infinite'] });
      if (selectedDream && selectedDream.id === dreamId) {
        setSelectedDream(prev => prev ? {
          ...prev,
          user_has_liked: !isLiked,
          likes_count: isLiked ? prev.likes_count - 1 : prev.likes_count + 1
        } : null);
      }
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to like dream');
    },
  });

  const handleLike = useCallback((dreamId: string, isLiked: boolean) => {
    if (!currentUserId) {
      toast.error('Please log in to like dreams');
      return;
    }
    likeMutation.mutate({ dreamId, isLiked });
  }, [currentUserId, likeMutation]);

  const handleLikeClick = (e: React.MouseEvent, dreamId: string, isLiked: boolean) => {
    e.stopPropagation();
    handleLike(dreamId, isLiked);
  };

  const handleThumbnailTap = useCallback((dream: PublicDream) => {
    const now = Date.now();
    const lastTap = lastTapRef.current;
    
    if (lastTap && lastTap.id === dream.id && now - lastTap.time < 300) {
      if (!dream.user_has_liked) {
        Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        handleLike(dream.id, false);
        setDoubleTapHeart(dream.id);
        setTimeout(() => setDoubleTapHeart(null), 800);
      }
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { id: dream.id, time: now };
      setTimeout(() => {
        if (lastTapRef.current?.id === dream.id && lastTapRef.current?.time === now) {
          setSelectedDream(dream);
          lastTapRef.current = null;
        }
      }, 300);
    }
  }, [handleLike]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2 mb-4">
          <Skeleton className="h-10 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-3 gap-0">
          {[...Array(9)].map((_, i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => onCountryChange(null)}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            !countryFilter 
              ? 'bg-primary text-primary-foreground' 
              : 'bg-card/60 text-muted-foreground hover:bg-card'
          }`}
        >
          <Globe className="w-4 h-4" />
          Worldwide
        </button>
        {userCountry && (
          <button
            onClick={() => onCountryChange(userCountry)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              countryFilter === userCountry
                ? 'bg-primary text-primary-foreground' 
                : 'bg-card/60 text-muted-foreground hover:bg-card'
            }`}
          >
            <MapPin className="w-4 h-4" />
            Local
          </button>
        )}
        {countryFilter && countryFilter !== userCountry && (
          <button
            className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-primary text-primary-foreground"
          >
            <MapPin className="w-4 h-4" />
            {countryFilter}
          </button>
        )}
      </div>

      {/* Dreams grid */}
      {allDreams.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12 text-muted-foreground"
        >
          <Globe className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>No public dreams yet</p>
          <p className="text-sm mt-2">Be the first to share your dream!</p>
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-0">
            {allDreams.map((dream, index) => (
              <motion.div
                key={dream.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(index * 0.02, 0.5) }}
                className="relative aspect-square cursor-pointer group"
                onClick={() => handleThumbnailTap(dream)}
              >
                {dream.ai_image_url ? (
                  <img
                    src={dream.ai_image_url}
                    alt={dream.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center text-2xl">
                    💭
                  </div>
                )}
                
                {/* Double-tap heart animation */}
                <AnimatePresence>
                  {doubleTapHeart === dream.id && (
                    <motion.div
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1.2, opacity: 1 }}
                      exit={{ scale: 1.5, opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    >
                      <Heart className="w-16 h-16 text-white fill-red-500 drop-shadow-lg" />
                    </motion.div>
                  )}
                </AnimatePresence>
                
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    onClick={(e) => handleLikeClick(e, dream.id, dream.user_has_liked)}
                    className="flex items-center gap-1.5 text-white"
                  >
                    <Heart
                      className={`w-6 h-6 transition-transform ${
                        dream.user_has_liked ? 'fill-red-500 text-red-500' : ''
                      }`}
                    />
                    <span className="font-semibold">{dream.likes_count}</span>
                  </button>
                </div>

                {/* Like count badge */}
                {dream.likes_count > 0 && (
                  <div className="absolute bottom-1 right-1 bg-black/60 backdrop-blur-sm rounded px-1.5 py-0.5 flex items-center gap-1 pointer-events-none">
                    <Heart className="w-3 h-3 text-red-500 fill-red-500" />
                    <span className="text-white text-xs font-medium">{dream.likes_count}</span>
                  </div>
                )}

                {/* Relevance indicator for debugging (optional - hidden in production) */}
                {/* {dream.relevance_score && dream.relevance_score > 0 && (
                  <div className="absolute top-1 left-1 bg-primary/80 backdrop-blur-sm rounded px-1.5 py-0.5 pointer-events-none">
                    <span className="text-white text-xs font-medium">★{dream.relevance_score}</span>
                  </div>
                )} */}
              </motion.div>
            ))}
          </div>

          {/* Infinite scroll trigger */}
          <div ref={loadMoreRef} className="h-20 flex items-center justify-center">
            {isFetchingNextPage ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 text-muted-foreground"
              >
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm">Loading more dreams...</span>
              </motion.div>
            ) : hasNextPage ? (
              <span className="text-sm text-muted-foreground">Scroll for more</span>
            ) : allDreams.length > 0 ? (
              <span className="text-sm text-muted-foreground">You've seen all dreams</span>
            ) : null}
          </div>
        </>
      )}

      {/* Dream detail modal */}
      <Dialog open={!!selectedDream} onOpenChange={(open) => !open && setSelectedDream(null)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden bg-card border-border">
          {selectedDream && (
            <div className="flex flex-col">
              {selectedDream.ai_image_url && (
                <div className="relative aspect-square">
                  <img
                    src={selectedDream.ai_image_url}
                    alt={selectedDream.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 space-y-3">
                <h3 className="font-semibold text-lg text-foreground">{selectedDream.title}</h3>
                <p className="text-sm text-muted-foreground">{selectedDream.description}</p>

                {selectedDream.tags && selectedDream.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDream.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {selectedDream.country && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {selectedDream.country}
                      </span>
                    )}
                    <span>{formatDistanceToNow(new Date(selectedDream.created_at), { addSuffix: true })}</span>
                  </div>

                  <button
                    onClick={(e) => handleLikeClick(e, selectedDream.id, selectedDream.user_has_liked)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all ${
                      selectedDream.user_has_liked
                        ? 'bg-primary/20 text-primary'
                        : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <Heart
                      className={`w-5 h-5 transition-transform ${
                        selectedDream.user_has_liked ? 'fill-primary scale-110' : ''
                      }`}
                    />
                    <span className="text-sm font-medium">{selectedDream.likes_count}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PublicDreamsFeed;