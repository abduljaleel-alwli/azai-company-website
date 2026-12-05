import { PaymentProvider, CreateOrderResult, CapturePaymentResult } from './PaymentProvider.js';
import { getPayPalAccessToken } from '../paypalService.js';
import { CURRENCY_CONFIG, formatMonetaryForGateway, validateMonetaryAmount } from '../../../shared/currency.js';

export class PayPalProvider implements PaymentProvider {
  async createOrder(amount: number, orderId: string, currency: string = CURRENCY_CONFIG.code, payerData?: any): Promise<CreateOrderResult> {
    const { token, apiBase } = await getPayPalAccessToken();

    // 1. Currency & Decimal Compliance:
    const validation = validateMonetaryAmount(amount, { allowZero: false });
    if (!validation.valid) {
      throw new Error(`Invalid payment amount: ${amount} - ${validation.error}`);
    }
    const formattedAmount = formatMonetaryForGateway(validation.value);
    const validCurrency = (currency || CURRENCY_CONFIG.code).toUpperCase();

    // 2. Strict Anonymous Payload Architecture:
    const payload = {
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: orderId,
          amount: {
            currency_code: validCurrency,
            value: formattedAmount,
          }
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW"
          }
        }
      }
    };
    
    console.log("PayPal createOrder payload:", JSON.stringify(payload, null, 2));

    const response = await fetch(`${apiBase}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": `create-${orderId}`
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errStr = "Failed to create PayPal order";
      let errCode = "PAYPAL_ERROR";
      try {
        const errData = await response.json();
        console.error("PayPal Create Order Error RAW:", JSON.stringify(errData, null, 2));
        errCode = errData.name || errCode;
        if (errData.details && errData.details.length > 0) {
          errStr = errData.details[0].issue || errData.details[0].description || errData.message || errStr;
        } else {
          errStr = errData.message || errStr;
        }
      } catch(e) {
        console.error("PayPal Create Order Error (no JSON):", e);
      }
      const error: any = new Error(errStr);
      error.code = errCode;
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    return { providerOrderId: data.id };
  }

  async capturePayment(providerOrderId: string): Promise<CapturePaymentResult> {
    const { token, apiBase } = await getPayPalAccessToken();

    const response = await fetch(`${apiBase}/v2/checkout/orders/${providerOrderId}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": `capture-${providerOrderId}`,
        "Prefer": "return=representation"
      },
      body: JSON.stringify({})
    });

    if (!response.ok) {
        let errStr = "Failed to capture PayPal order";
        let errCode = "PAYPAL_ERROR";
        try {
            const errData = await response.json();
            console.error("PayPal Capture Error RAW:", JSON.stringify(errData, null, 2));
            errCode = errData.name || errCode;
            if (errData.details && errData.details.length > 0) {
              errStr = errData.details[0].issue || errData.details[0].description || errData.message || errStr;
            } else {
              errStr = errData.message || errStr;
            }
        } catch(e) {
            console.error("PayPal Capture Error (no JSON):", e);
        }
        const error: any = new Error(errStr);
        error.code = errCode;
        error.status = response.status;
        throw error;
    }

    const data = await response.json();
    const captureId = data.purchase_units?.[0]?.payments?.captures?.[0]?.id || data.id;

    return {
      status: data.status === "COMPLETED" ? "COMPLETED" : "FAILED",
      transactionId: captureId,
      raw: data
    };
  }

  async verifyWebhook(req: any, rawBody: string): Promise<boolean> {
    const { token, apiBase, webhookId } = await getPayPalAccessToken();

    if (!webhookId) throw new Error("PAYPAL_WEBHOOK_ID not set");

    const response = await fetch(`${apiBase}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transmission_id: req.headers["paypal-transmission-id"],
        transmission_time: req.headers["paypal-transmission-time"],
        cert_url: req.headers["paypal-cert-url"],
        auth_algo: req.headers["paypal-auth-algo"],
        transmission_sig: req.headers["paypal-transmission-sig"],
        webhook_id: webhookId,
        webhook_event: JSON.parse(rawBody)
      })
    });

    if (!response.ok) return false;
    const data = await response.json();
    return data.verification_status === "SUCCESS";
  }
}
