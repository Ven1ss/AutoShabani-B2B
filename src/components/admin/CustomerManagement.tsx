import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, FileText, DollarSign, Package, Plus, Edit, History, 
  Download, Search, Loader2, CreditCard 
} from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';

export function CustomerManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [newNote, setNewNote] = useState('');

  // Fetch customers with order summary
  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', searchTerm],
    queryFn: async () => {
      let query = supabase
        .from('profiles')
        .select('*')
        .eq('status', 'approved')
        .order('company_name');

      if (searchTerm.trim()) {
        query = query.or(`company_name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%,phone.ilike.%${searchTerm}%`);
      }

      const { data, error } = await query;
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
          const pendingAmount = orders?.filter(o => o.status === 'pending')
            .reduce((sum, o) => sum + parseFloat(o.total_amount), 0) || 0;
          const lastOrderDate = orders?.length > 0 
            ? orders.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0].created_at
            : null;

          return {
            ...customer,
            totalOrders,
            totalRevenue,
            pendingAmount,
            lastOrderDate,
          };
        })
      );

      return customersWithOrders;
    },
  });

  // Fetch customer notes
  const { data: customerNotes = [] } = useQuery({
    queryKey: ['customerNotes', selectedCustomer?.id],
    queryFn: async () => {
      if (!selectedCustomer?.id) return [];
      const { data, error } = await supabase
        .from('customer_notes')
        .select('*, created_by:profiles!customer_notes_created_by_fkey(company_name)')
        .eq('customer_id', selectedCustomer.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedCustomer?.id,
  });

  // Fetch customer orders
  const { data: customerOrders = [] } = useQuery({
    queryKey: ['customerOrders', selectedCustomer?.id],
    queryFn: async () => {
      if (!selectedCustomer?.id) return [];
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            quantity,
            price,
            products (name, code, brand)
          )
        `)
        .eq('user_id', selectedCustomer.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedCustomer?.id,
  });

  // Add customer note
  const addNote = useMutation({
    mutationFn: async (note: string) => {
      if (!selectedCustomer?.id) throw new Error('No customer selected');
      const { error } = await supabase
        .from('customer_notes')
        .insert({
          customer_id: selectedCustomer.id,
          note,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customerNotes'] });
      toast({ title: 'Note added successfully' });
      setNewNote('');
      setNoteDialogOpen(false);
    },
  });

  // Update customer credit limit
  const updateCreditLimit = useMutation({
    mutationFn: async ({ customerId, creditLimit, paymentTerms }: { customerId: string; creditLimit: number; paymentTerms: string }) => {
      const { error } = await supabase
        .from('profiles')
        .update({
          credit_limit: creditLimit,
          payment_terms: paymentTerms,
        })
        .eq('id', customerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast({ title: 'Customer updated successfully' });
      setCustomerDialogOpen(false);
    },
  });

  // Export customers
  const exportCustomers = () => {
    const data = customers.map((c: any) => ({
      'Company Name': c.company_name,
      'Email': c.email,
      'Phone': c.phone,
      'Address': c.address,
      'Total Orders': c.totalOrders,
      'Total Revenue': c.totalRevenue,
      'Pending Amount': c.pendingAmount,
      'Credit Limit': c.credit_limit || 0,
      'Payment Terms': c.payment_terms || 'Net 30',
      'Last Order': c.lastOrderDate ? format(new Date(c.lastOrderDate), 'PP') : 'Never',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    XLSX.writeFile(wb, `customers_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Customer Management
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage customer information, notes, credit limits, and order history
          </p>
        </div>
        <Button variant="outline" onClick={exportCustomers} disabled={customers.length === 0}>
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardHeader>
          <CardTitle>Search Customers</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by company name, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
            />
          </div>
        </CardContent>
      </Card>

      {/* Customers Table */}
      <Card>
        <CardHeader>
          <CardTitle>Customers ({customers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No customers found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>Credit Limit</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((customer: any) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium">{customer.company_name}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p>{customer.email}</p>
                          <p className="text-muted-foreground">{customer.phone}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{customer.totalOrders}</Badge>
                      </TableCell>
                      <TableCell>€{customer.totalRevenue.toFixed(2)}</TableCell>
                      <TableCell>
                        {customer.pendingAmount > 0 ? (
                          <Badge className="bg-yellow-500">€{customer.pendingAmount.toFixed(2)}</Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {customer.credit_limit ? `€${customer.credit_limit.toFixed(2)}` : '-'}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setCustomerDialogOpen(true);
                          }}
                        >
                          <Edit className="h-3 w-3 mr-1" />
                          Manage
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Customer Details Dialog */}
      <Dialog open={customerDialogOpen} onOpenChange={setCustomerDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedCustomer?.company_name}</DialogTitle>
          </DialogHeader>
          {selectedCustomer && (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="orders">Order History</TabsTrigger>
                <TabsTrigger value="notes">Notes</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Contact Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <p><strong>Email:</strong> {selectedCustomer.email}</p>
                      <p><strong>Phone:</strong> {selectedCustomer.phone}</p>
                      <p><strong>Address:</strong> {selectedCustomer.address}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Business Statistics</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <p><strong>Total Orders:</strong> {selectedCustomer.totalOrders}</p>
                      <p><strong>Total Revenue:</strong> €{selectedCustomer.totalRevenue.toFixed(2)}</p>
                      <p><strong>Pending Amount:</strong> €{selectedCustomer.pendingAmount.toFixed(2)}</p>
                      <p><strong>Last Order:</strong> {selectedCustomer.lastOrderDate ? format(new Date(selectedCustomer.lastOrderDate), 'PP') : 'Never'}</p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="orders" className="space-y-4">
                <div className="space-y-2">
                  {customerOrders.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">No orders found</p>
                  ) : (
                    customerOrders.map((order: any) => (
                      <Card key={order.id}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <p className="font-medium">Order #{order.id.slice(0, 8)}</p>
                              <p className="text-sm text-muted-foreground">
                                {format(new Date(order.created_at), 'PPp')}
                              </p>
                            </div>
                            <div className="text-right">
                              <Badge variant={order.status === 'completed' ? 'default' : 'secondary'}>
                                {order.status}
                              </Badge>
                              <p className="font-bold text-primary mt-1">€{parseFloat(order.total_amount).toFixed(2)}</p>
                            </div>
                          </div>
                          <div className="mt-2 space-y-1">
                            {order.order_items?.map((item: any, idx: number) => (
                              <p key={idx} className="text-sm">
                                {item.products?.name} ({item.products?.code}) × {item.quantity}
                              </p>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="notes" className="space-y-4">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-lg">Customer Notes</CardTitle>
                  <Button onClick={() => setNoteDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Note
                  </Button>
                </div>
                <div className="space-y-2">
                  {customerNotes.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">No notes yet</p>
                  ) : (
                    customerNotes.map((note: any) => (
                      <Card key={note.id}>
                        <CardContent className="p-4">
                          <p className="text-sm mb-2">{note.note}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(note.created_at), 'PPp')}
                            {note.created_by && ` • By ${note.created_by?.company_name || 'Admin'}`}
                          </p>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="settings" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Credit & Payment Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Credit Limit (€)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        defaultValue={selectedCustomer.credit_limit || 0}
                        id="credit-limit"
                      />
                    </div>
                    <div>
                      <Label>Payment Terms</Label>
                      <Input
                        defaultValue={selectedCustomer.payment_terms || 'Net 30'}
                        id="payment-terms"
                        placeholder="e.g., Net 30, Net 15, COD"
                      />
                    </div>
                    <Button
                      onClick={() => {
                        const creditLimit = parseFloat((document.getElementById('credit-limit') as HTMLInputElement).value) || 0;
                        const paymentTerms = (document.getElementById('payment-terms') as HTMLInputElement).value || 'Net 30';
                        updateCreditLimit.mutate({
                          customerId: selectedCustomer.id,
                          creditLimit,
                          paymentTerms,
                        });
                      }}
                    >
                      Save Changes
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Note for {selectedCustomer?.company_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Note</Label>
              <Textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows={5}
                placeholder="Enter customer note..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNoteDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => addNote.mutate(newNote)} disabled={!newNote.trim()}>
                Add Note
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
