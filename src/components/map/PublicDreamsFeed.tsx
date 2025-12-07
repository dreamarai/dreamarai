import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Globe, MapPin } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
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
}

interface PublicDreamsFeedProps {
  countryFilter: string | null;
  onCountryChange: (country: string | null) => void;
  onRefetchRef?: (refetch: () => Promise<void>) => void;
}

const PublicDreamsFeed: React.FC<PublicDreamsFeedProps> = ({ countryFilter, onCountryChange, onRefetchRef }) => {
  const queryClient = useQueryClient();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedDream, setSelectedDream] = useState<PublicDream | null>(null);
  const [doubleTapHeart, setDoubleTapHeart] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  React.useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id || null);
    });
  }, []);

  const { data: dreams, isLoading, refetch } = useQuery({
    queryKey: ['public-dreams', countryFilter],
    queryFn: async () => {
      let query = supabase
        .from('dreams')
        .select('*')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(50);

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

      return dreamsData?.map(dream => {
        const dreamLikes = likesData?.filter(l => l.dream_id === dream.id) || [];
        return {
          ...dream,
          likes_count: dreamLikes.length,
          user_has_liked: dreamLikes.some(l => l.user_id === currentUserId),
        };
      }) as PublicDream[];
    },
    enabled: true,
    staleTime: 30000,
  });

  React.useEffect(() => {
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
      queryClient.invalidateQueries({ queryKey: ['public-dreams'] });
      // Update selectedDream if it's the one being liked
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

  // Double-tap to like handler
  const handleThumbnailTap = useCallback((dream: PublicDream) => {
    const now = Date.now();
    const lastTap = lastTapRef.current;
    
    if (lastTap && lastTap.id === dream.id && now - lastTap.time < 300) {
      // Double tap detected - like if not already liked
      if (!dream.user_has_liked) {
        // Trigger haptic feedback
        Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {
          // Haptics not available (web browser) - silently ignore
        });
        handleLike(dream.id, false);
        // Show heart animation
        setDoubleTapHeart(dream.id);
        setTimeout(() => setDoubleTapHeart(null), 800);
      }
      lastTapRef.current = null;
    } else {
      // First tap - wait for potential second tap
      lastTapRef.current = { id: dream.id, time: now };
      // Open modal after delay if no second tap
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
        {countryFilter && (
          <button
            className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-primary text-primary-foreground"
          >
            <MapPin className="w-4 h-4" />
            {countryFilter}
          </button>
        )}
      </div>

      {/* Dreams grid - tight, no gaps */}
      {dreams?.length === 0 ? (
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
        <div className="grid grid-cols-3 gap-0">
          {dreams?.map((dream, index) => (
            <motion.div
              key={dream.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.02 }}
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
              
              {/* Hover overlay with like button (desktop) */}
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

              {/* Always visible like count badge */}
              {dream.likes_count > 0 && (
                <div className="absolute bottom-1 right-1 bg-black/60 backdrop-blur-sm rounded px-1.5 py-0.5 flex items-center gap-1 pointer-events-none">
                  <Heart className="w-3 h-3 text-red-500 fill-red-500" />
                  <span className="text-white text-xs font-medium">{dream.likes_count}</span>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Dream detail modal */}
      <Dialog open={!!selectedDream} onOpenChange={(open) => !open && setSelectedDream(null)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden bg-card border-border">
          {selectedDream && (
            <div className="flex flex-col">
              {/* Image */}
              {selectedDream.ai_image_url && (
                <div className="relative aspect-square">
                  <img
                    src={selectedDream.ai_image_url}
                    alt={selectedDream.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Content */}
              <div className="p-4 space-y-3">
                <h3 className="font-semibold text-lg text-foreground">{selectedDream.title}</h3>
                <p className="text-sm text-muted-foreground">{selectedDream.description}</p>

                {/* Tags */}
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

                {/* Footer */}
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
