import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-logmicro-secret",
};

interface Product {
  code: string;
  name: string;
  brand: string;
  oem_number?: string;
  cross_reference_1?: string;
  cross_reference_2?: string;
  hidden_references?: string;
  category?: string;
  purchase_price: number;
  price: number;
  stock_quantity: number;
  image_url?: string;
}

interface SyncRequest {
  action: "upsert" | "delete";
  products: Product[];
}

const handler = async (req: Request): Promise<Response> => {
  console.log("LogMicro sync webhook called");

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify the secret key
    const providedSecret = req.headers.get("x-logmicro-secret");
    const expectedSecret = Deno.env.get("LOGMICRO_API_SECRET");

    if (!expectedSecret) {
      console.error("LOGMICRO_API_SECRET not configured");
      return new Response(
        JSON.stringify({ error: "Webhook not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (providedSecret !== expectedSecret) {
      console.error("Invalid secret key provided");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse the request body
    const body: SyncRequest = await req.json();
    console.log(`Received ${body.action} request for ${body.products.length} products`);

    // Validate request
    if (!body.action || !body.products || !Array.isArray(body.products)) {
      return new Response(
        JSON.stringify({ error: "Invalid request body. Required: action, products[]" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    if (body.action === "upsert") {
      // Upsert products (insert or update based on code)
      for (const product of body.products) {
        try {
          // Validate required fields
          if (!product.code || !product.name || !product.brand) {
            errors.push(`Product missing required fields: ${JSON.stringify(product)}`);
            errorCount++;
            continue;
          }

          // Check if product exists
          const { data: existing } = await supabase
            .from("products")
            .select("id")
            .eq("code", product.code)
            .maybeSingle();

          if (existing) {
            // Update existing product
            const { error } = await supabase
              .from("products")
              .update({
                name: product.name,
                brand: product.brand,
                oem_number: product.oem_number || null,
                cross_reference_1: product.cross_reference_1 || null,
                cross_reference_2: product.cross_reference_2 || null,
                hidden_references: product.hidden_references || null,
                category: product.category || null,
                purchase_price: product.purchase_price,
                price: product.price,
                stock_quantity: product.stock_quantity,
                image_url: product.image_url || null,
                updated_at: new Date().toISOString(),
              })
              .eq("code", product.code);

            if (error) {
              console.error(`Error updating product ${product.code}:`, error);
              errors.push(`Update failed for ${product.code}: ${error.message}`);
              errorCount++;
            } else {
              console.log(`Updated product: ${product.code}`);
              successCount++;
            }
          } else {
            // Insert new product
            const { error } = await supabase.from("products").insert({
              code: product.code,
              name: product.name,
              brand: product.brand,
              oem_number: product.oem_number || null,
              cross_reference_1: product.cross_reference_1 || null,
              cross_reference_2: product.cross_reference_2 || null,
              hidden_references: product.hidden_references || null,
              category: product.category || null,
              purchase_price: product.purchase_price,
              price: product.price,
              stock_quantity: product.stock_quantity,
              image_url: product.image_url || null,
            });

            if (error) {
              console.error(`Error inserting product ${product.code}:`, error);
              errors.push(`Insert failed for ${product.code}: ${error.message}`);
              errorCount++;
            } else {
              console.log(`Inserted new product: ${product.code}`);
              successCount++;
            }
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          console.error(`Error processing product ${product.code}:`, err);
          errors.push(`Processing failed for ${product.code}: ${errorMessage}`);
          errorCount++;
        }
      }
    } else if (body.action === "delete") {
      // Delete products by code
      for (const product of body.products) {
        try {
          if (!product.code) {
            errors.push("Product missing code for deletion");
            errorCount++;
            continue;
          }

          const { error } = await supabase
            .from("products")
            .delete()
            .eq("code", product.code);

          if (error) {
            console.error(`Error deleting product ${product.code}:`, error);
            errors.push(`Delete failed for ${product.code}: ${error.message}`);
            errorCount++;
          } else {
            console.log(`Deleted product: ${product.code}`);
            successCount++;
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          console.error(`Error deleting product ${product.code}:`, err);
          errors.push(`Delete failed for ${product.code}: ${errorMessage}`);
          errorCount++;
        }
      }
    } else {
      return new Response(
        JSON.stringify({ error: "Invalid action. Use 'upsert' or 'delete'" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Sync complete: ${successCount} success, ${errorCount} errors`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${body.products.length} products`,
        stats: {
          success: successCount,
          errors: errorCount,
        },
        ...(errors.length > 0 && { error_details: errors }),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Error in logmicro-sync:", error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
