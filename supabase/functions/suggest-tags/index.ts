import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const { dreamText } = await req.json();
    
    if (!dreamText || dreamText.trim().length === 0) {
      throw new Error("Dream text is required");
    }

    console.log("Generating tags for dream:", dreamText);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Call Lovable AI to extract tags
    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: `You are an expert dream analyst and tagger. Extract 5-8 highly relevant tags from dream descriptions.

IMPORTANT - Include these types of tags:
1. SPECIFIC PLACES & LANDMARKS: Real locations, monuments, cities, countries (e.g., "Taj Mahal", "Paris", "Grand Canyon", "Japan")
2. CULTURAL REFERENCES: TV shows, movies, books, games, celebrities (e.g., "Stranger Things", "Harry Potter", "Spider-Man", "Taylor Swift")
3. BRANDS & PRODUCTS: Recognizable brands or products mentioned or implied (e.g., "Nike", "iPhone", "Ferrari")
4. ACTIVITIES & THEMES: Broader categories (e.g., "travel", "adventure", "sports", "romance", "horror", "flying")
5. SPORTS & ENTERTAINMENT: Leagues, teams, events (e.g., "Premier League", "NBA", "World Cup", "Olympics")
6. EMOTIONS & ATMOSPHERE: The feeling of the dream (e.g., "mysterious", "peaceful", "chase", "falling")
7. KEY OBJECTS & SYMBOLS: Important items in the dream (e.g., "ocean", "forest", "castle", "car")

RULES:
- Use proper capitalization for proper nouns (Taj Mahal, not taj mahal)
- Multi-word tags are allowed for proper nouns
- Be specific - "Eiffel Tower" is better than just "tower"
- Infer cultural references even if not explicitly named (a red and blue suited hero swinging = Spider-Man)
- Include both specific and categorical tags

Return ONLY a comma-separated list of tags, nothing else.`,
            },
            {
              role: "user",
              content: `Extract comprehensive tags from this dream: ${dreamText}`,
            },
          ],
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
    const tagsText = data.choices?.[0]?.message?.content?.trim();

    if (!tagsText) {
      throw new Error("No tags generated");
    }

    console.log("Generated tags:", tagsText);

    // Parse and clean the tags (preserve proper capitalization for proper nouns)
    const tags = tagsText
      .split(",")
      .map((tag: string) => tag.trim())
      .filter((tag: string) => tag.length > 0 && tag.length < 50)
      .slice(0, 8); // Allow up to 8 tags

    return new Response(
      JSON.stringify({ tags }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in suggest-tags:", error);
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
