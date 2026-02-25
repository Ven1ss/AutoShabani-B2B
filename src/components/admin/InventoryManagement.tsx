import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Package, AlertTriangle, TrendingDown, Plus, Edit, History, 
  Download, Upload, RefreshCw, Loader2 
} from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';

export function InventoryManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('low');
  const [bulkUpdateOpen, setBulkUpdateOpen] = useState(false);

  // Fetch low stock products
  const { data: lowStockProducts = [], isLoading: lowStockLoading } = useQuery({
    queryKey: ['lowStockProducts', stockFilter],
    queryFn: async () => {
      let query = supabase
        .from('products')
        .select('*')
        .order('stock_quantity', { ascending: true });

      if (stockFilter === 'low') {
        query = query.lte('stock_quantity', supabase.raw('reorder_point'));
      } else if (stockFilter === 'out') {
        query = query.eq('stock_quantity', 0);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch stock history for a product
  const { data: stockHistory = [] } = useQuery({
    queryKey: ['stockHistory', editingProduct?.id],
    queryFn: async () => {
      if (!editingProduct?.id) return [];
      const { data, error } = await supabase
        .from('stock_history')
        .select('*')
        .eq('product_id', editingProduct.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!editingProduct?.id,
  });

  // Update stock quantity
  const updateStock = useMutation({
    mutationFn: async ({ productId, quantity, notes }: { productId: string; quantity: number; notes?: string }) => {
      // Get current stock
      const { data: product } = await supabase
        .from('products')
        .select('stock_quantity')
        .eq('id', productId)
        .single();

      const previousQuantity = product?.stock_quantity || 0;

      // Update stock
      const { error } = await supabase
        .from('products')
        .update({ stock_quantity: quantity })
        .eq('id', productId);

      if (error) throw error;

      // Log the change
      await supabase
        .from('stock_history')
        .insert({
          product_id: productId,
          previous_quantity: previousQuantity,
          new_quantity: quantity,
          change_type: quantity > previousQuantity ? 'restock' : 'adjustment',
          notes,
        });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lowStockProducts'] });
      queryClient.invalidateQueries({ queryKey: ['stockHistory'] });
      toast({ title: 'Stock updated successfully' });
      setEditingProduct(null);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    },
  });

  // Bulk stock update
  const bulkUpdateStock = useMutation({
    mutationFn: async (updates: Array<{ productId: string; quantity: number }>) => {
      for (const update of updates) {
        const { data: product } = await supabase
          .from('products')
          .select('stock_quantity')
          .eq('id', update.productId)
          .single();

        const previousQuantity = product?.stock_quantity || 0;

        await supabase
          .from('products')
          .update({ stock_quantity: update.quantity })
          .eq('id', update.productId);

        await supabase
          .from('stock_history')
          .insert({
            product_id: update.productId,
            previous_quantity: previousQuantity,
            new_quantity: update.quantity,
            change_type: 'restock',
            notes: 'Bulk update',
          });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lowStockProducts'] });
      toast({ title: 'Bulk update completed' });
      setBulkUpdateOpen(false);
    },
  });

  // Export low stock to Excel
  const exportLowStock = () => {
    const data = lowStockProducts.map((p: any) => ({
      Code: p.code,
      Name: p.name,
      Brand: p.brand,
      Category: p.category || '',
      'Current Stock': p.stock_quantity,
      'Reorder Point': p.reorder_point || 10,
      'Reorder Quantity': p.reorder_quantity || 50,
      'Stock Status': p.stock_quantity === 0 ? 'Out of Stock' : 'Low Stock',
      Price: p.price,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Low Stock Products');
    XLSX.writeFile(wb, `low_stock_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const getStockStatusBadge = (product: any) => {
    if (product.stock_quantity === 0) {
      return <Badge variant="destructive">Out of Stock</Badge>;
    } else if (product.stock_quantity <= (product.reorder_point || 10)) {
      return <Badge className="bg-yellow-500">Low Stock</Badge>;
    }
    return <Badge variant="default">In Stock</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            Inventory Management
          </h2>
          <p className="text-sm text-muted-foreground">
            Monitor stock levels, set reorder points, and track stock history
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportLowStock} disabled={lowStockLoading}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" onClick={() => setBulkUpdateOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Bulk Update
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              Low Stock Items
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">
                {lowStockProducts.filter((p: any) => p.stock_quantity > 0 && p.stock_quantity <= (p.reorder_point || 10)).length}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-500" />
              Out of Stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">
                {lowStockProducts.filter((p: any) => p.stock_quantity === 0).length}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="h-4 w-4 text-blue-500" />
              Total Products
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <p className="text-2xl font-bold">{lowStockProducts.length}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stock List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Stock Management</CardTitle>
              <CardDescription>Manage product stock levels and reorder points</CardDescription>
            </div>
            <Select value={stockFilter} onValueChange={(v: any) => setStockFilter(v)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                <SelectItem value="low">Low Stock</SelectItem>
                <SelectItem value="out">Out of Stock</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {lowStockLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : lowStockProducts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No products found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Reorder Point</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStockProducts.map((product: any) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.code}</TableCell>
                      <TableCell>{product.name}</TableCell>
                      <TableCell>{product.brand}</TableCell>
                      <TableCell>
                        <span className={`font-bold ${
                          product.stock_quantity === 0 ? 'text-red-500' :
                          product.stock_quantity <= (product.reorder_point || 10) ? 'text-yellow-500' :
                          'text-green-500'
                        }`}>
                          {product.stock_quantity}
                        </span>
                      </TableCell>
                      <TableCell>{product.reorder_point || 10}</TableCell>
                      <TableCell>{getStockStatusBadge(product)}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingProduct(product)}
                          >
                            <Edit className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingProduct(product);
                              // Open history dialog
                            }}
                          >
                            <History className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Stock Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Stock - {editingProduct?.name}</DialogTitle>
          </DialogHeader>
          {editingProduct && (
            <StockEditForm
              product={editingProduct}
              stockHistory={stockHistory}
              onUpdate={(quantity, notes) => {
                updateStock.mutate({ productId: editingProduct.id, quantity, notes });
              }}
              onClose={() => setEditingProduct(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StockEditForm({ product, stockHistory, onUpdate, onClose }: any) {
  const [quantity, setQuantity] = useState(product.stock_quantity);
  const [reorderPoint, setReorderPoint] = useState(product.reorder_point || 10);
  const [reorderQuantity, setReorderQuantity] = useState(product.reorder_quantity || 50);
  const [notes, setNotes] = useState('');

  const handleSave = () => {
    onUpdate(quantity, notes);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Current Stock</Label>
          <Input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
            min="0"
          />
        </div>
        <div>
          <Label>Reorder Point</Label>
          <Input
            type="number"
            value={reorderPoint}
            onChange={(e) => setReorderPoint(parseInt(e.target.value) || 10)}
            min="0"
          />
        </div>
        <div>
          <Label>Reorder Quantity</Label>
          <Input
            type="number"
            value={reorderQuantity}
            onChange={(e) => setReorderQuantity(parseInt(e.target.value) || 50)}
            min="0"
          />
        </div>
        <div>
          <Label>Notes (optional)</Label>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes about this stock change..."
          />
        </div>
      </div>

      {stockHistory.length > 0 && (
        <div>
          <Label className="mb-2 block">Stock History</Label>
          <div className="max-h-48 overflow-y-auto border rounded p-2 space-y-2">
            {stockHistory.map((entry: any) => (
              <div key={entry.id} className="text-sm flex justify-between items-center">
                <span>
                  {entry.previous_quantity} → {entry.new_quantity} ({entry.change_type})
                </span>
                <span className="text-muted-foreground text-xs">
                  {format(new Date(entry.created_at), 'PPp')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave}>Save Changes</Button>
      </div>
    </div>
  );
}
