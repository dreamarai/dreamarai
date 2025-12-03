import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { dreamText, emotion, tags, userId, style, faceUrls, generateVideo, videoLength, hasPaidFace } = await req.json();
    
    console.log("Generating dream image for user:", userId);
    console.log("Dream text:", dreamText);
    console.log("Emotion:", emotion);
    console.log("Style:", style);
    console.log("Face URLs:", faceUrls?.length || 0);
    console.log("Has paid face:", hasPaidFace);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Create Supabase client to check user's subscription tier
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user's profile and subscription tier
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("subscription_tier, weekly_generations_used, weekly_reset_date, face_feature_unlocked, sex, ethnicity, avatar_url")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Profile error:", profileError);
      throw new Error("Could not fetch user profile");
    }

    const tier = profile.subscription_tier || "free";
    
    // Define limits per tier
    const limits: Record<string, number> = {
      free: 3,
      premium: 30,
      ultra: 999999,
    };

    // Check generation limits (except for ultra)
    if (tier !== "ultra" && profile.weekly_generations_used >= limits[tier]) {
      return new Response(
        JSON.stringify({
          error: "Generation limit reached",
          message: `You've reached your ${tier === "free" ? "weekly" : "monthly"} limit of ${limits[tier]} generations. Upgrade to generate more!`,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Build the dream image prompt based on style and emotion
    const emotionDescriptors: Record<string, string> = {
      happy: "bright natural lighting, warm golden hour tones, joyful atmosphere",
      calm: "soft diffused lighting, peaceful ambiance, serene natural colors",
      neutral: "balanced natural lighting, clear and realistic",
      sad: "overcast lighting, muted natural colors, melancholic mood",
      scary: "dramatic shadows, intense contrast, moody atmosphere",
    };

    const emotionDesc = emotionDescriptors[emotion as string] || "natural lighting";
    
    // Determine if face insertion is allowed
    const canUseFace = faceUrls && faceUrls.length > 0 && (
      tier === "ultra" || // Ultra gets free face insertion
      hasPaidFace || // User paid for face bolt-on
      profile.face_feature_unlocked // Legacy unlock
    );

    // Build prompt based on chosen style
    let prompt: string;
    const tagString = tags && tags.length > 0 ? `Include these elements: ${tags.join(", ")}. ` : "";
    
    // Add face/person description based on whether faces are provided or profile data is available
    let personDescription = "";
    let faceInstructions = "";
    
    if (canUseFace && faceUrls && faceUrls.length > 0) {
      // User has uploaded face images - create detailed face preservation instructions
      const faceCount = faceUrls.length;
      
      if (faceCount === 1) {
        personDescription = "Feature ONE person prominently in the scene. ";
        faceInstructions = `
CRITICAL FACE INSTRUCTIONS:
- I am providing 1 reference photo of a person
- You MUST preserve their EXACT facial features: face shape, eyes, nose, mouth, skin tone, hair color and style
- The person in the generated image must be CLEARLY RECOGNIZABLE as the same person in the reference photo
- Maintain their distinctive facial characteristics and proportions
- The face should be clearly visible and well-lit in the scene
- Do NOT alter their ethnicity, age, or fundamental appearance`;
      } else {
        personDescription = `Feature exactly ${faceCount} DISTINCT people prominently in the scene. `;
        faceInstructions = `
CRITICAL FACE INSTRUCTIONS:
- I am providing ${faceCount} reference photos of different people (labeled Person 1 through Person ${faceCount})
- You MUST preserve EACH person's EXACT facial features: face shape, eyes, nose, mouth, skin tone, hair color and style
- Each person in the generated image must be CLEARLY RECOGNIZABLE as the same person in their respective reference photo
- ALL ${faceCount} people must appear in the final image - do not omit anyone
- Maintain each person's distinctive facial characteristics and proportions
- Each face should be clearly visible and well-lit in the scene
- Do NOT alter anyone's ethnicity, age, or fundamental appearance
- Keep each person visually distinct from the others`;
      }
    } else if (profile.sex || profile.ethnicity) {
      // No face images, but we have profile data for persona description
      const sexDesc = profile.sex && profile.sex !== "prefer_not_to_say" ? profile.sex : "";
      const ethnicityDesc = profile.ethnicity && profile.ethnicity !== "prefer_not_to_say" 
        ? profile.ethnicity.replace(/_/g, " ") 
        : "";
      
      if (sexDesc || ethnicityDesc) {
        const personTraits = [sexDesc, ethnicityDesc].filter(Boolean).join(" ");
        personDescription = `If a person appears in this dream, depict them as a ${personTraits} individual. `;
      }
    }
    
    if (style === "real") {
      prompt = `Create a photorealistic, cinematic image of: ${dreamText}. ${personDescription}Style: Professional photography, ultra high resolution, sharp details, ${emotionDesc}. ${tagString}Make it look like a real photograph with natural colors and realistic lighting.${faceInstructions}`;
    } else {
      // Animated/dreamy style
      prompt = `Create a beautiful, artistic animated illustration of: ${dreamText}. ${personDescription}Style: Dreamy animation, vibrant colors, imaginative and fantastical, ${emotionDesc}. ${tagString}High quality digital art with painterly effects and magical dream atmosphere.${faceInstructions}`;
    }

    console.log("Lovable AI prompt:", prompt);

    // Determine if we should use avatar as reference (when no face images)
    const useAvatarReference = !canUseFace && profile.avatar_url;
    
    // Build messages for Lovable AI with improved face reference structure
    const messages: any[] = [
      {
        role: "user",
        content: canUseFace && faceUrls && faceUrls.length > 0
          ? [
              { type: "text", text: prompt },
              // Include face images with clear labeling
              ...faceUrls.map((url: string, index: number) => ({
                type: "image_url",
                image_url: { 
                  url,
                  detail: "high" // Request high detail analysis of faces
                }
              })),
              // Add a reminder after the images
              { type: "text", text: `Remember: The ${faceUrls.length} reference photo(s) above show the EXACT people who must appear in this image. Preserve their facial identity precisely.` }
            ]
          : useAvatarReference
            ? [
                { type: "text", text: prompt + " Use the provided photo as a visual reference for the person's appearance in the dream." },
                { type: "image_url", image_url: { url: profile.avatar_url, detail: "high" } }
              ]
            : prompt
      }
    ];

    console.log("Calling Lovable AI with", faceUrls?.length || 0, "face references", useAvatarReference ? "and avatar reference" : "");

    // Generate image with Lovable AI
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-pro-image-preview", // Better model for face preservation
        messages,
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      throw new Error(`Lovable AI error: ${response.status}`);
    }

    const data = await response.json();
    console.log("Lovable AI response received");
    
    // Extract the generated image from the response
    const imageData = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    
    if (!imageData) {
      console.error("No image in response:", JSON.stringify(data, null, 2));
      throw new Error("No image generated in response");
    }

    console.log("Image generated successfully (base64 length:", imageData.length, ")");

    // Update user's generation count
    await supabase
      .from("profiles")
      .update({
        weekly_generations_used: profile.weekly_generations_used + 1,
      })
      .eq("id", userId);

    // Determine watermark status based on tier
    // Free tier always has watermark unless they pay to remove it
    // Premium and Ultra have no watermark
    const hasWatermark = tier === "free";

    return new Response(
      JSON.stringify({
        imageUrl: imageData, // Base64 data URL
        imageUrlOriginal: imageData,
        videoUrl: null,
        hasWatermark,
        generationsRemaining: limits[tier] - (profile.weekly_generations_used + 1),
        tier,
        canGenerateVideo: true,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in generate-dream-image:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
