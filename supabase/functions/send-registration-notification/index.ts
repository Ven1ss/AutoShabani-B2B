import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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

function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  return authHeader.slice(7);
}

interface RegistrationNotification {
  email: string;
  companyName: string;
  fullName?: string;
  phone: string;
  address: string;
  comment?: string;
  fiscalNumber?: string;
  isVatRegistered?: boolean;
  vatNumber?: string;
}

async function getAdminEmails(adminClient: ReturnType<typeof createClient>): Promise<string[]> {
  const emails = new Set<string>();

  if (ADMIN_EMAIL) {
    emails.add(ADMIN_EMAIL);
  }

  const { data: adminRoles, error: rolesError } = await adminClient
    .from('user_roles')
    .select('user_id')
    .eq('role', 'admin');

  if (rolesError) {
    console.error('Failed to load admin roles:', rolesError.message);
  } else if (adminRoles?.length) {
    const adminIds = adminRoles.map((row) => row.user_id);
    const { data: adminProfiles, error: profilesError } = await adminClient
      .from('profiles')
      .select('email')
      .in('id', adminIds);

    if (profilesError) {
      console.error('Failed to load admin profile emails:', profilesError.message);
    } else {
      for (const profile of adminProfiles ?? []) {
        if (profile.email) emails.add(profile.email);
      }
    }
  }

  return Array.from(emails);
}

async function authorizeRequest(
  req: Request,
  body: RegistrationNotification
): Promise<{ authorized: boolean; reason?: string }> {
  const token = extractBearerToken(req.headers.get('Authorization'));
  if (!token) {
    return { authorized: false, reason: 'Missing authorization' };
  }

  if (SUPABASE_SERVICE_ROLE_KEY && token === SUPABASE_SERVICE_ROLE_KEY) {
    return { authorized: true };
  }

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) {
    return { authorized: false, reason: 'Invalid user session' };
  }

  const registrantEmail = body.email?.trim().toLowerCase();
  const sessionEmail = user.email?.trim().toLowerCase();
  if (!registrantEmail || registrantEmail !== sessionEmail) {
    return { authorized: false, reason: 'Email mismatch' };
  }

  return { authorized: true };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const data: RegistrationNotification = await req.json();
    const auth = await authorizeRequest(req, data);

    if (!auth.authorized) {
      return new Response(JSON.stringify({ error: auth.reason ?? 'Forbidden' }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not configured on the edge function');
    }

    console.log("Processing registration notification for:", data.email);

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const adminEmails = await getAdminEmails(adminClient);

    if (adminEmails.length === 0) {
      throw new Error('No admin email recipients configured. Set ADMIN_EMAIL or add admin users with profile emails.');
    }

    const safeCompanyName = escapeHtml(data.companyName);
    const safeFullName = escapeHtml(data.fullName);
    const safeEmail = escapeHtml(data.email);
    const safePhone = escapeHtml(data.phone);
    const safeAddress = escapeHtml(data.address);
    const safeComment = escapeHtml(data.comment);
    const safeFiscalNumber = escapeHtml(data.fiscalNumber);
    const safeVatNumber = escapeHtml(data.vatNumber);

    const htmlContent = `
      <h1>New User Registration - Auto Shabani</h1>
      <p><strong>A new user has registered and is pending approval.</strong></p>
      
      <h2>Registration Details:</h2>
      <ul>
        <li><strong>Company Name:</strong> ${safeCompanyName}</li>
        ${safeFullName ? `<li><strong>Full Name:</strong> ${safeFullName}</li>` : ''}
        <li><strong>Email:</strong> ${safeEmail}</li>
        <li><strong>Phone:</strong> ${safePhone}</li>
        <li><strong>Address:</strong> ${safeAddress}</li>
        ${safeFiscalNumber ? `<li><strong>Fiscal Number:</strong> ${safeFiscalNumber}</li>` : ''}
        ${data.isVatRegistered ? `<li><strong>VAT Registered:</strong> Yes</li>` : ''}
        ${safeVatNumber ? `<li><strong>VAT Number:</strong> ${safeVatNumber}</li>` : ''}
        ${safeComment ? `<li><strong>Comment:</strong> ${safeComment}</li>` : ''}
      </ul>
      
      <p>Please log in to the admin panel to approve or reject this registration.</p>
      
      <hr>
      <p style="color: #666; font-size: 12px;">This is an automated notification from Auto Shabani B2B Platform</p>
    `;

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Auto Shabani <onboarding@resend.dev>",
        to: adminEmails,
        subject: `Regjistrimi i ri: ${safeCompanyName}`,
        html: htmlContent,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.json();
      console.error("Resend API error:", errorData);
      throw new Error(`Resend API error: ${JSON.stringify(errorData)}`);
    }

    const responseData = await emailResponse.json();

    console.log("Admin notification sent successfully to:", adminEmails.join(', '));

    return new Response(JSON.stringify({ ...responseData, recipients: adminEmails }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error sending admin notification:", message);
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
