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
    const { dreamText, emotion, tags, userId, style, faceUrls, generateVideo, videoLength } = await req.json();
    
    console.log("Generating dream image for user:", userId);
    console.log("Dream text:", dreamText);
    console.log("Emotion:", emotion);
    console.log("Generate video:", generateVideo);
    console.log("Video length:", videoLength);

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
      .select("subscription_tier, weekly_generations_used, weekly_reset_date")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Profile error:", profileError);
      throw new Error("Could not fetch user profile");
    }

    // Define limits once at top level
    const limits: Record<string, number> = {
      free: 3,
      premium: 15,
      ultra: 999999,
    };
    
    // Check generation limits
    const tier = profile.subscription_tier || "free";

    // DEVELOPMENT MODE: Limits disabled for unlimited generation testing
    // To re-enable limits, uncomment the block below
    /*
    if (profile.weekly_generations_used >= limits[tier]) {
      return new Response(
        JSON.stringify({
          error: "Generation limit reached",
          message: `You've reached your weekly limit of ${limits[tier]} generations. Upgrade to generate more!`,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    */

    // Build the dream image prompt based on style
    const emotionDescriptors = {
      happy: "bright natural lighting, warm golden hour tones, joyful atmosphere",
      calm: "soft diffused lighting, peaceful ambiance, serene natural colors",
      neutral: "balanced natural lighting, clear and realistic",
      sad: "overcast lighting, muted natural colors, melancholic mood",
      scary: "dramatic shadows, intense contrast, moody atmosphere",
    };

    const emotionDesc = emotionDescriptors[emotion as keyof typeof emotionDescriptors] || "natural lighting";
    
    // Build prompt based on chosen style
    let prompt: string;
    const faceInstruction = faceUrls && faceUrls.length > 0 
      ? `\n\nCRITICAL REQUIREMENT: You MUST use the EXACT face(s) shown in the reference image(s) provided. The person's facial features, structure, and likeness from the uploaded photo MUST be prominently featured and clearly recognizable in the generated image. Place this person as the main subject in the scene described. Do not generate a generic face - use the specific face from the reference image.` 
      : "";
    
    if (style === "real") {
      prompt = `Create a photorealistic, Instagram-worthy image of: ${dreamText}. 
      Style: Cinematic photography, ultra high resolution, sharp details, ${emotionDesc}. 
      Professional photography quality with natural colors and realistic lighting. ${tags ? `Include these elements naturally: ${tags.join(", ")}` : ""}${faceInstruction}
      Make it look like a real photograph, not a painting or illustration.`;
    } else {
      // Animated style - more artistic and dream-like
      prompt = `Create a beautiful, artistic animated illustration of: ${dreamText}. 
      Style: Dreamy animation, vibrant colors, imaginative and fantastical, ${emotionDesc}. 
      High quality digital art with painterly effects and magical atmosphere. ${tags ? `Include these elements: ${tags.join(", ")}` : ""}${faceInstruction}
      Make it look like a stylized animated dream sequence with rich visual storytelling.`;
    }

    console.log("Calling Lovable AI with prompt:", prompt);

    // Select model based on subscription tier for speed optimization
    const modelMap: Record<string, string> = {
      free: "google/gemini-2.5-flash-image",      // Standard speed
      premium: "google/gemini-3-pro-image-preview", // Faster processing
      ultra: "google/gemini-3-pro-image-preview",   // Fastest (same as premium but prioritized)
    };
    const selectedModel = modelMap[tier] || modelMap.free;
    console.log(`Using model ${selectedModel} for tier ${tier}`);

    // Build message content with face images if provided
    let messageContent: any;
    if (faceUrls && faceUrls.length > 0) {
      messageContent = [
        {
          type: "text",
          text: prompt,
        },
        ...faceUrls.map((url: string) => ({
          type: "image_url",
          image_url: { url },
        })),
      ];
    } else {
      messageContent = prompt;
    }

    // Call Lovable AI image generation
    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            {
              role: "user",
              content: messageContent,
            }
          ],
          modalities: ["image", "text"],
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const imageBase64 = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageBase64) {
      throw new Error("No image generated");
    }

    console.log("Image generated successfully");

    // Generate video if requested
    let videoBase64 = null;
    if (generateVideo && videoLength) {
      console.log(`Generating ${videoLength}s video...`);
      
      const videoPrompt = style === "real"
        ? `Create a cinematic ${videoLength}-second video sequence of: ${dreamText}. 
           Style: Photorealistic, smooth camera movements, ${emotionDesc}. 
           Professional videography with natural motion and realistic lighting. ${tags ? `Include these elements: ${tags.join(", ")}` : ""}${faceInstruction}
           Make it look like real footage with smooth transitions.`
        : `Create a ${videoLength}-second animated video sequence of: ${dreamText}. 
           Style: Dreamy animation, flowing movements, ${emotionDesc}. 
           High quality animated video with smooth transitions and magical atmosphere. ${tags ? `Include these elements: ${tags.join(", ")}` : ""}${faceInstruction}
           Make it look like an animated dream sequence with fluid motion.`;

      const videoMessageContent = faceUrls && faceUrls.length > 0
        ? [
            { type: "text", text: videoPrompt },
            ...faceUrls.map((url: string) => ({
              type: "image_url",
              image_url: { url },
            })),
          ]
        : videoPrompt;

      const videoResponse = await fetch(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: selectedModel,
            messages: [
              {
                role: "user",
                content: videoMessageContent,
              }
            ],
            modalities: ["video", "text"],
            video_duration: videoLength,
          }),
        }
      );

      if (videoResponse.ok) {
        const videoData = await videoResponse.json();
        videoBase64 = videoData.choices?.[0]?.message?.videos?.[0]?.video_url?.url;
        if (videoBase64) {
          console.log("Video generated successfully");
        } else {
          console.log("Video generation failed - no video in response");
        }
      } else {
        console.error("Video generation failed:", await videoResponse.text());
      }
    }

    // Update user's generation count
    await supabase
      .from("profiles")
      .update({
        weekly_generations_used: profile.weekly_generations_used + 1,
      })
      .eq("id", userId);

    // Determine if watermark should be applied
    const hasWatermark = tier === "free";

    return new Response(
      JSON.stringify({
        imageUrl: imageBase64,
        imageUrlOriginal: imageBase64,
        videoUrl: videoBase64,
        hasWatermark,
        generationsRemaining: limits[tier] - (profile.weekly_generations_used + 1),
        tier,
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
