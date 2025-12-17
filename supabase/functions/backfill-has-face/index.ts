import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type FaceRef = { url: string; name?: string | null };

type AiDecision = { hasFace: boolean };

async function aiDetectFaceMatch(params: {
  lovableApiKey: string;
  dreamImageUrl: string;
  faceRefs: FaceRef[];
}): Promise<boolean> {
  const { lovableApiKey, dreamImageUrl, faceRefs } = params;

  // Guardrails: if we don't have at least 1 reference face, we can't decide.
  if (!faceRefs.length) return false;

  const prompt = `You are verifying whether a dream image contains the same person as any of the reference face photos.

Return ONLY valid JSON (no markdown), in this exact shape:
{"hasFace": boolean}

Rules:
- hasFace = true ONLY if you are confident the dream image contains a person matching ANY reference face.
- If no person is visible or you are unsure, return false.
- Ignore watermark text and artistic stylization; focus on identity consistency.`;

  const content: any[] = [{ type: "text", text: prompt }];

  // Attach reference face images first
  for (const ref of faceRefs.slice(0, 3)) {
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
    return false;
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;

  try {
    const parsed: AiDecision = JSON.parse(text);
    return !!parsed?.hasFace;
  } catch (e) {
    console.error("AI response parse error:", e, text);
    return false;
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
      .select("face_image_url, face_name")
      .eq("user_id", user.id);

    if (facesError) throw facesError;

    const faceRefs: FaceRef[] = (faces ?? [])
      .map((f: any) => ({ url: f.face_image_url as string, name: f.face_name as string | null }))
      .filter((f) => !!f.url);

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
          const hasFace = await aiDetectFaceMatch({ lovableApiKey, dreamImageUrl, faceRefs });
          scanned += 1;
          return { id: d.id as string, hasFace };
        })
      );

      const idsToUpdate = results.filter((r) => r.hasFace).map((r) => r.id);
      if (idsToUpdate.length) {
        const { error: updErr } = await supabase
          .from("dreams")
          .update({ has_face: true })
          .in("id", idsToUpdate)
          .eq("user_id", user.id);

        if (updErr) throw updErr;
        updated += idsToUpdate.length;
      }
    }

    return json({ updated, scanned });
  } catch (error) {
    console.error("Error in backfill-has-face:", error);
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
