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

interface OrderConfirmationRequest {
  customerEmail: string;
  companyName: string;
  orderId: string;
  orderDate: string;
  totalAmount: number;
  paymentMethod: string;
  items: Array<{
    name: string;
    code: string;
    brand: string;
    quantity: number;
    price: number;
  }>;
  trackingNumber?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const data: OrderConfirmationRequest = await req.json();
    
    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const itemsHtml = data.items.map(item => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.code)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.name)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.brand)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">€${item.price.toFixed(2)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">€${(item.quantity * item.price).toFixed(2)}</td>
      </tr>
    `).join('');

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
        <h1 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Order Confirmation - AUTO SHABANI</h1>
        
        <p>Dear ${escapeHtml(data.companyName)},</p>
        <p>Thank you for your order! We have received your order and it is being processed.</p>
        
        <div style="margin: 20px 0; padding: 15px; background-color: #f5f5f5; border-radius: 5px;">
          <h2 style="margin-top: 0; color: #0066cc;">Order Information</h2>
          <p><strong>Order ID:</strong> ${escapeHtml(data.orderId.substring(0, 8))}</p>
          <p><strong>Order Date:</strong> ${escapeHtml(data.orderDate)}</p>
          <p><strong>Payment Method:</strong> ${data.paymentMethod === 'cash' ? 'Cash on Delivery' : 'Bank Transfer'}</p>
          ${data.trackingNumber ? `<p><strong>Tracking Number:</strong> ${escapeHtml(data.trackingNumber)}</p>` : ''}
        </div>

        <h3 style="color: #333;">Order Items</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #0066cc; color: white;">
              <th style="padding: 10px; text-align: left;">Code</th>
              <th style="padding: 10px; text-align: left;">Product</th>
              <th style="padding: 10px; text-align: left;">Brand</th>
              <th style="padding: 10px; text-align: center;">Qty</th>
              <th style="padding: 10px; text-align: right;">Price</th>
              <th style="padding: 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="margin: 20px 0; padding: 15px; background-color: #d4edda; border-radius: 5px; text-align: right; border-left: 4px solid #28a745;">
          <h2 style="margin: 0; color: #155724;">Order Total: €${data.totalAmount.toFixed(2)}</h2>
        </div>

        <p style="color: #666; font-size: 12px; margin-top: 30px; border-top: 1px solid #ddd; padding-top: 15px;">
          If you have any questions about your order, please contact us.<br>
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
        subject: `Order Confirmation #${data.orderId.substring(0, 8)} - Auto Shabani`,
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
    console.error("Error in send-order-confirmation:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
