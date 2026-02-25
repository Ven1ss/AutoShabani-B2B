import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { TrendingUp, DollarSign, Package, Users, Calendar, Loader2 } from 'lucide-react';
import { useState, useMemo } from 'react';
import { format, subDays, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

export function AnalyticsDashboard() {
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'month' | 'year'>('30d');

  // Calculate date range
  const dateRangeData = useMemo(() => {
    const now = new Date();
    let start: Date;
    
    switch (dateRange) {
      case '7d':
        start = subDays(now, 7);
        break;
      case '30d':
        start = subDays(now, 30);
        break;
      case '90d':
        start = subDays(now, 90);
        break;
      case 'month':
        start = startOfMonth(now);
        break;
      case 'year':
        start = startOfYear(now);
        break;
      default:
        start = subDays(now, 30);
    }
    
    return { start, end: now };
  }, [dateRange]);

  // Revenue over time
  const { data: revenueData, isLoading: revenueLoading } = useQuery({
    queryKey: ['revenueChart', dateRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('total_amount, created_at, status')
        .eq('status', 'completed')
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString())
        .order('created_at', { ascending: true });
      
      if (error) throw error;
      
      // Group by day
      const grouped = (data || []).reduce((acc: any, order: any) => {
        const date = format(new Date(order.created_at), 'yyyy-MM-dd');
        if (!acc[date]) {
          acc[date] = { date, revenue: 0, orders: 0 };
        }
        acc[date].revenue += parseFloat(order.total_amount);
        acc[date].orders += 1;
        return acc;
      }, {});
      
      return Object.values(grouped);
    },
  });

  // Top products by sales
  const { data: topProducts, isLoading: productsLoading } = useQuery({
    queryKey: ['topProducts', dateRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('order_items')
        .select(`
          quantity,
          price,
          products (name, code, brand)
        `)
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString());
      
      if (error) throw error;
      
      const grouped = (data || []).reduce((acc: any, item: any) => {
        const productId = item.products?.code || 'unknown';
        if (!acc[productId]) {
          acc[productId] = {
            name: item.products?.name || 'Unknown',
            code: item.products?.code || 'N/A',
            brand: item.products?.brand || 'N/A',
            quantity: 0,
            revenue: 0,
          };
        }
        acc[productId].quantity += item.quantity;
        acc[productId].revenue += item.quantity * parseFloat(item.price);
        return acc;
      }, {});
      
      return Object.values(grouped)
        .sort((a: any, b: any) => b.revenue - a.revenue)
        .slice(0, 10);
    },
  });

  // Sales by category
  const { data: categoryData, isLoading: categoryLoading } = useQuery({
    queryKey: ['categorySales', dateRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('order_items')
        .select(`
          quantity,
          price,
          products (category)
        `)
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString());
      
      if (error) throw error;
      
      const grouped = (data || []).reduce((acc: any, item: any) => {
        const category = item.products?.category || 'Uncategorized';
        if (!acc[category]) {
          acc[category] = { category, revenue: 0, quantity: 0 };
        }
        acc[category].revenue += item.quantity * parseFloat(item.price);
        acc[category].quantity += item.quantity;
        return acc;
      }, {});
      
      return Object.values(grouped).sort((a: any, b: any) => b.revenue - a.revenue);
    },
  });

  // Customer acquisition
  const { data: customerData, isLoading: customerLoading } = useQuery({
    queryKey: ['customerAcquisition', dateRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('created_at, status')
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString());
      
      if (error) throw error;
      
      const grouped = (data || []).reduce((acc: any, profile: any) => {
        const date = format(new Date(profile.created_at), 'yyyy-MM-dd');
        if (!acc[date]) {
          acc[date] = { date, approved: 0, pending: 0, total: 0 };
        }
        acc[date].total += 1;
        if (profile.status === 'approved') {
          acc[date].approved += 1;
        } else {
          acc[date].pending += 1;
        }
        return acc;
      }, {});
      
      return Object.values(grouped);
    },
  });

  // Summary stats
  const { data: summaryStats, isLoading: statsLoading } = useQuery({
    queryKey: ['analyticsSummary', dateRange],
    queryFn: async () => {
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select('total_amount, status')
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString());
      
      if (ordersError) throw ordersError;
      
      const completed = orders?.filter(o => o.status === 'completed') || [];
      const pending = orders?.filter(o => o.status === 'pending') || [];
      
      const totalRevenue = completed.reduce((sum, o) => sum + parseFloat(o.total_amount), 0);
      const avgOrderValue = completed.length > 0 ? totalRevenue / completed.length : 0;
      
      const { count: newCustomers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'approved')
        .gte('created_at', dateRangeData.start.toISOString())
        .lte('created_at', dateRangeData.end.toISOString());
      
      return {
        totalRevenue,
        totalOrders: completed.length,
        pendingOrders: pending.length,
        avgOrderValue,
        newCustomers: newCustomers || 0,
      };
    },
  });

  const isLoading = revenueLoading || productsLoading || categoryLoading || customerLoading || statsLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            Analytics Dashboard
          </h2>
          <p className="text-sm text-muted-foreground">
            Revenue, sales trends, and business performance metrics
          </p>
        </div>
        <Select value={dateRange} onValueChange={(v: any) => setDateRange(v)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="month">This month</SelectItem>
            <SelectItem value="year">This year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-green-500" />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">€{summaryStats?.totalRevenue.toFixed(2) || '0.00'}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="h-4 w-4 text-blue-500" />
              Total Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <p className="text-2xl font-bold">{summaryStats?.totalOrders || 0}</p>
                <p className="text-xs text-muted-foreground">
                  {summaryStats?.pendingOrders || 0} pending
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-purple-500" />
              Avg Order Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">€{summaryStats?.avgOrderValue.toFixed(2) || '0.00'}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-orange-500" />
              New Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">{summaryStats?.newCustomers || 0}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="revenue" className="space-y-4">
        <TabsList>
          <TabsTrigger value="revenue">Revenue Trends</TabsTrigger>
          <TabsTrigger value="products">Top Products</TabsTrigger>
          <TabsTrigger value="categories">Sales by Category</TabsTrigger>
          <TabsTrigger value="customers">Customer Acquisition</TabsTrigger>
        </TabsList>

        <TabsContent value="revenue" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Over Time</CardTitle>
              <CardDescription>Daily revenue from completed orders</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(value: any) => `€${value.toFixed(2)}`} />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" stroke="#0088FE" strokeWidth={2} name="Revenue" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Top Products by Revenue</CardTitle>
              <CardDescription>Best performing products in selected period</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={topProducts} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="code" type="category" width={100} />
                    <Tooltip formatter={(value: any) => `€${value.toFixed(2)}`} />
                    <Legend />
                    <Bar dataKey="revenue" fill="#0088FE" name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Sales by Category</CardTitle>
              <CardDescription>Revenue distribution across product categories</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="revenue"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={120}
                      label={(entry: any) => `${entry.category}: €${entry.revenue.toFixed(2)}`}
                    >
                      {categoryData?.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => `€${value.toFixed(2)}`} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="customers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Customer Acquisition</CardTitle>
              <CardDescription>New customer registrations over time</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={customerData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="approved" stackId="a" fill="#00C49F" name="Approved" />
                    <Bar dataKey="pending" stackId="a" fill="#FFBB28" name="Pending" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
