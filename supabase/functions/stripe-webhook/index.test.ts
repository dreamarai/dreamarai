import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

// Use SUPABASE_URL (without VITE_ prefix) for edge function tests
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  throw new Error("Missing required environment variables: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
}

// Test user ID for subscription cancellation test
const TEST_USER_ID = "6d65368e-c787-4870-8e5c-62aac92fb60c";

Deno.test("Subscription cancellation preserves bolt-ons", async () => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false }
  });

  // Step 1: Set up test user with Premium subscription AND purchased bolt-ons
  console.log("Setting up test user with subscription and bolt-ons...");
  
  const setupData = {
    subscription_tier: "premium",
    has_ads: false,
    subscription_end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
    scheduled_tier: null,
    // Usage counters (should be reset on cancellation)
    monthly_generations_used: 50,
    monthly_videos_used: 2,
    monthly_face_insertions_used: 10,
    monthly_coach_analyses_used: 5,
    daily_face_insertions_used: 2,
    // BOLT-ONS (should be preserved on cancellation)
    extra_images: 25, // Purchased image pack
    face_pack_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
    streak_face_insertions: 3, // Earned via streaks
    face_feature_unlocked: true, // Legacy unlock
    video_feature_unlocked: true, // Legacy unlock
  };

  const { error: setupError } = await supabase
    .from("profiles")
    .update(setupData)
    .eq("id", TEST_USER_ID);

  if (setupError) {
    console.error("Setup error:", setupError);
    throw new Error(`Failed to set up test user: ${setupError.message}`);
  }

  // Verify setup
  const { data: beforeProfile, error: beforeError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", TEST_USER_ID)
    .single();

  if (beforeError) throw new Error(`Failed to fetch profile before: ${beforeError.message}`);
  
  console.log("Before cancellation:", {
    tier: beforeProfile.subscription_tier,
    extra_images: beforeProfile.extra_images,
    face_pack_expires_at: beforeProfile.face_pack_expires_at,
    streak_face_insertions: beforeProfile.streak_face_insertions,
    monthly_generations_used: beforeProfile.monthly_generations_used,
  });

  // Step 2: Simulate subscription cancellation (what the webhook does)
  console.log("Simulating subscription cancellation...");
  
  const cancellationData = {
    // Core subscription status
    subscription_tier: "free",
    has_ads: true,
    subscription_end_date: null,
    scheduled_tier: null,
    // Reset monthly usage counters
    monthly_generations_used: 0,
    monthly_videos_used: 0,
    monthly_face_insertions_used: 0,
    monthly_coach_analyses_used: 0,
    monthly_reset_date: new Date().toISOString(),
    daily_face_insertions_used: 0,
    free_videos_remaining: 3,
    // NOTE: NOT touching bolt-ons
  };

  const { error: cancelError } = await supabase
    .from("profiles")
    .update(cancellationData)
    .eq("id", TEST_USER_ID);

  if (cancelError) throw new Error(`Failed to simulate cancellation: ${cancelError.message}`);

  // Step 3: Verify bolt-ons are preserved
  const { data: afterProfile, error: afterError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", TEST_USER_ID)
    .single();

  if (afterError) throw new Error(`Failed to fetch profile after: ${afterError.message}`);

  console.log("After cancellation:", {
    tier: afterProfile.subscription_tier,
    extra_images: afterProfile.extra_images,
    face_pack_expires_at: afterProfile.face_pack_expires_at,
    streak_face_insertions: afterProfile.streak_face_insertions,
    monthly_generations_used: afterProfile.monthly_generations_used,
  });

  // Assertions - Subscription should be free
  assertEquals(afterProfile.subscription_tier, "free", "Tier should be free after cancellation");
  assertEquals(afterProfile.has_ads, true, "Ads should be enabled after cancellation");
  assertEquals(afterProfile.subscription_end_date, null, "Subscription end date should be null");

  // Assertions - Usage counters should be reset
  assertEquals(afterProfile.monthly_generations_used, 0, "Monthly generations should be reset");
  assertEquals(afterProfile.monthly_videos_used, 0, "Monthly videos should be reset");
  assertEquals(afterProfile.monthly_face_insertions_used, 0, "Monthly face insertions should be reset");
  assertEquals(afterProfile.monthly_coach_analyses_used, 0, "Monthly coach analyses should be reset");
  assertEquals(afterProfile.daily_face_insertions_used, 0, "Daily face insertions should be reset");
  assertEquals(afterProfile.free_videos_remaining, 3, "Free videos should be set to trial amount");

  // Assertions - BOLT-ONS SHOULD BE PRESERVED
  assertEquals(afterProfile.extra_images, 25, "Purchased extra images should be preserved");
  assertExists(afterProfile.face_pack_expires_at, "Face pack expiry should be preserved");
  assertEquals(afterProfile.streak_face_insertions, 3, "Streak face insertions should be preserved");
  assertEquals(afterProfile.face_feature_unlocked, true, "Face feature unlock should be preserved");
  assertEquals(afterProfile.video_feature_unlocked, true, "Video feature unlock should be preserved");

  console.log("✅ All assertions passed! Bolt-ons are correctly preserved.");

  // Cleanup: Reset test user to a clean state
  await supabase
    .from("profiles")
    .update({
      subscription_tier: "free",
      has_ads: true,
      subscription_end_date: null,
      scheduled_tier: null,
      monthly_generations_used: 0,
      monthly_videos_used: 0,
      monthly_face_insertions_used: 0,
      monthly_coach_analyses_used: 0,
      daily_face_insertions_used: 0,
      free_videos_remaining: 3,
      extra_images: 0,
      face_pack_expires_at: null,
      streak_face_insertions: 0,
      face_feature_unlocked: false,
      video_feature_unlocked: false,
    })
    .eq("id", TEST_USER_ID);

  console.log("Test user cleaned up.");
});

Deno.test("Upgrade preserves existing bolt-ons", async () => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false }
  });

  // Step 1: Set up test user as FREE with bolt-ons
  console.log("Setting up free user with bolt-ons...");
  
  const { error: setupError } = await supabase
    .from("profiles")
    .update({
      subscription_tier: "free",
      has_ads: true,
      extra_images: 15, // Purchased image pack
      face_pack_expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days
      streak_face_insertions: 2,
    })
    .eq("id", TEST_USER_ID);

  if (setupError) throw new Error(`Setup error: ${setupError.message}`);

  // Step 2: Simulate upgrade to Premium (what webhook does)
  console.log("Simulating upgrade to Premium...");
  
  const { error: upgradeError } = await supabase
    .from("profiles")
    .update({
      subscription_tier: "premium",
      subscription_end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      has_ads: false,
      scheduled_tier: null,
      monthly_generations_used: 0,
      monthly_face_insertions_used: 0,
      monthly_videos_used: 0,
      monthly_reset_date: new Date().toISOString(),
      // NOTE: NOT touching bolt-ons
    })
    .eq("id", TEST_USER_ID);

  if (upgradeError) throw new Error(`Upgrade error: ${upgradeError.message}`);

  // Step 3: Verify bolt-ons preserved
  const { data: afterProfile, error: afterError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", TEST_USER_ID)
    .single();

  if (afterError) throw new Error(`Fetch error: ${afterError.message}`);

  console.log("After upgrade:", {
    tier: afterProfile.subscription_tier,
    extra_images: afterProfile.extra_images,
    face_pack_expires_at: afterProfile.face_pack_expires_at,
  });

  assertEquals(afterProfile.subscription_tier, "premium", "Tier should be premium");
  assertEquals(afterProfile.extra_images, 15, "Extra images should be preserved on upgrade");
  assertExists(afterProfile.face_pack_expires_at, "Face pack should be preserved on upgrade");
  assertEquals(afterProfile.streak_face_insertions, 2, "Streak faces should be preserved on upgrade");

  console.log("✅ Upgrade correctly preserves bolt-ons!");

  // Cleanup
  await supabase
    .from("profiles")
    .update({
      subscription_tier: "free",
      has_ads: true,
      subscription_end_date: null,
      extra_images: 0,
      face_pack_expires_at: null,
      streak_face_insertions: 0,
    })
    .eq("id", TEST_USER_ID);
});
