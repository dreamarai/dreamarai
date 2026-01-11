import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

// Declare EdgeRuntime for Supabase Edge Functions
declare const EdgeRuntime: {
  waitUntil: (promise: Promise<unknown>) => void;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[BACKGROUND-DREAM] ${step}${detailsStr}`);
};

// Dream metadata calculation helpers
const calculateWordCount = (text: string): number => {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
};

const estimateDreamDuration = (wordCount: number): number => {
  if (wordCount < 50) return 5;
  if (wordCount < 150) return 15;
  if (wordCount < 300) return 30;
  return 60;
};

const countCharacters = (text: string): number => {
  const characterPatterns = [
    /\b(I|me|my|myself)\b/gi,
    /\b(he|she|they|him|her|them|his|hers|their)\b/gi,
    /\b(friend|brother|sister|mother|father|mom|dad|parent|child|kid|baby|person|people|someone|man|woman|boy|girl)\b/gi,
    /\b(dog|cat|animal|pet|bird)\b/gi,
  ];
  let count = 0;
  characterPatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) count += matches.length;
  });
  return Math.max(1, Math.min(count, 10));
};

const countLocations = (text: string): number => {
  const locationPatterns = [
    /\b(house|home|room|bedroom|bathroom|kitchen|office|school|park|street|road|city|town|forest|beach|ocean|sea|lake|river|mountain|building|store|shop|restaurant|hospital|church|mall|garden|yard)\b/gi,
  ];
  let count = 0;
  locationPatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) count += matches.length;
  });
  return Math.max(1, Math.min(count, 5));
};

const countObjects = (text: string): number => {
  const objectPatterns = [
    /\b(car|phone|door|window|table|chair|bed|computer|book|key|clock|mirror|tv|television|lamp|bag|box|bottle|cup|plate|knife|gun|sword|ring)\b/gi,
  ];
  let count = 0;
  objectPatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) count += matches.length;
  });
  return Math.min(count, 10);
};

const detectDreamTypes = (text: string, tags: string[]): string[] => {
  const types: string[] = [];
  const lowerText = text.toLowerCase();
  
  if (/\b(chase|chased|chasing|run|running|escape|escaping)\b/i.test(lowerText)) types.push('chase');
  if (/\b(fly|flying|float|floating|soar|soaring)\b/i.test(lowerText)) types.push('flying');
  if (/\b(fall|falling|dropped|dropping)\b/i.test(lowerText)) types.push('falling');
  if (/\b(lucid|aware|realized|control)\b/i.test(lowerText)) types.push('lucid');
  if (/\b(nightmare|scary|terrifying|horror|monster|demon)\b/i.test(lowerText)) types.push('nightmare');
  
  return types.length > 0 ? types : ['standard'];
};

const emotionMap: Record<number, string> = {
  0: 'terrified', 10: 'fearful', 20: 'anxious', 30: 'worried', 40: 'uneasy',
  50: 'neutral', 60: 'content', 70: 'happy', 80: 'joyful', 90: 'euphoric', 100: 'blissful'
};

const calculateSentimentScore = (mood: string, emotionValue: string): number => {
  const numericEmotion = parseInt(emotionValue) || 50;
  return (numericEmotion / 100) * 2 - 1;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Authentication failed");

    const userId = userData.user.id;
    logStep("User authenticated", { userId });

    const body = await req.json();
    const { pendingDreamId, dreamText, emotion, tags, style, faceData, hasPaidFace, title } = body;

    if (!pendingDreamId) throw new Error("Missing pendingDreamId");
    logStep("Processing pending dream", { pendingDreamId, title });

    // Fetch pending dream to get title if not passed
    const { data: pendingDreamData } = await supabase
      .from("pending_dreams")
      .select("title, tags, face_ids")
      .eq("id", pendingDreamId)
      .single();

    const finalTitle = title || pendingDreamData?.title || `Dream ${new Date().toLocaleDateString()}`;
    const finalTags = tags || pendingDreamData?.tags || [];
    const faceIds = pendingDreamData?.face_ids || [];

    // Use EdgeRuntime.waitUntil to process in background
    const backgroundTask = async () => {
      try {
        logStep("Background task started");

        // Call the main generate-dream-image function
        const response = await fetch(`${supabaseUrl}/functions/v1/generate-dream-image`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "apikey": Deno.env.get("SUPABASE_ANON_KEY") || "",
          },
          body: JSON.stringify({
            dreamText,
            emotion,
            tags: finalTags,
            style,
            faceData,
            hasPaidFace,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData?.error || `Generation failed with status ${response.status}`);
        }

        const data = await response.json();
        logStep("Image generation complete", { 
          hasImageUrl: !!data.imageUrl, 
          hasWatermark: data.hasWatermark 
        });

        // Now create the dream record in the database
        const wordCount = calculateWordCount(dreamText);
        const moodFromEmotion = emotionMap[Math.round(parseInt(emotion) / 10) * 10] || 'neutral';
        const sentimentScore = calculateSentimentScore(moodFromEmotion, emotion);
        const dreamTypes = detectDreamTypes(dreamText, finalTags);

        const { data: savedDream, error: saveError } = await supabase
          .from("dreams")
          .insert({
            user_id: userId,
            title: finalTitle,
            description: dreamText,
            emotion: moodFromEmotion,
            mood: moodFromEmotion,
            tags: finalTags,
            ai_image_url: data.imageUrl,
            ai_image_url_original: data.imageUrlOriginal || data.imageUrl,
            has_watermark: data.hasWatermark || false,
            has_face: !!(faceData && faceData.length > 0),
            face_id: faceIds.length > 0 ? faceIds[0] : null,
            is_public: false,
            logged_at: new Date().toISOString(),
            word_count: wordCount,
            estimated_duration_minutes: estimateDreamDuration(wordCount),
            dream_type: dreamTypes,
            characters_count: countCharacters(dreamText),
            locations_count: countLocations(dreamText),
            objects_count: countObjects(dreamText),
            sentiment_score: sentimentScore,
            is_recurring: dreamTypes.includes('recurring'),
          })
          .select()
          .single();

        if (saveError) {
          logStep("Failed to save dream", { error: saveError.message });
          throw new Error(`Failed to save dream: ${saveError.message}`);
        }

        logStep("Dream saved successfully", { dreamId: savedDream.id });

        // Update the pending dream with success
        await supabase
          .from("pending_dreams")
          .update({
            status: "completed",
            dream_id: savedDream.id,
          })
          .eq("id", pendingDreamId)
          .eq("user_id", userId);

        logStep("Pending dream marked as completed", { dreamId: savedDream.id });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logStep("Background task failed", { error: errorMessage });

        // Update the pending dream with failure
        await supabase
          .from("pending_dreams")
          .update({
            status: "failed",
            error_message: errorMessage,
          })
          .eq("id", pendingDreamId)
          .eq("user_id", userId);
      }
    };

    // Start background processing
    EdgeRuntime.waitUntil(backgroundTask());

    logStep("Background task queued, returning immediately");

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Dream is being generated in the background",
        pendingDreamId 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
