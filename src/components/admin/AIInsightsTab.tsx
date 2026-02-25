import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  RefreshCw, Send, TrendingUp, AlertTriangle, Users, Package, 
  DollarSign, Clock, Brain, MessageSquare, Lightbulb
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface InsightsData {
  topCustomers: any[];
  unpaidOrders: { orders: any[]; totalAmount: number };
  lowMarginProducts: any[];
  inactiveCustomers: { days30: any[]; days60: any[]; days90: any[]; total: number };
  slowMovingStock: { products: any[]; totalValue: number };
  recentQueries: any[];
  refreshedAt: string;
}

export function AIInsightsTab() {
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: insights, isLoading, refetch, isFetching } = useQuery<InsightsData>({
    queryKey: ['aiInsights'],
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-insights-data`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        }
      );
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch insights');
      }
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const chatMutation = useMutation({
    mutationFn: async (query: string) => {
      const { data: session } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-sales-assistant`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query, type: 'chat' }),
        }
      );
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'AI query failed');
      }
      return response.json();
    },
    onSuccess: (data) => {
      setChatHistory(prev => [...prev, { role: 'assistant', content: data.response }]);
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'AI Error', description: error.message });
      setChatHistory(prev => [...prev, { role: 'assistant', content: `Error: ${error.message}` }]);
    },
  });

  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    setChatHistory(prev => [...prev, { role: 'user', content: chatInput }]);
    chatMutation.mutate(chatInput);
    setChatInput('');
  };

  const quickQuestions = [
    "Who are my top 5 customers this month?",
    "Which products have the lowest margins?",
    "How much unpaid balance do we have?",
    "Which customers haven't ordered in 60 days?",
    "What stock should I reorder first?",
    "How does the website search functionality work?",
    "What features are available for customers?",
    "How can I improve sales?",
    "What's the status of pending customer approvals?",
    "Explain the order management system"
  ];

  return (
    <div className="space-y-6">
      {/* Header with refresh */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="h-6 w-6 text-primary" />
            AI Business Assistant
          </h2>
          <p className="text-sm text-muted-foreground">
            {insights?.refreshedAt && (
              <>Last updated: {new Date(insights.refreshedAt).toLocaleString()}</>
            )}
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => refetch()} 
          disabled={isFetching}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Data
        </Button>
      </div>

      {/* Insight Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Top Customers Card */}
        <Card className="shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-500" />
              Top Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="animate-pulse h-20 bg-muted rounded" />
            ) : (
              <div className="space-y-2">
                {insights?.topCustomers?.slice(0, 3).map((c: any, i: number) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="truncate flex-1">{c.company_name}</span>
                    <span className="font-medium text-primary">€{parseFloat(c.total_revenue || 0).toFixed(0)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Unpaid Balance Card */}
        <Card className="shadow-card border-l-4 border-l-orange-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-orange-500" />
              Unpaid Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="animate-pulse h-20 bg-muted rounded" />
            ) : (
              <>
                <p className="text-2xl font-bold text-orange-500">
                  €{(insights?.unpaidOrders?.totalAmount || 0).toFixed(2)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {insights?.unpaidOrders?.orders?.length || 0} pending orders
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Inactive Customers Card */}
        <Card className="shadow-card border-l-4 border-l-yellow-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-yellow-500" />
              Inactive Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="animate-pulse h-20 bg-muted rounded" />
            ) : (
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>30-60 days</span>
                  <Badge variant="secondary">{insights?.inactiveCustomers?.days30?.length || 0}</Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span>60-90 days</span>
                  <Badge variant="secondary">{insights?.inactiveCustomers?.days60?.length || 0}</Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span>90+ days</span>
                  <Badge variant="destructive">{insights?.inactiveCustomers?.days90?.length || 0}</Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stock at Risk Card */}
        <Card className="shadow-card border-l-4 border-l-red-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="h-4 w-4 text-red-500" />
              Stock at Risk
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="animate-pulse h-20 bg-muted rounded" />
            ) : (
              <>
                <p className="text-2xl font-bold text-red-500">
                  €{(insights?.slowMovingStock?.totalValue || 0).toFixed(2)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {insights?.slowMovingStock?.products?.length || 0} slow-moving items
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detailed Tabs */}
      <Tabs defaultValue="chat" className="space-y-4">
        <TabsList>
          <TabsTrigger value="chat" className="flex items-center gap-1">
            <MessageSquare className="h-4 w-4" />
            AI Chat
          </TabsTrigger>
          <TabsTrigger value="margins">Low Margins</TabsTrigger>
          <TabsTrigger value="inactive">Inactive Customers</TabsTrigger>
          <TabsTrigger value="stock">Slow Stock</TabsTrigger>
          <TabsTrigger value="recommendations">
            <Lightbulb className="h-4 w-4 mr-1" />
            Tips
          </TabsTrigger>
        </TabsList>

        {/* AI Chat Tab */}
        <TabsContent value="chat">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">AI Assistant - Ask Anything</CardTitle>
              <CardDescription>
                Ask me anything about your business, website, customers, products, orders, sales, inventory, features, or operations. 
                I have access to all your business data and can help with any question.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Quick Questions */}
              <div className="flex flex-wrap gap-2">
                {quickQuestions.map((q, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setChatInput(q);
                    }}
                    className="text-xs"
                  >
                    {q}
                  </Button>
                ))}
              </div>

              {/* Chat History */}
              <ScrollArea className="h-64 border rounded-lg p-4">
                {chatHistory.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Ask a question to get started...
                  </p>
                ) : (
                  <div className="space-y-4">
                    {chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg px-4 py-2 ${
                            msg.role === 'user'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted'
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    ))}
                    {chatMutation.isPending && (
                      <div className="flex justify-start">
                        <div className="bg-muted rounded-lg px-4 py-2">
                          <div className="flex items-center gap-2">
                            <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" />
                            <span className="text-sm">Thinking...</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>

              {/* Input */}
              <div className="flex gap-2">
                <Input
                  placeholder="Ask me anything about your business, website, or operations..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  disabled={chatMutation.isPending}
                />
                <Button onClick={handleSendMessage} disabled={chatMutation.isPending || !chatInput.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Low Margins Tab */}
        <TabsContent value="margins">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                Low-Margin Products
              </CardTitle>
              <CardDescription>Products with margins below 20% need attention</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {insights?.lowMarginProducts?.map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-sm text-muted-foreground">{p.code} • {p.brand}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={parseFloat(p.margin_percentage) < 10 ? 'destructive' : 'secondary'}>
                        {p.margin_percentage}% margin
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        €{parseFloat(p.purchase_price || 0).toFixed(2)} → €{parseFloat(p.price || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
                {(!insights?.lowMarginProducts || insights.lowMarginProducts.length === 0) && (
                  <p className="text-center text-muted-foreground py-8">No low-margin products found</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Inactive Customers Tab */}
        <TabsContent value="inactive">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-yellow-500" />
                Inactive Customers
              </CardTitle>
              <CardDescription>Customers who haven't ordered recently</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="30">
                <TabsList className="mb-4">
                  <TabsTrigger value="30">30-60 days ({insights?.inactiveCustomers?.days30?.length || 0})</TabsTrigger>
                  <TabsTrigger value="60">60-90 days ({insights?.inactiveCustomers?.days60?.length || 0})</TabsTrigger>
                  <TabsTrigger value="90">90+ days ({insights?.inactiveCustomers?.days90?.length || 0})</TabsTrigger>
                </TabsList>
                
                {['30', '60', '90'].map(period => (
                  <TabsContent key={period} value={period}>
                    <div className="space-y-2">
                      {(period === '30' ? insights?.inactiveCustomers?.days30 : 
                        period === '60' ? insights?.inactiveCustomers?.days60 : 
                        insights?.inactiveCustomers?.days90)?.map((c: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                          <div>
                            <p className="font-medium">{c.company_name}</p>
                            <p className="text-sm text-muted-foreground">{c.email}</p>
                          </div>
                          <div className="text-right">
                            <Badge variant="secondary">
                              {Math.round(c.days_since_last_order || 0)} days ago
                            </Badge>
                            {c.last_order_date && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Last: {new Date(c.last_order_date).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Slow Stock Tab */}
        <TabsContent value="stock">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="h-5 w-5 text-red-500" />
                Slow-Moving Stock
              </CardTitle>
              <CardDescription>Products with high stock value but low sales velocity</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {insights?.slowMovingStock?.products?.map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-sm text-muted-foreground">{p.code} • {p.brand}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-red-500">€{parseFloat(p.stock_value || 0).toFixed(2)} at risk</p>
                      <p className="text-xs text-muted-foreground">
                        {p.stock_quantity} units • {p.total_sold_last_90_days} sold/90d
                      </p>
                    </div>
                  </div>
                ))}
                {(!insights?.slowMovingStock?.products || insights.slowMovingStock.products.length === 0) && (
                  <p className="text-center text-muted-foreground py-8">No slow-moving stock identified</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Recommendations Tab */}
        <TabsContent value="recommendations">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-yellow-500" />
                AI Recommendations
              </CardTitle>
              <CardDescription>Actionable suggestions based on your data</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Pricing Recommendations */}
                {insights?.lowMarginProducts && insights.lowMarginProducts.length > 0 && (
                  <div className="p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950/20">
                    <h4 className="font-medium flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-4 w-4 text-yellow-500" />
                      Review Pricing
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      You have {insights.lowMarginProducts.length} products with margins below 20%. 
                      Consider increasing prices on: <strong>{insights.lowMarginProducts[0]?.name}</strong> 
                      (currently {insights.lowMarginProducts[0]?.margin_percentage}% margin).
                    </p>
                  </div>
                )}

                {/* Reactivation Recommendations */}
                {insights?.inactiveCustomers && insights.inactiveCustomers.total > 0 && (
                  <div className="p-4 border rounded-lg bg-blue-50 dark:bg-blue-950/20">
                    <h4 className="font-medium flex items-center gap-2 mb-2">
                      <Users className="h-4 w-4 text-blue-500" />
                      Customer Reactivation
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {insights.inactiveCustomers.days90?.length || 0} customers haven't ordered in 90+ days. 
                      Consider a re-engagement campaign targeting: <strong>{insights.inactiveCustomers.days90?.[0]?.company_name || 'N/A'}</strong>.
                    </p>
                  </div>
                )}

                {/* Stock Recommendations */}
                {insights?.slowMovingStock && insights.slowMovingStock.totalValue > 1000 && (
                  <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/20">
                    <h4 className="font-medium flex items-center gap-2 mb-2">
                      <Package className="h-4 w-4 text-red-500" />
                      Stock Clearance
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      You have €{insights.slowMovingStock.totalValue.toFixed(2)} in slow-moving stock. 
                      Consider promotions on: <strong>{insights.slowMovingStock.products?.[0]?.name}</strong> 
                      ({insights.slowMovingStock.products?.[0]?.stock_quantity} units).
                    </p>
                  </div>
                )}

                {/* Collection Recommendations */}
                {insights?.unpaidOrders && insights.unpaidOrders.totalAmount > 500 && (
                  <div className="p-4 border rounded-lg bg-orange-50 dark:bg-orange-950/20">
                    <h4 className="font-medium flex items-center gap-2 mb-2">
                      <DollarSign className="h-4 w-4 text-orange-500" />
                      Collections Priority
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      €{insights.unpaidOrders.totalAmount.toFixed(2)} in unpaid orders from {insights.unpaidOrders.orders?.length} customers. 
                      Priority follow-up: <strong>{insights.unpaidOrders.orders?.[0]?.company_name}</strong> 
                      (€{parseFloat(insights.unpaidOrders.orders?.[0]?.total_amount || 0).toFixed(2)}).
                    </p>
                  </div>
                )}

                {/* No recommendations */}
                {(!insights?.lowMarginProducts?.length && 
                  !insights?.inactiveCustomers?.total && 
                  !insights?.slowMovingStock?.totalValue &&
                  !insights?.unpaidOrders?.totalAmount) && (
                  <p className="text-center text-muted-foreground py-8">
                    No recommendations at this time. Your business metrics look healthy!
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
