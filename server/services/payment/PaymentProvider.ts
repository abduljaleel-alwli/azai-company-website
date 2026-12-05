export interface CreateOrderResult {
  providerOrderId: string;
  paymentUrl?: string;
  formData?: Record<string, string>;
  method?: 'SDK' | 'FORM_POST' | 'REDIRECT' | 'DIRECT' | 'UNIFIED_CHECKOUT' | 'MICROFORM';
  [key: string]: any;
}

export interface CapturePaymentResult {
  status: 'COMPLETED' | 'FAILED' | 'PENDING';
  transactionId?: string;
  raw?: any;
}

export interface PaymentProvider {
  createOrder(amount: number, orderId: string, currency?: string, payerData?: any): Promise<CreateOrderResult>;
  capturePayment(providerOrderId: string, extraData?: any): Promise<CapturePaymentResult>;
  verifyWebhook(req: any, rawBody: string): Promise<boolean>;
}
