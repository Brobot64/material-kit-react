export type SwapStatus = 'pending' | 'completed' | 'cancelled';
export type TradeInCondition = 'excellent' | 'good' | 'fair' | 'poor';
export type SwapPaymentMethod = 'cash' | 'card' | 'transfer' | 'credit';

export interface TradeIn {
  productId?: string | { _id: string; name: string; sku?: string };
  productName: string;
  description?: string;
  condition: TradeInCondition;
  quantity: number;
  estimatedValue: number;
  acceptedValue: number;
  notes?: string;
}

export interface Swap {
  _id: string;
  businessId: string;
  outletId: string | { _id: string; name: string };
  cashierId: string | { _id: string; fullName?: string; firstName?: string; lastName?: string };
  customerId?: string | { _id: string; fullName?: string; phone?: string };
  tradeIn: TradeIn;
  newProductId: string | { _id: string; name: string; sku?: string };
  newProductQty: number;
  newProductUnitPrice: number;
  productValue: number;
  cashDelta: number;
  subtotal: number;
  refundDue: number;
  paymentMethod: SwapPaymentMethod;
  inventoryCost?: number;
  status: SwapStatus;
  saleId?: string;
  swapNumber?: string;
  notes?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSwapPayload {
  businessId: string;
  outletId: string;
  customerId?: string;
  tradeIn: {
    productId: string;
    productName: string;
    description?: string;
    condition: TradeInCondition;
    quantity: number;
    estimatedValue: number;
    acceptedValue: number;
    notes?: string;
  };
  newProductId: string;
  newProductQty: number;
  newProductUnitPrice: number;
  paymentMethod?: SwapPaymentMethod;
  notes?: string;
}
