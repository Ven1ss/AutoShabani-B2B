import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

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

interface ShippingNotificationRequest {
  customerEmail: string;
  companyName: string;
  orderId: string;
  trackingNumber: string;
  estimatedDelivery?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const data: ShippingNotificationRequest = await req.json();
    
    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
        <h1 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">🚚 Your Order Has Shipped - AUTO SHABANI</h1>
        
        <p>Dear ${escapeHtml(data.companyName)},</p>
        <p>Great news! Your order has been shipped and is on its way to you.</p>
        
        <div style="margin: 20px 0; padding: 15px; background-color: #fff3cd; border-radius: 5px; border-left: 4px solid #ffc107;">
          <h2 style="margin-top: 0; color: #856404;">Shipping Information</h2>
          <p><strong>Order ID:</strong> ${escapeHtml(data.orderId.substring(0, 8))}</p>
          <p><strong>Tracking Number:</strong> <strong style="color: #0066cc;">${escapeHtml(data.trackingNumber)}</strong></p>
          ${data.estimatedDelivery ? `<p><strong>Estimated Delivery:</strong> ${escapeHtml(data.estimatedDelivery)}</p>` : ''}
        </div>

        <p>You can track your shipment using the tracking number above.</p>

        <p style="color: #666; font-size: 12px; margin-top: 30px; border-top: 1px solid #ddd; padding-top: 15px;">
          If you have any questions, please contact us.<br>
          Thank you for choosing Auto Shabani!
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
        to: [data.customerEmail],
        subject: `Order Shipped #${data.orderId.substring(0, 8)} - Tracking: ${data.trackingNumber}`,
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
    console.error("Error in send-shipping-notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
