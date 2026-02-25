import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  DollarSign, TrendingUp, TrendingDown, Edit, Download, Upload, 
  Percent, Loader2, Search 
} from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import * as XLSX from 'xlsx';

export function PricingManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [bulkUpdateOpen, setBulkUpdateOpen] = useState(false);
  const [priceChangeType, setPriceChangeType] = useState<'percentage' | 'fixed'>('percentage');
  const [priceChangeValue, setPriceChangeValue] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());

  // Fetch all products for pricing management
  const { data: products = [], isLoading } = useQuery({
    queryKey: ['allProductsForPricing', searchTerm],
    queryFn: async () => {
      if (!searchTerm.trim()) return [];
      
      const { data, error } = await supabase
        .rpc('search_products_secure', { search_term: searchTerm })
        .limit(100);
      
      if (error) throw error;
      return data || [];
    },
    enabled: searchTerm.trim().length > 0,
  });

  // Bulk price update
  const bulkUpdatePrices = useMutation({
    mutationFn: async ({ type, value, productIds }: { type: 'percentage' | 'fixed'; value: number; productIds: string[] }) => {
      for (const productId of productIds) {
        const { data: product } = await supabase
          .from('products')
          .select('price')
          .eq('id', productId)
          .single();

        if (!product) continue;

        let newPrice: number;
        if (type === 'percentage') {
          newPrice = product.price * (1 + value / 100);
        } else {
          newPrice = product.price + value;
        }

        await supabase
          .from('products')
          .update({ price: Math.max(0, newPrice) })
          .eq('id', productId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allProductsForPricing'] });
      toast({ title: 'Prices updated successfully' });
      setBulkUpdateOpen(false);
      setSelectedProducts(new Set());
    },
  });

  // Export prices
  const exportPrices = () => {
    const data = products.map((p: any) => ({
      Code: p.code,
      Name: p.name,
      Brand: p.brand,
      'Current Price': p.price,
      'Purchase Price': p.purchase_price || '',
      'Margin': p.purchase_price ? ((p.price - p.purchase_price) / p.price * 100).toFixed(2) + '%' : '',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Product Prices');
    XLSX.writeFile(wb, `prices_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-primary" />
            Pricing Management
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage product prices, bulk updates, and pricing strategies
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportPrices} disabled={products.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export Prices
          </Button>
          <Button onClick={() => setBulkUpdateOpen(true)} disabled={selectedProducts.size === 0}>
            <Percent className="h-4 w-4 mr-2" />
            Bulk Update ({selectedProducts.size})
          </Button>
        </div>
      </div>

      {/* Search */}
      <Card>
        <CardHeader>
          <CardTitle>Search Products</CardTitle>
          <CardDescription>Search for products to update prices</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by code, name, brand..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
            />
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      {searchTerm && (
        <Card>
          <CardHeader>
            <CardTitle>Products ({products.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No products found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Brand</TableHead>
                      <TableHead>Current Price</TableHead>
                      <TableHead>Purchase Price</TableHead>
                      <TableHead>Margin</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((product: any) => {
                      const margin = product.purchase_price 
                        ? ((product.price - product.purchase_price) / product.price * 100).toFixed(2)
                        : '-';
                      const isSelected = selectedProducts.has(product.id);
                      
                      return (
                        <TableRow key={product.id}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleProductSelection(product.id)}
                            />
                          </TableCell>
                          <TableCell className="font-medium">{product.code}</TableCell>
                          <TableCell>{product.name}</TableCell>
                          <TableCell>{product.brand}</TableCell>
                          <TableCell>€{product.price.toFixed(2)}</TableCell>
                          <TableCell>
                            {product.purchase_price ? `€${product.purchase_price.toFixed(2)}` : '-'}
                          </TableCell>
                          <TableCell>
                            {margin !== '-' ? (
                              <Badge variant={parseFloat(margin) > 20 ? 'default' : 'secondary'}>
                                {margin}%
                              </Badge>
                            ) : (
                              '-'
                            )}
                          </TableCell>
                          <TableCell>
                            <Button variant="outline" size="sm">
                              <Edit className="h-3 w-3 mr-1" />
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Bulk Update Dialog */}
      <Dialog open={bulkUpdateOpen} onOpenChange={setBulkUpdateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Price Update</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Update Type</Label>
              <select
                value={priceChangeType}
                onChange={(e) => setPriceChangeType(e.target.value as 'percentage' | 'fixed')}
                className="w-full p-2 border rounded"
              >
                <option value="percentage">Percentage Change</option>
                <option value="fixed">Fixed Amount Change</option>
              </select>
            </div>
            <div>
              <Label>
                {priceChangeType === 'percentage' ? 'Percentage (%)' : 'Amount (€)'}
              </Label>
              <Input
                type="number"
                value={priceChangeValue}
                onChange={(e) => setPriceChangeValue(e.target.value)}
                placeholder={priceChangeType === 'percentage' ? 'e.g., 10 for +10%' : 'e.g., 5 for +€5'}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBulkUpdateOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const value = parseFloat(priceChangeValue);
                  if (isNaN(value)) {
                    toast({ variant: 'destructive', title: 'Invalid value' });
                    return;
                  }
                  bulkUpdatePrices.mutate({
                    type: priceChangeType,
                    value,
                    productIds: Array.from(selectedProducts),
                  });
                }}
              >
                Update {selectedProducts.size} Products
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
