import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { 
  FileText, Download, TrendingUp, Package, Users, DollarSign, 
  Calendar as CalendarIcon, Loader2 
} from 'lucide-react';
import { useState } from 'react';
import { format, subDays, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function ReportsExports() {
  const [reportType, setReportType] = useState<'sales' | 'products' | 'customers'>('sales');
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'month' | 'year' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState<Date | undefined>();
  const [customEnd, setCustomEnd] = useState<Date | undefined>();
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');

  const getDateRange = () => {
    const now = new Date();
    let start: Date;
    let end: Date = now;
    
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
        end = endOfMonth(now);
        break;
      case 'year':
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      case 'custom':
        start = customStart || subDays(now, 30);
        end = customEnd || now;
        break;
      default:
        start = subDays(now, 30);
    }
    
    return { start, end };
  };

  // Sales Report Data
  const { data: salesData, isLoading: salesLoading } = useQuery({
    queryKey: ['salesReport', dateRange, customStart, customEnd],
    queryFn: async () => {
      const { start, end } = getDateRange();
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          profiles (company_name, email),
          order_items (
            quantity,
            price,
            products (name, code, brand, category)
          )
        `)
        .eq('status', 'completed')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: reportType === 'sales',
  });

  // Products Report Data
  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['productsReport'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('name');
      if (error) throw error;
      return data || [];
    },
    enabled: reportType === 'products',
  });

  // Customers Report Data
  const { data: customersData, isLoading: customersLoading } = useQuery({
    queryKey: ['customersReport'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('status', 'approved')
        .order('company_name');
      if (error) throw error;
      
      // Get order summaries for each customer
      const customersWithOrders = await Promise.all(
        (data || []).map(async (customer) => {
          const { data: orders } = await supabase
            .from('orders')
            .select('id, total_amount, status, created_at')
            .eq('user_id', customer.id);
          
          const totalOrders = orders?.length || 0;
          const totalRevenue = orders?.filter(o => o.status === 'completed')
            .reduce((sum, o) => sum + parseFloat(o.total_amount), 0) || 0;
          
          return {
            ...customer,
            totalOrders,
            totalRevenue,
          };
        })
      );
      
      return customersWithOrders;
    },
    enabled: reportType === 'customers',
  });

  const exportSalesReport = () => {
    if (!salesData || salesData.length === 0) return;

    if (exportFormat === 'excel') {
      const data = salesData.flatMap((order: any) => 
        (order.order_items || []).map((item: any) => ({
          'Order ID': order.id.substring(0, 8),
          'Date': format(new Date(order.created_at), 'PP'),
          'Customer': order.profiles?.company_name || '',
          'Product Code': item.products?.code || '',
          'Product Name': item.products?.name || '',
          'Brand': item.products?.brand || '',
          'Category': item.products?.category || '',
          'Quantity': item.quantity,
          'Unit Price': parseFloat(item.price),
          'Total': item.quantity * parseFloat(item.price),
          'Payment Method': order.payment_method === 'cash' ? 'Cash' : 'Bank',
        }))
      );

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sales Report');
      XLSX.writeFile(wb, `sales_report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('Sales Report', 14, 20);
      doc.setFontSize(10);
      doc.text(`Period: ${format(getDateRange().start, 'PP')} - ${format(getDateRange().end, 'PP')}`, 14, 28);
      
      const tableData = salesData.flatMap((order: any) =>
        (order.order_items || []).map((item: any) => [
          order.id.substring(0, 8),
          format(new Date(order.created_at), 'PP'),
          order.profiles?.company_name || '',
          item.products?.code || '',
          item.products?.name || '',
          item.quantity.toString(),
          `€${parseFloat(item.price).toFixed(2)}`,
          `€${(item.quantity * parseFloat(item.price)).toFixed(2)}`,
        ])
      );

      autoTable(doc, {
        startY: 35,
        head: [['Order ID', 'Date', 'Customer', 'Code', 'Product', 'Qty', 'Price', 'Total']],
        body: tableData,
        theme: 'striped',
      });

      doc.save(`sales_report_${new Date().toISOString().split('T')[0]}.pdf`);
    }
  };

  const exportProductsReport = () => {
    if (!productsData || productsData.length === 0) return;

    if (exportFormat === 'excel') {
      const data = productsData.map((p: any) => ({
        'Code': p.code,
        'Product Name': p.name,
        'Brand': p.brand,
        'Category': p.category || '',
        'OEM Number': p.oem_number || '',
        'Cross-Reference 1': p.cross_reference_1 || '',
        'Price': p.price,
        'Purchase Price': p.purchase_price || '',
        'Stock Quantity': p.stock_quantity,
        'Reorder Point': p.reorder_point || 10,
        'Status': p.stock_quantity === 0 ? 'Out of Stock' : p.stock_quantity <= (p.reorder_point || 10) ? 'Low Stock' : 'In Stock',
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Products Report');
      XLSX.writeFile(wb, `products_report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('Products Report', 14, 20);
      
      const tableData = productsData.map((p: any) => [
        p.code,
        p.name,
        p.brand,
        p.category || '',
        `€${p.price.toFixed(2)}`,
        p.stock_quantity.toString(),
        p.stock_quantity === 0 ? 'Out' : p.stock_quantity <= (p.reorder_point || 10) ? 'Low' : 'OK',
      ]);

      autoTable(doc, {
        startY: 30,
        head: [['Code', 'Product', 'Brand', 'Category', 'Price', 'Stock', 'Status']],
        body: tableData,
        theme: 'striped',
      });

      doc.save(`products_report_${new Date().toISOString().split('T')[0]}.pdf`);
    }
  };

  const exportCustomersReport = () => {
    if (!customersData || customersData.length === 0) return;

    if (exportFormat === 'excel') {
      const data = customersData.map((c: any) => ({
        'Company Name': c.company_name,
        'Email': c.email,
        'Phone': c.phone,
        'Address': c.address,
        'Fiscal Number': c.fiscal_number || '',
        'VAT Registered': c.is_vat_registered ? 'Yes' : 'No',
        'VAT Number': c.vat_number || '',
        'Total Orders': c.totalOrders,
        'Total Revenue': c.totalRevenue,
        'Credit Limit': c.credit_limit || 0,
        'Payment Terms': c.payment_terms || 'Net 30',
        'Registered Date': format(new Date(c.created_at), 'PP'),
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Customers Report');
      XLSX.writeFile(wb, `customers_report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('Customers Report', 14, 20);
      
      const tableData = customersData.map((c: any) => [
        c.company_name,
        c.email,
        c.phone,
        c.totalOrders.toString(),
        `€${c.totalRevenue.toFixed(2)}`,
        c.credit_limit ? `€${c.credit_limit.toFixed(2)}` : '-',
      ]);

      autoTable(doc, {
        startY: 30,
        head: [['Company', 'Email', 'Phone', 'Orders', 'Revenue', 'Credit Limit']],
        body: tableData,
        theme: 'striped',
      });

      doc.save(`customers_report_${new Date().toISOString().split('T')[0]}.pdf`);
    }
  };

  const isLoading = salesLoading || productsLoading || customersLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            Reports & Exports
          </h2>
          <p className="text-sm text-muted-foreground">
            Generate and export sales, product, and customer reports
          </p>
        </div>
      </div>

      {/* Report Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Report Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Report Type</label>
              <Select value={reportType} onValueChange={(v: any) => setReportType(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sales">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Sales Report
                    </div>
                  </SelectItem>
                  <SelectItem value="products">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Products Report
                    </div>
                  </SelectItem>
                  <SelectItem value="customers">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Customers Report
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {reportType === 'sales' && (
              <div>
                <label className="text-sm font-medium mb-2 block">Date Range</label>
                <Select value={dateRange} onValueChange={(v: any) => setDateRange(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7d">Last 7 days</SelectItem>
                    <SelectItem value="30d">Last 30 days</SelectItem>
                    <SelectItem value="90d">Last 90 days</SelectItem>
                    <SelectItem value="month">This month</SelectItem>
                    <SelectItem value="year">This year</SelectItem>
                    <SelectItem value="custom">Custom range</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {dateRange === 'custom' && reportType === 'sales' && (
              <>
                <div>
                  <label className="text-sm font-medium mb-2 block">Start Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {customStart ? format(customStart, 'PPP') : 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar mode="single" selected={customStart} onSelect={setCustomStart} />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">End Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {customEnd ? format(customEnd, 'PPP') : 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar mode="single" selected={customEnd} onSelect={setCustomEnd} />
                    </PopoverContent>
                  </Popover>
                </div>
              </>
            )}

            <div>
              <label className="text-sm font-medium mb-2 block">Export Format</label>
              <Select value={exportFormat} onValueChange={(v: any) => setExportFormat(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excel">Excel (XLSX)</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={() => {
              if (reportType === 'sales') exportSalesReport();
              else if (reportType === 'products') exportProductsReport();
              else if (reportType === 'customers') exportCustomersReport();
            }}
            disabled={isLoading}
            className="w-full md:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Export {reportType === 'sales' ? 'Sales' : reportType === 'products' ? 'Products' : 'Customers'} Report
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Report Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {reportType === 'sales' && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Total Orders</CardTitle>
              </CardHeader>
              <CardContent>
                {salesLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold">{salesData?.length || 0}</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                {salesLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold text-primary">
                    €{salesData?.reduce((sum: number, o: any) => sum + parseFloat(o.total_amount), 0).toFixed(2) || '0.00'}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Items Sold</CardTitle>
              </CardHeader>
              <CardContent>
                {salesLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold">
                    {salesData?.reduce((sum: number, o: any) => sum + (o.order_items?.length || 0), 0) || 0}
                  </p>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {reportType === 'products' && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Total Products</CardTitle>
              </CardHeader>
              <CardContent>
                {productsLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold">{productsData?.length || 0}</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Out of Stock</CardTitle>
              </CardHeader>
              <CardContent>
                {productsLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold text-red-500">
                    {productsData?.filter((p: any) => p.stock_quantity === 0).length || 0}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Low Stock</CardTitle>
              </CardHeader>
              <CardContent>
                {productsLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold text-yellow-500">
                    {productsData?.filter((p: any) => p.stock_quantity > 0 && p.stock_quantity <= (p.reorder_point || 10)).length || 0}
                  </p>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {reportType === 'customers' && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Total Customers</CardTitle>
              </CardHeader>
              <CardContent>
                {customersLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold">{customersData?.length || 0}</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                {customersLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold text-primary">
                    €{customersData?.reduce((sum: number, c: any) => sum + c.totalRevenue, 0).toFixed(2) || '0.00'}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Active Customers</CardTitle>
              </CardHeader>
              <CardContent>
                {customersLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <p className="text-2xl font-bold text-green-500">
                    {customersData?.filter((c: any) => c.totalOrders > 0).length || 0}
                  </p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
