import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(text: string | undefined | null): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

interface ApprovalEmailRequest {
  email: string;
  companyName: string;
  language: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { data: isAdmin } = await userClient.rpc('has_role', {
      _user_id: user.id,
      _role: 'admin',
    });

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Only admins can send approval emails' }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { email, companyName, language }: ApprovalEmailRequest = await req.json();

    console.log("Admin", user.email, "sending approval email to:", email);

    const safeCompanyName = escapeHtml(companyName);

    const subjects = {
      en: "Your Account Has Been Approved - Auto Shabani",
      sq: "Llogaria juaj është miratuar - Auto Shabani"
    };

    const htmlContent = {
      en: `
        <h1>Welcome to Auto Shabani!</h1>
        <p>Dear ${safeCompanyName},</p>
        <p>Great news! Your account has been approved and you now have full access to our B2B auto parts platform.</p>
        <p>You can now:</p>
        <ul>
          <li>Browse our complete product catalog</li>
          <li>Search for parts by code, OEM number, or brand</li>
          <li>Place orders directly through the platform</li>
          <li>Track your order history</li>
        </ul>
        <p>Visit Auto Shabani to get started.</p>
        <p>Best regards,<br>The Auto Shabani Team</p>
      `,
      sq: `
        <h1>Mirë se vini në Auto Shabani!</h1>
        <p>I nderuar ${safeCompanyName},</p>
        <p>Lajme të mira! Llogaria juaj është miratuar dhe tani keni akses të plotë në platformën tonë B2B për pjesë këmbimi.</p>
        <p>Tani mund të:</p>
        <ul>
          <li>Shfletoni katalogun tonë të plotë të produkteve</li>
          <li>Kërkoni pjesë sipas kodit, numrit OEM ose markës</li>
          <li>Vendosni porosi direkt përmes platformës</li>
          <li>Ndiqni historikun tuaj të porosive</li>
        </ul>
        <p>Vizitoni Auto Shabani për të filluar.</p>
        <p>Me respekt,<br>Ekipi i Auto Shabani</p>
      `
    };

    const lang = (language === 'sq' ? 'sq' : 'en') as 'en' | 'sq';

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Auto Shabani <onboarding@resend.dev>",
        to: [email],
        subject: subjects[lang],
        html: htmlContent[lang],
      }),
    });

    const data = await emailResponse.json();

    if (!emailResponse.ok) {
      throw new Error((data as { message?: string }).message || 'Failed to send email');
    }

    console.log("Approval email sent successfully:", data);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error sending approval email:", message);
    return new Response(
      JSON.stringify({ error: message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
