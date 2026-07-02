'use client';

import { useState } from 'react';
import { Plus, Trash2, DollarSign, Package, Wrench } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Job, QuotationItem } from '@/lib/quotation-invoice';
import { generateSafeId } from '@/lib/id-utils';

interface JobCompletionDialogProps {
  job: Job;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (updatedJob: Job) => void;
}

export default function JobCompletionDialog({
  job: initialJob,
  isOpen,
  onClose,
  onConfirm,
}: JobCompletionDialogProps) {
  const [job, setJob] = useState<Job>(initialJob);
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemType, setItemType] = useState<'part' | 'labor' | 'sublet'>('part');
  const [newItem, setNewItem] = useState({
    description: '',
    quantity: 1,
    unitPrice: 0,
  });
  const [discountPercent, setDiscountPercent] = useState(0);

  const handleAddItem = () => {
    if (!newItem.description || newItem.quantity <= 0 || newItem.unitPrice <= 0) {
      alert('Please fill in all fields with valid values');
      return;
    }

    const item: QuotationItem = {
      id: generateSafeId(),
      description: `${itemType === 'labor' ? 'Labor: ' : itemType === 'sublet' ? 'Sublet: ' : 'Part: '}${newItem.description}`,
      quantity: newItem.quantity,
      unitPrice: newItem.unitPrice,
      total: newItem.quantity * newItem.unitPrice,
      isLabor: itemType === 'labor',
      payType: 'customer-pay',
    };

    setJob(prev => {
      const newItems = [...prev.items, item];
      const subtotal = newItems.reduce((sum, i) => sum + (i.total || 0), 0);
      const discount = (subtotal * discountPercent) / 100;
      const afterDiscount = subtotal - discount;
      const vatAmount = afterDiscount * (prev.vatAmount > 0 ? (prev.vatAmount / (prev.subtotal - discount)) : 0.14);

      return {
        ...prev,
        items: newItems,
        subtotal: afterDiscount,
        vatAmount: Math.round(vatAmount * 100) / 100,
        total: Math.round((afterDiscount + vatAmount) * 100) / 100,
      };
    });

    setNewItem({ description: '', quantity: 1, unitPrice: 0 });
    setShowAddItem(false);
  };

  const handleRemoveItem = (id: number | string) => {
    setJob(prev => {
      const newItems = prev.items.filter(i => i.id !== id);
      const subtotal = newItems.reduce((sum, i) => sum + (i.total || 0), 0);
      const discount = (subtotal * discountPercent) / 100;
      const afterDiscount = subtotal - discount;
      const vatAmount = afterDiscount * 0.14;

      return {
        ...prev,
        items: newItems,
        subtotal: afterDiscount,
        vatAmount: Math.round(vatAmount * 100) / 100,
        total: Math.round((afterDiscount + vatAmount) * 100) / 100,
      };
    });
  };

  const handleApplyDiscount = () => {
    setJob(prev => {
      const subtotal = prev.items.reduce((sum, i) => sum + (i.total || 0), 0);
      const discount = (subtotal * discountPercent) / 100;
      const afterDiscount = subtotal - discount;
      const vatAmount = afterDiscount * 0.14;

      return {
        ...prev,
        subtotal: afterDiscount,
        vatAmount: Math.round(vatAmount * 100) / 100,
        total: Math.round((afterDiscount + vatAmount) * 100) / 100,
      };
    });
  };

  const handleConfirm = () => {
    const updatedJob = {
      ...job,
      actualCompletionDate: new Date().toISOString().split('T')[0],
      status: 'completed' as const,
    };
    onConfirm(updatedJob);
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-orange-600" />
            Complete Job: {job.jobNumber}
          </DialogTitle>
          <DialogDescription>
            {job.customerName} • {job.vehicleMake} {job.vehicleModel} ({job.vehiclePlate})
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Current Items */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-3">Job Items</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {job.items.length === 0 ? (
                <p className="text-sm text-slate-500">No items added yet</p>
              ) : (
                job.items.map(item => (
                  <div key={item.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">{item.description}</p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} × {item.unitPrice.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} = {item.total?.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveItem(item.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Add Item Section */}
          {showAddItem && (
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex gap-2">
                    {(['part', 'labor', 'sublet'] as const).map(type => (
                      <button
                        key={type}
                        onClick={() => setItemType(type)}
                        className={`px-3 py-1 rounded text-xs font-medium ${
                          itemType === type
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-slate-700 border border-blue-200'
                        }`}
                      >
                        {type === 'part' ? '📦 Part' : type === 'labor' ? '🔧 Labor' : '🤝 Sublet'}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Description"
                    value={newItem.description}
                    onChange={e => setNewItem({ ...newItem, description: e.target.value })}
                    className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder="Quantity"
                      min="1"
                      value={newItem.quantity}
                      onChange={e => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 1 })}
                      className="border border-slate-300 rounded px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Unit Price"
                      min="0"
                      step="100"
                      value={newItem.unitPrice}
                      onChange={e => setNewItem({ ...newItem, unitPrice: parseFloat(e.target.value) || 0 })}
                      className="border border-slate-300 rounded px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleAddItem}
                      className="bg-blue-600 hover:bg-blue-700 text-white flex-1"
                    >
                      Add Item
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAddItem(false)}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {!showAddItem && (
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => setShowAddItem(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Parts / Labor / Sublets
              </Button>
            </div>
          )}

          {/* Discount Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Discount
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Discount %"
                  min="0"
                  max="100"
                  value={discountPercent}
                  onChange={e => setDiscountPercent(parseFloat(e.target.value) || 0)}
                  className="flex-1 border border-slate-300 rounded px-3 py-2 text-sm"
                />
                <Button
                  size="sm"
                  onClick={handleApplyDiscount}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Apply
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Job Summary */}
          <Card className="bg-gradient-to-br from-slate-50 to-slate-100">
            <CardHeader>
              <CardTitle className="text-sm">Job Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal:</span>
                  <span className="font-semibold">{job.subtotal.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">VAT (14%):</span>
                  <span className="font-semibold">{job.vatAmount.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base">
                  <span className="font-bold">Total:</span>
                  <span className="font-bold text-green-600">{job.total.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</span>
                </div>
                {discountPercent > 0 && (
                  <div className="text-xs text-orange-600 pt-2">
                    ⓘ {discountPercent}% discount applied to subtotal
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-slate-900 block mb-2">Completion Notes</label>
            <textarea
              value={job.notes || ''}
              onChange={e => setJob({ ...job, notes: e.target.value })}
              placeholder="Add any completion notes..."
              className="w-full border border-slate-300 rounded px-3 py-2 text-sm min-h-24"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            Complete Job & Move to Invoicing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
