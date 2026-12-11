import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildOrderConfirmation, type OrderEmailItem } from "../_shared/orderEmail.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") || "Auto Shabani <onboarding@resend.dev>";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function bearerToken(req: Request): string | null {
  const header = req.headers.get("Authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim();
}

function asProfile(value: unknown): {
  company_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  full_name?: string;
} | null {
  if (!value) return null;
  if (Array.isArray(value)) return (value[0] as never) ?? null;
  return value as never;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const token = bearerToken(req);
    if (!token) return json({ error: "Unauthorized" }, 401);

    const isService = token === SUPABASE_SERVICE_ROLE_KEY;
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    let userId: string | null = null;
    if (!isService) {
      const { data: { user }, error } = await userClient.auth.getUser();
      if (error || !user) return json({ error: "Unauthorized" }, 401);
      userId = user.id;
    }

    const body = await req.json().catch(() => null);
    const orderId = body?.orderId as string | undefined;
    if (!orderId) return json({ error: "orderId is required" }, 400);

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select(`
        id,
        user_id,
        total_amount,
        payment_method,
        comment,
        created_at,
        profiles (company_name, full_name, email, phone, address),
        order_items (
          quantity,
          price,
          products (name, code, brand)
        )
      `)
      .eq("id", orderId)
      .single();

    if (orderError || !order) return json({ error: "Order not found" }, 404);

    if (!isService && order.user_id !== userId) {
      const { data: isAdmin } = await userClient.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (!isAdmin) return json({ error: "Forbidden" }, 403);
    }

    const items: OrderEmailItem[] = (order.order_items || []).map((item: {
      quantity: number;
      price: number;
      products: { name?: string; code?: string; brand?: string } | { name?: string; code?: string; brand?: string }[] | null;
    }) => {
      const product = Array.isArray(item.products) ? item.products[0] : item.products;
      return {
        name: product?.name || "Produkt",
        code: product?.code || "—",
        brand: product?.brand || "—",
        quantity: item.quantity,
        price: Number(item.price),
      };
    });

    if (items.length === 0) {
      return json({ error: "Order has no items yet" }, 409);
    }

    const profile = asProfile(order.profiles);
    let customerEmail = profile?.email?.trim().toLowerCase() || "";
    if (!customerEmail) {
      const { data: account } = await admin.auth.admin.getUserById(order.user_id);
      customerEmail = account.user?.email?.trim().toLowerCase() || "";
    }
    if (!customerEmail) return json({ error: "Customer email is missing" }, 422);

    const { data: existing } = await admin
      .from("email_notifications")
      .select("id, status, sent_at")
      .eq("order_id", orderId)
      .eq("notification_type", "order_confirmation")
      .maybeSingle();

    if (existing?.status === "sent") {
      return json({ success: true, alreadySent: true });
    }
    if (existing?.status === "pending") {
      const age = Date.now() - new Date(existing.sent_at).getTime();
      if (age < 2 * 60 * 1000) {
        return json({ success: true, alreadyQueued: true });
      }
    }

    const orderDate = new Intl.DateTimeFormat("sq-AL", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Europe/Tirane",
    }).format(new Date(order.created_at));

    const message = buildOrderConfirmation({
      orderId: order.id,
      companyName: profile?.company_name || "",
      fullName: profile?.full_name || "",
      customerEmail,
      phone: profile?.phone || undefined,
      address: profile?.address || undefined,
      orderDate,
      totalAmount: Number(order.total_amount),
      paymentMethod: order.payment_method || "cash",
      comment: order.comment || undefined,
      items,
    });

    let logId = existing?.id as string | undefined;
    if (logId) {
      await admin.from("email_notifications").update({
        recipient_email: customerEmail,
        subject: message.subject,
        status: "pending",
        error_message: null,
        sent_at: new Date().toISOString(),
      }).eq("id", logId);
    } else {
      const { data: inserted, error: insertError } = await admin
        .from("email_notifications")
        .insert({
          recipient_email: customerEmail,
          notification_type: "order_confirmation",
          subject: message.subject,
          order_id: orderId,
          status: "pending",
        })
        .select("id")
        .single();

      if (insertError?.code === "23505") {
        return json({ success: true, alreadyQueued: true });
      }
      if (insertError) throw insertError;
      logId = inserted.id;
    }

    if (!RESEND_API_KEY) {
      await admin.from("email_notifications").update({
        status: "failed",
        error_message: "RESEND_API_KEY is not configured",
      }).eq("id", logId);
      return json({ error: "Email service not configured" }, 500);
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [customerEmail],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    const responseData = await emailResponse.json().catch(() => ({}));
    if (!emailResponse.ok) {
      const reason = responseData?.message || responseData?.name || "Failed to send email";
      await admin.from("email_notifications").update({
        status: "failed",
        error_message: String(reason).slice(0, 500),
      }).eq("id", logId);
      return json({ error: reason }, 502);
    }

    await admin.from("email_notifications").update({
      status: "sent",
      error_message: null,
      sent_at: new Date().toISOString(),
    }).eq("id", logId);

    return json({ success: true, id: responseData?.id ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("send-order-confirmation:", message);
    return json({ error: message }, 500);
  }
});
