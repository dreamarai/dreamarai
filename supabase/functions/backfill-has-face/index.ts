import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type FaceRef = { id: string; url: string; name?: string | null };

type AiDecision = { hasFace: boolean; matchedFaceIndex?: number };

async function aiDetectFaceMatch(params: {
  lovableApiKey: string;
  dreamImageUrl: string;
  faceRefs: FaceRef[];
}): Promise<{ hasFace: boolean; matchedFaceId?: string }> {
  const { lovableApiKey, dreamImageUrl, faceRefs } = params;

  // Guardrails: if we don't have at least 1 reference face, we can't decide.
  if (!faceRefs.length) return { hasFace: false };

  const refsToCheck = faceRefs.slice(0, 3);
  
  const prompt = `You are verifying whether a dream image contains the same person as any of the reference face photos.

There are ${refsToCheck.length} reference face image(s) provided (numbered 1 to ${refsToCheck.length} in order), followed by the dream image.

Return ONLY valid JSON (no markdown), in this exact shape:
{"hasFace": boolean, "matchedFaceIndex": number | null}

Rules:
- hasFace = true ONLY if you are confident the dream image contains a person matching ANY reference face.
- matchedFaceIndex = the 1-based index of the matched reference face (1, 2, or 3), or null if no match.
- If no person is visible or you are unsure, return {"hasFace": false, "matchedFaceIndex": null}.
- Ignore watermark text and artistic stylization; focus on identity consistency.`;

  const content: any[] = [{ type: "text", text: prompt }];

  // Attach reference face images first
  for (const ref of refsToCheck) {
    content.push({ type: "image_url", image_url: { url: ref.url } });
  }

  // Then the dream image
  content.push({ type: "image_url", image_url: { url: dreamImageUrl } });

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-5-mini",
      messages: [{ role: "user", content }],
      modalities: ["image", "text"],
      temperature: 0,
    }),
  });

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    console.error("AI face-match error:", res.status, t);
    return { hasFace: false };
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;

  try {
    const parsed: AiDecision = JSON.parse(text);
    if (parsed?.hasFace && parsed.matchedFaceIndex != null) {
      const idx = parsed.matchedFaceIndex - 1; // Convert 1-based to 0-based
      if (idx >= 0 && idx < refsToCheck.length) {
        return { hasFace: true, matchedFaceId: refsToCheck[idx].id };
      }
    }
    return { hasFace: !!parsed?.hasFace };
  } catch (e) {
    console.error("AI response parse error:", e, text);
    return { hasFace: false };
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization header" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) return json({ error: "Invalid or expired token" }, 401);

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) return json({ error: "LOVABLE_API_KEY not configured" }, 500);

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Number(body?.limit ?? 30), 60);

    // Fetch reference faces
    const { data: faces, error: facesError } = await supabase
      .from("user_faces")
      .select("id, face_image_url, face_name")
      .eq("user_id", user.id);

    if (facesError) throw facesError;

    const faceRefs: FaceRef[] = (faces ?? [])
      .map((f: any) => ({ id: f.id as string, url: f.face_image_url as string, name: f.face_name as string | null }))
      .filter((f) => !!f.url && !!f.id);

    if (!faceRefs.length) {
      return json({ updated: 0, scanned: 0, message: "No saved faces found." });
    }

    // Fetch dreams that are currently not marked as face dreams
    const { data: dreams, error: dreamsError } = await supabase
      .from("dreams")
      .select("id, ai_image_url_original, ai_image_url, has_face")
      .eq("user_id", user.id)
      .eq("has_face", false)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (dreamsError) throw dreamsError;

    const toScan = (dreams ?? []).filter((d: any) => d.ai_image_url_original || d.ai_image_url);

    let updated = 0;
    let scanned = 0;

    // Small concurrency to keep latency reasonable
    const concurrency = 3;
    for (let i = 0; i < toScan.length; i += concurrency) {
      const batch = toScan.slice(i, i + concurrency);

      const results = await Promise.all(
        batch.map(async (d: any) => {
          const dreamImageUrl = (d.ai_image_url_original || d.ai_image_url) as string;
          const result = await aiDetectFaceMatch({ lovableApiKey, dreamImageUrl, faceRefs });
          scanned += 1;
          return { id: d.id as string, hasFace: result.hasFace, matchedFaceId: result.matchedFaceId };
        })
      );

      // Update each dream individually to set the correct face_id
      for (const r of results) {
        if (r.hasFace) {
          const { error: updErr } = await supabase
            .from("dreams")
            .update({ has_face: true, face_id: r.matchedFaceId || null })
            .eq("id", r.id)
            .eq("user_id", user.id);

          if (updErr) throw updErr;
          updated += 1;
        }
      }
    }

    return json({ updated, scanned });
  } catch (error) {
    console.error("Error in backfill-has-face:", error);
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
