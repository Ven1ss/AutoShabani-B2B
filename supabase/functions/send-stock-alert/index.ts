import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

interface StockAlertRequest {
  products: Array<{
    code: string;
    name: string;
    brand: string;
    currentStock: number;
    reorderPoint: number;
    reorderQuantity: number;
  }>;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const data: StockAlertRequest = await req.json();
    
    if (!RESEND_API_KEY || !ADMIN_EMAIL) {
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const productsHtml = data.products.map(product => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(product.code)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(product.name)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(product.brand)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">
          <strong style="color: ${product.currentStock === 0 ? '#dc3545' : '#ffc107'};">${product.currentStock}</strong>
        </td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${product.reorderPoint}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${product.reorderQuantity}</td>
      </tr>
    `).join('');

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
        <h1 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">⚠️ Low Stock Alert - AUTO SHABANI</h1>
        
        <p><strong>Attention:</strong> The following products are running low on stock or are out of stock.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #dc3545; color: white;">
              <th style="padding: 10px; text-align: left;">Code</th>
              <th style="padding: 10px; text-align: left;">Product</th>
              <th style="padding: 10px; text-align: left;">Brand</th>
              <th style="padding: 10px; text-align: center;">Current Stock</th>
              <th style="padding: 10px; text-align: center;">Reorder Point</th>
              <th style="padding: 10px; text-align: center;">Reorder Qty</th>
            </tr>
          </thead>
          <tbody>
            ${productsHtml}
          </tbody>
        </table>

        <p style="color: #666; font-size: 12px; margin-top: 30px; border-top: 1px solid #ddd; padding-top: 15px;">
          Please log in to the admin panel to manage inventory and place reorders.
        </p>
      </div>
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
        subject: `⚠️ Low Stock Alert - ${data.products.length} Product(s) Need Attention`,
        html: emailHtml,
      }),
    });

    const responseData = await emailResponse.json();

    if (!emailResponse.ok) {
      throw new Error(responseData.message || 'Failed to send email');
    }

    return new Response(JSON.stringify({ success: true, data: responseData }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-stock-alert:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
