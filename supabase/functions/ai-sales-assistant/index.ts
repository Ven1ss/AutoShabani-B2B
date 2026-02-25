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
    const aiApiKey = Deno.env.get('AI_API_KEY') || Deno.env.get('OPENAI_API_KEY') || '';
    const aiApiUrl = Deno.env.get('AI_API_URL') || 'https://api.openai.com/v1/chat/completions';

    // Get auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create client with user's token to verify they are admin
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });

    // Get user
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

    const { query, type = 'chat' } = await req.json();

    if (!query) {
      return new Response(JSON.stringify({ error: 'Query is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`AI Assistant query from user ${user.id}: ${query}`);

    // Fetch comprehensive business data for context
    const [
      topCustomers,
      unpaidOrders,
      lowMarginProducts,
      inactiveCustomers,
      slowMovingStock,
      recentOrdersData,
      productStats,
      allProducts,
      allCustomers,
      pendingUsers,
      allOrders,
      cartData,
      categories,
      brands
    ] = await Promise.all([
      supabaseClient.from('ai_top_customers').select('*').limit(10),
      supabaseClient.from('ai_unpaid_orders').select('*').limit(20),
      supabaseClient.from('ai_product_margins').select('*').limit(20),
      supabaseClient.from('ai_inactive_customers').select('*').limit(20),
      supabaseClient.from('ai_slow_moving_stock').select('*').limit(20),
      supabaseClient.from('orders').select('*, profiles(company_name, email, phone)').order('created_at', { ascending: false }).limit(50),
      supabaseClient.from('products').select('id, name, code, price, purchase_price, stock_quantity, brand, category').limit(100),
      supabaseClient.from('products').select('id, name, code, brand, category, price, stock_quantity'),
      supabaseClient.from('profiles').select('id, company_name, email, phone, status, created_at').eq('status', 'approved'),
      supabaseClient.from('profiles').select('id, company_name, email, phone, status, created_at').eq('status', 'pending'),
      supabaseClient.from('orders').select('id, total_amount, status, payment_method, created_at, user_id').order('created_at', { ascending: false }).limit(100),
      supabaseClient.from('cart_items').select('*, products(name, code, price)'),
      supabaseClient.from('products').select('category').not('category', 'is', null),
      supabaseClient.from('products').select('brand').not('brand', 'is', null)
    ]);

    // Calculate statistics
    const totalProducts = allProducts.data?.length || 0;
    const totalCustomers = allCustomers.data?.length || 0;
    const pendingApprovals = pendingUsers.data?.length || 0;
    const totalOrders = allOrders.data?.length || 0;
    const totalRevenue = allOrders.data?.filter((o: any) => o.status === 'completed').reduce((sum: number, o: any) => sum + parseFloat(o.total_amount || 0), 0) || 0;
    const pendingRevenue = unpaidOrders.data?.reduce((sum: number, o: any) => sum + parseFloat(o.total_amount || 0), 0) || 0;
    const totalStockValue = productStats.data?.reduce((sum: number, p: any) => sum + (p.stock_quantity * (p.purchase_price || 0)), 0) || 0;
    const uniqueCategories = [...new Set(categories.data?.map((p: any) => p.category).filter(Boolean))];
    const uniqueBrands = [...new Set(brands.data?.map((p: any) => p.brand).filter(Boolean))];
    const activeCarts = cartData.data?.length || 0;

    // Build comprehensive context for AI
    const businessContext = `
You are an AI Assistant for AUTO SHABANI, a B2B auto parts wholesale e-catalogue website. You can answer questions about ANYTHING related to the business, website, customers, products, orders, sales, inventory, marketing, operations, and more. Be helpful, accurate, and provide actionable insights when possible.

BUSINESS OVERVIEW:
- Business Type: B2B Auto Parts Wholesale E-Catalogue
- Total Products: ${totalProducts}
- Total Approved Customers: ${totalCustomers}
- Pending Customer Approvals: ${pendingApprovals}
- Total Orders: ${totalOrders}
- Total Revenue (Completed Orders): €${totalRevenue.toFixed(2)}
- Pending/Unpaid Orders Value: €${pendingRevenue.toFixed(2)}
- Total Stock Value: €${totalStockValue.toFixed(2)}
- Active Shopping Carts: ${activeCarts}
- Product Categories: ${uniqueCategories.length} unique categories
- Product Brands: ${uniqueBrands.length} unique brands

TOP CUSTOMERS BY REVENUE:
${JSON.stringify(topCustomers.data?.slice(0, 10) || [], null, 2)}

UNPAID/PENDING ORDERS:
${JSON.stringify(unpaidOrders.data?.slice(0, 10) || [], null, 2)}

LOW-MARGIN PRODUCTS:
${JSON.stringify(lowMarginProducts.data?.slice(0, 15) || [], null, 2)}

INACTIVE CUSTOMERS:
${JSON.stringify(inactiveCustomers.data?.slice(0, 15) || [], null, 2)}

SLOW-MOVING STOCK:
${JSON.stringify(slowMovingStock.data?.slice(0, 15) || [], null, 2)}

RECENT ORDERS:
${JSON.stringify(recentOrdersData.data?.slice(0, 20).map((o: any) => ({
  company: o.profiles?.company_name,
  email: o.profiles?.email,
  amount: o.total_amount,
  status: o.status,
  payment: o.payment_method,
  date: o.created_at
})) || [], null, 2)}

PRODUCT CATALOGUE SUMMARY:
${JSON.stringify({
  totalProducts,
  categories: uniqueCategories,
  brands: uniqueBrands.slice(0, 20),
  sampleProducts: productStats.data?.slice(0, 20).map((p: any) => ({
    code: p.code,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: p.price,
    stock: p.stock_quantity
  }))
}, null, 2)}

CUSTOMER BASE:
- Approved Customers: ${allCustomers.data?.length || 0}
- Pending Approvals: ${pendingUsers.data?.map((u: any) => ({ company: u.company_name, email: u.email })) || []}

WEBSITE FEATURES:
- Product search and filtering by category, brand, code, name, OEM
- Shopping cart functionality
- Order management system
- Customer approval workflow
- Admin dashboard with analytics
- PDF and Excel order downloads
- Product image management
- Stock quantity tracking
- Price management (selling price and purchase price)
- Cross-reference system (OEM, Ref1, Ref2)

GUIDELINES:
1. Answer questions about ANY aspect of the business or website
2. Use the provided data to give accurate, data-backed answers
3. If data is insufficient, say so but provide general guidance
4. For business questions, include specific numbers and metrics
5. For website questions, explain features and functionality
6. Format currency as €X.XX
7. Be concise but thorough
8. Provide actionable recommendations when relevant
9. You can answer questions about:
   - Sales and revenue
   - Customer management
   - Product catalog and inventory
   - Order processing
   - Website features and functionality
   - Business operations
   - Marketing suggestions
   - Inventory management
   - Pricing strategies
   - Customer behavior
   - And anything else related to the business
`;

    // Call AI API
    if (!aiApiKey) {
      return new Response(JSON.stringify({ error: 'AI API key not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiModel = Deno.env.get('AI_MODEL') || 'gpt-4o-mini';
    const response = await fetch(aiApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${aiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: businessContext },
          { role: 'user', content: query }
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add credits.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      return new Response(JSON.stringify({ error: 'AI service error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiResponse = await response.json();
    const responseText = aiResponse.choices?.[0]?.message?.content || 'No response generated';

    // Log the query
    await supabaseClient.from('ai_query_logs').insert({
      user_id: user.id,
      query_text: query,
      response_text: responseText,
      query_type: type
    });

    console.log(`AI response generated for user ${user.id}`);

    return new Response(JSON.stringify({ 
      response: responseText,
      timestamp: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('AI Sales Assistant error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
