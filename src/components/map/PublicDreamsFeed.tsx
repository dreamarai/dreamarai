import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageCircle, Globe, MapPin, User } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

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
  countryFilter: string | null; // null = worldwide
  onCountryChange: (country: string | null) => void;
  onRefetchRef?: (refetch: () => Promise<void>) => void;
}

const PublicDreamsFeed: React.FC<PublicDreamsFeedProps> = ({ countryFilter, onCountryChange, onRefetchRef }) => {
  const queryClient = useQueryClient();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Get current user
  React.useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id || null);
    });
  }, []);

  // Fetch public dreams with like counts
  const { data: dreams, isLoading, refetch } = useQuery({
    queryKey: ['public-dreams', countryFilter],
    queryFn: async () => {
      let query = supabase
        .from('dreams')
        .select('*')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(20);

      if (countryFilter) {
        query = query.eq('country', countryFilter);
      }

      const { data: dreamsData, error } = await query;
      if (error) throw error;

      // Get like counts for each dream
      const dreamIds = dreamsData?.map(d => d.id) || [];
      const { data: likesData } = await supabase
        .from('dream_likes')
        .select('dream_id, user_id')
        .in('dream_id', dreamIds);

      // Map likes to dreams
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

  // Expose refetch function to parent
  React.useEffect(() => {
    if (onRefetchRef) {
      onRefetchRef(async () => {
        await refetch();
      });
    }
  }, [onRefetchRef, refetch]);

  // Like mutation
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['public-dreams'] });
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to like dream');
    },
  });

  const handleLike = (dreamId: string, isLiked: boolean) => {
    if (!currentUserId) {
      toast.error('Please log in to like dreams');
      return;
    }
    likeMutation.mutate({ dreamId, isLiked });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-4">
            <Skeleton className="w-full h-40 rounded-lg mb-3" />
            <Skeleton className="w-3/4 h-5 mb-2" />
            <Skeleton className="w-full h-12" />
          </div>
        ))}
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

      {/* Dreams feed */}
      <AnimatePresence mode="popLayout">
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
          dreams?.map((dream, index) => (
            <motion.div
              key={dream.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: index * 0.05 }}
              className="bg-card/60 backdrop-blur-sm border border-border rounded-xl overflow-hidden hover:border-primary/30 transition-colors"
            >
              {/* Image */}
              {dream.ai_image_url && (
                <div className="relative aspect-video overflow-hidden">
                  <img
                    src={dream.ai_image_url}
                    alt={dream.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent" />
                </div>
              )}

              {/* Content */}
              <div className="p-4">
                <h3 className="font-semibold text-foreground mb-1">{dream.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                  {dream.description}
                </p>

                {/* Tags */}
                {dream.tags && dream.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {dream.tags.slice(0, 4).map((tag) => (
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
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {dream.country && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {dream.country}
                      </span>
                    )}
                    <span>{formatDistanceToNow(new Date(dream.created_at), { addSuffix: true })}</span>
                  </div>

                  <button
                    onClick={() => handleLike(dream.id, dream.user_has_liked)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all ${
                      dream.user_has_liked
                        ? 'bg-primary/20 text-primary'
                        : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 transition-transform ${
                        dream.user_has_liked ? 'fill-primary scale-110' : ''
                      }`}
                    />
                    <span className="text-sm font-medium">{dream.likes_count}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </AnimatePresence>
    </div>
  );
};

export default PublicDreamsFeed;
