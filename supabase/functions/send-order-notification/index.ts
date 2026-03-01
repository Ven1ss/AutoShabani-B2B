import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import jsPDF from "npm:jspdf@4.1.0";
import autoTable from "npm:jspdf-autotable@5.0.7";

/** Base64 encode Uint8Array using Web API (no Deno std encoding dependency) */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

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

interface OrderItem {
  name: string;
  code: string;
  brand: string;
  crossReference?: string;
  quantity: number;
  price: number;
}

interface OrderDetails {
  orderId: string;
  customerEmail: string;
  companyName: string;
  phone?: string;
  address?: string;
  totalAmount: number;
  paymentMethod: string;
  comment?: string;
  items: OrderItem[];
}

interface OrderNotificationRequest {
  orderDetails: OrderDetails;
}

/** Build order PDF and return as base64 for email attachment */
function buildOrderPdfBase64(orderDetails: OrderDetails): string {
  const doc = new jsPDF();
  const pageWidth = (doc as any).internal?.pageSize?.getWidth?.() ?? 210;
  const shortId = orderDetails.orderId.slice(0, 8).toUpperCase();
  const dateStr = new Date().toLocaleDateString("en-GB");

  // Header
  doc.setFontSize(18);
  doc.setTextColor(0, 102, 204);
  doc.text("AUTO SHABANI", 14, 20);
  doc.setFontSize(10);
  doc.setTextColor(102, 102, 102);
  doc.text("Auto Parts & Accessories", 14, 26);

  doc.setFontSize(14);
  doc.setTextColor(0, 102, 204);
  doc.text("ORDER LIST", pageWidth - 14, 20, { align: "right" });
  doc.setFontSize(10);
  doc.setTextColor(102, 102, 102);
  doc.text(`#${shortId}`, pageWidth - 14, 26, { align: "right" });
  doc.text(dateStr, pageWidth - 14, 32, { align: "right" });

  let yPos = 45;
  doc.setFontSize(10);
  doc.setTextColor(0, 102, 204);
  doc.text("ORDER DETAILS", 14, yPos);
  yPos += 7;
  doc.setFontSize(9);
  doc.setTextColor(51, 51, 51);
  doc.text("Status: PENDING", 14, yPos);
  yPos += 5;
  doc.text(
    `Payment: ${orderDetails.paymentMethod === "cash" ? "Cash on Delivery" : "Bank Transfer"}`,
    14,
    yPos
  );
  if (orderDetails.comment) {
    yPos += 5;
    const comment = orderDetails.comment.length > 60 ? orderDetails.comment.slice(0, 57) + "..." : orderDetails.comment;
    doc.text(`Note: ${comment}`, 14, yPos);
  }

  yPos += 10;
  const tableData = orderDetails.items.map((item) => [
    item.code,
    item.name,
    item.crossReference || "-",
    item.brand,
    item.quantity.toString(),
    `€${item.price.toFixed(2)}`,
    `€${(item.quantity * item.price).toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Code", "Product", "Cross-Ref", "Brand", "Qty", "Price", "Total"]],
    body: tableData,
    theme: "striped",
    headStyles: { fillColor: [0, 102, 204], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8 },
    columnStyles: {
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
    },
    foot: [
      [
        { content: "TOTAL:", colSpan: 6, styles: { halign: "right", fontStyle: "bold" } },
        { content: `€${orderDetails.totalAmount.toFixed(2)}`, styles: { halign: "right", fontStyle: "bold" } },
      ],
    ],
    footStyles: { fillColor: [240, 247, 255], textColor: [0, 102, 204], fontStyle: "bold" },
  });

  const finalY = (doc as any).lastAutoTable?.finalY ?? yPos + 50;
  doc.setFontSize(8);
  doc.setTextColor(153, 153, 153);
  doc.text("Thank you for your business! • AUTO SHABANI", pageWidth / 2, finalY + 10, { align: "center" });

  const arrayBuffer = doc.output("arraybuffer");
  return toBase64(new Uint8Array(arrayBuffer));
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const orderDetails = body?.orderDetails as OrderDetails | undefined;
    if (!orderDetails?.orderId || !Array.isArray(orderDetails.items)) {
      console.error("Invalid request body - missing orderDetails or items:", JSON.stringify(body).slice(0, 200));
      return new Response(
        JSON.stringify({ error: "Invalid request: orderDetails with orderId and items required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log("Processing order notification for order:", orderDetails.orderId);
    console.log("ADMIN_EMAIL (recipient):", ADMIN_EMAIL ?? "(not set - emails will fail)");
    console.log("RESEND_API_KEY set:", !!RESEND_API_KEY);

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
          The order list is attached as a PDF. Please log in to the admin panel to process this order.
        </p>
      </div>
    `;

    // Build PDF attachment
    let pdfAttachment: { filename: string; content: string } | null = null;
    try {
      const pdfBase64 = buildOrderPdfBase64(orderDetails);
      pdfAttachment = {
        filename: `Order_${orderDetails.orderId.slice(0, 8)}.pdf`,
        content: pdfBase64,
      };
    } catch (pdfError) {
      console.warn("PDF generation failed, sending email without attachment:", pdfError);
    }

    console.log("Sending email to:", ADMIN_EMAIL);

    const emailPayload: Record<string, unknown> = {
      from: "Auto Shabani Orders <onboarding@resend.dev>",
      to: [ADMIN_EMAIL],
      subject: `🛒 New Order #${safeOrderId.substring(0, 8)} from ${safeCompanyName}`,
      html: emailHtml,
    };
    if (pdfAttachment) {
      emailPayload.attachments = [pdfAttachment];
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify(emailPayload),
    });

    const data = (await emailResponse.json()) as { id?: string; message?: string; name?: string };

    if (!emailResponse.ok) {
      console.error("Resend API error – status:", emailResponse.status, "body:", JSON.stringify(data));
      throw new Error(data.message || data.name || "Failed to send email");
    }

    console.log("Email sent successfully. Resend id:", data.id, "| To:", ADMIN_EMAIL);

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
