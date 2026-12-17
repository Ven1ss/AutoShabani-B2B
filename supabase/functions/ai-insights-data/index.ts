import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if user is admin
    const { data: roles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin');

    if (!roles || roles.length === 0) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Fetching AI insights data for admin ${user.id}`);

    // Fetch all insight data
    const [
      topCustomers,
      unpaidOrders,
      lowMarginProducts,
      inactiveCustomers30,
      slowMovingStock,
      recentQueryLogs
    ] = await Promise.all([
      supabaseClient.from('ai_top_customers').select('*').limit(10),
      supabaseClient.from('ai_unpaid_orders').select('*'),
      supabaseClient.from('ai_product_margins').select('*').limit(15),
      supabaseClient.from('ai_inactive_customers').select('*'),
      supabaseClient.from('ai_slow_moving_stock').select('*').limit(15),
      supabaseClient.from('ai_query_logs').select('*').not('query_type', 'like', 'debt_ledger%').order('created_at', { ascending: false }).limit(10)
    ]);

    // Calculate summary stats
    const totalUnpaidAmount = unpaidOrders.data?.reduce((sum: number, o: any) => sum + parseFloat(o.total_amount || 0), 0) || 0;
    const totalStockAtRisk = slowMovingStock.data?.reduce((sum: number, p: any) => sum + parseFloat(p.stock_value || 0), 0) || 0;

    // Filter inactive by days
    const inactive30 = inactiveCustomers30.data?.filter((c: any) => {
      const days = c.days_since_last_order || 999;
      return days >= 30 && days < 60;
    }) || [];
    
    const inactive60 = inactiveCustomers30.data?.filter((c: any) => {
      const days = c.days_since_last_order || 999;
      return days >= 60 && days < 90;
    }) || [];
    
    const inactive90 = inactiveCustomers30.data?.filter((c: any) => {
      const days = c.days_since_last_order || 999;
      return days >= 90;
    }) || [];

    const responseData = {
      topCustomers: topCustomers.data || [],
      unpaidOrders: {
        orders: unpaidOrders.data || [],
        totalAmount: totalUnpaidAmount
      },
      lowMarginProducts: lowMarginProducts.data || [],
      inactiveCustomers: {
        days30: inactive30,
        days60: inactive60,
        days90: inactive90,
        total: inactiveCustomers30.data?.length || 0
      },
      slowMovingStock: {
        products: slowMovingStock.data || [],
        totalValue: totalStockAtRisk
      },
      recentQueries: recentQueryLogs.data || [],
      refreshedAt: new Date().toISOString()
    };

    console.log(`AI insights data fetched successfully`);

    return new Response(JSON.stringify(responseData), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('AI Insights Data error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
