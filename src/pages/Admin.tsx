import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { UserManagement } from '@/components/admin/UserManagement';
import { AIInsightsTab } from '@/components/admin/AIInsightsTab';
import { AnalyticsDashboard } from '@/components/admin/AnalyticsDashboard';
import { InventoryManagement } from '@/components/admin/InventoryManagement';
import { PricingManagement } from '@/components/admin/PricingManagement';
import { CustomerManagement } from '@/components/admin/CustomerManagement';
import { ReportsExports } from '@/components/admin/ReportsExports';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Users, Package, DollarSign, CheckCircle, XCircle, Plus, Edit, Trash2, Download, Bell, Search, Brain, TrendingUp, FileText, Wallet } from 'lucide-react';
import { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/** Prevent PostgREST filter injection in .or() ilike chains */
function sanitizePostgrestSearch(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

function escapeHtml(text: string | number | undefined | null): string {
  if (text === undefined || text === null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const Admin = () => {
  const { user, isAdmin, isViewer } = useAuth();
  const canEdit = isAdmin; // Only admins can edit, viewers are read-only
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productSearch, setProductSearch] = useState('');
  const [newProduct, setNewProduct] = useState({
    name: '', code: '', brand: '', category: '', oem_number: '',
    cross_reference_1: '', cross_reference_2: '', hidden_references: '', price: '', purchase_price: '',
    stock_quantity: 0, image_url: ''
  });
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [orderManagementOpen, setOrderManagementOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  useEffect(() => {
    if (!user || (!isAdmin && !isViewer)) return;

    const channel = supabase
      .channel('admin-pending-signups')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'profiles',
          filter: 'status=eq.pending',
        },
        (payload) => {
          const companyName = (payload.new as { company_name?: string })?.company_name;
          queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
          queryClient.invalidateQueries({ queryKey: ['adminStats'] });
          toast({
            title: t('message.newRegistrationPending'),
            description: companyName
              ? `${companyName} — ${t('admin.pendingApprovals')}`
              : t('admin.pendingApprovals'),
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isAdmin, isViewer, queryClient, toast, t]);

  const { data: stats } = useQuery({
    queryKey: ['adminStats'],
    queryFn: async () => {
      const { count: pendingCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      const { count: approvedCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'approved');

      const { count: productsCount } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true });

      const { data: orders } = await supabase
        .from('orders')
        .select('total_amount')
        .eq('status', 'completed');

      const { count: pendingOrders } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      const revenue = orders?.reduce((sum, o) => sum + parseFloat(String(o.total_amount)), 0) || 0;

      return {
        pending: pendingCount || 0,
        approved: approvedCount || 0,
        products: productsCount || 0,
        revenue,
        pendingOrders: pendingOrders || 0,
      };
    },
    enabled: !!user && (isAdmin || isViewer),
  });

  const { data: pendingUsers = [] } = useQuery({
    queryKey: ['pendingUsers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user && (isAdmin || isViewer),
  });

  const { data: approvedUsers = [] } = useQuery({
    queryKey: ['approvedUsers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('status', 'approved')
        .order('company_name');
      if (error) throw error;
      return data;
    },
    enabled: !!user && (isAdmin || isViewer),
  });

  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: ['allProducts', productSearch],
    queryFn: async () => {
      if (!productSearch.trim()) {
        return []; // Return empty array if no search query
      }
      
      const search = sanitizePostgrestSearch(productSearch.toLowerCase());
      if (!search) return [];
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .or(`name.ilike.%${search}%,code.ilike.%${search}%,brand.ilike.%${search}%,oem_number.ilike.%${search}%,category.ilike.%${search}%,cross_reference_1.ilike.%${search}%,cross_reference_2.ilike.%${search}%`)
        .order('name')
        .limit(100); // Limit to 100 results for performance
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!user && (isAdmin || isViewer) && productSearch.trim().length > 0,
  });

  const { data: adminUsers = [] } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select(`
          *,
          profiles (*)
        `)
        .eq('role', 'admin');
      if (error) throw error;
      return data;
    },
    enabled: !!user && (isAdmin || isViewer),
  });

  const { data: recentOrders = [] } = useQuery({
    queryKey: ['recentOrders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          profiles (company_name, email, phone, address),
          order_items (
            quantity,
            price,
            products (name, code, brand, cross_reference_1)
          )
        `)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!user && (isAdmin || isViewer),
  });

  const approveUser = useMutation({
    mutationFn: async (userId: string) => {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .update({ status: 'approved' })
        .eq('id', userId)
        .select()
        .single();

      if (profileError) throw profileError;

      const { error: roleError } = await supabase
        .from('user_roles')
        .insert({ user_id: userId, role: 'user' });

      if (roleError) throw roleError;

      await supabase.functions.invoke('send-approval-email', {
        body: {
          email: profile.email,
          companyName: profile.company_name,
          language,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
      queryClient.invalidateQueries({ queryKey: ['approvedUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('message.userApproved') });
    },
  });

  const rejectUser = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'rejected' })
        .eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('message.userRejected') });
    },
  });

  const addProduct = useMutation({
    mutationFn: async (product: typeof newProduct) => {
      const { error } = await supabase
        .from('products')
        .insert({
          ...product,
          price: parseFloat(product.price),
          purchase_price: parseFloat(product.purchase_price),
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allProducts'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('admin.productAdded') });
      setAddDialogOpen(false);
      setNewProduct({
        name: '', code: '', brand: '', category: '', oem_number: '',
        cross_reference_1: '', cross_reference_2: '', hidden_references: '', price: '', purchase_price: '',
        stock_quantity: 0, image_url: ''
      });
      // Refresh search results if there's an active search
      if (productSearch.trim()) {
        queryClient.invalidateQueries({ queryKey: ['allProducts', productSearch] });
      }
    },
  });

  const updateProduct = useMutation({
    mutationFn: async (product: any) => {
      const { error } = await supabase
        .from('products')
        .update({
          name: product.name,
          code: product.code,
          brand: product.brand,
          category: product.category,
          oem_number: product.oem_number,
          cross_reference_1: product.cross_reference_1,
          cross_reference_2: product.cross_reference_2,
          hidden_references: product.hidden_references,
          price: typeof product.price === 'string' ? parseFloat(product.price) : product.price,
          purchase_price: typeof product.purchase_price === 'string' ? parseFloat(product.purchase_price) : product.purchase_price,
          stock_quantity: product.stock_quantity,
          image_url: product.image_url,
        })
        .eq('id', product.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allProducts'] });
      toast({ title: t('admin.productUpdated') });
      setEditingProduct(null);
      // Refresh search results if there's an active search
      if (productSearch.trim()) {
        queryClient.invalidateQueries({ queryKey: ['allProducts', productSearch] });
      }
    },
  });

  const deleteProduct = useMutation({
    mutationFn: async (productId: string) => {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allProducts'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('admin.productDeleted') });
      // Refresh search results if there's an active search
      if (productSearch.trim()) {
        queryClient.invalidateQueries({ queryKey: ['allProducts', productSearch] });
      }
    },
  });

  const addAdmin = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('user_roles')
        .insert({ user_id: userId, role: 'admin' });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast({ title: t('admin.adminRoleAdded') });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  const removeAdmin = useMutation({
    mutationFn: async (roleId: string) => {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('id', roleId)
        .eq('role', 'admin');
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast({ title: t('admin.adminRoleRemoved') });
    },
  });

  const completeOrder = useMutation({
    mutationFn: async (orderId: string) => {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'completed' })
        .eq('id', orderId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recentOrders'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('admin.orderCompleted') });
    },
  });

  const updateOrderTracking = useMutation({
    mutationFn: async ({ orderId, trackingNumber, shippingAddress }: { orderId: string; trackingNumber?: string; shippingAddress?: string }) => {
      const updates: any = {};
      if (trackingNumber !== undefined) updates.tracking_number = trackingNumber;
      if (shippingAddress !== undefined) updates.shipping_address = shippingAddress;
      
      const { error } = await supabase
        .from('orders')
        .update(updates)
        .eq('id', orderId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recentOrders'] });
      toast({ title: 'Order updated successfully' });
      setOrderManagementOpen(false);
      setSelectedOrder(null);
    },
  });

  const generatePackingSlip = (order: any) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.text('PACKING SLIP', 14, 20);
    doc.setFontSize(10);
    doc.text(`Order #${order.id.slice(0, 8)}`, 14, 28);
    doc.text(`Date: ${new Date(order.created_at).toLocaleDateString()}`, 14, 34);
    
    // Customer Info
    doc.setFontSize(12);
    doc.text('Ship To:', 14, 45);
    doc.setFontSize(10);
    doc.text(order.profiles?.company_name || '', 14, 52);
    doc.text(order.profiles?.address || '', 14, 58);
    doc.text(`Phone: ${order.profiles?.phone || ''}`, 14, 64);
    
    // Items
    const tableData = order.order_items?.map((item: any) => [
      item.products?.code || 'N/A',
      item.products?.name || 'N/A',
      item.quantity,
      item.products?.brand || 'N/A',
    ]) || [];
    
    autoTable(doc, {
      startY: 75,
      head: [['Code', 'Product', 'Qty', 'Brand']],
      body: tableData,
      theme: 'striped',
    });
    
    // Footer
    if (order.tracking_number) {
      const finalY = (doc as any).lastAutoTable.finalY || 100;
      doc.setFontSize(10);
      doc.text(`Tracking Number: ${order.tracking_number}`, 14, finalY + 10);
    }
    
    doc.save(`PackingSlip_${order.id.slice(0, 8)}.pdf`);
  };

  const downloadOrderPDF = (order: any) => {
    const items = order.order_items.map((item: any) => ({
      code: escapeHtml(item.products.code),
      name: escapeHtml(item.products.name),
      crossRef: escapeHtml(item.products.cross_reference_1 || '-'),
      brand: escapeHtml(item.products.brand),
      quantity: item.quantity,
      price: parseFloat(item.price).toFixed(2),
      total: (item.quantity * parseFloat(item.price)).toFixed(2),
    }));

    const safeOrderId = escapeHtml(order.id.slice(0, 8).toUpperCase());
    const safeDate = escapeHtml(new Date(order.created_at).toLocaleDateString('en-GB'));
    const safeCompany = escapeHtml(order.profiles?.company_name || '-');
    const safeEmail = escapeHtml(order.profiles?.email || '-');
    const safePhone = escapeHtml(order.profiles?.phone || '-');
    const safeAddress = escapeHtml(order.profiles?.address || '-');
    const safeStatus = escapeHtml(order.status.toUpperCase());
    const safePayment = order.payment_method === 'cash' ? 'Cash on Delivery' : 'Bank Transfer';
    const safeComment = order.comment ? escapeHtml(order.comment) : '';
    const safeTotal = escapeHtml(parseFloat(order.total_amount).toFixed(2));

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice #${safeOrderId}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; padding: 15px 25px; font-size: 11px; color: #333; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0066cc; padding-bottom: 10px; margin-bottom: 12px; }
    .logo { font-size: 18px; font-weight: bold; color: #0066cc; }
    .logo span { font-size: 10px; color: #666; display: block; font-weight: normal; }
    .invoice-info { text-align: right; }
    .invoice-info h2 { font-size: 14px; color: #0066cc; margin-bottom: 3px; }
    .invoice-info p { font-size: 10px; color: #666; margin: 1px 0; }
    .details { display: flex; gap: 20px; margin-bottom: 12px; }
    .customer, .order-meta { flex: 1; background: #f8f9fa; padding: 10px; border-radius: 4px; }
    .section-title { font-size: 10px; font-weight: bold; color: #0066cc; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.5px; }
    .details p { font-size: 10px; margin: 2px 0; line-height: 1.4; }
    .details strong { color: #333; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th { background: #0066cc; color: white; padding: 6px 8px; text-align: left; font-size: 10px; font-weight: 600; }
    td { padding: 5px 8px; border-bottom: 1px solid #eee; font-size: 10px; }
    tr:nth-child(even) { background: #f9f9f9; }
    .total-row { background: #f0f7ff !important; }
    .total-row td { font-weight: bold; padding: 8px; font-size: 12px; border-top: 2px solid #0066cc; }
    .text-right { text-align: right; }
    .footer { text-align: center; color: #999; font-size: 9px; margin-top: 15px; padding-top: 10px; border-top: 1px solid #eee; }
    @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">AUTO SHABANI<span>Auto Parts & Accessories</span></div>
    <div class="invoice-info">
      <h2>INVOICE</h2>
      <p>#${safeOrderId}</p>
      <p>${safeDate}</p>
    </div>
  </div>
  
  <div class="details">
    <div class="customer">
      <div class="section-title">Customer</div>
      <p><strong>${safeCompany}</strong></p>
      <p>${safeEmail}</p>
      <p>${safePhone}</p>
      <p>${safeAddress}</p>
    </div>
    <div class="order-meta">
      <div class="section-title">Order Details</div>
      <p><strong>Status:</strong> ${safeStatus}</p>
      <p><strong>Payment:</strong> ${safePayment}</p>
      ${safeComment ? `<p><strong>Note:</strong> ${safeComment}</p>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Code</th>
        <th>Product</th>
        <th>Cross-Ref</th>
        <th>Brand</th>
        <th class="text-right">Qty</th>
        <th class="text-right">Price</th>
        <th class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((item: any) => `
        <tr>
          <td>${item.code}</td>
          <td>${item.name}</td>
          <td>${item.crossRef}</td>
          <td>${item.brand}</td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">€${item.price}</td>
          <td class="text-right">€${item.total}</td>
        </tr>
      `).join('')}
      <tr class="total-row">
        <td colspan="6" class="text-right">TOTAL:</td>
        <td class="text-right">€${safeTotal}</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    Thank you for your business! • AUTO SHABANI
  </div>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => printWindow.print(), 250);
    }
  };

  if (!user || (!isAdmin && !isViewer)) {
    navigate('/search');
    return null;
  }

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-4 py-4 md:py-8">
        <h1 className="text-2xl md:text-4xl font-bold mb-4 md:mb-8">{t('admin.dashboard')}</h1>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-6 mb-6 md:mb-8">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
              <CardTitle className="text-xs md:text-sm font-medium">{t('admin.pendingApprovals')}</CardTitle>
              <div className="flex items-center gap-1 md:gap-2">
                {(stats?.pending || 0) > 0 && (
                  <Bell className="h-3 w-3 md:h-4 md:w-4 text-accent animate-pulse" />
                )}
                <Users className="h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="px-3 md:px-6">
              <div className="text-xl md:text-3xl font-bold text-accent">{stats?.pending}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
              <CardTitle className="text-xs md:text-sm font-medium">{t('admin.pendingOrders')}</CardTitle>
              {(stats?.pendingOrders || 0) > 0 && (
                <Bell className="h-3 w-3 md:h-4 md:w-4 text-primary animate-pulse" />
              )}
            </CardHeader>
            <CardContent className="px-3 md:px-6">
              <div className="text-xl md:text-3xl font-bold text-primary">{stats?.pendingOrders}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
              <CardTitle className="text-xs md:text-sm font-medium">{t('admin.approvedUsers')}</CardTitle>
              <CheckCircle className="h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="px-3 md:px-6">
              <div className="text-xl md:text-3xl font-bold">{stats?.approved}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
              <CardTitle className="text-xs md:text-sm font-medium">{t('admin.totalProducts')}</CardTitle>
              <Package className="h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="px-3 md:px-6">
              <div className="text-xl md:text-3xl font-bold">{stats?.products}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card col-span-2 lg:col-span-1">
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 md:px-6">
              <CardTitle className="text-xs md:text-sm font-medium">{t('admin.totalRevenue')}</CardTitle>
              <span className="text-xs md:text-sm font-bold text-muted-foreground">€</span>
            </CardHeader>
            <CardContent className="px-3 md:px-6">
              <div className="text-xl md:text-3xl font-bold text-primary">€{stats?.revenue.toFixed(2)}</div>
            </CardContent>
          </Card>
        </div>

        {isAdmin && (
          <Button type="button" className="w-full sm:w-auto" onClick={() => navigate('/admin/debts')}>
            <Wallet className="mr-2 h-4 w-4" />
            {language === 'sq' ? 'Borxhet e Klientëve' : 'Customer Debts'}
          </Button>
        )}

        <Tabs defaultValue="orders" className="space-y-4 md:space-y-6">
          <TabsList className="flex flex-wrap gap-1 h-auto">
            {isAdmin && (
              <>
                <TabsTrigger value="analytics" className="text-xs md:text-sm">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="ai-insights" className="text-xs md:text-sm">
                  <Brain className="h-4 w-4 mr-1" />
                  AI Insights
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="orders" className="text-xs md:text-sm">
              {t('admin.orders')} {(stats?.pendingOrders || 0) > 0 && <Badge className="ml-1 bg-primary">{stats?.pendingOrders}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="approvals" className="text-xs md:text-sm">
              {t('admin.pendingApprovals')} {(stats?.pending || 0) > 0 && <Badge className="ml-1 bg-accent">{stats?.pending}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="admins" className="text-xs md:text-sm">{t('admin.adminRoles')}</TabsTrigger>
            <TabsTrigger value="customers" className="text-xs md:text-sm">{t('admin.approvedUsers')}</TabsTrigger>
            {isAdmin && (
              <>
                <TabsTrigger value="customer-management" className="text-xs md:text-sm">
                  <Users className="h-4 w-4 mr-1" />
                  Customer Mgmt
                </TabsTrigger>
                <TabsTrigger value="reports" className="text-xs md:text-sm">
                  <FileText className="h-4 w-4 mr-1" />
                  Reports
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="products" className="text-xs md:text-sm">{t('admin.products')}</TabsTrigger>
            {isAdmin && (
              <>
                <TabsTrigger value="inventory" className="text-xs md:text-sm">
                  <Package className="h-4 w-4 mr-1" />
                  Inventory
                </TabsTrigger>
                <TabsTrigger value="pricing" className="text-xs md:text-sm">
                  <DollarSign className="h-4 w-4 mr-1" />
                  Pricing
                </TabsTrigger>
              </>
            )}
          </TabsList>

          <TabsContent value="orders">
            <Card className="shadow-elevated">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-lg md:text-xl">{t('admin.orders')}</CardTitle>
                <Button variant="outline" size="sm" onClick={() => {
                  const csvContent = [
                    ['Order ID', 'Customer', 'Email', 'Phone', 'Address', 'Date', 'Total', 'Payment', 'Status', 'Comment'].join(','),
                    ...recentOrders.map((order: any) => 
                      [
                        order.id,
                        order.profiles?.company_name || '',
                        order.profiles?.email || '',
                        order.profiles?.phone || '',
                        `"${order.profiles?.address || ''}"`,
                        new Date(order.created_at).toLocaleDateString(),
                        order.total_amount,
                        order.payment_method || 'cash',
                        order.status,
                        `"${order.comment || ''}"`,
                      ].join(',')
                    )
                  ].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `orders_${new Date().toISOString().split('T')[0]}.csv`;
                  a.click();
                  window.URL.revokeObjectURL(url);
                }}>
                  <Download className="h-4 w-4 mr-2" />
                  {t('admin.downloadCSV')}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentOrders.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">{t('admin.noOrdersYet')}</p>
                  ) : (
                    recentOrders.map((order: any) => (
                      <div key={order.id} className="p-3 md:p-4 border rounded-lg">
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-3">
                          <div className="flex-1">
                            <p className="font-medium text-lg">{order.profiles?.company_name}</p>
                            <p className="text-sm text-muted-foreground">{order.profiles?.email}</p>
                            <p className="text-sm text-muted-foreground">{order.profiles?.phone}</p>
                            <p className="text-sm text-muted-foreground">{order.profiles?.address}</p>
                            <p className="text-sm text-muted-foreground mt-2">
                              Order #{order.id.slice(0, 8)} • {new Date(order.created_at).toLocaleString()}
                            </p>
                            <p className="text-sm">
                              <span className="font-medium">{t('orders.payment')}:</span> {order.payment_method === 'cash' ? t('cart.cash') : t('cart.bank')}
                            </p>
                            {order.comment && (
                              <p className="text-sm mt-2 p-2 bg-muted rounded">
                                <span className="font-medium">{t('orders.comment')}:</span> {order.comment}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2">
                            <Badge variant={order.status === 'completed' ? 'default' : order.status === 'pending' ? 'secondary' : 'destructive'}>
                              {order.status}
                            </Badge>
                            <p className="text-xl font-bold text-primary">€{parseFloat(order.total_amount).toFixed(2)}</p>
                            <div className="flex gap-2">
                              {order.status === 'pending' && canEdit && (
                                <Button
                                  size="sm"
                                  onClick={() => completeOrder.mutate(order.id)}
                                >
                                  {t('admin.complete')}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => downloadOrderPDF(order)}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        
                        <div className="mt-3 pt-3 border-t">
                          <h4 className="font-medium mb-2 text-sm">{t('admin.orderItems')}</h4>
                          <div className="space-y-1 text-sm">
                            {order.order_items?.map((item: any, idx: number) => (
                              <div key={idx} className="flex flex-col sm:flex-row sm:justify-between p-2 bg-muted/50 rounded">
                                <div>
                                  <span className="font-medium">{item.products?.name}</span>
                                  <span className="text-muted-foreground ml-2">({item.products?.code})</span>
                                  <span className="text-muted-foreground block sm:inline sm:ml-2">
                                    Brand: {item.products?.brand}
                                  </span>
                                  {item.products?.cross_reference_1 && (
                                    <span className="text-muted-foreground block sm:inline sm:ml-2">
                                      Cross-Ref: {item.products?.cross_reference_1}
                                    </span>
                                  )}
                                </div>
                                <span className="font-medium mt-1 sm:mt-0">
                                  {item.quantity} × €{parseFloat(item.price).toFixed(2)} = €{(item.quantity * parseFloat(item.price)).toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="approvals">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle className="text-lg md:text-xl">{t('admin.pendingApprovals')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {pendingUsers.map((user: any) => (
                    <div key={user.id} className="p-3 md:p-4 border rounded-lg">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-2">
                        <div className="flex-1 space-y-2">
                          <div>
                            <h3 className="font-bold text-base md:text-lg">{user.company_name}</h3>
                            {user.full_name && (
                              <p className="text-sm text-muted-foreground">
                                <span className="font-medium">{t('auth.fullName')}:</span> {user.full_name}
                              </p>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="font-medium">{t('auth.email')}:</span>
                              <p className="text-muted-foreground">{user.email}</p>
                            </div>
                            <div>
                              <span className="font-medium">{t('auth.phone')}:</span>
                              <p className="text-muted-foreground">{user.phone}</p>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="font-medium">{t('auth.address')}:</span>
                              <p className="text-muted-foreground">{user.address}</p>
                            </div>
                            {user.fiscal_number && (
                              <div>
                                <span className="font-medium">{t('auth.fiscalNumber')}:</span>
                                <p className="text-muted-foreground">{user.fiscal_number}</p>
                              </div>
                            )}
                            {user.is_vat_registered && (
                              <div className="sm:col-span-2">
                                <div>
                                  <span className="font-medium">{t('auth.vatRegistered')}:</span>
                                  <p className="text-muted-foreground">{t('common.yes')}</p>
                                </div>
                                {user.vat_number && (
                                  <div>
                                    <span className="font-medium">{t('auth.vatNumber')}:</span>
                                    <p className="text-muted-foreground">{user.vat_number}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          {user.comment && (
                            <div className="mt-2 p-2 bg-muted rounded text-sm">
                              <span className="font-medium">{t('orders.comment')}:</span> {user.comment}
                            </div>
                          )}
                          <div className="text-xs text-muted-foreground">
                            {t('common.registered')}: {new Date(user.created_at).toLocaleDateString()} {new Date(user.created_at).toLocaleTimeString()}
                          </div>
                        </div>
                        {canEdit && (
                          <div className="flex flex-col sm:flex-row gap-2 sm:ml-4">
                            <Button
                              size="sm"
                              onClick={() => approveUser.mutate(user.id)}
                              className="w-full sm:w-auto"
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              {t('admin.approve')}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => rejectUser.mutate(user.id)}
                              className="w-full sm:w-auto"
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              {t('admin.reject')}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {pendingUsers.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">{t('admin.noPendingApprovals')}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="admins">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle className="text-lg md:text-xl">{t('admin.adminRolesManagement')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div>
                    <h3 className="font-semibold mb-3">{t('admin.currentAdmins')}</h3>
                    <div className="space-y-2">
                      {adminUsers.map((adminRole: any) => (
                        <div key={adminRole.id} className="p-3 border rounded flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                          <div>
                            <p className="font-medium">{adminRole.profiles?.company_name}</p>
                            <p className="text-sm text-muted-foreground">{adminRole.profiles?.email}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="default">Admin</Badge>
                            {canEdit && adminUsers.length > 1 && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => removeAdmin.mutate(adminRole.id)}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                {t('admin.remove')}
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">{t('admin.addAdminRole')}</h3>
                    <div className="space-y-2">
                      {approvedUsers
                        .filter((u: any) => !adminUsers.find((a: any) => a.user_id === u.id))
                        .map((user: any) => (
                          <div key={user.id} className="p-3 border rounded flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                            <div>
                              <p className="font-medium">{user.company_name}</p>
                              <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                            {canEdit && (
                              <Button
                                size="sm"
                                onClick={() => addAdmin.mutate(user.id)}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                {t('admin.makeAdmin')}
                              </Button>
                            )}
                          </div>
                        ))}
                      {approvedUsers.filter((u: any) => !adminUsers.find((a: any) => a.user_id === u.id)).length === 0 && (
                        <p className="text-center text-muted-foreground py-4">{t('admin.allUsersAreAdmins')}</p>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="customers">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle className="text-lg md:text-xl">{t('admin.allUsersManagement')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {approvedUsers.map((user: any) => (
                    <div key={user.id} className="p-3 md:p-4 border rounded-lg">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                        <div className="flex-1">
                          <h3 className="font-bold">{user.company_name}</h3>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                          <p className="text-sm text-muted-foreground">{user.phone}</p>
                          <p className="text-sm text-muted-foreground">{user.address}</p>
                          {user.comment && (
                            <div className="mt-2 p-2 bg-muted rounded text-sm">
                              <span className="font-medium">{t('orders.comment')}:</span> {user.comment}
                            </div>
                          )}
                        </div>
                        <UserManagement user={user} onUpdate={() => {
                          queryClient.invalidateQueries({ queryKey: ['approvedUsers'] });
                          queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
                          queryClient.invalidateQueries({ queryKey: ['adminStats'] });
                        }} />
                      </div>
                    </div>
                  ))}
                  {approvedUsers.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">{t('admin.noApprovedUsers')}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="products">
            <Card className="shadow-elevated">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <CardTitle className="text-lg md:text-xl">{t('admin.products')}</CardTitle>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search products by name, code, brand, OEM..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  {canEdit && (
                    <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="w-full sm:w-auto">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Product
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Add New Product</DialogTitle>
                        </DialogHeader>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <Label>Name *</Label>
                            <Input value={newProduct.name} onChange={(e) => setNewProduct({...newProduct, name: e.target.value})} />
                          </div>
                          <div>
                            <Label>Code *</Label>
                            <Input value={newProduct.code} onChange={(e) => setNewProduct({...newProduct, code: e.target.value})} />
                          </div>
                          <div>
                            <Label>Brand *</Label>
                            <Input value={newProduct.brand} onChange={(e) => setNewProduct({...newProduct, brand: e.target.value})} />
                          </div>
                          <div>
                            <Label>Category</Label>
                            <Input value={newProduct.category} onChange={(e) => setNewProduct({...newProduct, category: e.target.value})} />
                          </div>
                          <div>
                            <Label>OEM Number</Label>
                            <Input value={newProduct.oem_number} onChange={(e) => setNewProduct({...newProduct, oem_number: e.target.value})} />
                          </div>
                          <div>
                            <Label>Cross Reference 1</Label>
                            <Input value={newProduct.cross_reference_1} onChange={(e) => setNewProduct({...newProduct, cross_reference_1: e.target.value})} />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <Label>Cross Reference 2</Label>
                            <Textarea value={newProduct.cross_reference_2} onChange={(e) => setNewProduct({...newProduct, cross_reference_2: e.target.value})} />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <Label>Cross-References & OE Numbers (Hidden)</Label>
                            <Textarea 
                              value={newProduct.hidden_references} 
                              onChange={(e) => setNewProduct({...newProduct, hidden_references: e.target.value})} 
                              placeholder="Enter additional cross-references and OE numbers (not visible to users but searchable)"
                            />
                          </div>
                          <div>
                            <Label>Price *</Label>
                            <Input type="number" step="0.01" value={newProduct.price} onChange={(e) => setNewProduct({...newProduct, price: e.target.value})} />
                          </div>
                          <div>
                            <Label>Purchase Price *</Label>
                            <Input type="number" step="0.01" value={newProduct.purchase_price} onChange={(e) => setNewProduct({...newProduct, purchase_price: e.target.value})} />
                          </div>
                          <div>
                            <Label>Stock Quantity *</Label>
                            <Input type="number" value={newProduct.stock_quantity} onChange={(e) => setNewProduct({...newProduct, stock_quantity: parseInt(e.target.value) || 0})} />
                          </div>
                          <div>
                            <Label>Image URL</Label>
                            <Input value={newProduct.image_url} onChange={(e) => setNewProduct({...newProduct, image_url: e.target.value})} />
                          </div>
                        </div>
                        <Button onClick={() => addProduct.mutate(newProduct)} className="w-full mt-4">
                          Add Product
                        </Button>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!productSearch.trim() ? (
                  <div className="text-center py-12">
                    <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-lg font-medium mb-2">Search for Products</p>
                    <p className="text-sm text-muted-foreground">
                      Enter a search term to find and manage products. Search by product name, code, brand, OEM number, category, or cross-reference.
                    </p>
                  </div>
                ) : productsLoading ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">{t('common.loading')}</p>
                  </div>
                ) : products.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No products found matching "{productSearch}"</p>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground mb-4">
                      Found {products.length} {products.length === 100 ? '(showing first 100)' : ''} product{products.length !== 1 ? 's' : ''} matching "{productSearch}"
                    </p>
                    <div className="space-y-2">
                      {products.map((product: any) => (
                        <div key={product.id} className="p-3 border rounded">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                            <div className="flex-1">
                              <p className="font-medium">{product.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {product.code} - {product.brand} {product.category && `(${product.category})`}
                              </p>
                              <p className="text-sm">Stock: {product.stock_quantity}</p>
                              <p className="text-sm font-bold text-primary">Price: €{product.price}</p>
                            </div>
                            {canEdit && (
                              <div className="flex gap-2">
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button size="sm" variant="outline" onClick={() => setEditingProduct(product)}>
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                                    <DialogHeader>
                                      <DialogTitle>Edit Product</DialogTitle>
                                    </DialogHeader>
                                    {editingProduct && (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                          <Label>Name</Label>
                                          <Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Code</Label>
                                          <Input value={editingProduct.code} onChange={(e) => setEditingProduct({...editingProduct, code: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Brand</Label>
                                          <Input value={editingProduct.brand} onChange={(e) => setEditingProduct({...editingProduct, brand: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Category</Label>
                                          <Input value={editingProduct.category || ''} onChange={(e) => setEditingProduct({...editingProduct, category: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>OEM Number</Label>
                                          <Input value={editingProduct.oem_number || ''} onChange={(e) => setEditingProduct({...editingProduct, oem_number: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Cross Reference 1</Label>
                                          <Input value={editingProduct.cross_reference_1 || ''} onChange={(e) => setEditingProduct({...editingProduct, cross_reference_1: e.target.value})} />
                                        </div>
                                        <div className="col-span-1 sm:col-span-2">
                                          <Label>Cross Reference 2</Label>
                                          <Textarea value={editingProduct.cross_reference_2 || ''} onChange={(e) => setEditingProduct({...editingProduct, cross_reference_2: e.target.value})} />
                                        </div>
                                        <div className="col-span-1 sm:col-span-2">
                                          <Label>Cross-References & OE Numbers (Hidden)</Label>
                                          <Textarea 
                                            value={editingProduct.hidden_references || ''} 
                                            onChange={(e) => setEditingProduct({...editingProduct, hidden_references: e.target.value})} 
                                            placeholder="Enter additional cross-references and OE numbers (not visible to users but searchable)"
                                          />
                                        </div>
                                        <div>
                                          <Label>Price</Label>
                                          <Input type="number" step="0.01" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Purchase Price</Label>
                                          <Input type="number" step="0.01" value={editingProduct.purchase_price} onChange={(e) => setEditingProduct({...editingProduct, purchase_price: e.target.value})} />
                                        </div>
                                        <div>
                                          <Label>Stock Quantity</Label>
                                          <Input type="number" value={editingProduct.stock_quantity} onChange={(e) => setEditingProduct({...editingProduct, stock_quantity: parseInt(e.target.value)})} />
                                        </div>
                                        <div>
                                          <Label>Image URL</Label>
                                          <Input value={editingProduct.image_url || ''} onChange={(e) => setEditingProduct({...editingProduct, image_url: e.target.value})} />
                                        </div>
                                        <div className="col-span-1 sm:col-span-2">
                                          <Button onClick={() => updateProduct.mutate(editingProduct)} className="w-full">
                                            Save Changes
                                          </Button>
                                        </div>
                                      </div>
                                    )}
                                  </DialogContent>
                                </Dialog>
                                <Button size="sm" variant="destructive" onClick={() => deleteProduct.mutate(product.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Dashboard Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="analytics">
              <AnalyticsDashboard />
            </TabsContent>
          )}

          {/* Inventory Management Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="inventory">
              <InventoryManagement />
            </TabsContent>
          )}

          {/* Pricing Management Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="pricing">
              <PricingManagement />
            </TabsContent>
          )}

          {/* Customer Management Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="customer-management">
              <CustomerManagement />
            </TabsContent>
          )}

          {/* Reports & Exports Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="reports">
              <ReportsExports />
            </TabsContent>
          )}

          {/* AI Insights Tab - Admin Only */}
          {isAdmin && (
            <TabsContent value="ai-insights">
              <AIInsightsTab />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
};

export default Admin;