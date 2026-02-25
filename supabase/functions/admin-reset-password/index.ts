import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ResetPasswordRequest {
  userId: string;
  userEmail: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get the authorization header to verify admin status
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Create client with user's token to verify they're an admin
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if user is admin
    const { data: isAdmin } = await userClient.rpc('has_role', { 
      _user_id: user.id, 
      _role: 'admin' 
    });

    if (!isAdmin) {
      throw new Error('Only admins can reset passwords');
    }

    const { userId, userEmail }: ResetPasswordRequest = await req.json();
    
    console.log(`Admin ${user.email} requesting password reset for user: ${userEmail}`);

    // Create admin client to send password reset
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Generate password reset link
    const { data, error } = await adminClient.auth.admin.generateLink({
      type: 'recovery',
      email: userEmail,
      options: {
        redirectTo: `${req.headers.get('origin') || Deno.env.get('APP_URL') || 'http://localhost:8080'}/auth`,
      }
    });

    if (error) {
      console.error('Error generating reset link:', error);
      throw error;
    }

    console.log(`Password reset link generated for ${userEmail}`);

    // Send password reset email using Resend
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (RESEND_API_KEY && data?.properties?.action_link) {
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "Auto Shabani <onboarding@resend.dev>",
          to: [userEmail],
          subject: "Password Reset - Auto Shabani",
          html: `
            <h1>Password Reset Request</h1>
            <p>An administrator has initiated a password reset for your account.</p>
            <p>Click the link below to set a new password:</p>
            <p><a href="${data.properties.action_link}" style="background-color: #0066cc; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Reset Password</a></p>
            <p>If you did not request this, please contact support.</p>
            <hr>
            <p style="color: #666; font-size: 12px;">Auto Shabani B2B Platform</p>
          `,
        }),
      });

      const emailResult = await emailResponse.json();
      console.log('Email sent:', emailResult);
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Password reset email sent' }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in admin-reset-password:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
