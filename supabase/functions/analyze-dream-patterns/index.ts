import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Dream {
  id: string;
  title: string;
  description: string;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
}

interface PatternAnalysis {
  overarchingThemes: {
    theme: string;
    description: string;
    frequency: string;
    emotionalTone: string;
  }[];
  symbolicPatterns: {
    symbol: string;
    interpretation: string;
    occurrences: number;
    psychologicalMeaning: string;
  }[];
  emotionalJourney: {
    summary: string;
    dominantEmotions: string[];
    emotionalProgression: string;
  };
  recurringElements: {
    element: string;
    significance: string;
    dreamCount: number;
  }[];
  personalInsight: string;
  suggestedReflection: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { dreams } = await req.json() as { dreams: Dream[] };
    
    if (!dreams || dreams.length === 0) {
      return new Response(
        JSON.stringify({ error: "No dreams provided for analysis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Format dreams for analysis
    const dreamsSummary = dreams.slice(0, 50).map((d, i) => {
      const tags = d.tags?.join(", ") || "none";
      const emotion = d.emotion || "unspecified";
      return `Dream ${i + 1} (${new Date(d.created_at).toLocaleDateString()}):
Title: ${d.title}
Description: ${d.description}
Tags: ${tags}
Emotion: ${emotion}`;
    }).join("\n\n---\n\n");

    const systemPrompt = `You are an expert dream analyst combining Jungian psychology, symbolic interpretation, and modern sleep science. Analyze the user's dream history to identify deep patterns, recurring symbols, and psychological themes.

CRITICAL COMPREHENSION REQUIREMENT:
Before any analysis, carefully read EVERY dream and note the EXACT details:
• Identify the SPECIFIC people mentioned (e.g., "great grandparents" is NOT the same as "mother" or "parents")
• Note exact locations, objects, and events as the dreamer described them
• Do NOT generalize or substitute characters - use the dreamer's actual words
• If someone mentions "a childhood friend", don't change it to "a family member"
• Pay attention to relationships as described - ancestral figures are different from parents

Your analysis should be:
- ACCURATE to the actual dream content (never misidentify characters or relationships)
- Insightful but not prescriptive (you're identifying patterns, not diagnosing)
- Grounded in recognized dream symbolism
- Personalized to the specific dream content
- Encouraging self-reflection rather than definitive meanings

Focus on:
1. Overarching themes that appear across multiple dreams
2. Symbolic elements and their potential meanings (using the ACTUAL symbols from the dreams)
3. Emotional patterns and progression over time
4. Recurring elements (the ACTUAL people, places, situations as described)
5. A personal insight synthesis`;

    const userPrompt = `Analyze this collection of ${dreams.length} dreams and identify patterns, themes, and symbolism:

${dreamsSummary}

Provide your analysis as a JSON object with this structure:
{
  "overarchingThemes": [
    { "theme": "Theme name", "description": "Brief description", "frequency": "How often it appears", "emotionalTone": "The emotional quality" }
  ],
  "symbolicPatterns": [
    { "symbol": "Symbol name", "interpretation": "What it might represent", "occurrences": number, "psychologicalMeaning": "Deeper significance" }
  ],
  "emotionalJourney": {
    "summary": "Overall emotional landscape",
    "dominantEmotions": ["emotion1", "emotion2"],
    "emotionalProgression": "How emotions have evolved"
  },
  "recurringElements": [
    { "element": "Element name", "significance": "Why it matters", "dreamCount": number }
  ],
  "personalInsight": "A synthesized insight about what these dreams might be processing",
  "suggestedReflection": "A thoughtful question for self-reflection"
}

Return ONLY valid JSON, no markdown or explanation.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response
    let analysis: PatternAnalysis;
    try {
      // Remove any markdown code blocks if present
      const cleanedContent = content.replace(/```json\n?|\n?```/g, "").trim();
      analysis = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse AI analysis");
    }

    return new Response(
      JSON.stringify({ analysis, dreamCount: dreams.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in analyze-dream-patterns:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
