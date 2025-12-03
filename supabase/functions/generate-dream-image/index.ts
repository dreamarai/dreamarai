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

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY not configured");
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

    const tagString = tags && tags.length > 0 ? `Include these elements: ${tags.join(", ")}. ` : "";
    
    // If we have face images, first analyze them to get detailed descriptions
    let faceDescriptions: string[] = [];
    
    if (canUseFace && faceUrls && faceUrls.length > 0) {
      console.log("Analyzing", faceUrls.length, "face images for detailed descriptions...");
      
      // Use GPT-4o to analyze each face and get detailed descriptions
      for (let i = 0; i < faceUrls.length; i++) {
        const faceUrl = faceUrls[i];
        
        try {
          const analysisResponse = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${OPENAI_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [
                {
                  role: "system",
                  content: "You are a precise facial feature analyst. Describe the person's appearance in detail for image generation. Focus on: face shape, skin tone, eye shape/color, nose shape, lip shape, hair color/style/length, facial hair if any, approximate age range, distinctive features. Be specific and concise. Output ONLY the description, no preamble."
                },
                {
                  role: "user",
                  content: [
                    {
                      type: "text",
                      text: "Analyze this person's facial features in detail for accurate recreation in an AI-generated image:"
                    },
                    {
                      type: "image_url",
                      image_url: { url: faceUrl, detail: "high" }
                    }
                  ]
                }
              ],
              max_tokens: 300
            }),
          });

          if (analysisResponse.ok) {
            const analysisData = await analysisResponse.json();
            const description = analysisData.choices?.[0]?.message?.content;
            if (description) {
              faceDescriptions.push(`Person ${i + 1}: ${description}`);
              console.log(`Face ${i + 1} analyzed:`, description.substring(0, 100) + "...");
            }
          } else {
            console.error(`Failed to analyze face ${i + 1}:`, await analysisResponse.text());
          }
        } catch (e) {
          console.error(`Error analyzing face ${i + 1}:`, e);
        }
      }
    }

    // Build the final prompt
    let prompt: string;
    let personDescription = "";
    
    if (faceDescriptions.length > 0) {
      // Use the analyzed face descriptions
      const faceCount = faceDescriptions.length;
      personDescription = faceCount === 1 
        ? `Feature ONE specific person in the scene with these EXACT features - ${faceDescriptions[0]}. `
        : `Feature exactly ${faceCount} DISTINCT people in the scene with these EXACT features:\n${faceDescriptions.join("\n")}\n`;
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
      prompt = `${dreamText}. ${personDescription}${tagString}Photorealistic professional photography, ultra high resolution, sharp details, ${emotionDesc}. Real photograph with natural colors and realistic lighting.`;
    } else {
      // Animated/dreamy style
      prompt = `${dreamText}. ${personDescription}${tagString}Beautiful artistic animated illustration, dreamy style, vibrant colors, imaginative and fantastical, ${emotionDesc}. High quality digital art with painterly effects.`;
    }

    console.log("OpenAI image prompt:", prompt.substring(0, 500) + "...");

    // Generate image with OpenAI - try gpt-image-1, fallback to dall-e-3 if 403
    let imageData: string;
    let usedModel = "gpt-image-1";
    
    let response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt: prompt,
        n: 1,
        size: "1024x1024",
        quality: "high"
      }),
    });

    // If gpt-image-1 fails with 403 (org verification), fallback to dall-e-3
    if (response.status === 403) {
      console.log("gpt-image-1 returned 403, falling back to dall-e-3...");
      usedModel = "dall-e-3";
      
      response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "dall-e-3",
          prompt: prompt,
          n: 1,
          size: "1024x1024",
          quality: "hd",
          response_format: "b64_json"
        }),
      });
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      if (response.status === 402 || response.status === 401) {
        return new Response(
          JSON.stringify({ error: "OpenAI API error. Please check your API key and credits." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log("OpenAI response received, model used:", usedModel);
    
    // Extract the generated image from the response
    const base64Image = data.data?.[0]?.b64_json;
    
    if (!base64Image) {
      console.error("No image in response:", JSON.stringify(data, null, 2));
      throw new Error("No image generated in response");
    }
    
    imageData = `data:image/png;base64,${base64Image}`;

    console.log("Image generated successfully (base64 length:", imageData.length, ")");

    // Update user's generation count
    await supabase
      .from("profiles")
      .update({
        weekly_generations_used: profile.weekly_generations_used + 1,
      })
      .eq("id", userId);

    // Determine watermark status based on tier
    const hasWatermark = tier === "free";

    return new Response(
      JSON.stringify({
        imageUrl: imageData,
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
