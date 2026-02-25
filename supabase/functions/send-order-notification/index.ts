import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// HTML escape utility to prevent XSS in emails
function escapeHtml(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

interface OrderNotificationRequest {
  orderDetails: {
    orderId: string;
    customerEmail: string;
    companyName: string;
    phone?: string;
    address?: string;
    totalAmount: number;
    paymentMethod: string;
    comment?: string;
    items: Array<{
      name: string;
      code: string;
      brand: string;
      crossReference?: string;
      quantity: number;
      price: number;
    }>;
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { orderDetails }: OrderNotificationRequest = await req.json();
    
    console.log("Processing order notification for order:", orderDetails.orderId);
    console.log("Admin email:", ADMIN_EMAIL);
    console.log("Resend API Key exists:", !!RESEND_API_KEY);
    
    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (!ADMIN_EMAIL) {
      console.error("ADMIN_EMAIL is not configured");
      return new Response(
        JSON.stringify({ error: "Admin email not configured" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Sanitize all user inputs
    const safeCompanyName = escapeHtml(orderDetails.companyName);
    const safeEmail = escapeHtml(orderDetails.customerEmail);
    const safePhone = escapeHtml(orderDetails.phone);
    const safeAddress = escapeHtml(orderDetails.address);
    const safeComment = escapeHtml(orderDetails.comment);
    const safeOrderId = escapeHtml(orderDetails.orderId);

    const itemsHtml = orderDetails.items.map(item => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.code)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.name)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.crossReference) || '-'}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.brand)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">€${item.price.toFixed(2)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">€${(item.quantity * item.price).toFixed(2)}</td>
      </tr>
    `).join('');

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
        <h1 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">🛒 New Order Received - AUTO SHABANI</h1>
        
        <div style="margin: 20px 0; padding: 15px; background-color: #f5f5f5; border-radius: 5px;">
          <h2 style="margin-top: 0; color: #0066cc;">Customer Information</h2>
          <p><strong>Company:</strong> ${safeCompanyName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          ${safePhone ? `<p><strong>Phone:</strong> ${safePhone}</p>` : ''}
          ${safeAddress ? `<p><strong>Address:</strong> ${safeAddress}</p>` : ''}
        </div>

        <div style="margin: 20px 0; padding: 15px; background-color: #fff3cd; border-radius: 5px; border-left: 4px solid #ffc107;">
          <h2 style="margin-top: 0; color: #856404;">Order Details</h2>
          <p><strong>Order ID:</strong> ${safeOrderId}</p>
          <p><strong>Payment Method:</strong> ${orderDetails.paymentMethod === 'cash' ? 'Cash on Delivery' : 'Bank Transfer'}</p>
          ${safeComment ? `<p><strong>Customer Comment:</strong> ${safeComment}</p>` : ''}
        </div>

        <h3 style="color: #333;">Order Items</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #0066cc; color: white;">
              <th style="padding: 10px; text-align: left;">Code</th>
              <th style="padding: 10px; text-align: left;">Name</th>
              <th style="padding: 10px; text-align: left;">Cross-Ref</th>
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
          <h2 style="margin: 0; color: #155724;">Order Total: €${orderDetails.totalAmount.toFixed(2)}</h2>
        </div>

        <p style="color: #666; font-size: 12px; margin-top: 30px; border-top: 1px solid #ddd; padding-top: 15px;">
          This is an automated notification from Auto Shabani B2B Platform. Please log in to the admin panel to process this order.
        </p>
      </div>
    `;

    console.log("Sending email to:", ADMIN_EMAIL);

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Auto Shabani Orders <onboarding@resend.dev>",
        to: [ADMIN_EMAIL],
        subject: `🛒 New Order #${safeOrderId.substring(0, 8)} from ${safeCompanyName}`,
        html: emailHtml,
      }),
    });

    const data = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error("Resend API error:", data);
      throw new Error(data.message || 'Failed to send email');
    }

    console.log("Order notification email sent successfully:", data);

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-order-notification function:", error);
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
