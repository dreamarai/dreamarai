import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  userId: string;
  email: string;
  firstName?: string;
}

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[SEND-WELCOME-EMAIL] ${step}${detailsStr}`);
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId, email, firstName }: WelcomeEmailRequest = await req.json();
    logStep("Processing welcome email", { userId, email });

    if (!email) {
      throw new Error("Email is required");
    }

    const greeting = firstName ? `Hi ${firstName}` : "Welcome";
    const appUrl = "https://dreamarai.com";

    logStep("Sending welcome email via Resend");

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "dreamarai <welcome@dreamarai.com>",
        to: [email],
        subject: "Welcome to dreamarai ✨ Your Dream Journey Begins",
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
</head>
<body style="margin: 0; padding: 0; background-color: #0f0a1f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0f0a1f;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; background: linear-gradient(180deg, #1a1225 0%, #0f0a1f 100%); border-radius: 24px; border: 1px solid #6d28d9; overflow: hidden;">
          
          <!-- Hero Section -->
          <tr>
            <td style="padding: 48px 40px 32px 40px; text-align: center; background: linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(168, 85, 247, 0.05) 100%);">
              <!-- Logo -->
              <div style="margin-bottom: 24px;">
                <span style="font-size: 48px;">🌙</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 36px; font-weight: bold; background: linear-gradient(135deg, #a78bfa, #c4b5fd); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">
                dreamarai
              </h1>
              <p style="margin: 0; color: #9ca3af; font-size: 15px; letter-spacing: 2px; text-transform: uppercase;">
                Visualize Your Dreams
              </p>
            </td>
          </tr>

          <!-- Welcome Message -->
          <tr>
            <td style="padding: 32px 40px; text-align: center;">
              <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 26px; font-weight: 600;">
                ${greeting}! 🎉
              </h2>
              <p style="margin: 0; color: #d1d5db; font-size: 16px; line-height: 1.7;">
                You've just unlocked the power to turn your dreams into stunning visual art. Your subconscious is about to become your gallery.
              </p>
            </td>
          </tr>

          <!-- Key Features -->
          <tr>
            <td style="padding: 0 40px 32px 40px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding: 20px; background-color: rgba(139, 92, 246, 0.1); border-radius: 16px; border: 1px solid rgba(139, 92, 246, 0.2);">
                    <h3 style="margin: 0 0 20px 0; color: #a78bfa; font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">
                      ✨ What You Can Do
                    </h3>
                    
                    <!-- Feature 1 -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 16px;">
                      <tr>
                        <td width="40" valign="top">
                          <div style="width: 32px; height: 32px; background-color: #8b5cf6; border-radius: 8px; text-align: center; line-height: 32px;">
                            <span style="font-size: 16px;">🎨</span>
                          </div>
                        </td>
                        <td style="padding-left: 12px;">
                          <p style="margin: 0 0 4px 0; color: #ffffff; font-size: 15px; font-weight: 600;">AI Dream Visualization</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">Transform dream descriptions into breathtaking HD images in seconds</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 2 -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 16px;">
                      <tr>
                        <td width="40" valign="top">
                          <div style="width: 32px; height: 32px; background-color: #8b5cf6; border-radius: 8px; text-align: center; line-height: 32px;">
                            <span style="font-size: 16px;">👤</span>
                          </div>
                        </td>
                        <td style="padding-left: 12px;">
                          <p style="margin: 0 0 4px 0; color: #ffffff; font-size: 15px; font-weight: 600;">Face Insertion</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">See yourself in your dreams—upload your face and watch the magic</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 3 -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 16px;">
                      <tr>
                        <td width="40" valign="top">
                          <div style="width: 32px; height: 32px; background-color: #8b5cf6; border-radius: 8px; text-align: center; line-height: 32px;">
                            <span style="font-size: 16px;">🎬</span>
                          </div>
                        </td>
                        <td style="padding-left: 12px;">
                          <p style="margin: 0 0 4px 0; color: #ffffff; font-size: 15px; font-weight: 600;">Cinematic Dream Videos</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">Create movie-quality videos from your dreams with one tap</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 4 -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 16px;">
                      <tr>
                        <td width="40" valign="top">
                          <div style="width: 32px; height: 32px; background-color: #8b5cf6; border-radius: 8px; text-align: center; line-height: 32px;">
                            <span style="font-size: 16px;">🧠</span>
                          </div>
                        </td>
                        <td style="padding-left: 12px;">
                          <p style="margin: 0 0 4px 0; color: #ffffff; font-size: 15px; font-weight: 600;">AI Dream Coach</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">Get personalized insights and unlock the meaning behind your dreams</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 5 -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td width="40" valign="top">
                          <div style="width: 32px; height: 32px; background-color: #8b5cf6; border-radius: 8px; text-align: center; line-height: 32px;">
                            <span style="font-size: 16px;">🗺️</span>
                          </div>
                        </td>
                        <td style="padding-left: 12px;">
                          <p style="margin: 0 0 4px 0; color: #ffffff; font-size: 15px; font-weight: 600;">Global Dream Map</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">Explore what the world is dreaming about in real-time</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Subscription Tiers -->
          <tr>
            <td style="padding: 0 40px 32px 40px;">
              <h3 style="margin: 0 0 16px 0; color: #ffffff; font-size: 18px; font-weight: 600; text-align: center;">
                Choose Your Experience
              </h3>
              
              <!-- Free Tier -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 12px;">
                <tr>
                  <td style="padding: 16px; background-color: rgba(75, 85, 99, 0.2); border-radius: 12px; border: 1px solid rgba(75, 85, 99, 0.3);">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td>
                          <p style="margin: 0; color: #ffffff; font-size: 15px; font-weight: 600;">🆓 Free</p>
                          <p style="margin: 4px 0 0 0; color: #9ca3af; font-size: 12px;">20 images/month • Earn faces via streaks • Ad-supported</p>
                        </td>
                        <td width="60" style="text-align: right;">
                          <span style="color: #9ca3af; font-size: 14px;">£0</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Premium Tier -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 12px;">
                <tr>
                  <td style="padding: 16px; background-color: rgba(139, 92, 246, 0.15); border-radius: 12px; border: 1px solid rgba(139, 92, 246, 0.4);">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td>
                          <p style="margin: 0; color: #a78bfa; font-size: 15px; font-weight: 600;">⭐ Premium</p>
                          <p style="margin: 4px 0 0 0; color: #9ca3af; font-size: 12px;">100 HD images • No watermarks • 3 free faces/day • No ads</p>
                        </td>
                        <td width="80" style="text-align: right;">
                          <span style="color: #a78bfa; font-size: 14px; font-weight: 600;">£4.99/mo</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Ultra Tier -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding: 16px; background: linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(236, 72, 153, 0.1) 100%); border-radius: 12px; border: 1px solid rgba(168, 85, 247, 0.5);">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td>
                          <p style="margin: 0; color: #c4b5fd; font-size: 15px; font-weight: 600;">👑 Ultra</p>
                          <p style="margin: 4px 0 0 0; color: #9ca3af; font-size: 12px;">Unlimited HD • Unlimited faces • 2 free videos/mo • Weekly recaps</p>
                        </td>
                        <td width="80" style="text-align: right;">
                          <span style="color: #c4b5fd; font-size: 14px; font-weight: 600;">£8.99/mo</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CTA Button -->
          <tr>
            <td style="padding: 0 40px 40px 40px; text-align: center;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto;">
                <tr>
                  <td style="border-radius: 14px; background: linear-gradient(135deg, #8b5cf6 0%, #a855f7 100%); box-shadow: 0 4px 24px rgba(139, 92, 246, 0.4);">
                    <a href="${appUrl}/journal" target="_blank" style="display: inline-block; padding: 18px 44px; font-size: 17px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 14px;">
                      Start Creating Dreams ✨
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 20px 0 0 0; color: #9ca3af; font-size: 13px;">
                Your first dream awaits
              </p>
            </td>
          </tr>

          <!-- Pro Tips -->
          <tr>
            <td style="padding: 32px 40px; background-color: rgba(34, 197, 94, 0.08); border-top: 1px solid rgba(34, 197, 94, 0.2);">
              <h3 style="margin: 0 0 16px 0; color: #4ade80; font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">
                💡 Pro Tips
              </h3>
              <ul style="margin: 0; padding: 0 0 0 20px; color: #d1d5db; font-size: 14px; line-height: 1.8;">
                <li style="margin-bottom: 8px;">Build a <strong style="color: #ffffff;">dream streak</strong> to earn free face insertions</li>
                <li style="margin-bottom: 8px;">Complete your <strong style="color: #ffffff;">profile</strong> for more accurate imagery</li>
                <li style="margin-bottom: 8px;">Use the <strong style="color: #ffffff;">Real Life</strong> style when adding faces</li>
                <li>Try <strong style="color: #ffffff;">voice recording</strong> to capture dreams faster</li>
              </ul>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; border-top: 1px solid rgba(109, 40, 217, 0.3); text-align: center;">
              <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 12px;">
                Follow us for dream inspiration
              </p>
              <p style="margin: 0 0 16px 0;">
                <a href="https://instagram.com/dreamarai" style="color: #a78bfa; text-decoration: none; font-size: 13px; margin: 0 8px;">Instagram</a>
                <span style="color: #4b5563;">•</span>
                <a href="https://tiktok.com/@dreamarai" style="color: #a78bfa; text-decoration: none; font-size: 13px; margin: 0 8px;">TikTok</a>
                <span style="color: #4b5563;">•</span>
                <a href="https://twitter.com/dreamarai" style="color: #a78bfa; text-decoration: none; font-size: 13px; margin: 0 8px;">Twitter</a>
              </p>
              <p style="margin: 0; color: #4b5563; font-size: 11px;">
                © ${new Date().getFullYear()} dreamarai. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.json();
      logStep("Resend error", errorData);
      throw new Error(`Failed to send email: ${JSON.stringify(errorData)}`);
    }

    logStep("Welcome email sent successfully");

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    logStep("ERROR", { message: error.message });
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
