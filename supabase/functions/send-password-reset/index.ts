import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PasswordResetRequest {
  email: string;
  redirectUrl: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, redirectUrl }: PasswordResetRequest = await req.json();
    console.log("[SEND-PASSWORD-RESET] Processing request for:", email);

    if (!email) {
      throw new Error("Email is required");
    }

    // Create Supabase admin client to generate password reset link
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Generate password reset link using Supabase Admin API
    const { data, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: email,
      options: {
        redirectTo: redirectUrl,
      },
    });

    if (linkError) {
      console.error("[SEND-PASSWORD-RESET] Error generating link:", linkError);
      // Don't reveal if user exists - always show success message
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const resetLink = data.properties?.action_link;
    if (!resetLink) {
      console.error("[SEND-PASSWORD-RESET] No action link generated");
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("[SEND-PASSWORD-RESET] Sending email via Resend");

    // Send beautiful password reset email using fetch
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "dreamarai <onboarding@resend.dev>",
        to: [email],
        subject: "Reset Your dreamarai Password",
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #0f0a1f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0f0a1f;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 480px; background: linear-gradient(135deg, #1a1225 0%, #0f0a1f 100%); border-radius: 16px; border: 1px solid rgba(139, 92, 246, 0.3); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);">
          <tr>
            <td style="padding: 40px 32px; text-align: center;">
              <!-- Logo/Brand -->
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: bold; background: linear-gradient(135deg, #8b5cf6, #a78bfa, #c4b5fd); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">
                dreamarai
              </h1>
              <p style="margin: 0 0 32px 0; color: #9ca3af; font-size: 14px;">
                Visualize Your Dreams
              </p>

              <!-- Icon -->
              <div style="width: 64px; height: 64px; margin: 0 auto 24px auto; background: linear-gradient(135deg, #8b5cf6, #6d28d9); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                <span style="font-size: 28px;">🔐</span>
              </div>

              <!-- Heading -->
              <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 600;">
                Reset Your Password
              </h2>
              
               <!-- Description -->
               <p style="margin: 0 0 24px 0; color: #9ca3af; font-size: 15px; line-height: 1.6;">
                 We received a request to reset your password. Click the button below to create a new password.
               </p>

               <!-- CTA Button (email-client safe) -->
               <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto;">
                 <tr>
                   <td bgcolor="#8b5cf6" style="border-radius: 12px;">
                     <a href="${resetLink}" target="_blank" style="display: inline-block; padding: 16px 34px; font-size: 16px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 12px;">
                       Reset Password
                     </a>
                   </td>
                 </tr>
               </table>

               <!-- Fallback plain link (some clients strip buttons/styles) -->
               <div style="margin: 20px 0 0 0; padding: 14px 16px; background-color: rgba(255, 255, 255, 0.06); border: 1px solid rgba(167, 139, 250, 0.35); border-radius: 12px; text-align: left;">
                 <p style="margin: 0 0 8px 0; color: #d1d5db; font-size: 13px; line-height: 1.5;">
                   If you don’t see the button, use this link:
                 </p>
                 <a href="${resetLink}" target="_blank" style="color: #c4b5fd; text-decoration: underline; font-size: 13px; line-height: 1.5; word-break: break-all;">
                   ${resetLink}
                 </a>
               </div>

               <!-- Expiry note -->
               <p style="margin: 24px 0 0 0; color: #6b7280; font-size: 13px;">
                 This link expires in 1 hour for security reasons.
               </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 32px; border-top: 1px solid rgba(139, 92, 246, 0.2); text-align: center;">
              <p style="margin: 0; color: #6b7280; font-size: 12px; line-height: 1.6;">
                If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
        </table>
        
        <!-- Bottom branding -->
        <p style="margin: 24px 0 0 0; color: #4b5563; font-size: 12px;">
          © ${new Date().getFullYear()} dreamarai. All rights reserved.
        </p>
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
      console.error("[SEND-PASSWORD-RESET] Resend error:", errorData);
    } else {
      console.log("[SEND-PASSWORD-RESET] Email sent successfully");
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("[SEND-PASSWORD-RESET] Error:", error);
    // Always return success to prevent email enumeration
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
