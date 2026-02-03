export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      dream_analytics: {
        Row: {
          app_version: string | null
          created_at: string
          device_type: string | null
          dream_id: string | null
          event_data: Json | null
          event_type: string
          id: string
          session_id: string | null
          user_id: string
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          device_type?: string | null
          dream_id?: string | null
          event_data?: Json | null
          event_type: string
          id?: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          device_type?: string | null
          dream_id?: string | null
          event_data?: Json | null
          event_type?: string
          id?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dream_analytics_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      dream_coach_analyses: {
        Row: {
          coach_guidance: Json
          created_at: string
          dream_id: string | null
          dream_meaning: string
          dream_signals: Json
          dreamflix_stitch: Json | null
          id: string
          lucid_priming_cue: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          coach_guidance?: Json
          created_at?: string
          dream_id?: string | null
          dream_meaning: string
          dream_signals?: Json
          dreamflix_stitch?: Json | null
          id?: string
          lucid_priming_cue?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          coach_guidance?: Json
          created_at?: string
          dream_id?: string | null
          dream_meaning?: string
          dream_signals?: Json
          dreamflix_stitch?: Json | null
          id?: string
          lucid_priming_cue?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dream_coach_analyses_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      dream_feedback: {
        Row: {
          analysis_id: string | null
          created_at: string
          dream_id: string | null
          feedback_text: string | null
          feedback_type: string
          id: string
          rating: number | null
          user_id: string
        }
        Insert: {
          analysis_id?: string | null
          created_at?: string
          dream_id?: string | null
          feedback_text?: string | null
          feedback_type: string
          id?: string
          rating?: number | null
          user_id: string
        }
        Update: {
          analysis_id?: string | null
          created_at?: string
          dream_id?: string | null
          feedback_text?: string | null
          feedback_type?: string
          id?: string
          rating?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dream_feedback_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "dream_coach_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dream_feedback_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      dream_likes: {
        Row: {
          created_at: string
          dream_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dream_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dream_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dream_likes_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      dream_patterns: {
        Row: {
          associated_dream_ids: string[] | null
          associated_emotions: string[] | null
          associated_life_events: string[] | null
          created_at: string
          first_occurrence: string
          id: string
          last_occurrence: string
          metadata: Json | null
          occurrence_count: number | null
          pattern_description: string | null
          pattern_name: string
          pattern_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          associated_dream_ids?: string[] | null
          associated_emotions?: string[] | null
          associated_life_events?: string[] | null
          created_at?: string
          first_occurrence?: string
          id?: string
          last_occurrence?: string
          metadata?: Json | null
          occurrence_count?: number | null
          pattern_description?: string | null
          pattern_name: string
          pattern_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          associated_dream_ids?: string[] | null
          associated_emotions?: string[] | null
          associated_life_events?: string[] | null
          created_at?: string
          first_occurrence?: string
          id?: string
          last_occurrence?: string
          metadata?: Json | null
          occurrence_count?: number | null
          pattern_description?: string | null
          pattern_name?: string
          pattern_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      dream_shares: {
        Row: {
          bonus_awarded: boolean
          bonus_images_awarded: number | null
          dream_id: string | null
          id: string
          platform: string
          shared_at: string
          user_id: string
        }
        Insert: {
          bonus_awarded?: boolean
          bonus_images_awarded?: number | null
          dream_id?: string | null
          id?: string
          platform: string
          shared_at?: string
          user_id: string
        }
        Update: {
          bonus_awarded?: boolean
          bonus_images_awarded?: number | null
          dream_id?: string | null
          id?: string
          platform?: string
          shared_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dream_shares_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      dream_trends: {
        Row: {
          count: number | null
          country: string | null
          created_at: string | null
          date: string
          id: string
          tag: string
        }
        Insert: {
          count?: number | null
          country?: string | null
          created_at?: string | null
          date?: string
          id?: string
          tag: string
        }
        Update: {
          count?: number | null
          country?: string | null
          created_at?: string | null
          date?: string
          id?: string
          tag?: string
        }
        Relationships: []
      }
      dreams: {
        Row: {
          ai_image_url: string | null
          ai_image_url_original: string | null
          ai_video_url: string | null
          characters_count: number | null
          country: string | null
          created_at: string
          description: string
          dream_type: string[] | null
          emotion: string | null
          emotional_intensity: number | null
          estimated_duration_minutes: number | null
          face_id: string | null
          generation_count: number | null
          has_face: boolean | null
          has_watermark: boolean | null
          id: string
          is_public: boolean | null
          is_recurring: boolean | null
          locations_count: number | null
          logged_at: string | null
          mood: string | null
          objects_count: number | null
          recall_clarity: number | null
          recurring_theme_id: string | null
          sentiment_score: number | null
          sleep_quality: number | null
          tags: string[] | null
          title: string
          updated_at: string
          user_id: string
          vividness: number | null
          word_count: number | null
        }
        Insert: {
          ai_image_url?: string | null
          ai_image_url_original?: string | null
          ai_video_url?: string | null
          characters_count?: number | null
          country?: string | null
          created_at?: string
          description: string
          dream_type?: string[] | null
          emotion?: string | null
          emotional_intensity?: number | null
          estimated_duration_minutes?: number | null
          face_id?: string | null
          generation_count?: number | null
          has_face?: boolean | null
          has_watermark?: boolean | null
          id?: string
          is_public?: boolean | null
          is_recurring?: boolean | null
          locations_count?: number | null
          logged_at?: string | null
          mood?: string | null
          objects_count?: number | null
          recall_clarity?: number | null
          recurring_theme_id?: string | null
          sentiment_score?: number | null
          sleep_quality?: number | null
          tags?: string[] | null
          title: string
          updated_at?: string
          user_id: string
          vividness?: number | null
          word_count?: number | null
        }
        Update: {
          ai_image_url?: string | null
          ai_image_url_original?: string | null
          ai_video_url?: string | null
          characters_count?: number | null
          country?: string | null
          created_at?: string
          description?: string
          dream_type?: string[] | null
          emotion?: string | null
          emotional_intensity?: number | null
          estimated_duration_minutes?: number | null
          face_id?: string | null
          generation_count?: number | null
          has_face?: boolean | null
          has_watermark?: boolean | null
          id?: string
          is_public?: boolean | null
          is_recurring?: boolean | null
          locations_count?: number | null
          logged_at?: string | null
          mood?: string | null
          objects_count?: number | null
          recall_clarity?: number | null
          recurring_theme_id?: string | null
          sentiment_score?: number | null
          sleep_quality?: number | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
          vividness?: number | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dreams_face_id_fkey"
            columns: ["face_id"]
            isOneToOne: false
            referencedRelation: "user_faces"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_recaps: {
        Row: {
          audio_url: string | null
          created_at: string
          dream_ids: string[]
          id: string
          month_start: string
          narrative: string | null
          status: string
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          audio_url?: string | null
          created_at?: string
          dream_ids: string[]
          id?: string
          month_start: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          dream_ids?: string[]
          id?: string
          month_start?: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      pending_dreams: {
        Row: {
          created_at: string
          description: string
          dream_id: string | null
          emotion: string | null
          error_message: string | null
          face_ids: string[] | null
          id: string
          image_style: string | null
          status: string
          tags: string[] | null
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description: string
          dream_id?: string | null
          emotion?: string | null
          error_message?: string | null
          face_ids?: string[] | null
          id?: string
          image_style?: string | null
          status?: string
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          dream_id?: string | null
          emotion?: string | null
          error_message?: string | null
          face_ids?: string[] | null
          id?: string
          image_style?: string | null
          status?: string
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_dreams_dream_id_fkey"
            columns: ["dream_id"]
            isOneToOne: false
            referencedRelation: "dreams"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_episodes: {
        Row: {
          arc_name: string | null
          audio_url: string | null
          created_at: string
          dream_ids: string[]
          duration: number
          error_message: string | null
          id: string
          narrative: string | null
          status: string
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          arc_name?: string | null
          audio_url?: string | null
          created_at?: string
          dream_ids: string[]
          duration?: number
          error_message?: string | null
          id?: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          arc_name?: string | null
          audio_url?: string | null
          created_at?: string
          dream_ids?: string[]
          duration?: number
          error_message?: string | null
          id?: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          daily_face_insertions_used: number | null
          date_of_birth: string | null
          dream_streak_count: number | null
          ethnicity: string | null
          extra_images: number | null
          face_feature_unlocked: boolean | null
          face_pack_expires_at: string | null
          first_name: string | null
          free_videos_remaining: number | null
          hair_color: string | null
          hair_length: string | null
          has_ads: boolean | null
          id: string
          last_dream_date: string | null
          last_face_insertion_date: string | null
          last_name: string | null
          monthly_coach_analyses_used: number | null
          monthly_face_insertions_used: number | null
          monthly_generations_used: number | null
          monthly_reset_date: string | null
          monthly_share_bonus_images: number | null
          monthly_shares_count: number | null
          monthly_videos_used: number | null
          notification_time: string | null
          research_consent: boolean | null
          scheduled_tier: string | null
          sex: string | null
          streak_face_insertions: number | null
          subscription_end_date: string | null
          subscription_tier:
            | Database["public"]["Enums"]["subscription_tier"]
            | null
          updated_at: string
          username: string | null
          video_feature_unlocked: boolean | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          daily_face_insertions_used?: number | null
          date_of_birth?: string | null
          dream_streak_count?: number | null
          ethnicity?: string | null
          extra_images?: number | null
          face_feature_unlocked?: boolean | null
          face_pack_expires_at?: string | null
          first_name?: string | null
          free_videos_remaining?: number | null
          hair_color?: string | null
          hair_length?: string | null
          has_ads?: boolean | null
          id: string
          last_dream_date?: string | null
          last_face_insertion_date?: string | null
          last_name?: string | null
          monthly_coach_analyses_used?: number | null
          monthly_face_insertions_used?: number | null
          monthly_generations_used?: number | null
          monthly_reset_date?: string | null
          monthly_share_bonus_images?: number | null
          monthly_shares_count?: number | null
          monthly_videos_used?: number | null
          notification_time?: string | null
          research_consent?: boolean | null
          scheduled_tier?: string | null
          sex?: string | null
          streak_face_insertions?: number | null
          subscription_end_date?: string | null
          subscription_tier?:
            | Database["public"]["Enums"]["subscription_tier"]
            | null
          updated_at?: string
          username?: string | null
          video_feature_unlocked?: boolean | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          daily_face_insertions_used?: number | null
          date_of_birth?: string | null
          dream_streak_count?: number | null
          ethnicity?: string | null
          extra_images?: number | null
          face_feature_unlocked?: boolean | null
          face_pack_expires_at?: string | null
          first_name?: string | null
          free_videos_remaining?: number | null
          hair_color?: string | null
          hair_length?: string | null
          has_ads?: boolean | null
          id?: string
          last_dream_date?: string | null
          last_face_insertion_date?: string | null
          last_name?: string | null
          monthly_coach_analyses_used?: number | null
          monthly_face_insertions_used?: number | null
          monthly_generations_used?: number | null
          monthly_reset_date?: string | null
          monthly_share_bonus_images?: number | null
          monthly_shares_count?: number | null
          monthly_videos_used?: number | null
          notification_time?: string | null
          research_consent?: boolean | null
          scheduled_tier?: string | null
          sex?: string | null
          streak_face_insertions?: number | null
          subscription_end_date?: string | null
          subscription_tier?:
            | Database["public"]["Enums"]["subscription_tier"]
            | null
          updated_at?: string
          username?: string | null
          video_feature_unlocked?: boolean | null
        }
        Relationships: []
      }
      subscription_conversions: {
        Row: {
          conversion_type: string
          created_at: string
          from_tier: string
          id: string
          source: string | null
          to_tier: string
          user_id: string
        }
        Insert: {
          conversion_type: string
          created_at?: string
          from_tier?: string
          id?: string
          source?: string | null
          to_tier: string
          user_id: string
        }
        Update: {
          conversion_type?: string
          created_at?: string
          from_tier?: string
          id?: string
          source?: string | null
          to_tier?: string
          user_id?: string
        }
        Relationships: []
      }
      user_faces: {
        Row: {
          created_at: string | null
          face_image_url: string
          face_name: string | null
          id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          face_image_url: string
          face_name?: string | null
          id?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          face_image_url?: string
          face_name?: string | null
          id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      weekly_recaps: {
        Row: {
          audio_url: string | null
          created_at: string
          dream_ids: string[]
          id: string
          narrative: string | null
          status: string
          updated_at: string
          user_id: string
          video_url: string | null
          week_start: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string
          dream_ids: string[]
          id?: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_url?: string | null
          week_start: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          dream_ids?: string[]
          id?: string
          narrative?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
          week_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      anonymized_dream_insights: {
        Row: {
          age_group: string | null
          country: string | null
          day_of_week: number | null
          dream_type: string[] | null
          emotion: string | null
          emotional_intensity: number | null
          ethnicity: string | null
          hour_logged: number | null
          is_recurring: boolean | null
          month: string | null
          mood: string | null
          recall_clarity: number | null
          sentiment_score: number | null
          sex: string | null
          sleep_quality: number | null
          tags: string[] | null
          vividness: number | null
          word_count: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_access_research_data: { Args: never; Returns: boolean }
      get_anonymized_dream_insights: {
        Args: never
        Returns: {
          age_group: string
          country: string
          day_of_week: number
          dream_type: string[]
          emotion: string
          emotional_intensity: number
          ethnicity: string
          hour_logged: number
          is_recurring: boolean
          month: string
          mood: string
          recall_clarity: number
          sentiment_score: number
          sex: string
          sleep_quality: number
          tags: string[]
          vividness: number
          word_count: number
        }[]
      }
      get_conversion_rates: {
        Args: { end_date?: string; start_date?: string }
        Returns: {
          conversion_count: number
          conversion_type: string
          from_tier: string
          to_tier: string
        }[]
      }
      get_dream_country_stats: {
        Args: never
        Returns: {
          country: string
          dream_count: number
        }[]
      }
      get_mood_trends: {
        Args: { country_filter?: string }
        Returns: {
          mood: string
          mood_count: number
        }[]
      }
      get_trending_tags: {
        Args: { country_filter?: string }
        Returns: {
          tag: string
          tag_count: number
        }[]
      }
      get_velocity_trending_tags: {
        Args: { country_filter?: string }
        Returns: {
          baseline_avg: number
          current_count: number
          percentage_change: number
          tag: string
          velocity_score: number
        }[]
      }
      reset_monthly_generations: { Args: never; Returns: undefined }
    }
    Enums: {
      subscription_tier: "free" | "premium" | "ultra"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      subscription_tier: ["free", "premium", "ultra"],
    },
  },
} as const
