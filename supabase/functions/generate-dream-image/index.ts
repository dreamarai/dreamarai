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

    const IDEOGRAM_API_KEY = Deno.env.get("IDEOGRAM_API_KEY");
    if (!IDEOGRAM_API_KEY) {
      throw new Error("IDEOGRAM_API_KEY not configured");
    }

    // Create Supabase client to check user's subscription tier
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user's profile and subscription tier
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("subscription_tier, weekly_generations_used, weekly_reset_date, face_feature_unlocked")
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
    
    // Build prompt based on chosen style
    let prompt: string;
    const tagString = tags && tags.length > 0 ? `Include these elements: ${tags.join(", ")}. ` : "";
    
    if (style === "real") {
      prompt = `Create a photorealistic, cinematic image of: ${dreamText}. Style: Professional photography, ultra high resolution, sharp details, ${emotionDesc}. ${tagString}Make it look like a real photograph with natural colors and realistic lighting.`;
    } else {
      // Animated/dreamy style
      prompt = `Create a beautiful, artistic animated illustration of: ${dreamText}. Style: Dreamy animation, vibrant colors, imaginative and fantastical, ${emotionDesc}. ${tagString}High quality digital art with painterly effects and magical dream atmosphere.`;
    }

    console.log("Ideogram prompt:", prompt);

    // Determine if face insertion is allowed
    const canUseFace = faceUrls && faceUrls.length > 0 && (
      tier === "ultra" || // Ultra gets free face insertion
      hasPaidFace || // User paid for face bolt-on
      profile.face_feature_unlocked // Legacy unlock
    );

    // Determine rendering speed based on tier
    const renderingSpeed = tier === "ultra" ? "DEFAULT" : tier === "premium" ? "DEFAULT" : "TURBO";
    
    let imageUrl: string;
    let imageUrlOriginal: string;

    // Generate image with Ideogram API
    if (canUseFace && faceUrls && faceUrls.length > 0) {
      // Use multipart form data for character reference
      console.log("Generating with character reference...");
      
      const formData = new FormData();
      formData.append("prompt", prompt);
      formData.append("rendering_speed", renderingSpeed);
      formData.append("style_type", style === "real" ? "REALISTIC" : "AUTO");
      formData.append("aspect_ratio", "1x1");
      
      // Fetch and append only the first face image (Ideogram only allows one)
      try {
        const faceResponse = await fetch(faceUrls[0]);
        const faceBlob = await faceResponse.blob();
        formData.append("character_reference_images", faceBlob, "face.png");
        console.log("Added character reference image");
      } catch (e) {
        console.error("Error fetching face image:", e);
      }

      const response = await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
        method: "POST",
        headers: {
          "Api-Key": IDEOGRAM_API_KEY,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Ideogram API error:", response.status, errorText);
        throw new Error(`Ideogram API error: ${response.status}`);
      }

      const data = await response.json();
      console.log("Ideogram response:", JSON.stringify(data, null, 2));
      
      if (!data.data || !data.data[0] || !data.data[0].url) {
        throw new Error("No image URL in Ideogram response");
      }
      
      imageUrl = data.data[0].url;
      imageUrlOriginal = imageUrl;
    } else {
      // Standard generation without character reference
      console.log("Generating standard image...");
      
      const response = await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
        method: "POST",
        headers: {
          "Api-Key": IDEOGRAM_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt,
          rendering_speed: renderingSpeed,
          style_type: style === "real" ? "REALISTIC" : "AUTO",
          aspect_ratio: "1x1",
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Ideogram API error:", response.status, errorText);
        
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
            {
              status: 429,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
        
        throw new Error(`Ideogram API error: ${response.status}`);
      }

      const data = await response.json();
      console.log("Ideogram response:", JSON.stringify(data, null, 2));
      
      if (!data.data || !data.data[0] || !data.data[0].url) {
        throw new Error("No image URL in Ideogram response");
      }
      
      imageUrl = data.data[0].url;
      imageUrlOriginal = imageUrl;
    }

    console.log("Image generated successfully:", imageUrl);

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
        imageUrl: imageUrl,
        imageUrlOriginal: imageUrlOriginal, // Store original for watermark removal
        videoUrl: null, // Video generation handled separately
        hasWatermark,
        generationsRemaining: limits[tier] - (profile.weekly_generations_used + 1),
        tier,
        canGenerateVideo: true, // Always allow video generation (paid separately)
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
