import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") || "admin@autoshabani.com";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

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

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const token = extractBearerToken(req.headers.get('Authorization'));
    if (!token || !SUPABASE_SERVICE_ROLE_KEY || token !== SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const data: RegistrationNotification = await req.json();

    console.log("Processing registration notification for:", data.email);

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
        to: [ADMIN_EMAIL],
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

    console.log("Admin notification sent successfully:", responseData);

    return new Response(JSON.stringify(responseData), {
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
