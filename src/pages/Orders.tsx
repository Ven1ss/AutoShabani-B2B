import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package, Download, ChevronDown, ChevronUp, FileSpreadsheet, Search, Filter, X, Calendar, Truck, CheckCircle, Clock } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const Orders = () => {
  const { user, isApproved, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [showFilters, setShowFilters] = useState(false);

  const { data: orders = [], isLoading, error: queryError } = useQuery({
    queryKey: ['orders', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        throw new Error('User not authenticated');
      }
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            quantity,
            price,
            products (name, code, brand, cross_reference_1, oem_number)
          ),
          order_status_history (
            status,
            notes,
            created_at,
            created_by
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Orders query error:', error);
        throw error;
      }
      return data || [];
    },
    enabled: !!user && !!user.id,
    retry: 1,
  });

  // Filter orders
  const filteredOrders = useMemo(() => {
    let filtered = [...orders];

    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(order => 
        order.id.toLowerCase().includes(searchLower) ||
        order.order_items?.some((item: any) => 
          item.products?.name?.toLowerCase().includes(searchLower) ||
          item.products?.code?.toLowerCase().includes(searchLower) ||
          item.products?.brand?.toLowerCase().includes(searchLower)
        )
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    // Date range filter
    if (dateFrom) {
      filtered = filtered.filter(order => 
        new Date(order.created_at) >= dateFrom
      );
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);
      filtered = filtered.filter(order => 
        new Date(order.created_at) <= toDate
      );
    }

    return filtered;
  }, [orders, searchTerm, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && user && !isApproved) {
      navigate('/pending');
    }
  }, [authLoading, user, isApproved, navigate]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <div className="container mx-auto px-3 py-4">
          <div className="text-center py-8">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <div className="container mx-auto px-3 py-4">
          <div className="text-center py-8">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  const toggleExpand = (orderId: string) => {
    setExpandedOrders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(orderId)) {
        newSet.delete(orderId);
      } else {
        newSet.add(orderId);
      }
      return newSet;
    });
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { bg: string; icon: any }> = {
      pending: { bg: 'bg-yellow-500 hover:bg-yellow-600', icon: Clock },
      completed: { bg: 'bg-green-500 hover:bg-green-600', icon: CheckCircle },
      cancelled: { bg: 'bg-red-500 hover:bg-red-600', icon: X },
    };
    const statusInfo = styles[status] || { bg: 'bg-muted', icon: Package };
    const Icon = statusInfo.icon;
    return (
      <Badge className={statusInfo.bg}>
        <Icon className="h-3 w-3 mr-1" />
        {t(`orders.${status}`)}
      </Badge>
    );
  };

  const getStatusTimeline = (order: any) => {
    const history = order.order_status_history || [];
    const statuses = [
      { status: 'pending', label: t('orders.pending'), icon: Clock },
      { status: 'completed', label: t('orders.completed'), icon: CheckCircle },
      { status: 'cancelled', label: t('orders.cancelled'), icon: X },
    ];
    
    return statuses.map((statusInfo, index) => {
      const isActive = order.status === statusInfo.status;
      const isPast = history.some((h: any) => h.status === statusInfo.status);
      const historyEntry = history.find((h: any) => h.status === statusInfo.status);
      const Icon = statusInfo.icon;
      
      return (
        <div key={statusInfo.status} className="flex items-start gap-3">
          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
            isActive ? 'bg-primary text-primary-foreground' :
            isPast ? 'bg-green-500 text-white' :
            'bg-muted text-muted-foreground'
          }`}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="flex-1 pb-4">
            <p className={`font-medium ${isActive ? 'text-primary' : ''}`}>
              {statusInfo.label}
            </p>
            {historyEntry && (
              <p className="text-xs text-muted-foreground">
                {format(new Date(historyEntry.created_at), 'PPp')}
                {historyEntry.notes && ` • ${historyEntry.notes}`}
              </p>
            )}
            {order.tracking_number && statusInfo.status === 'completed' && (
              <p className="text-xs text-muted-foreground mt-1">
                <Truck className="h-3 w-3 inline mr-1" />
                {t('orders.trackingNumber') || 'Tracking'}: {order.tracking_number}
              </p>
            )}
          </div>
        </div>
      );
    });
  };

  const downloadOrderPDF = (order: any) => {
    const items = (order.order_items || []).map((item: any) => ({
      code: item.products?.code || 'N/A',
      name: item.products?.name || 'Product not available',
      crossRef: item.products?.cross_reference_1 || '-',
      oemNumber: item.products?.oem_number || '-',
      brand: item.products?.brand || 'N/A',
      quantity: item.quantity,
      price: parseFloat(item.price),
      total: item.quantity * parseFloat(item.price),
    }));

    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(0, 102, 204);
    doc.text('AUTO SHABANI', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(102, 102, 102);
    doc.text('Auto Parts & Accessories', 14, 26);
    
    // Invoice info
    doc.setFontSize(14);
    doc.setTextColor(0, 102, 204);
    doc.text('INVOICE', doc.internal.pageSize.getWidth() - 14, 20, { align: 'right' });
    doc.setFontSize(10);
    doc.setTextColor(102, 102, 102);
    doc.text(`#${order.id.slice(0, 8).toUpperCase()}`, doc.internal.pageSize.getWidth() - 14, 26, { align: 'right' });
    doc.text(new Date(order.created_at).toLocaleDateString('en-GB'), doc.internal.pageSize.getWidth() - 14, 32, { align: 'right' });
    
    // Order details
    let yPos = 45;
    doc.setFontSize(10);
    doc.setTextColor(0, 102, 204);
    doc.text('ORDER DETAILS', 14, yPos);
    yPos += 7;
    doc.setFontSize(9);
    doc.setTextColor(51, 51, 51);
    doc.text(`Status: ${order.status.toUpperCase()}`, 14, yPos);
    yPos += 5;
    doc.text(`Payment: ${order.payment_method === 'cash' ? 'Cash on Delivery' : 'Bank Transfer'}`, 14, yPos);
    if (order.tracking_number) {
      yPos += 5;
      doc.text(`Tracking: ${order.tracking_number}`, 14, yPos);
    }
    if (order.comment) {
      yPos += 5;
      doc.text(`Note: ${order.comment}`, 14, yPos);
    }
    
    // Table
    yPos += 10;
    const tableData = items.map((item: any) => [
      item.code,
      item.name,
      item.crossRef,
      item.oemNumber,
      item.brand,
      item.quantity.toString(),
      `€${item.price.toFixed(2)}`,
      `€${item.total.toFixed(2)}`
    ]);
    
    autoTable(doc, {
      startY: yPos,
      head: [['Code', 'Product', 'Cross-Ref', 'OE Number', 'Brand', 'Qty', 'Price', 'Total']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [0, 102, 204], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 8 },
      columnStyles: {
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' }
      },
      foot: [[
        { content: 'TOTAL:', colSpan: 7, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: `€${parseFloat(order.total_amount).toFixed(2)}`, styles: { halign: 'right', fontStyle: 'bold' } }
      ]],
      footStyles: { fillColor: [240, 247, 255], textColor: [0, 102, 204], fontStyle: 'bold' }
    });
    
    // Footer
    const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
    doc.setFontSize(8);
    doc.setTextColor(153, 153, 153);
    doc.text('Thank you for your business! • AUTO SHABANI', doc.internal.pageSize.getWidth() / 2, finalY + 10, { align: 'center' });
    
    // Save PDF
    doc.save(`Order_${order.id.slice(0, 8)}_${new Date(order.created_at).toISOString().split('T')[0]}.pdf`);
  };

  const downloadOrderExcel = (order: any) => {
    const wb = XLSX.utils.book_new();
    
    const summaryData = [
      ['AUTO SHABANI - Order Invoice'],
      [],
      ['Order ID', order.id.slice(0, 8).toUpperCase()],
      ['Date', new Date(order.created_at).toLocaleDateString('en-GB')],
      ['Status', order.status.toUpperCase()],
      ['Payment Method', order.payment_method === 'cash' ? 'Cash on Delivery' : 'Bank Transfer'],
      ...(order.tracking_number ? [['Tracking Number', order.tracking_number]] : []),
      ...(order.comment ? [['Note', order.comment]] : []),
      [],
      ['Items:']
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Order Summary');
    
    const headerRow = [['Code', 'Product', 'Cross-Ref', 'OE Number', 'Brand', 'Qty', 'Price', 'Total']];
    const itemRows = (order.order_items || []).map((item: any) => [
      item.products?.code || 'N/A',
      item.products?.name || 'Product not available',
      item.products?.cross_reference_1 || '-',
      item.products?.oem_number || '-',
      item.products?.brand || 'N/A',
      item.quantity,
      parseFloat(item.price),
      item.quantity * parseFloat(item.price)
    ]);
    
    const totalRow = [
      '', '', '', '', '', '', 'TOTAL:', parseFloat(order.total_amount)
    ];
    
    const itemsData = [...headerRow, ...itemRows, totalRow];
    const wsItems = XLSX.utils.aoa_to_sheet(itemsData);
    XLSX.utils.book_append_sheet(wb, wsItems, 'Order Items');
    
    XLSX.writeFile(wb, `Order_${order.id.slice(0, 8)}_${new Date(order.created_at).toISOString().split('T')[0]}.xlsx`);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const hasActiveFilters = searchTerm || statusFilter !== 'all' || dateFrom || dateTo;

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-3 py-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl sm:text-2xl font-bold">{t('orders.title')}</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-4 w-4 mr-2" />
            {t('filters.title') || 'Filters'}
            {hasActiveFilters && (
              <Badge className="ml-2 bg-primary">{filteredOrders.length}</Badge>
            )}
          </Button>
        </div>

        {/* Filters */}
        {showFilters && (
          <Card className="mb-4 shadow-card">
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>{t('common.search') || 'Search'}</Label>
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('orders.searchPlaceholder') || 'Search orders...'}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{t('orders.status') || 'Status'}</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('orders.allStatuses') || 'All Statuses'}</SelectItem>
                      <SelectItem value="pending">{t('orders.pending')}</SelectItem>
                      <SelectItem value="completed">{t('orders.completed')}</SelectItem>
                      <SelectItem value="cancelled">{t('orders.cancelled')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t('orders.dateFrom') || 'From Date'}</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <Calendar className="mr-2 h-4 w-4" />
                        {dateFrom ? format(dateFrom, 'PPP') : t('orders.selectDate') || 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <CalendarComponent
                        mode="single"
                        selected={dateFrom}
                        onSelect={setDateFrom}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>{t('orders.dateTo') || 'To Date'}</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <Calendar className="mr-2 h-4 w-4" />
                        {dateTo ? format(dateTo, 'PPP') : t('orders.selectDate') || 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <CalendarComponent
                        mode="single"
                        selected={dateTo}
                        onSelect={setDateTo}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {hasActiveFilters && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {t('orders.showingResults') || 'Showing'} {filteredOrders.length} {t('orders.of') || 'of'} {orders.length} {t('orders.orders') || 'orders'}
                  </p>
                  <Button variant="ghost" size="sm" onClick={resetFilters}>
                    <X className="h-4 w-4 mr-2" />
                    {t('filters.reset') || 'Reset'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {queryError ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg text-destructive mb-2">Error loading orders</p>
              <p className="text-sm text-muted-foreground mb-4">
                {queryError instanceof Error ? queryError.message : 'Unknown error occurred'}
              </p>
              <Button onClick={() => window.location.reload()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : isLoading ? (
          <div className="text-center py-8">{t('common.loading')}</div>
        ) : filteredOrders.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg text-muted-foreground">
                {hasActiveFilters 
                  ? (t('orders.noOrdersMatch') || 'No orders match your filters')
                  : t('orders.noOrders')
                }
              </p>
              {hasActiveFilters && (
                <Button className="mt-4" variant="outline" onClick={resetFilters}>
                  {t('filters.reset') || 'Reset Filters'}
                </Button>
              )}
              {!hasActiveFilters && (
                <Button className="mt-4" onClick={() => navigate('/search')}>
                  {t('orders.startShopping')}
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order: any) => (
              <Card key={order.id} className="shadow-card overflow-hidden">
                <Collapsible open={expandedOrders.has(order.id)}>
                  <CollapsibleTrigger 
                    className="w-full p-3 flex items-center justify-between hover:bg-muted/50 transition-colors"
                    onClick={() => toggleExpand(order.id)}
                  >
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm">#{order.id.slice(0, 8)}</span>
                        {getStatusBadge(order.status)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString()} • {order.order_items?.length || 0} items
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-primary">
                        €{parseFloat(order.total_amount).toFixed(2)}
                      </span>
                      {expandedOrders.has(order.id) ? (
                        <ChevronUp className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    <CardContent className="pt-0 pb-3 px-3 border-t">
                      {/* Status Timeline */}
                      <div className="mb-4 pb-4 border-b">
                        <h4 className="text-sm font-semibold mb-3">{t('orders.orderStatus') || 'Order Status'}</h4>
                        <div className="space-y-2">
                          {getStatusTimeline(order)}
                        </div>
                      </div>

                      {/* Order Items */}
                      <div className="space-y-2 mb-3">
                        <h4 className="text-sm font-semibold">{t('orders.items') || 'Items'}</h4>
                        {order.order_items?.map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-start text-sm p-2 bg-muted/50 rounded">
                            <div className="flex-1">
                              <p className="font-medium line-clamp-1">
                                {item.products?.name || 'Product not available'}
                              </p>
                              <p className="text-xs text-muted-foreground font-bold">
                                {item.products?.code || 'N/A'} • {item.products?.brand || 'N/A'}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-medium">x{item.quantity}</p>
                              <p className="text-primary font-bold">
                                €{(item.price * item.quantity).toFixed(2)}
                              </p>
                            </div>
                          </div>
                        )) || <p className="text-sm text-muted-foreground">No items found</p>}
                      </div>

                      {/* Order Meta */}
                      <div className="mt-3 text-xs text-muted-foreground space-y-1 mb-3">
                        <p>{t('orders.payment')}: {order.payment_method === 'cash' ? t('orders.cashOnDelivery') : t('orders.bankTransfer')}</p>
                        {order.tracking_number && (
                          <p>
                            <Truck className="h-3 w-3 inline mr-1" />
                            {t('orders.trackingNumber') || 'Tracking'}: {order.tracking_number}
                          </p>
                        )}
                        {order.comment && <p>{t('orders.comment')}: {order.comment}</p>}
                      </div>

                      {/* Download Buttons */}
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadOrderPDF(order);
                          }}
                          className="flex-1 h-9"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          {t('orders.downloadPDF')}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadOrderExcel(order);
                          }}
                          className="flex-1 h-9"
                        >
                          <FileSpreadsheet className="h-4 w-4 mr-2" />
                          {t('orders.downloadExcel')}
                        </Button>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Orders;
